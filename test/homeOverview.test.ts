import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import type {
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
