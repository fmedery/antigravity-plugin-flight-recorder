import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import type {
  ActivityGranularity,
  ActivitySeries,
  ConversationSummary,
  DashboardData,
  PluginSkillMetric,
  ProjectSummary
} from "../src/shared/types.js";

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

test("TokenActivityRibbon SSR renders header, adaptive granularity/Cumulative toggle, tooltips, bar buttons, axis labels, and empty state", async () => {
  const { mod, cleanup } = await bundleUiModule(
    [
      'export { formatGranularityModeLabel, TokenActivityRibbon } from "./src/ui/components/TokenActivityRibbon.tsx";'
    ],
    "fr-ribbon-ssr-"
  );
  try {
    const React = (await import("react")).default;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const TokenActivityRibbon = mod.TokenActivityRibbon as React.ComponentType<
      Record<string, unknown>
    >;
    const formatGranularityModeLabel = mod.formatGranularityModeLabel as (
      granularity: ActivityGranularity
    ) => string;

    const granularityCases: Array<{
      granularity: ActivityGranularity;
      expectedLabel: string;
      rangeLabel: string;
    }> = [
      { granularity: "30m", expectedLabel: "30m", rangeLabel: "Last 5 hours" },
      { granularity: "hour", expectedLabel: "Hourly", rangeLabel: "Today" },
      { granularity: "day", expectedLabel: "Daily", rangeLabel: "Last 30 days" },
      { granularity: "week", expectedLabel: "Weekly", rangeLabel: "All time" },
      { granularity: "month", expectedLabel: "Monthly", rangeLabel: "All time" }
    ];

    for (const { granularity, expectedLabel, rangeLabel } of granularityCases) {
      assert.equal(formatGranularityModeLabel(granularity), expectedLabel);
      const rendered = renderToStaticMarkup(
        React.createElement(TokenActivityRibbon, {
          series: { ...makeSampleSeries(), granularity },
          rangeLabel,
          quotaMode: true
        })
      );
      assert.match(
        rendered,
        new RegExp(
          `aria-pressed="true"[^>]*title="Show tokens per [^"]+"[^>]*>${expectedLabel}<`
        )
      );
      assert.match(
        rendered,
        /aria-pressed="false"[^>]*title="Show running total of tokens across the selected window"[^>]*>Cumulative</
      );
    }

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
        series: { ...makeEmptySeries(), granularity: "30m" },
        rangeLabel: "Last 5 hours",
        quotaMode: false
      })
    );
    assert.match(emptyHtml, /aria-pressed="true"[^>]*>30m</);
    assert.match(emptyHtml, /No token activity in this window/);
    const emptyTracks = emptyHtml.match(/class="activity-bar-track(?:\s|")/g) ?? [];
    assert.equal(emptyTracks.length, 7);
    assert.equal(/\p{Extended_Pictographic}/u.test(emptyHtml), false);
  } finally {
    cleanup();
  }
});

function makeHomeFixtureDashboard(
  overrides: Partial<DashboardData> = {}
): DashboardData {
  const baseTime = {
    activeMs: 1_200_000,
    modelMs: 800_000,
    toolWallMs: 400_000,
    toolSumMs: 600_000,
    parallelismFactor: 1.5,
    subagentMs: 200_000,
    userIdleMs: 100_000,
    wallClockMs: 1_300_000
  };
  const realProject: ProjectSummary = {
    projectPath: "/Users/dev/flight-recorder",
    projectName: "flight-recorder",
    chatCount: 4,
    subagentCount: 2,
    swarmCount: 1,
    firstActivityMs: 1_795_000_000_000,
    lastActivityMs: 1_795_000_500_000,
    models: ["gemini-4-neon-high", "claude-opus-4-6"],
    modelBreakdown: [],
    topSkills: ["cloudflare"],
    topPluginsSkills: ["cloudflare"],
    topTools: ["run_command"],
    mcpServers: [],
    slashCommands: [],
    tokens: {
      inputTokens: 100_000,
      cacheReadTokens: 400_000,
      outputTokens: 50_000,
      peakContextTokens: 180_000,
      cacheHitRatio: 0.8,
      hasTokenTelemetry: true,
      estimatedCostUsd: 12.4,
      cacheSavingsUsd: 4.5,
      unpricedModels: []
    },
    time: baseTime,
    contextHealth: {
      measuredChatCount: 4,
      avgPeakContextTokens: 140_000,
      maxPeakContextTokens: 180_000,
      avgPeakFillRatio: 0.35,
      under80PctCount: 4,
      under80PctRatio: 1,
      warning80PctChats: 0,
      critical95PctChats: 0,
      compactionEventCount: 0
    },
    errorCount: 0
  };
  const outsideBucket: ProjectSummary = {
    ...realProject,
    projectPath: "Conversations",
    projectName: "Conversations",
    chatCount: 2,
    subagentCount: 0,
    swarmCount: 0,
    tokens: {
      ...realProject.tokens,
      inputTokens: 20_000,
      cacheReadTokens: 80_000,
      outputTokens: 10_000,
      estimatedCostUsd: 2.1
    },
    contextHealth: {
      measuredChatCount: 2,
      avgPeakContextTokens: 420_000,
      maxPeakContextTokens: 490_000,
      avgPeakFillRatio: 0.84,
      under80PctCount: 1,
      under80PctRatio: 0.5,
      warning80PctChats: 1,
      critical95PctChats: 1,
      compactionEventCount: 1
    }
  };
  const plugins: PluginSkillMetric[] = [
    {
      id: "plugin:high-tokens",
      name: "gdrive",
      kind: "Plugin",
      calls: 18,
      errors: 1,
      totalDurationMs: 12_000,
      drivenActiveMs: 30_000,
      timeShare: 0.2,
      drivenCostUsd: 1.5,
      costShare: 0.1,
      instructionTokens: 10_000,
      executionTokens: 20_000,
      directTokens: 30_000,
      compoundedCacheTokens: 220_000,
      totalTokens: 250_000,
      tokenShare: 0.45,
      estimatedCostUsd: 1.5,
      warningCount: 2,
      warnings: ["Duplicate reads"],
      prescription: null,
      targetPaths: [],
      children: [],
      chatCount: 3,
      projectCount: 1
    },
    {
      id: "plugin:high-cost",
      name: "cloudflare",
      kind: "Plugin",
      calls: 9,
      errors: 0,
      totalDurationMs: 8_000,
      drivenActiveMs: 20_000,
      timeShare: 0.15,
      drivenCostUsd: 9.8,
      costShare: 0.65,
      instructionTokens: 5_000,
      executionTokens: 10_000,
      directTokens: 15_000,
      compoundedCacheTokens: 85_000,
      totalTokens: 100_000,
      tokenShare: 0.18,
      estimatedCostUsd: 9.8,
      warningCount: 0,
      warnings: [],
      prescription: null,
      targetPaths: [],
      children: [],
      chatCount: 2,
      projectCount: 1
    }
  ];
  const recentChats: ConversationSummary[] = [
    {
      conversationId: "chat-run-1",
      title: "Active dashboard build",
      surface: "antigravity",
      projectPath: "/Users/dev/flight-recorder",
      projectName: "flight-recorder",
      projectSource: "hook",
      parentConversationId: null,
      subagentRole: null,
      subagentType: null,
      startedAtMs: 1_795_000_000_000,
      endedAtMs: 1_795_000_500_000,
      terminationReason: null,
      models: ["gemini-4-neon-high"],
      modelBreakdown: [],
      slashCommands: [],
      turnCount: 4,
      stepCount: 10,
      toolCallCount: 6,
      errorCount: 0,
      skillsUsed: ["cloudflare"],
      topPluginsSkills: ["cloudflare"],
      tokens: {
        ...realProject.tokens,
        peakFillRatio: 0.42
      },
      time: baseTime,
      hasLiveHooks: true,
      runStatus: "running"
    },
    {
      conversationId: "chat-kill-2",
      title: "Aborted migration",
      surface: "cli",
      projectPath: "Conversations",
      projectName: "Conversations",
      projectSource: "standalone",
      parentConversationId: null,
      subagentRole: null,
      subagentType: null,
      startedAtMs: 1_795_000_000_000,
      endedAtMs: 1_795_000_100_000,
      terminationReason: "ABORTED",
      models: ["claude-opus-4-6"],
      modelBreakdown: [],
      slashCommands: [],
      turnCount: 2,
      stepCount: 3,
      toolCallCount: 2,
      errorCount: 1,
      skillsUsed: [],
      topPluginsSkills: [],
      tokens: {
        ...outsideBucket.tokens,
        peakFillRatio: 0.96
      },
      time: { ...baseTime, activeMs: 180_000 },
      hasLiveHooks: false,
      runStatus: "killed"
    }
  ];

  return {
    generatedAtMs: 1_795_000_500_000,
    timeRange: {
      preset: "30d",
      sinceMs: 1_792_408_500_000,
      untilMs: 1_795_000_500_000,
      firstActivityMs: 1_795_000_000_000,
      lastActivityMs: 1_795_000_500_000
    },
    periodComparison: null,
    activitySeries: makeSampleSeries(),
    totals: {
      projectCount: 1,
      chatCount: 6,
      subagentCount: 2,
      swarmCount: 1,
      tokens: {
        inputTokens: 120_000,
        cacheReadTokens: 480_000,
        outputTokens: 60_000,
        peakContextTokens: 490_000,
        cacheHitRatio: 0.8,
        hasTokenTelemetry: true,
        estimatedCostUsd: 14.5,
        cacheSavingsUsd: 5.2,
        unpricedModels: ["custom-lab-model"]
      },
      time: baseTime,
      contextHealth: {
        measuredChatCount: 6,
        avgPeakContextTokens: 210_000,
        maxPeakContextTokens: 490_000,
        avgPeakFillRatio: 0.51,
        under80PctCount: 5,
        under80PctRatio: 5 / 6,
        warning80PctChats: 1,
        critical95PctChats: 1,
        compactionEventCount: 1
      },
      errorCount: 1,
      modelBreakdown: [
        {
          model: "gemini-4-neon-high",
          steps: 10,
          stepShare: 0.65,
          inputTokens: 80_000,
          cacheReadTokens: 360_000,
          outputTokens: 40_000,
          totalTokens: 480_000,
          tokenShare: 480_000 / 660_000,
          cacheHitRatio: 360_000 / 440_000,
          modelDurationMs: 500_000,
          timeShare: 0.62,
          estimatedCostUsd: 14.5,
          chatCount: 4
        },
        {
          model: "custom-lab-model",
          steps: 4,
          stepShare: 0.35,
          inputTokens: 40_000,
          cacheReadTokens: 120_000,
          outputTokens: 20_000,
          totalTokens: 180_000,
          tokenShare: 180_000 / 660_000,
          cacheHitRatio: 120_000 / 160_000,
          modelDurationMs: 300_000,
          timeShare: 0.38,
          estimatedCostUsd: null,
          chatCount: 2
        }
      ]
    },
    projects: [realProject, outsideBucket],
    pluginSkillMetrics: plugins,
    recentChats,
    pricingRules: [],
    billingPlan: "enterprise",
    unpricedModels: ["custom-lab-model"],
    ...overrides
  };
}

