import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import type { ActivitySeries } from "../src/shared/types.js";

async function bundleUiModule(
  exportsCode: string[],
  prefix: string
): Promise<{ mod: Record<string, unknown>; cleanup: () => void }> {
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
  const tmpDir = fs.mkdtempSync(path.join(tmpBase, prefix));
  const outFile = path.join(tmpDir, "bundle.mjs");
  try {
    await esbuild.build({
      stdin: {
        contents: exportsCode.join("\n"),
        resolveDir: repoRoot,
        loader: "tsx"
      },
      outfile: outFile,
      bundle: true,
      platform: "node",
      format: "esm",
      external: ["react", "react-dom", "react-dom/*"]
    });
    const mod = (await import(pathToFileURL(outFile).href)) as Record<string, unknown>;
    return {
      mod,
      cleanup: () => fs.rmSync(tmpDir, { recursive: true, force: true })
    };
  } catch (err) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    throw err;
  }
}

function makeSampleSeries(): ActivitySeries {
  const baseMs = new Date(2026, 10, 24, 0, 0, 0, 0).getTime();
  const dayMs = 24 * 60 * 60 * 1000;
  return {
    granularity: "day",
    peakBucketLabel: "Peak day",
    peakBucketTokens: 200_000,
    peakBucketDate: "Nov 26",
    longestChatActiveMs: 3_600_000,
    longestChatTitle: "Refactor dashboard",
    longestChatId: "chat-long",
    activeDays: 3,
    buckets: [
      {
        startMs: baseMs,
        endMs: baseMs + dayMs,
        label: "Nov 24",
        axisLabel: "Nov 24",
        totalTokens: 0,
        freshOutputTokens: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        chatCount: 0
      },
      {
        startMs: baseMs + dayMs,
        endMs: baseMs + 2 * dayMs,
        label: "Nov 25",
        axisLabel: "",
        totalTokens: 2_000, // 1% of peak -> clamped to minimum visible 4%
        freshOutputTokens: 1_000,
        inputTokens: 800,
        cacheReadTokens: 1_000,
        outputTokens: 200,
        chatCount: 1
      },
      {
        startMs: baseMs + 2 * dayMs,
        endMs: baseMs + 3 * dayMs,
        label: "Nov 26",
        axisLabel: "Nov 26",
        totalTokens: 200_000,
        freshOutputTokens: 50_000,
        inputTokens: 40_000,
        cacheReadTokens: 150_000,
        outputTokens: 10_000,
        chatCount: 3
      },
      {
        startMs: baseMs + 3 * dayMs,
        endMs: baseMs + 4 * dayMs,
        label: "Nov 27",
        axisLabel: "Nov 27",
        totalTokens: 100_000,
        freshOutputTokens: 25_000,
        inputTokens: 20_000,
        cacheReadTokens: 75_000,
        outputTokens: 5_000,
        chatCount: 2
      }
    ]
  };
}

function makeEmptySeries(): ActivitySeries {
  const baseMs = new Date(2026, 10, 24, 0, 0, 0, 0).getTime();
  const dayMs = 24 * 60 * 60 * 1000;
  return {
    granularity: "day",
    peakBucketLabel: "Peak day",
    peakBucketTokens: 0,
    peakBucketDate: null,
    longestChatActiveMs: 0,
    longestChatTitle: null,
    longestChatId: null,
    activeDays: 0,
    buckets: Array.from({ length: 7 }, (_, i) => ({
      startMs: baseMs + i * dayMs,
      endMs: baseMs + (i + 1) * dayMs,
      label: `Nov ${24 + i}`,
      axisLabel: i === 0 || i === 6 ? `Nov ${24 + i}` : "",
      totalTokens: 0,
      freshOutputTokens: 0,
      inputTokens: 0,
      cacheReadTokens: 0,
      outputTokens: 0,
      chatCount: 0
    }))
  };
}

