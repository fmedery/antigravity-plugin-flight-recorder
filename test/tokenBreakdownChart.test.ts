import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import type { PlannerStepRecord } from "../src/shared/types.js";

function makeSteps(count: number, peakContext = 523_500): PlannerStepRecord[] {
  const steps: PlannerStepRecord[] = [];
  for (let i = 0; i < count; i++) {
    const stepIndex = 132 + i;
    const isPeak = i === count - 1;
    const isMiss = i === Math.floor(count / 2);
    const cacheReadTokens = isMiss
      ? 12_000
      : isPeak
        ? Math.max(0, peakContext - 12_000)
        : 80_000 + ((i * 3_500) % 280_000);
    const inputTokens = isMiss ? 185_000 : isPeak ? 11_000 : 2_300;
    const outputTokens = isPeak ? 1_000 : 420;
    const totalContextTokens = cacheReadTokens + inputTokens;
    steps.push({
      stepIndex,
      turnIndex: Math.floor(i / 12),
      model: i % 3 === 0 ? "gemini-4-neon-high" : "gemini-4-hydrogen-xhigh",
      createdAtMs: 1_700_000_000_000 + i * 10_000,
      completedAtMs: 1_700_000_005_000 + i * 10_000,
      modelDurationMs: 5_000,
      inputTokens,
      cacheReadTokens,
      outputTokens,
      totalContextTokens,
      cacheHitRatio:
        cacheReadTokens / Math.max(1, cacheReadTokens + inputTokens),
      isCacheMiss: isMiss,
      cacheMissCause: isMiss ? "model_switch" : null,
      thinkingChars: 400,
      contentChars: 300,
      toolCallCount: 1,
      status: "done",
      estimatedCostUsd: 0.03,
      attributedSummary: "Driven by run_command (+2.3k)"
    });
  }
  return steps;
}

