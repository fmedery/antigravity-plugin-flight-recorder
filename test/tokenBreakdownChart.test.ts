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
        requestedMode: "fit" | "detailed"
      ) => {
        count: number;
        maxVal: number;
        peakContext: number;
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
        show200k: boolean;
        y200k: number;
        label200kTop: number;
        show256k: boolean;
        y256k: number;
        label256kTop: number;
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
    assert.equal(fitLayout.show200k, true);
    assert.equal(fitLayout.show256k, true);
    assert.ok(
      Math.abs(fitLayout.label200kTop - fitLayout.label256kTop) >= 14,
      `Expected non-overlapping threshold labels, got ${fitLayout.label200kTop} and ${fitLayout.label256kTop}`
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
    assert.equal(hugeLayout.show200k, true);
    assert.equal(hugeLayout.show256k, true);
    assert.ok(
      Math.abs(hugeLayout.label200kTop - hugeLayout.label256kTop) >= 14,
      `Expected non-overlapping 200k/256k labels at 1.2M peak, got ${hugeLayout.label200kTop} and ${hugeLayout.label256kTop}`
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
    assert.match(paygHtml, /200k cliff/);
    assert.match(paygHtml, /256k compaction/);
    assert.match(paygHtml, /aria-label="Previous step"/);
    assert.match(paygHtml, /aria-label="Next step"/);
    assert.match(paygHtml, />Inspect</);
    assert.match(paygHtml, /Cost:/);

    const proHtml = renderToStaticMarkup(
      React.createElement(mod.TokenBreakdownChart, {
        plannerSteps: longSteps,
        billingPlan: "pro"
      })
    );
    assert.doesNotMatch(proHtml, /Cost:/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