test("HomeOverview SSR respects enterprise, google_ai, and payg billing parity, empty windows, legacy telemetry, and Outside visibility", async () => {
  const { mod, cleanup } = await bundleUiModule(
    ['export { HomeOverview } from "./src/ui/components/HomeOverview.tsx";'],
    "fr-home-overview-"
  );
  try {
    const React = (await import("react")).default;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const HomeOverview = mod.HomeOverview as React.ComponentType<
      Record<string, unknown>
    >;
    const noop = () => {};

    // 1. Enterprise plan (quota mode): zero "$", zero "Unpriced", sorts plugins by tokens (gdrive before cloudflare)
    const entHtml = renderToStaticMarkup(
      React.createElement(HomeOverview, {
        dashboard: makeHomeFixtureDashboard({ billingPlan: "enterprise" }),
        billingPlan: "enterprise",
        timeRange: "30d",
        rangeLabel: "Last 30 days",
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenTab: noop,
        onSelectTimeRange: noop,
        onOpenSettings: noop
      })
    );
    assert.match(entHtml, /Token activity/);
    assert.match(entHtml, /Activity insights/);
    assert.match(entHtml, /Models used/);
    assert.match(entHtml, /Top plugins &amp; skills/);
    assert.match(entHtml, /Leaderboard/);
    assert.match(entHtml, /Filter &amp; sort/);
    assert.match(entHtml, /Projects \(1\)/);
    assert.match(entHtml, /Recent chats \(2\)/);
    assert.match(entHtml, /Outside \(2\)/);
    assert.match(entHtml, /health-ring-success/);
    assert.match(entHtml, /flight-recorder/);
    assert.doesNotMatch(entHtml, /\$/);
    assert.doesNotMatch(entHtml, /Unpriced/i);
    assert.equal(/\p{Extended_Pictographic}/u.test(entHtml), false);
    assert.ok(
      entHtml.indexOf("gdrive") < entHtml.indexOf("cloudflare"),
      "Quota plans should rank higher-token plugin (gdrive) before higher-cost plugin (cloudflare)"
    );

    // 2. Google AI plan: also strictly zero "$" and zero "Unpriced"
    const gaiHtml = renderToStaticMarkup(
      React.createElement(HomeOverview, {
        dashboard: makeHomeFixtureDashboard({ billingPlan: "google_ai" }),
        billingPlan: "google_ai",
        timeRange: "30d",
        rangeLabel: "Last 30 days",
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenTab: noop,
        onSelectTimeRange: noop,
        onOpenSettings: noop
      })
    );
    assert.doesNotMatch(gaiHtml, /\$/);
    assert.doesNotMatch(gaiHtml, /Unpriced/i);
    assert.equal(/\p{Extended_Pictographic}/u.test(gaiHtml), false);

    // 3. PAYG plan: shows USD spend, ranks cloudflare ($9.80) before gdrive ($1.50), shows Unpriced trigger
    const paygHtml = renderToStaticMarkup(
      React.createElement(HomeOverview, {
        dashboard: makeHomeFixtureDashboard({ billingPlan: "payg" }),
        billingPlan: "payg",
        timeRange: "30d",
        rangeLabel: "Last 30 days",
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenTab: noop,
        onSelectTimeRange: noop,
        onOpenSettings: noop
      })
    );
    assert.match(paygHtml, /\$14\.50/);
    assert.match(paygHtml, /\$12\.40/);
    assert.match(paygHtml, /Unpriced/);
    assert.ok(
      paygHtml.indexOf("cloudflare") < paygHtml.indexOf("gdrive"),
      "PAYG plan should rank higher-cost plugin (cloudflare) before lower-cost plugin (gdrive)"
    );
    assert.equal(/\p{Extended_Pictographic}/u.test(paygHtml), false);

    // 4. Empty 5h window renders "Show all time" recovery CTA
    const emptyDash = makeHomeFixtureDashboard({
      projects: [],
      recentChats: [],
      pluginSkillMetrics: [],
      activitySeries: makeEmptySeries(),
      totals: {
        ...makeHomeFixtureDashboard().totals,
        projectCount: 0,
        chatCount: 0,
        subagentCount: 0,
        swarmCount: 0,
        modelBreakdown: [],
        contextHealth: {
          measuredChatCount: 0,
          avgPeakContextTokens: 0,
          maxPeakContextTokens: 0,
          avgPeakFillRatio: 0,
          under80PctCount: 0,
          under80PctRatio: 0,
          warning80PctChats: 0,
          critical95PctChats: 0,
          compactionEventCount: 0
        }
      }
    });
    const empty5hHtml = renderToStaticMarkup(
      React.createElement(HomeOverview, {
        dashboard: emptyDash,
        billingPlan: "enterprise",
        timeRange: "5h",
        rangeLabel: "Last 5 hours",
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenTab: noop,
        onSelectTimeRange: noop,
        onOpenSettings: noop
      })
    );
    assert.match(empty5hHtml, /Show all time/);
    assert.doesNotMatch(empty5hHtml, /Outside \(/);

    // 5. Missing activitySeries + legacy zero-token chats + no Outside bucket when only real repos exist
    const realOnlyDash = makeHomeFixtureDashboard({
      activitySeries: undefined,
      projects: [
        {
          ...makeHomeFixtureDashboard().projects[0],
          tokens: {
            ...makeHomeFixtureDashboard().projects[0].tokens,
            inputTokens: 0,
            cacheReadTokens: 0,
            outputTokens: 0,
            hasTokenTelemetry: false,
            estimatedCostUsd: null
          }
        }
      ]
    });
    const legacyHtml = renderToStaticMarkup(
      React.createElement(HomeOverview, {
        dashboard: realOnlyDash,
        billingPlan: "google_ai",
        timeRange: "all",
        rangeLabel: "All time",
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenTab: noop,
        onOpenSettings: noop
      })
    );
    assert.doesNotMatch(legacyHtml, /activity-ribbon/);
    assert.doesNotMatch(legacyHtml, /Outside \(/);
    assert.doesNotMatch(legacyHtml, /NaN/);

    // 6. Recent chats list mode shows Running & Killed badges (never Idle)
    const chatsHtml = renderToStaticMarkup(
      React.createElement(HomeOverview, {
        dashboard: makeHomeFixtureDashboard(),
        billingPlan: "enterprise",
        timeRange: "30d",
        rangeLabel: "Last 30 days",
        initialListMode: "chats",
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenTab: noop,
        onOpenSettings: noop
      })
    );
    assert.match(chatsHtml, /status-pill-running/);
    assert.match(chatsHtml, /status-pill-killed/);
    assert.match(chatsHtml, /health-ring-danger/);
    assert.doesNotMatch(chatsHtml, />Idle</);
  } finally {
    cleanup();
  }
});

test("styles.css defines glance-first home strip, ribbon, overview split, health rings, and container-responsive side-pane rules", () => {
  const repoRoot = path.resolve(import.meta.dirname, "../..");
  const css = fs.readFileSync(path.join(repoRoot, "src/ui/styles.css"), "utf8");

  assert.match(css, /\.app-shell\s*\{[^}]*container-type:\s*inline-size/s);
  assert.match(css, /\.app-shell\s*\{[^}]*container-name:\s*app/s);
  assert.match(css, /\.home-stat-strip\s*\{/);
  assert.match(css, /\.activity-ribbon\s*\{/);
  assert.match(css, /\.activity-bar-stack\s*\{/);
  assert.match(css, /\.activity-bar-segment\s*\{/);
  assert.match(css, /\.activity-host-legend\s*\{/);
  assert.match(css, /\.activity-single-host-tag\s*\{/);
  assert.match(css, /\.host-pattern-hatch-up\s*\{/);
  assert.match(css, /\.host-pattern-hatch-down\s*\{/);
  assert.match(css, /\.host-pattern-dots\s*\{/);
  assert.match(css, /\.host-pattern-strata\s*\{/);
  assert.match(css, /\.home-overview-split\s*\{/);
  assert.match(css, /\.home-glance-card\s*\{/);
  assert.match(css, /\.health-ring-success\s*\{/);
  assert.match(css, /\.health-ring-warning\s*\{/);
  assert.match(css, /\.health-ring-danger\s*\{/);
  assert.match(css, /\.health-ring-neutral\s*\{/);
  assert.match(css, /@container\s+app\s*\(max-width:\s*640px\)/);
  assert.match(css, /@media\s*\(max-width:\s*640px\)/);
  assert.match(css, /\.overview-plugin-row\s*\{[^}]*width:\s*calc\(100%\s*\+\s*12px\)/s);
  assert.match(css, /\.activity-axis-tick:last-child\s*\{[^}]*justify-content:\s*flex-end/s);
});

test("review fixes: SettingsModal focusModel pre-adds rule, resolveOverviewListMode avoids stale empty selection, and zero-token models are omitted from bar", async () => {
  const { mod, cleanup } = await bundleUiModule(
    [
      'export { HomeOverview, resolveOverviewListMode } from "./src/ui/components/HomeOverview.tsx";',
      'export { SettingsModal } from "./src/ui/components/SettingsModal.tsx";'
    ],
    "fr-review-fixes-"
  );
  try {
    const React = (await import("react")).default;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const HomeOverview = mod.HomeOverview as React.ComponentType<
      Record<string, unknown>
    >;
    const resolveOverviewListMode = mod.resolveOverviewListMode as (args: {
      manualSelection: { range: string; mode: "projects" | "chats" | "outside" } | null;
      timeRange: string;
      initialListMode?: "projects" | "chats" | "outside";
      realProjectCount: number;
      recentChatCount: number;
      outsideBucketCount: number;
    }) => "projects" | "chats" | "outside";
    const SettingsModal = mod.SettingsModal as React.ComponentType<
      Record<string, unknown>
    >;
    const noop = () => {};

    // 1. SettingsModal with focusModel pre-adds custom-lab-model immediately on render
    const modalHtml = renderToStaticMarkup(
      React.createElement(SettingsModal, {
        rules: [],
        billingPlan: "payg",
        unpricedModels: ["custom-lab-model"],
        focusModel: "custom-lab-model",
        saving: false,
        onClose: noop,
        onSave: async () => {}
      })
    );
    assert.match(modalHtml, /value="custom-lab-model"/);

    // 2. resolveOverviewListMode resets when timeRange changes and prefers populated lists
    assert.equal(
      resolveOverviewListMode({
        manualSelection: { range: "30d", mode: "projects" },
        timeRange: "5h",
        realProjectCount: 0,
        recentChatCount: 3,
        outsideBucketCount: 1
      }),
      "chats"
    );
    assert.equal(
      resolveOverviewListMode({
        manualSelection: { range: "5h", mode: "projects" },
        timeRange: "5h",
        realProjectCount: 0,
        recentChatCount: 3,
        outsideBucketCount: 1
      }),
      "projects"
    );
    assert.equal(
      resolveOverviewListMode({
        manualSelection: { range: "5h", mode: "outside" },
        timeRange: "5h",
        realProjectCount: 2,
        recentChatCount: 3,
        outsideBucketCount: 0
      }),
      "projects"
    );

    // 3. HomeOverview omits 0-token models from .overview-model-seg when token-bearing models exist
    //    and hides "Cache savings" label when 0 sessions exist in range.
    const baseDash = makeHomeFixtureDashboard({ billingPlan: "payg" });
    const zeroTokenModelDash = {
      ...baseDash,
      totals: {
        ...baseDash.totals,
        modelBreakdown: [
          ...baseDash.totals.modelBreakdown,
          {
            model: "zero-token-model",
            steps: 1,
            stepShare: 0.05,
            inputTokens: 0,
            cacheReadTokens: 0,
            outputTokens: 0,
            totalTokens: 0,
            tokenShare: 0,
            cacheHitRatio: 0,
            modelDurationMs: 100,
            timeShare: 0.01,
            estimatedCostUsd: null,
            chatCount: 1
          }
        ]
      }
    };
    const segHtml = renderToStaticMarkup(
      React.createElement(HomeOverview, {
        dashboard: zeroTokenModelDash,
        billingPlan: "payg",
        timeRange: "30d",
        rangeLabel: "Last 30 days",
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenTab: noop,
        onOpenSettings: noop
      })
    );
    const segMatches = segHtml.match(/class="overview-model-seg"/g) ?? [];
    assert.equal(segMatches.length, 2);

    const emptyPaygHtml = renderToStaticMarkup(
      React.createElement(HomeOverview, {
        dashboard: {
          ...baseDash,
          projects: [],
          recentChats: [],
          totals: {
            ...baseDash.totals,
            chatCount: 0,
            subagentCount: 0,
            tokens: {
              ...baseDash.totals.tokens,
              hasTokenTelemetry: false,
              cacheSavingsUsd: 5.2
            }
          }
        },
        billingPlan: "payg",
        timeRange: "5h",
        rangeLabel: "Last 5 hours",
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenTab: noop,
        onOpenSettings: noop
      })
    );
    assert.doesNotMatch(emptyPaygHtml, />Cache savings</);
  } finally {
    cleanup();
  }
});

test("KPI labels, delta pills, units, sub-labels, and Activity insights all expose KpiPopover mouseovers", async () => {
  const repoRoot = path.resolve(import.meta.dirname, "../..");
  const css = fs.readFileSync(path.join(repoRoot, "src/ui/styles.css"), "utf8");
  assert.match(css, /\.kpi-help-btn\.kpi-help-label-btn\s*\{[^}]*margin:\s*-4px 0[^}]*white-space:\s*nowrap/s);
  assert.match(
    css,
    /\.kpi-sub-tip,\s*\.kpi-unit-tip\s*\{[^}]*margin:\s*0;[^}]*border:\s*1px solid var\(--bdr-secondary\);[^}]*background:\s*var\(--bg-tertiary\);[^}]*font-size:\s*11px;[^}]*color:\s*var\(--txt-secondary\);/s
  );
  const sharedTipRule = css.match(/\.kpi-sub-tip,\s*\.kpi-unit-tip\s*\{([^}]*)\}/s)?.[1] ?? "";
  assert.doesNotMatch(sharedTipRule, /font-size:\s*inherit/);
  assert.doesNotMatch(sharedTipRule, /color:\s*inherit/);
  assert.match(
    css,
    /\.kpi-sub-tip\s*\{[^}]*min-block-size:\s*24px;[^}]*padding:\s*1px 7px;/s
  );
  assert.match(
    css,
    /\.kpi-unit-tip\s*\{[^}]*padding:\s*1px 5px;[^}]*white-space:\s*nowrap;/s
  );
  assert.match(css, /\.kpi-info-facts\s*\{/);
  assert.match(css, /\.badge\.kpi-delta-pill\s*\{/);
  assert.match(css, /\.insight-rows:has\(\[interestfor\]/);
  const baseBadgeIdx = css.indexOf(".badge {");
  const deltaPillIdx = css.indexOf(".badge.kpi-delta-pill {");
  assert.ok(baseBadgeIdx > -1 && deltaPillIdx > baseBadgeIdx);

  const { mod, cleanup } = await bundleUiModule(
    [
      'export { AllProjectsView, ProjectDetailView } from "./src/ui/components/ProjectOverview.tsx";',
      'export { ChatDetailView } from "./src/ui/components/ChatDetail.tsx";',
      'export { HomeOverview } from "./src/ui/components/HomeOverview.tsx";',
      'export { classifyToolErrorStatus } from "./src/ui/format.ts";'
    ],
    "fr-kpi-popovers-"
  );
  try {
    const React = (await import("react")).default;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const AllProjectsView = mod.AllProjectsView as React.ComponentType<
      Record<string, unknown>
    >;
    const ProjectDetailView = mod.ProjectDetailView as React.ComponentType<
      Record<string, unknown>
    >;
    const ChatDetailView = mod.ChatDetailView as React.ComponentType<
      Record<string, unknown>
    >;
    const HomeOverview = mod.HomeOverview as React.ComponentType<
      Record<string, unknown>
    >;
    const noop = () => {};
    const noopAsync = async () => {};

    const periodComparison = {
      label: "vs prior day",
      priorSinceMs: 1_794_900_000_000,
      priorUntilMs: 1_794_986_400_000,
      hasPriorActivity: true,
      priorChatCount: 6,
      priorSubagentCount: 1,
      priorTotalTokens: 1_500_000,
      priorFreshOutputTokens: 400_000,
      priorCacheHitRatio: 0.9,
      priorActiveMs: 2_400_000,
      priorEstimatedCostUsd: 24.0,
      priorAvgPeakContextTokens: 320_000,
      priorMeasuredChatCount: 4,
      chatsDeltaPct: 0,
      tokensDeltaPct: -0.56,
      freshOutputDeltaPct: -0.55,
      cacheHitDeltaPp: -10,
      activeMsDeltaPct: -0.5,
      costDeltaPct: -0.4,
      avgPeakContextDeltaPct: -0.12
    };

    const quotaDash = makeHomeFixtureDashboard({
      billingPlan: "google_ai",
      periodComparison
    });
    const quotaHomeHtml = renderToStaticMarkup(
      React.createElement(AllProjectsView, {
        dashboard: quotaDash,
        billingPlan: "google_ai",
        timeRange: "today",
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );

    // 1. All 5 home strip metric labels use kpi-help-label-btn triggers
    assert.equal(
      (quotaHomeHtml.match(/class="kpi-help-btn kpi-help-label-btn"/g) ?? []).length,
      5
    );
    // 2. All delta pills (tokens, cacheHit, freshOutput, active, avgPeakContext, chats) use KpiPopover button triggers
    assert.equal(
      (quotaHomeHtml.match(/class="badge badge-(?:success|warning|neutral) kpi-delta-pill"/g) ?? [])
        .length,
      6
    );
    assert.match(quotaHomeHtml, /Total Token Change/);
    assert.match(quotaHomeHtml, /Cache Hit Change \(pp\)/);
    assert.match(quotaHomeHtml, /Fresh \+ Output Change/);
    assert.match(quotaHomeHtml, /Active Time Change/);
    assert.match(quotaHomeHtml, /Avg Peak Context Change/);
    assert.match(quotaHomeHtml, /Chat Volume Change/);
    // 3. Unit ("avg peak") and sub-labels all have popover triggers
    assert.match(quotaHomeHtml, /class="kpi-unit kpi-unit-tip"[^>]*>avg peak</);
    assert.match(quotaHomeHtml, /Average Peak Context Size/);
    assert.match(quotaHomeHtml, /Uncached Input &amp; Output Breakdown/);
    assert.match(quotaHomeHtml, /Model vs\. Tool Execution Time/);
    assert.match(quotaHomeHtml, /Threshold &amp; Compaction Breakdown/);
    assert.match(quotaHomeHtml, /Projects, Subagents &amp; Swarms/);
    assert.equal(quotaHomeHtml.includes("aria-describedby"), false);
    assert.equal(/\p{Extended_Pictographic}/u.test(quotaHomeHtml), false);

    // 4. PAYG mode renders unpriced warning title and cache savings popover when all models are priced
    const paygDashBase = makeHomeFixtureDashboard({
      billingPlan: "payg",
      periodComparison
    });
    const paygUnpricedHtml = renderToStaticMarkup(
      React.createElement(AllProjectsView, {
        dashboard: paygDashBase,
        billingPlan: "payg",
        timeRange: "today",
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.match(
      paygUnpricedHtml,
      /title="Open Pricing settings to set rates for: custom-lab-model"/
    );
    assert.match(paygUnpricedHtml, /Estimated Cost Change/);

    const paygHomeHtml = renderToStaticMarkup(
      React.createElement(AllProjectsView, {
        dashboard: {
          ...paygDashBase,
          totals: {
            ...paygDashBase.totals,
            tokens: {
              ...paygDashBase.totals.tokens,
              unpricedModels: []
            }
          }
        },
        billingPlan: "payg",
        timeRange: "today",
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.match(paygHomeHtml, /Estimated Prompt Cache Savings/);
    assert.match(paygHomeHtml, /Estimated Cost Change/);

    // 5. HomeOverview Activity insights labels expose popovers
    const overviewHtml = renderToStaticMarkup(
      React.createElement(HomeOverview, {
        dashboard: quotaDash,
        billingPlan: "google_ai",
        timeRange: "today",
        rangeLabel: "Today",
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenTab: noop,
        onOpenSettings: noop
      })
    );
    assert.match(overviewHtml, /Context Ceiling Health/);
    assert.match(overviewHtml, /Context Threshold &amp; Compaction Counts/);
    assert.match(overviewHtml, /Longest Active Chat/);
    assert.match(overviewHtml, /Fresh Input &amp; Output Workload/);
    assert.match(overviewHtml, /Subagents &amp; Swarm Orchestration/);
    assert.equal(/\p{Extended_Pictographic}/u.test(overviewHtml), false);

    // 6. ProjectDetailView KPI cards expose label, unit, delta, and sub popovers
    const projSummary = quotaDash.projects[0];
    const projHtml = renderToStaticMarkup(
      React.createElement(ProjectDetailView, {
        detail: {
          summary: projSummary,
          chats: quotaDash.recentChats,
          skillToolMetrics: [],
          pluginSkillMetrics: [],
          filesTouched: [],
          diagnostics: [],
          timeRange: quotaDash.timeRange,
          periodComparison
        },
        billingPlan: "google_ai",
        timeRange: "today",
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.equal(
      (projHtml.match(/class="kpi-help-btn kpi-help-label-btn"/g) ?? []).length,
      5
    );
    assert.match(projHtml, /class="kpi-unit kpi-unit-tip"[^>]*>\(\+2 sub\)</);
    assert.match(projHtml, /Spawned Subagents &amp; Workers/);
    assert.match(projHtml, /badge badge-success kpi-status-pill"[^>]*aria-label="No tool errors — Clean \(Green\)/);
    assert.match(projHtml, /Swarm Coordinator Runs/);
    assert.match(projHtml, /Tool error color scale/);
    assert.match(projHtml, /Excluded Idle &amp; Breakdown/);
    assert.match(projHtml, /Peak Context Ceiling Summary/);
    assert.equal(projHtml.includes("aria-describedby"), false);
    assert.equal(/\p{Extended_Pictographic}/u.test(projHtml), false);

    // 6b. classifyToolErrorStatus and ProjectDetailView Watch (Yellow) / High (Red) tool-error pills
    const classifyToolErrorStatus = mod.classifyToolErrorStatus as (
      errorCount: number,
      totalToolCalls: number,
      sessionCount: number
    ) => {
      tone: "success" | "warning" | "danger";
      label: string;
      colorLabel: string;
      errorRatePct: number | null;
    };
    assert.equal(classifyToolErrorStatus(0, 100, 10).tone, "success");
    assert.equal(classifyToolErrorStatus(2, 100, 10).tone, "warning");
    assert.equal(classifyToolErrorStatus(2, 5, 1).tone, "warning");
    assert.equal(classifyToolErrorStatus(12, 100, 10).tone, "danger");
    assert.equal(classifyToolErrorStatus(357, 10_000, 58).tone, "danger");
    assert.equal(classifyToolErrorStatus(15, 0, 1).tone, "danger");
    assert.equal(classifyToolErrorStatus(15, 0, 1).errorRatePct, null);

    const watchProjHtml = renderToStaticMarkup(
      React.createElement(ProjectDetailView, {
        detail: {
          summary: { ...projSummary, errorCount: 3, swarmCount: 0 },
          chats: quotaDash.recentChats.map((c) => ({ ...c, toolCallCount: 50 })),
          skillToolMetrics: [],
          pluginSkillMetrics: [],
          filesTouched: [],
          diagnostics: [],
          timeRange: quotaDash.timeRange,
          periodComparison
        },
        billingPlan: "google_ai",
        timeRange: "7d",
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.match(
      watchProjHtml,
      /badge badge-warning kpi-status-pill"[^>]*aria-label="3 tool errors — Watch \(Yellow\)/
    );
    assert.match(watchProjHtml, /Color scale/);

    const dangerProjHtml = renderToStaticMarkup(
      React.createElement(ProjectDetailView, {
        detail: {
          summary: {
            ...projSummary,
            chatCount: 31,
            subagentCount: 27,
            errorCount: 357,
            swarmCount: 0
          },
          chats: quotaDash.recentChats.map((c) => ({ ...c, toolCallCount: 5_000 })),
          skillToolMetrics: [],
          pluginSkillMetrics: [],
          filesTouched: [],
          diagnostics: [],
          timeRange: quotaDash.timeRange,
          periodComparison
        },
        billingPlan: "google_ai",
        timeRange: "7d",
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.match(
      dangerProjHtml,
      /badge badge-danger kpi-status-pill"[^>]*aria-label="357 tool errors — High \(Red\)/
    );
    assert.equal(dangerProjHtml.includes("aria-describedby"), false);
    assert.equal(/\p{Extended_Pictographic}/u.test(dangerProjHtml), false);

    // 6c. App.tsx defaults initial timeRange to "7d" so period trends show on open
    const appSrc = fs.readFileSync(path.join(repoRoot, "src/ui/App.tsx"), "utf8");
    assert.match(appSrc, /useState<TimeRangePreset>\("7d"\)/);
    assert.match(appSrc, /useRef<TimeRangePreset>\("7d"\)/);

    // 7. ChatDetailView KPI cards expose label and sub popovers
    const chatHtml = renderToStaticMarkup(
      React.createElement(ChatDetailView, {
        detail: {
          summary: quotaDash.recentChats[0],
          subagents: [],
          turns: [],
          plannerSteps: [],
          modelSwitches: [],
          toolCalls: [],
          skillToolMetrics: [],
          pluginSkillMetrics: [],
          filesTouched: [],
          diagnostics: []
        },
        billingPlan: "google_ai",
        knownProjects: [],
        canSendMessage: false,
        onAssignProject: noopAsync,
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.equal(
      (chatHtml.match(/class="kpi-help-btn kpi-help-label-btn"/g) ?? []).length,
      4
    );
    assert.match(chatHtml, /Model vs\. Tool Execution Time/);
    assert.match(chatHtml, /User Wait &amp; Idle Time/);
    assert.match(chatHtml, /Peak Single-Step Context/);
    assert.match(chatHtml, /Uncached Input &amp; Output Breakdown/);
    assert.equal(chatHtml.includes("aria-describedby"), false);
    assert.equal(/\p{Extended_Pictographic}/u.test(chatHtml), false);
  } finally {
    cleanup();
  }
});

test("HomeOverview and PluginSkillLeaderboard render Built-in, Project, and Global indicators cleanly", async () => {
  const repoRoot = path.resolve(import.meta.dirname, "../..");
  const css = fs.readFileSync(path.join(repoRoot, "src/ui/styles.css"), "utf8");
  assert.match(css, /\.overview-flag-neutral\s*\{/);
  assert.match(css, /\.overview-flag-info\s*\{/);

  const { mod, cleanup } = await bundleUiModule(
    [
      'export { HomeOverview } from "./src/ui/components/HomeOverview.tsx";',
      'export { PluginSkillLeaderboard } from "./src/ui/components/PluginSkillLeaderboard.tsx";'
    ],
    "fr-plugin-origin-ui-"
  );
  try {
    const React = (await import("react")).default;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const HomeOverview = mod.HomeOverview as React.ComponentType<
      Record<string, unknown>
    >;
    const PluginSkillLeaderboard = mod.PluginSkillLeaderboard as React.ComponentType<
      Record<string, unknown>
    >;
    const noop = () => {};

    const baseDash = makeHomeFixtureDashboard({ billingPlan: "google_ai" });
    const metrics: PluginSkillMetric[] = [
      {
        ...baseDash.pluginSkillMetrics[0],
        id: "plugin:superpowers",
        name: "Superpowers",
        kind: "Plugin",
        origin: "external",
        scope: "global"
      },
      {
        ...baseDash.pluginSkillMetrics[1],
        id: "skill:plugin",
        name: "plugin",
        kind: "Skill",
        origin: "builtin",
        scope: "builtin"
      },
      {
        ...baseDash.pluginSkillMetrics[1],
        id: "skill:repo-helper",
        name: "repo-helper",
        kind: "Skill",
        origin: "external",
        scope: "project"
      },
      {
        ...baseDash.pluginSkillMetrics[1],
        id: "skill:shared-guide",
        name: "shared-guide",
        kind: "Skill",
        origin: "external",
        scope: "mixed"
      }
    ];

    const overviewHtml = renderToStaticMarkup(
      React.createElement(HomeOverview, {
        dashboard: { ...baseDash, pluginSkillMetrics: metrics },
        billingPlan: "google_ai",
        timeRange: "7d",
        rangeLabel: "Last 7 days",
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenTab: noop,
        onOpenSettings: noop
      })
    );
    assert.match(overviewHtml, /overview-flag overview-flag-neutral[^>]*>Built-in</);
    assert.match(overviewHtml, /overview-flag overview-flag-info[^>]*>Project</);
    assert.match(overviewHtml, /overview-flag overview-flag-info[^>]*>Project \+ Global</);
    assert.match(overviewHtml, /Superpowers \(External · Global\)/);
    assert.doesNotMatch(overviewHtml, /overview-flag[^>]*>Global</);
    assert.equal(/\p{Extended_Pictographic}/u.test(overviewHtml), false);

    const leaderboardHtml = renderToStaticMarkup(
      React.createElement(PluginSkillLeaderboard, {
        metrics,
        billingPlan: "google_ai",
        showProjectsColumn: true
      })
    );
    assert.match(leaderboardHtml, /class="badge badge-neutral"[^>]*>Built-in</);
    assert.match(leaderboardHtml, /class="badge badge-info"[^>]*>Project</);
    assert.match(leaderboardHtml, /class="badge badge-info"[^>]*>Project \+ Global</);
    assert.match(leaderboardHtml, /Plugin · Global · 18 calls/);
    assert.match(leaderboardHtml, /Skill · Built-in · 9 calls/);
    assert.match(leaderboardHtml, /Skill · Project · 9 calls/);
    assert.match(leaderboardHtml, /Skill · Project \+ Global · 9 calls/);
    assert.doesNotMatch(leaderboardHtml, /class="badge[^"]*"[^>]*>Global</);
    assert.equal(leaderboardHtml.includes("aria-describedby"), false);
    assert.equal(/\p{Extended_Pictographic}/u.test(leaderboardHtml), false);
  } finally {
    cleanup();
  }
});

function makeMultiHostSeries(): ActivitySeries {
  const baseMs = new Date(2026, 11, 23, 0, 0, 0, 0).getTime();
  const dayMs = 24 * 60 * 60 * 1000;
  return {
    granularity: "day",
    peakBucketLabel: "Peak day",
    peakBucketTokens: 150_000,
    peakBucketDate: "Dec 23",
    longestChatActiveMs: 1_800_000,
    longestChatTitle: "Multi-host review",
    longestChatId: "chat-mh",
    activeDays: 2,
    hosts: [
      {
        hostId: "local",
        label: "Local",
        totalTokens: 100_000,
        freshOutputTokens: 25_000,
        chatCount: 2
      },
      {
        hostId: "san",
        label: "san",
        totalTokens: 80_000,
        freshOutputTokens: 20_000,
        chatCount: 1
      },
      {
        hostId: "element-os",
        label: "element-os",
        totalTokens: 0,
        freshOutputTokens: 0,
        chatCount: 0
      }
    ],
    buckets: [
      {
        startMs: baseMs,
        endMs: baseMs + dayMs,
        label: "Dec 23",
        axisLabel: "Dec 23",
        totalTokens: 150_000,
        freshOutputTokens: 35_000,
        inputTokens: 28_000,
        cacheReadTokens: 115_000,
        outputTokens: 7_000,
        chatCount: 2,
        byHost: {
          local: {
            hostId: "local",
            totalTokens: 90_000,
            freshOutputTokens: 21_000,
            inputTokens: 17_000,
            cacheReadTokens: 69_000,
            outputTokens: 4_000,
            chatCount: 1
          },
          san: {
            hostId: "san",
            totalTokens: 60_000,
            freshOutputTokens: 14_000,
            inputTokens: 11_000,
            cacheReadTokens: 46_000,
            outputTokens: 3_000,
            chatCount: 1
          }
        }
      },
      {
        startMs: baseMs + dayMs,
        endMs: baseMs + 2 * dayMs,
        label: "Dec 24",
        axisLabel: "Dec 24",
        totalTokens: 30_000,
        freshOutputTokens: 10_000,
        inputTokens: 8_000,
        cacheReadTokens: 20_000,
        outputTokens: 2_000,
        chatCount: 1,
        byHost: {
          local: {
            hostId: "local",
            totalTokens: 10_000,
            freshOutputTokens: 4_000,
            inputTokens: 3_000,
            cacheReadTokens: 6_000,
            outputTokens: 1_000,
            chatCount: 1
          },
          san: {
            hostId: "san",
            totalTokens: 20_000,
            freshOutputTokens: 6_000,
            inputTokens: 5_000,
            cacheReadTokens: 14_000,
            outputTokens: 1_000,
            chatCount: 1
          }
        }
      }
    ]
  };
}

test("host visual palette is order-independent, keeps local solid, patterns remotes, and never overlaps model colors", async () => {
  const { mod, cleanup } = await bundleUiModule(
    [
      'export { buildHostColorMap, buildHostVisualMap, getHostColor, getHostVisual, LOCAL_HOST_COLOR, LOCAL_HOST_VISUAL } from "./src/ui/hostColors.ts";',
      'export { MODEL_PALETTE, UNKNOWN_COLOR } from "./src/ui/modelColors.ts";'
    ],
    "fr-host-colors-"
  );
  try {
    const buildHostColorMap = mod.buildHostColorMap as (ids: string[]) => Map<string, string>;
    const buildHostVisualMap = mod.buildHostVisualMap as (
      ids: string[]
    ) => Map<string, { color: string; pattern: string }>;
    const getHostColor = mod.getHostColor as (id: string, m?: Map<string, string>) => string;
    const getHostVisual = mod.getHostVisual as (
      id: string,
      m?: Map<string, { color: string; pattern: string }>
    ) => { color: string; pattern: string };
    const LOCAL_HOST_COLOR = mod.LOCAL_HOST_COLOR as string;
    const LOCAL_HOST_VISUAL = mod.LOCAL_HOST_VISUAL as { color: string; pattern: string };
    const MODEL_PALETTE = mod.MODEL_PALETTE as readonly string[];
    const UNKNOWN_COLOR = mod.UNKNOWN_COLOR as string;

    const visA = buildHostVisualMap(["all", "local", "san", "element-os", "alpha"]);
    const visB = buildHostVisualMap(["san", "alpha", "local", "element-os"]);

    assert.equal(visA.has("all"), false);
    assert.deepEqual(visA.get("local"), LOCAL_HOST_VISUAL);
    assert.equal(LOCAL_HOST_COLOR, "var(--host-local)");
    assert.equal(LOCAL_HOST_VISUAL.pattern, "solid");

    for (const id of ["alpha", "element-os", "san"]) {
      assert.deepEqual(visA.get(id), visB.get(id));
      assert.notEqual(
        visA.get(id)?.pattern,
        "solid",
        `Remote host ${id} should receive a non-solid pattern`
      );
      assert.deepEqual(getHostVisual(id, visA), visA.get(id));
    }

    const mapA = buildHostColorMap(["local", "san", "element-os", "alpha"]);
    assert.equal(mapA.get("local"), "var(--host-local)");
    assert.equal(getHostColor("san", mapA), visA.get("san")?.color);
    const colorValues = Array.from(mapA.values());
    assert.equal(new Set(colorValues).size, colorValues.length, "Colors should be collision-free");

    // Verify CSS --host-* hex definitions in both light and dark themes never overlap MODEL_PALETTE or --chart-*
    const repoRoot = path.resolve(import.meta.dirname, "../..");
    const css = fs.readFileSync(path.join(repoRoot, "src/ui/styles.css"), "utf8");
    const hostHexMatches = Array.from(
      css.matchAll(/--host-(?:local|remote-\d+):\s*(#[0-9a-fA-F]{6})\b/g)
    ).map((m) => m[1].toLowerCase());
    assert.equal(
      hostHexMatches.length,
      18,
      "Expected 9 light + 9 dark --host-* hex definitions in styles.css"
    );

    const chartHexMatches = Array.from(
      css.matchAll(/--chart-[a-z-]+:\s*(#[0-9a-fA-F]{6})\b/g)
    ).map((m) => m[1].toLowerCase());
    const forbiddenModelHexes = new Set<string>([
      ...MODEL_PALETTE.map((c) => c.toLowerCase()),
      UNKNOWN_COLOR.toLowerCase(),
      ...chartHexMatches
    ]);

    for (const hex of hostHexMatches) {
      assert.equal(
        forbiddenModelHexes.has(hex),
        false,
        `Host palette color ${hex} overlaps with model/chart palette`
      );
    }
  } finally {
    cleanup();
  }
});

test("computeActivityRibbonBars and TokenActivityRibbon SSR support multi-host stacked bars, cumulative mode, legend, and persistent single-server colors & patterns", async () => {
  const { mod, cleanup } = await bundleUiModule(
    [
      'export { computeActivityRibbonBars, TokenActivityRibbon } from "./src/ui/components/TokenActivityRibbon.tsx";',
      'export { HomeOverview } from "./src/ui/components/HomeOverview.tsx";'
    ],
    "fr-multi-host-ribbon-"
  );
  try {
    const React = (await import("react")).default;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const computeActivityRibbonBars = mod.computeActivityRibbonBars as (
      series: ActivitySeries,
      mode: "daily" | "cumulative"
    ) => Array<{
      value: number;
      heightPct: number;
      readout: string;
      segments: Array<{
        hostId: string;
        label: string;
        color: string;
        pattern: string;
        value: number;
        sharePct: number;
      }>;
    }>;
    const TokenActivityRibbon = mod.TokenActivityRibbon as React.ComponentType<
      Record<string, unknown>
    >;
    const HomeOverview = mod.HomeOverview as React.ComponentType<
      Record<string, unknown>
    >;

    const series = makeMultiHostSeries();
    const daily = computeActivityRibbonBars(series, "daily");
    assert.equal(daily[0].segments.length, 2);
    assert.equal(daily[0].segments[0].hostId, "local");
    assert.equal(daily[0].segments[0].color, "var(--host-local)");
    assert.equal(daily[0].segments[0].pattern, "solid");
    assert.equal(daily[0].segments[0].sharePct, 60);
    // Sorted remotes in ["local", "san", "element-os"] -> "element-os" is slot 1, "san" is slot 2
    assert.equal(daily[0].segments[1].hostId, "san");
    assert.equal(daily[0].segments[1].color, "var(--host-remote-2)");
    assert.equal(daily[0].segments[1].pattern, "hatch-down");
    assert.equal(daily[0].segments[1].sharePct, 40);
    assert.match(daily[0].readout, /Local 90\.0k, san 60\.0k/);

    const cumulative = computeActivityRibbonBars(series, "cumulative");
    assert.equal(cumulative[1].value, 180_000);
    assert.equal(cumulative[1].segments[0].value, 100_000);
    assert.equal(cumulative[1].segments[1].value, 80_000);
    assert.match(cumulative[1].readout, /Local 100\.0k, san 80\.0k/);

    const multiHtml = renderToStaticMarkup(
      React.createElement(TokenActivityRibbon, {
        series,
        rangeLabel: "Last 7 days",
        quotaMode: true
      })
    );
    assert.match(multiHtml, /activity-bar-stack/);
    assert.match(multiHtml, /activity-bar-segment host-pattern-solid/);
    assert.match(multiHtml, /activity-bar-segment host-pattern-hatch-down/);
    assert.match(multiHtml, /activity-host-legend/);
    assert.doesNotMatch(multiHtml, /activity-single-host-tag/);
    assert.match(multiHtml, /data-host-id="local"/);
    assert.match(multiHtml, /data-host-id="san"/);
    assert.match(multiHtml, /element-os/);
    assert.match(multiHtml, /is-zero/);
    assert.equal(/\p{Extended_Pictographic}/u.test(multiHtml), false);

    // HomeOverview passes multi-host series through cleanly
    const availableHosts = [
      { hostId: "all", label: "All Hosts", chatCount: 6 },
      { hostId: "local", label: "Local", chatCount: 3 },
      { hostId: "san", label: "san", chatCount: 2 },
      { hostId: "element-os", label: "element-os", chatCount: 1 }
    ];
    const overviewMultiHtml = renderToStaticMarkup(
      React.createElement(HomeOverview, {
        dashboard: makeHomeFixtureDashboard({
          activitySeries: series,
          hostFilter: "all",
          availableHosts
        }),
        billingPlan: "google_ai",
        timeRange: "7d",
        rangeLabel: "Last 7 days",
        onSelectProject: () => {},
        onSelectChat: () => {},
        onOpenTab: () => {},
        onOpenSettings: () => {}
      })
    );
    assert.match(overviewMultiHtml, /activity-host-legend/);
    assert.doesNotMatch(overviewMultiHtml, /activity-single-host-tag/);
    assert.equal(/\p{Extended_Pictographic}/u.test(overviewMultiHtml), false);

    // Single-server view for "san" keeps san's exact color (--host-remote-2) and pattern (hatch-down)
    // instead of resetting to local/purple, and displays the single-host swatch tag!
    const overviewSanHtml = renderToStaticMarkup(
      React.createElement(HomeOverview, {
        dashboard: makeHomeFixtureDashboard({
          activitySeries: makeSampleSeries(),
          hostFilter: "san",
          availableHosts
        }),
        billingPlan: "google_ai",
        timeRange: "7d",
        rangeLabel: "Last 7 days",
        onSelectProject: () => {},
        onSelectChat: () => {},
        onOpenTab: () => {},
        onOpenSettings: () => {}
      })
    );
    assert.doesNotMatch(overviewSanHtml, /activity-bar-stack/);
    assert.doesNotMatch(overviewSanHtml, /activity-host-legend/);
    assert.match(overviewSanHtml, /activity-single-host-tag[^>]*data-host-id="san"/);
    assert.match(
      overviewSanHtml,
      /class="activity-bar-fill host-pattern-hatch-down"[^>]*background-color:var\(--host-remote-2\)/
    );
    assert.doesNotMatch(overviewSanHtml, /var\(--chart-output\)/);
    assert.equal(/\p{Extended_Pictographic}/u.test(overviewSanHtml), false);

    // Single-server view for "element-os" keeps element-os's exact color (--host-remote-1) and pattern (hatch-up)
    const overviewElHtml = renderToStaticMarkup(
      React.createElement(HomeOverview, {
        dashboard: makeHomeFixtureDashboard({
          activitySeries: makeSampleSeries(),
          hostFilter: "element-os",
          availableHosts
        }),
        billingPlan: "google_ai",
        timeRange: "7d",
        rangeLabel: "Last 7 days",
        onSelectProject: () => {},
        onSelectChat: () => {},
        onOpenTab: () => {},
        onOpenSettings: () => {}
      })
    );
    assert.match(overviewElHtml, /activity-single-host-tag[^>]*data-host-id="element-os"/);
    assert.match(
      overviewElHtml,
      /class="activity-bar-fill host-pattern-hatch-up"[^>]*background-color:var\(--host-remote-1\)/
    );

    // Single-server view for "local" (when remotes exist) keeps local's solid --host-local style
    const overviewLocalHtml = renderToStaticMarkup(
      React.createElement(HomeOverview, {
        dashboard: makeHomeFixtureDashboard({
          activitySeries: makeSampleSeries(),
          hostFilter: "local",
          availableHosts
        }),
        billingPlan: "google_ai",
        timeRange: "7d",
        rangeLabel: "Last 7 days",
        onSelectProject: () => {},
        onSelectChat: () => {},
        onOpenTab: () => {},
        onOpenSettings: () => {}
      })
    );
    assert.match(overviewLocalHtml, /activity-single-host-tag[^>]*data-host-id="local"/);
    assert.match(
      overviewLocalHtml,
      /class="activity-bar-fill host-pattern-solid"[^>]*background-color:var\(--host-local\)/
    );

    // Standalone single-machine setup (no remotes configured) uses solid --host-local with NO redundant single-host tag
    const singleHtml = renderToStaticMarkup(
      React.createElement(TokenActivityRibbon, {
        series: makeSampleSeries(),
        rangeLabel: "Last 7 days",
        quotaMode: true
      })
    );
    assert.doesNotMatch(singleHtml, /activity-bar-stack/);
    assert.doesNotMatch(singleHtml, /activity-host-legend/);
    assert.doesNotMatch(singleHtml, /activity-single-host-tag/);
    assert.match(
      singleHtml,
      /class="activity-bar-fill host-pattern-solid"[^>]*background-color:var\(--host-local\)/
    );
  } finally {
    cleanup();
  }
});

test("TimelineWaterfall, TokenBreakdownChart, ChatDetailView, and PluginSkillLeaderboard render BadgeInfoTip popovers without nested buttons", async () => {
  const { mod, cleanup } = await bundleUiModule(
    [
      'export { TimelineWaterfall } from "./src/ui/components/TimelineWaterfall.tsx";',
      'export { TokenBreakdownChart } from "./src/ui/components/TokenBreakdownChart.tsx";',
      'export { ChatDetailView } from "./src/ui/components/ChatDetail.tsx";',
      'export { PluginSkillLeaderboard } from "./src/ui/components/PluginSkillLeaderboard.tsx";'
    ],
    "fr-badge-info-tips-"
  );
  try {
    const React = (await import("react")).default;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const TimelineWaterfall = mod.TimelineWaterfall as React.ComponentType<
      Record<string, unknown>
    >;
    const TokenBreakdownChart = mod.TokenBreakdownChart as React.ComponentType<
      Record<string, unknown>
    >;
    const ChatDetailView = mod.ChatDetailView as React.ComponentType<
      Record<string, unknown>
    >;
    const PluginSkillLeaderboard = mod.PluginSkillLeaderboard as React.ComponentType<
      Record<string, unknown>
    >;

    const wfHtml = renderToStaticMarkup(
      React.createElement(TimelineWaterfall, {
        highlightStepIndex: 3,
        turns: [
          {
            turnIndex: 0,
            promptPreview: "Search codebase in parallel",
            slashCommand: null,
            startedAtMs: 1000,
            endedAtMs: 5000,
            activeMs: 4000,
            modelMs: 3000,
            toolWallMs: 1000,
            userIdleBeforeMs: 0,
            inputTokens: 2200,
            cacheReadTokens: 45000,
            outputTokens: 300,
            cacheHitRatio: 0.95
          }
        ],
        plannerSteps: [
          {
            stepIndex: 1,
            turnIndex: 0,
            model: "gemini-4-carbon",
            startedAtMs: 1000,
            completedAtMs: 3000,
            modelDurationMs: 2000,
            inputTokens: 2200,
            cacheReadTokens: 45000,
            outputTokens: 300,
            totalContextTokens: 47200,
            cacheHitRatio: 0.95,
            isCacheMiss: true,
            cacheMissCause: "Idle pause >5m",
            attributedSummary: "Parallel lookup"
          },
          {
            stepIndex: 4,
            turnIndex: 0,
            model: "gemini-4-carbon",
            startedAtMs: 4000,
            completedAtMs: 4100,
            modelDurationMs: 100,
            inputTokens: 100,
            cacheReadTokens: 47200,
            outputTokens: 50,
            totalContextTokens: 47300,
            cacheHitRatio: 0.99,
            isCacheMiss: false,
            attributedSummary: "Follow-up command"
          }
        ],
        toolCalls: [
          {
            id: "tc-1",
            stepIndex: 2,
            plannerStepIndex: 1,
            turnIndex: 0,
            toolName: "read_file",
            category: "builtin",
            skillName: null,
            pluginName: null,
            mcpServer: null,
            targetPath: "src/ui/components/TimelineWaterfall.tsx",
            argsPreview: "src/ui/components/TimelineWaterfall.tsx",
            startedAtMs: 3000,
            completedAtMs: 4000,
            durationMs: 1000,
            resultBytes: 4096,
            estResultTokens: 1024,
            attributedInputTokens: 1100,
            compoundedCacheTokens: 2200,
            isError: false,
            errorPreview: null
          },
          {
            id: "tc-2",
            stepIndex: 3,
            plannerStepIndex: 1,
            turnIndex: 0,
            toolName: "run_command",
            category: "builtin",
            skillName: null,
            pluginName: null,
            mcpServer: null,
            targetPath: null,
            argsPreview: 'grep -rn "searchQuery" src test',
            startedAtMs: 3000,
            completedAtMs: 4000,
            durationMs: 1000,
            resultBytes: 4800,
            estResultTokens: 1200,
            attributedInputTokens: 1100,
            compoundedCacheTokens: 2100,
            isError: false,
            errorPreview: null
          },
          {
            id: "tc-3",
            stepIndex: 5,
            plannerStepIndex: 4,
            turnIndex: 0,
            toolName: "run_command",
            category: "builtin",
            skillName: null,
            pluginName: null,
            mcpServer: null,
            targetPath: null,
            argsPreview: "false",
            startedAtMs: 4000,
            completedAtMs: 4200,
            durationMs: 200,
            resultBytes: 120,
            estResultTokens: 30,
            attributedInputTokens: 30,
            compoundedCacheTokens: 60,
            isError: true,
            errorPreview: "Command exited with code 1"
          }
        ]
      })
    );

    assert.match(wfHtml, /2x parallel/);
    assert.match(wfHtml, /Parallel Tool Batch/);
    assert.match(wfHtml, /Saves time &amp; cache reads/);
    assert.match(wfHtml, /Prompt Cache Miss/);
    assert.match(wfHtml, /Unrecovered Tool Error/);
    assert.match(wfHtml, /Direct Tool Output Tokens/);
    assert.match(wfHtml, /Compounded Cache Carry/);
    // Ensure no <button> is nested inside another <button>
    assert.equal(/<button\b[^>]*>(?:(?!<\/button>).)*<button\b/s.test(wfHtml), false);
    assert.equal(wfHtml.includes("aria-describedby"), false);
    assert.equal(/\p{Extended_Pictographic}/u.test(wfHtml), false);

    const chartHtml = renderToStaticMarkup(
      React.createElement(TokenBreakdownChart, {
        plannerSteps: [
          {
            stepIndex: 1,
            turnIndex: 0,
            model: "gemini-4-carbon",
            startedAtMs: 1000,
            completedAtMs: 2000,
            modelDurationMs: 1000,
            inputTokens: 12000,
            cacheReadTokens: 80000,
            outputTokens: 500,
            totalContextTokens: 92000,
            cacheHitRatio: 0.87,
            isCacheMiss: false,
            isCompaction: true,
            compactedTokens: 64000,
            attributedSummary: "Context compacted"
          }
        ],
        billingPlan: "google_ai"
      })
    );
    assert.match(chartHtml, /Context Window Compaction/);
    assert.match(chartHtml, /Frees window space, resets cache/);

    const dash = makeHomeFixtureDashboard({ billingPlan: "google_ai" });
    const swarmChatSummary = {
      ...dash.recentChats[0],
      swarmRole: "coordinator",
      swarmTitle: "Feature Swarm",
      hasLiveHooks: true
    };
    const chatHdrHtml = renderToStaticMarkup(
      React.createElement(ChatDetailView, {
        detail: {
          summary: swarmChatSummary,
          subagents: [],
          turns: [],
          plannerSteps: [],
          modelSwitches: [],
          toolCalls: [],
          skillToolMetrics: [],
          pluginSkillMetrics: [],
          filesTouched: [],
          diagnostics: []
        },
        billingPlan: "google_ai",
        knownProjects: [],
        canSendMessage: false,
        onAssignProject: async () => {},
        onSelectChat: () => {},
        onOpenSettings: () => {}
      })
    );
    assert.match(chatHdrHtml, /Live Lifecycle Hooks/);
    assert.match(chatHdrHtml, /Isolates worker context/);
    assert.equal(/<button\b[^>]*>(?:(?!<\/button>).)*<button\b/s.test(chatHdrHtml), false);

    const plgHtml = renderToStaticMarkup(
      React.createElement(PluginSkillLeaderboard, {
        metrics: dash.pluginSkillMetrics,
        billingPlan: "google_ai"
      })
    );
    assert.match(plgHtml, /How to reduce carry:/);
    assert.equal(/<button\b[^>]*>(?:(?!<\/button>).)*<button\b/s.test(plgHtml), false);
  } finally {
    cleanup();
  }
});

test("SSR renders Archived/Deleted badges, disabled Open chat on deleted chats, and All/Active/Inactive filter", async () => {
  const { mod, cleanup } = await bundleUiModule(
    [
      'export { HomeOverview } from "./src/ui/components/HomeOverview.tsx";',
      'export { AllProjectsView } from "./src/ui/components/ProjectOverview.tsx";',
      'export { ChatDetailView } from "./src/ui/components/ChatDetail.tsx";'
    ],
    "fr-lifecycle-ui-"
  );
  try {
    const React = (await import("react")).default;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const HomeOverview = mod.HomeOverview as React.ComponentType<Record<string, unknown>>;
    const AllProjectsView = mod.AllProjectsView as React.ComponentType<Record<string, unknown>>;
    const ChatDetailView = mod.ChatDetailView as React.ComponentType<Record<string, unknown>>;

    const baseDash = makeHomeFixtureDashboard();
    const activeChat: ConversationSummary = {
      ...baseDash.recentChats[0],
      conversationId: "chat-active",
      title: "Active Chat",
      lifecycleStatus: "active",
      runStatus: "idle"
    };
    const archivedChat: ConversationSummary = {
      ...baseDash.recentChats[0],
      conversationId: "chat-arch",
      title: "Archived Chat",
      lifecycleStatus: "archived",
      runStatus: "idle"
    };
    const deletedChat: ConversationSummary = {
      ...baseDash.recentChats[0],
      conversationId: "chat-del",
      title: "Deleted Chat",
      lifecycleStatus: "deleted",
      runStatus: "idle"
    };
    const dash: DashboardData = {
      ...baseDash,
      recentChats: [activeChat, archivedChat, deletedChat]
    };

    const homeHtml = renderToStaticMarkup(
      React.createElement(HomeOverview, {
        dashboard: dash,
        billingPlan: "payg",
        timeRange: "30d",
        rangeLabel: "Last 30 days",
        initialListMode: "chats",
        onOpenTab: () => {},
        onSelectProject: () => {},
        onSelectChat: () => {}
      })
    );
    assert.match(homeHtml, /status-pill-archived[^>]*>Archived</);
    assert.match(homeHtml, /status-pill-deleted[^>]*>Deleted</);
    assert.match(homeHtml, /All \(3\)/);
    assert.match(homeHtml, /Active \(1\)/);
    assert.match(homeHtml, /title="Archived and deleted chats"[^>]*>Inactive \(2\)/);

    const projHtml = renderToStaticMarkup(
      React.createElement(AllProjectsView, {
        dashboard: dash,
        initialTab: "chats",
        onSelectProject: () => {},
        onSelectChat: () => {},
        onOpenConversation: () => {},
        onOpenSettings: () => {}
      })
    );
    assert.match(projHtml, /status-pill-archived[^>]*>Archived</);
    assert.match(projHtml, /status-pill-deleted[^>]*>Deleted</);
    assert.match(projHtml, /title="Archived and deleted chats"[^>]*>Inactive \(2\)/);
    assert.match(projHtml, /Open conversation &quot;Archived Chat&quot; in Antigravity/);
    assert.doesNotMatch(projHtml, /Open conversation &quot;Deleted Chat&quot; in Antigravity/);

    const makeDetail = (summary: ConversationSummary) => ({
      summary,
      subagents: [],
      turns: [],
      plannerSteps: [],
      modelSwitches: [],
      toolCalls: [],
      skillToolMetrics: [],
      pluginSkillMetrics: [],
      filesTouched: [],
      diagnostics: []
    });

    const deletedDetailHtml = renderToStaticMarkup(
      React.createElement(ChatDetailView, {
        detail: makeDetail(deletedChat),
        billingPlan: "payg",
        knownProjects: [],
        canSendMessage: false,
        onAssignProject: async () => {},
        onSelectChat: () => {},
        onOpenConversation: () => {},
        onOpenSettings: () => {}
      })
    );
    assert.match(deletedDetailHtml, /status-pill-deleted[^>]*>Deleted</);
    assert.match(deletedDetailHtml, /chat-open-btn"[^>]*disabled=""/);
    assert.match(deletedDetailHtml, /preserved here as read-only history/);

    const archivedDetailHtml = renderToStaticMarkup(
      React.createElement(ChatDetailView, {
        detail: makeDetail(archivedChat),
        billingPlan: "payg",
        knownProjects: [],
        canSendMessage: false,
        onAssignProject: async () => {},
        onSelectChat: () => {},
        onOpenConversation: () => {},
        onOpenSettings: () => {}
      })
    );
    assert.match(archivedDetailHtml, /status-pill-archived[^>]*>Archived</);
    assert.doesNotMatch(archivedDetailHtml, /chat-open-btn"[^>]*disabled=""/);
    assert.doesNotMatch(archivedDetailHtml, /preserved here as read-only history/);
  } finally {
    cleanup();
  }
});

test("SSR renders Archived/Deleted project badges, All/Active/Inactive project filter, and missing-folder ProjectDetailView notice", async () => {
  const { mod, cleanup } = await bundleUiModule(
    [
      'export { HomeOverview } from "./src/ui/components/HomeOverview.tsx";',
      'export { AllProjectsView, ProjectDetailView } from "./src/ui/components/ProjectOverview.tsx";'
    ],
    "fr-proj-lifecycle-ui-"
  );
  try {
    const React = (await import("react")).default;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const HomeOverview = mod.HomeOverview as React.ComponentType<Record<string, unknown>>;
    const AllProjectsView = mod.AllProjectsView as React.ComponentType<Record<string, unknown>>;
    const ProjectDetailView = mod.ProjectDetailView as React.ComponentType<Record<string, unknown>>;

    const baseDash = makeHomeFixtureDashboard();
    const baseProj = baseDash.projects[0];
    const activeProj: ProjectSummary = {
      ...baseProj,
      projectPath: "/Users/dev/active-proj",
      projectName: "active-proj",
      lifecycleStatus: "active",
      isPathMissing: false
    };
    const archivedProj: ProjectSummary = {
      ...baseProj,
      projectPath: "/Users/dev/archived-proj",
      projectName: "archived-proj",
      lifecycleStatus: "archived",
      isPathMissing: false
    };
    const deletedProj: ProjectSummary = {
      ...baseProj,
      projectPath: "/Users/dev/deleted-proj",
      projectName: "deleted-proj",
      lifecycleStatus: "deleted",
      isPathMissing: true
    };
    const dash: DashboardData = {
      ...baseDash,
      projects: [activeProj, archivedProj, deletedProj]
    };

    const homeHtml = renderToStaticMarkup(
      React.createElement(HomeOverview, {
        dashboard: dash,
        billingPlan: "payg",
        timeRange: "30d",
        rangeLabel: "Last 30 days",
        initialListMode: "projects",
        onOpenTab: () => {},
        onSelectProject: () => {},
        onSelectChat: () => {}
      })
    );
    assert.match(homeHtml, /status-pill-archived[^>]*>Archived</);
    assert.match(homeHtml, /status-pill-deleted[^>]*>Deleted</);
    assert.match(homeHtml, /aria-label="Filter projects by status"/);
    assert.match(homeHtml, /title="Archived and deleted projects"[^>]*>Inactive \(2\)/);

    const allProjHtml = renderToStaticMarkup(
      React.createElement(AllProjectsView, {
        dashboard: dash,
        initialTab: "projects",
        onSelectProject: () => {},
        onSelectChat: () => {},
        onOpenSettings: () => {}
      })
    );
    assert.match(allProjHtml, /status-pill-archived[^>]*>Archived</);
    assert.match(allProjHtml, /status-pill-deleted[^>]*>Deleted</);
    assert.match(allProjHtml, /title="Archived and deleted projects"[^>]*>Inactive \(2\)/);

    const projDetailHtml = renderToStaticMarkup(
      React.createElement(ProjectDetailView, {
        detail: {
          summary: deletedProj,
          chats: [],
          skillToolMetrics: [],
          pluginSkillMetrics: [],
          filesTouched: [],
          diagnostics: [],
          timeRange: dash.timeRange
        },
        billingPlan: "payg",
        onSelectChat: () => {},
        onOpenFile: () => {},
        onOpenSettings: () => {}
      })
    );
    assert.match(projDetailHtml, /status-pill-deleted[^>]*>Deleted</);
    assert.match(
      projDetailHtml,
      /Project folder no longer exists on disk\. Recorded telemetry is preserved here as read-only history\./
    );
  } finally {
    cleanup();
  }
});