test("TokenBreakdownChart layout helpers and SSR keep fixed pixel height, pinned scales, and dense 5h zoom support", async () => {
  const repoRoot = path.resolve(import.meta.dirname, "../..");
  const rootReq = createRequire(path.join(repoRoot, "package.json"));
  let esbuild: typeof import("esbuild");
  try {
    esbuild = rootReq("esbuild");
  } catch {
    const vitePkgPath = rootReq.resolve("vite/package.json");
    const viteReq = createRequire(vitePkgPath);
    esbuild = viteReq("esbuild");
  }

  const tmpBase = path.join(repoRoot, "dist-test");
  fs.mkdirSync(tmpBase, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(tmpBase, "fr-token-chart-"));
  try {
    const outFile = path.join(tmpDir, "token-chart.mjs");
    await esbuild.build({
      stdin: {
        contents: [
          'export { TokenBreakdownChart, computeNiceCeiling, computeTokenChartLayout } from "./src/ui/components/TokenBreakdownChart.tsx";'
        ].join("\n"),
        resolveDir: repoRoot,
        loader: "tsx"
      },
      outfile: outFile,
      bundle: true,
      platform: "node",
      format: "esm",
      external: ["react", "react-dom", "react-dom/*"]
    });

    const React = (await import("react")).default;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const mod = (await import(pathToFileURL(outFile).href)) as {
      TokenBreakdownChart: React.ComponentType<Record<string, unknown>>;
      computeNiceCeiling: (rawMax: number) => number;
      computeTokenChartLayout: (
        plannerSteps: PlannerStepRecord[],
        viewportWidth: number,
        requestedMode: "fit" | "detailed",
        contextLimitOverride?: number | null
      ) => {
        count: number;
        maxVal: number;
        peakContext: number;
        ceilingTokens: number;
        warningTokens: number;
        latestHeadroom: number | null;
        chartHeight: number;
        svgHeight: number;
        isOverflowing: boolean;
        effectiveMode: "fit" | "detailed";
        plotSvgWidth: number;
        colStep: number;
        barW: number;
        labelStride: number;
        showMissText: boolean;
        continuousModelStrip: boolean;
        yTicks: Array<{ frac: number; value: number; y: number }>;
        showWarningLine: boolean;
        yWarning: number;
        labelWarningTop: number;
        showCeilingLine: boolean;
        yCeiling: number;
        labelCeilingTop: number;
      };
    };

    // 1. computeNiceCeiling produces clean rounded ceilings
    assert.equal(mod.computeNiceCeiling(1_000), 1_000);
    assert.equal(mod.computeNiceCeiling(120_000), 120_000);
    assert.equal(mod.computeNiceCeiling(215_000), 240_000);
    assert.equal(mod.computeNiceCeiling(288_600), 300_000);
    assert.equal(mod.computeNiceCeiling(575_900), 600_000);
    assert.equal(mod.computeNiceCeiling(1_150_000), 1_200_000);

    // 2. Short 9-step chat fits cleanly without overflow
    const shortSteps = makeSteps(9, 262_400);
    const shortLayout = mod.computeTokenChartLayout(shortSteps, 1000, "fit");
    assert.equal(shortLayout.isOverflowing, false);
    assert.equal(shortLayout.effectiveMode, "detailed");
    assert.equal(shortLayout.svgHeight, 256);
    assert.equal(shortLayout.chartHeight, 196);
    assert.equal(shortLayout.labelStride, 1);
    assert.equal(shortLayout.showMissText, true);
    assert.equal(shortLayout.continuousModelStrip, false);

    // 3. Medium 35-step chat (S1..S114) with adjacent cache misses prevents MissMiss & S100..S114 overlap
    const mediumSteps = makeSteps(35, 144_600).map((s, i) => ({
      ...s,
      stepIndex: 1 + i * 3 + (i > 20 ? 11 : 0),
      isCacheMiss: i === 6 || i === 7 || i === 26 || i === 27 || i === 28
    }));
    const mediumFit = mod.computeTokenChartLayout(mediumSteps, 1000, "fit");
    assert.equal(mediumFit.isOverflowing, true);
    assert.equal(mediumFit.effectiveMode, "fit");
    assert.equal(mediumFit.showMissText, false);
    assert.ok(mediumFit.labelStride >= 2);

    const mediumZoom = mod.computeTokenChartLayout(mediumSteps, 1000, "detailed");
    assert.equal(mediumZoom.effectiveMode, "detailed");
    assert.ok(mediumZoom.colStep >= 44);
    assert.equal(mediumZoom.labelStride, 1);
    assert.equal(mediumZoom.showMissText, true);

    const mediumFitHtml = renderToStaticMarkup(
      React.createElement(mod.TokenBreakdownChart, {
        plannerSteps: mediumSteps,
        billingPlan: "payg"
      })
    );
    assert.doesNotMatch(mediumFitHtml, />Miss<\/text>/);
    assert.match(mediumFitHtml, /<title>Cache Miss<\/title>/);
    assert.match(mediumFitHtml, /font-size="10"/);

    // 4. Long 263-step 5h chat (peak 523.5k) at 1000px viewport
    const longSteps = makeSteps(263, 523_500);
    const fitLayout = mod.computeTokenChartLayout(longSteps, 1000, "fit");
    assert.equal(fitLayout.isOverflowing, true);
    assert.equal(fitLayout.effectiveMode, "fit");
    assert.equal(fitLayout.plotSvgWidth, 1000);
    assert.equal(fitLayout.svgHeight, 256);
    assert.equal(fitLayout.chartHeight, 196);
    assert.ok(fitLayout.barW >= 1);
    assert.ok(fitLayout.labelStride > 1);
    assert.equal(fitLayout.showMissText, false);
    assert.equal(fitLayout.continuousModelStrip, true);
    assert.equal(fitLayout.ceilingTokens, 512_000);
    assert.equal(fitLayout.warningTokens, 409_600);
    assert.equal(fitLayout.showWarningLine, true);
    assert.equal(fitLayout.showCeilingLine, true);
    assert.ok(
      Math.abs(fitLayout.labelWarningTop - fitLayout.labelCeilingTop) >= 14,
      `Expected non-overlapping threshold labels, got ${fitLayout.labelWarningTop} and ${fitLayout.labelCeilingTop}`
    );

    const detailedLayout = mod.computeTokenChartLayout(longSteps, 1000, "detailed");
    assert.equal(detailedLayout.effectiveMode, "detailed");
    assert.ok(detailedLayout.plotSvgWidth > 1000);
    assert.equal(detailedLayout.svgHeight, 256);
    assert.equal(detailedLayout.chartHeight, 196);
    assert.ok(detailedLayout.colStep >= 44);
    assert.ok(detailedLayout.barW >= 18 && detailedLayout.barW <= 22);
    assert.equal(detailedLayout.labelStride, 1);
    assert.equal(detailedLayout.showMissText, true);
    assert.equal(detailedLayout.continuousModelStrip, false);

    // 5. Threshold label collision avoidance at 1.2M peak tokens
    const hugeSteps = makeSteps(20, 1_200_000);
    const hugeLayout = mod.computeTokenChartLayout(hugeSteps, 1000, "fit");
    assert.equal(hugeLayout.showWarningLine, true);
    assert.equal(hugeLayout.showCeilingLine, true);
    assert.ok(
      Math.abs(hugeLayout.labelWarningTop - hugeLayout.labelCeilingTop) >= 14,
      `Expected non-overlapping 80%/ceiling labels at 1.2M peak, got ${hugeLayout.labelWarningTop} and ${hugeLayout.labelCeilingTop}`
    );

    // 6. SSR renderToStaticMarkup for 263-step session (payg + quota plan)
    const paygHtml = renderToStaticMarkup(
      React.createElement(mod.TokenBreakdownChart, {
        plannerSteps: longSteps,
        billingPlan: "payg",
        onJumpToStep: () => {}
      })
    );
    assert.match(paygHtml, /height="256"/);
    assert.match(paygHtml, /263 steps/);
    assert.match(paygHtml, /Fit all/);
    assert.match(paygHtml, /Zoom/);
    assert.match(paygHtml, /token-chart-yaxis/);
    assert.match(paygHtml, />0</);
    assert.match(paygHtml, />150\.0k</);
    assert.match(paygHtml, />300\.0k</);
    assert.match(paygHtml, />450\.0k</);
    assert.match(paygHtml, />600\.0k</);
    assert.match(paygHtml, /token-chart-thresholds/);
    assert.match(paygHtml, /80% \(409\.6k\)/);
    assert.match(paygHtml, /512\.0k ceiling/);
    assert.doesNotMatch(paygHtml, /200k cliff|256k compaction/);
    assert.match(paygHtml, /aria-label="Previous step"/);
    assert.match(paygHtml, /aria-label="Next step"/);
    assert.match(paygHtml, />Inspect</);
    assert.match(paygHtml, /Cost:/);

    for (const planId of ["google_ai", "enterprise"] as const) {
      const quotaHtml = renderToStaticMarkup(
        React.createElement(mod.TokenBreakdownChart, {
          plannerSteps: longSteps,
          billingPlan: planId
        })
      );
      assert.doesNotMatch(quotaHtml, /Cost:/);
    }

    // 7. Calibrated 128k / 256k ceilings, live Peak + headroom, Window fill, thinking/reply split, and compaction marker
    const custom128Steps = makeSteps(4, 110_000).map((s) => ({
      ...s,
      model: "gemini-3.1-pro-high",
      contextLimitTokens: 128_000
    }));
    const layout128 = mod.computeTokenChartLayout(custom128Steps, 1000, "fit", 128_000);
    assert.equal(layout128.ceilingTokens, 128_000);
    assert.equal(layout128.warningTokens, 102_400);
    assert.equal(layout128.showWarningLine, true);
    assert.equal(layout128.showCeilingLine, true);
    const html128 = renderToStaticMarkup(
      React.createElement(mod.TokenBreakdownChart, {
        plannerSteps: custom128Steps,
        contextLimitTokens: 128_000
      })
    );
    assert.match(html128, /80% \(102\.4k\)/);
    assert.match(html128, /128\.0k ceiling/);

    // Single-step Gemini 4 with liveContextTokens + thinkingTokens
    const liveThinkingStep: PlannerStepRecord = {
      stepIndex: 1,
      turnIndex: 0,
      model: "gemini-4-neon-high",
      createdAtMs: 1_700_000_000_000,
      completedAtMs: 1_700_000_012_000,
      modelDurationMs: 12_000,
      inputTokens: 28_480,
      cacheReadTokens: 70_000,
      outputTokens: 2_963,
      totalContextTokens: 98_480,
      liveContextTokens: 105_414,
      contextLimitTokens: 512_000,
      thinkingTokens: 2_140,
      responseTokens: 823,
      cacheHitRatio: 70_000 / 98_480,
      isCacheMiss: false,
      cacheMissCause: null,
      thinkingChars: 500,
      contentChars: 200,
      toolCallCount: 0,
      status: "DONE",
      estimatedCostUsd: 0.05,
      attributedSummary: "Reasoning step"
    };
    const liveHtml = renderToStaticMarkup(
      React.createElement(mod.TokenBreakdownChart, {
        plannerSteps: [liveThinkingStep],
        contextLimitTokens: 512_000
      })
    );
    assert.match(
      liveHtml,
      /badge badge-neutral[^>]*>Peak: 105\.4k \(21% of 512\.0k ceiling · 406\.6k headroom\)</
    );
    assert.match(liveHtml, /Output:\s*<strong>3\.0k<\/strong>\s*\(2\.1k thinking · 823 reply\)/);
    assert.match(liveHtml, /Window:\s*<strong>105\.4k \/ 512\.0k<\/strong>\s*\(21%\)/);

    // Compaction step (-464.0k) distinct from Miss, plus clean Output when thinkingTokens is null
    const compactionSteps: PlannerStepRecord[] = [
      {
        ...liveThinkingStep,
        stepIndex: 1,
        cacheReadTokens: 484_000,
        inputTokens: 20_000,
        totalContextTokens: 504_000,
        liveContextTokens: 504_000,
        isCacheMiss: false,
        isCompaction: false,
        compactedTokens: 0
      },
      {
        ...liveThinkingStep,
        stepIndex: 2,
        cacheReadTokens: 10_000,
        inputTokens: 30_000,
        outputTokens: 500,
        totalContextTokens: 40_000,
        liveContextTokens: 40_000,
        thinkingTokens: null,
        responseTokens: null,
        isCacheMiss: true,
        isCompaction: true,
        compactedTokens: 464_000,
        cacheMissCause: "Context compaction (-464.0k)"
      },
      {
        ...liveThinkingStep,
        stepIndex: 3,
        cacheReadTokens: 5_000,
        inputTokens: 38_000,
        outputTokens: 420,
        totalContextTokens: 43_000,
        liveContextTokens: 43_000,
        thinkingTokens: null,
        responseTokens: null,
        isCacheMiss: true,
        isCompaction: false,
        compactedTokens: 0,
        cacheMissCause: "Prefix change or cache eviction"
      }
    ];
    const compactionHtml = renderToStaticMarkup(
      React.createElement(mod.TokenBreakdownChart, {
        plannerSteps: compactionSteps,
        contextLimitTokens: 512_000
      })
    );
    assert.match(
      compactionHtml,
      /badge badge-danger[^>]*>Peak: 504\.0k \(98% of 512\.0k ceiling · 469\.0k headroom\)</
    );
    assert.match(compactionHtml, /badge badge-danger badge-info-tip"[^>]*>Compacted -464\.0k</);
    assert.match(compactionHtml, /fill="var\(--txt-danger\)"[^>]*>-464\.0k<\/text>/);
    assert.match(compactionHtml, /fill="var\(--txt-warning\)"[^>]*>Miss<\/text>/);
    assert.match(compactionHtml, /Output:\s*<strong>500<\/strong><\/span>/);
    assert.doesNotMatch(compactionHtml, /N\/A|0% thinking/);

    // Dense 45-step chart with a compaction step renders Compaction (-464.0k) circle title distinct from Cache Miss
    const denseCompactionSteps = makeSteps(45, 504_000).map((s, idx) =>
      idx === 10
        ? {
            ...s,
            isCacheMiss: true,
            isCompaction: true,
            compactedTokens: 464_000,
            cacheReadTokens: 10_000,
            inputTokens: 30_000,
            totalContextTokens: 40_000
          }
        : s
    );
    const denseCompactionHtml = renderToStaticMarkup(
      React.createElement(mod.TokenBreakdownChart, {
        plannerSteps: denseCompactionSteps,
        contextLimitTokens: 512_000
      })
    );
    assert.match(denseCompactionHtml, /<title>Compaction \(-464\.0k\)<\/title>/);
    assert.match(denseCompactionHtml, /<title>Cache Miss<\/title>/);

    // Partially-aligned steps: peakContext stays aligned to liveContextTokens (90k), not unaligned trailing totalContextTokens (120k)
    const partiallyAlignedSteps: PlannerStepRecord[] = [
      {
        ...liveThinkingStep,
        stepIndex: 1,
        cacheReadTokens: 60_000,
        inputTokens: 20_000,
        totalContextTokens: 80_000,
        liveContextTokens: 90_000,
        contextLimitTokens: 512_000
      },
      {
        ...liveThinkingStep,
        stepIndex: 2,
        cacheReadTokens: 100_000,
        inputTokens: 20_000,
        totalContextTokens: 120_000,
        liveContextTokens: null,
        contextLimitTokens: 512_000
      }
    ];
    const partialLayout = mod.computeTokenChartLayout(
      partiallyAlignedSteps,
      1000,
      "fit",
      512_000
    );
    assert.equal(partialLayout.peakContext, 90_000);
    const partialHtml = renderToStaticMarkup(
      React.createElement(mod.TokenBreakdownChart, {
        plannerSteps: partiallyAlignedSteps,
        contextLimitTokens: 512_000
      })
    );
    assert.match(partialHtml, /Peak: 90\.0k \(18% of 512\.0k ceiling · 392\.0k headroom\)/);

    // Initial selection prefers compaction step over an earlier non-compaction cache miss
    const missBeforeCompactionSteps: PlannerStepRecord[] = [
      {
        ...liveThinkingStep,
        stepIndex: 1,
        isCacheMiss: true,
        isCompaction: false,
        compactedTokens: 0,
        cacheMissCause: "Prefix change or cache eviction"
      },
      {
        ...liveThinkingStep,
        stepIndex: 2,
        isCacheMiss: true,
        isCompaction: true,
        compactedTokens: 464_000,
        cacheMissCause: "Context compaction (-464.0k)"
      }
    ];
    const missBeforeCompactionHtml = renderToStaticMarkup(
      React.createElement(mod.TokenBreakdownChart, {
        plannerSteps: missBeforeCompactionSteps,
        contextLimitTokens: 512_000
      })
    );
    assert.match(missBeforeCompactionHtml, /badge badge-danger badge-info-tip"[^>]*>Compacted -464\.0k</);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