test("computeActivityRibbonBars scales daily and cumulative modes and handles empty series safely", async () => {
  const { mod, cleanup } = await bundleUiModule(
    [
      'export { computeActivityRibbonBars, TokenActivityRibbon } from "./src/ui/components/TokenActivityRibbon.tsx";'
    ],
    "fr-ribbon-"
  );
  try {
    const computeActivityRibbonBars = mod.computeActivityRibbonBars as (
      series: ActivitySeries,
      mode: "daily" | "cumulative"
    ) => Array<{
      bucket: ActivitySeries["buckets"][number];
      value: number;
      heightPct: number;
      readout: string;
    }>;

    const sample = makeSampleSeries();
    const dailyBars = computeActivityRibbonBars(sample, "daily");
    assert.equal(dailyBars.length, 4);
    assert.equal(dailyBars[0].value, 0);
    assert.equal(dailyBars[0].heightPct, 0);
    assert.equal(dailyBars[1].value, 2_000);
    assert.equal(dailyBars[1].heightPct, 4); // minimum visible 4%
    assert.equal(dailyBars[2].value, 200_000);
    assert.equal(dailyBars[2].heightPct, 100);
    assert.equal(dailyBars[3].value, 100_000);
    assert.equal(dailyBars[3].heightPct, 50);
    assert.match(dailyBars[2].readout, /Nov 26/);
    assert.match(dailyBars[2].readout, /200\.0k/);

    const cumulativeBars = computeActivityRibbonBars(sample, "cumulative");
    assert.equal(cumulativeBars.length, 4);
    assert.equal(cumulativeBars[0].value, 0);
    assert.equal(cumulativeBars[0].heightPct, 0);
    assert.equal(cumulativeBars[1].value, 2_000);
    assert.equal(cumulativeBars[1].heightPct, 4);
    assert.equal(cumulativeBars[2].value, 202_000);
    assert.equal(cumulativeBars[3].value, 302_000);
    assert.equal(cumulativeBars[3].heightPct, 100);
    assert.match(cumulativeBars[3].readout, /302\.0k/);

    const emptyBars = computeActivityRibbonBars(makeEmptySeries(), "daily");
    assert.equal(emptyBars.length, 7);
    for (const bar of emptyBars) {
      assert.equal(bar.value, 0);
      assert.equal(bar.heightPct, 0);
      assert.equal(Number.isNaN(bar.heightPct), false);
    }
    const emptyCum = computeActivityRibbonBars(makeEmptySeries(), "cumulative");
    for (const bar of emptyCum) {
      assert.equal(bar.value, 0);
      assert.equal(bar.heightPct, 0);
      assert.equal(Number.isNaN(bar.heightPct), false);
    }
  } finally {
    cleanup();
  }
});

test("TokenActivityRibbon SSR renders header, Daily/Cumulative toggle, bar buttons, axis labels, and empty state", async () => {
  const { mod, cleanup } = await bundleUiModule(
    [
      'export { TokenActivityRibbon } from "./src/ui/components/TokenActivityRibbon.tsx";'
    ],
    "fr-ribbon-ssr-"
  );
  try {
    const React = (await import("react")).default;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const TokenActivityRibbon = mod.TokenActivityRibbon as React.ComponentType<
      Record<string, unknown>
    >;

    const html = renderToStaticMarkup(
      React.createElement(TokenActivityRibbon, {
        series: makeSampleSeries(),
        rangeLabel: "Last 30 days",
        quotaMode: true
      })
    );

    assert.match(html, /Token activity/);
    assert.match(html, /Last 30 days/);
    assert.match(html, /aria-pressed="true"[^>]*>Daily</);
    assert.match(html, /aria-pressed="false"[^>]*>Cumulative</);
    assert.match(html, /Nov 24/);
    assert.match(html, /Nov 26/);
    assert.match(html, /Nov 27/);
    const barTrackMatches = html.match(/class="activity-bar-track(?:\s|")/g) ?? [];
    assert.equal(barTrackMatches.length, 4);
    assert.equal(/\p{Extended_Pictographic}/u.test(html), false);

    const emptyHtml = renderToStaticMarkup(
      React.createElement(TokenActivityRibbon, {
        series: makeEmptySeries(),
        rangeLabel: "Last 5 hours",
        quotaMode: false
      })
    );
    assert.match(emptyHtml, /No token activity in this window/);
    const emptyTracks = emptyHtml.match(/class="activity-bar-track(?:\s|")/g) ?? [];
    assert.equal(emptyTracks.length, 7);
    assert.equal(/\p{Extended_Pictographic}/u.test(emptyHtml), false);
  } finally {
    cleanup();
  }
});
