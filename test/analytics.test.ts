import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import {
  aggregateModelUsage,
  aggregatePluginSkillMetrics,
  aggregateSkillToolMetrics,
  alignGenMetadataToSteps,
  analyzeConversation,
  analyzeDbOnlyConversation,
  buildConversationDetail,
  buildConversationSummary,
  buildDashboardData,
  buildProjectDetail,
  clearInstalledPluginsCache,
  clearProjectNameCache,
  computeContextHealth,
  detectTrueCompactions,
  discoverInstalledPlugins,
  extractModelSwitches,
  formatDurationShort,
  mergeModelBreakdowns,
  mergePluginSkillMetrics,
  projectDisplayName
} from "../src/server/analytics.js";
import type { GenMetadataStep } from "../src/server/antigravityDb.js";
import { billingPlanSchema, createTrackerAppService } from "../src/server/appService.js";
import { TrackerDatabase, type HookEventRow } from "../src/server/db.js";
import { findProjectRootForPath, inferProjectFromPaths } from "../src/server/scanner.js";
import { createTrackerMcpServer } from "../src/server/tools.js";
import type { ParsedTranscript } from "../src/server/transcriptParser.js";
import {
  addPricingRuleForModel,
  aggregateCosts,
  BILLING_PLANS,
  DEFAULT_PRICING_RULES,
  DEFAULT_PRICING_SOURCE_INFO,
  describePricingRuleSource,
  formatTokenSharePct,
  getBillingPlanOption,
  getCostKpiLabel,
  getModelAvailability,
  getRemainingUnpricedModels,
  isModelRetired,
  isQuotaBillingPlan,
  isUnpriceablePlaceholderModel,
  isValidBillingPlanId,
  MODEL_INACTIVE_THRESHOLD_MS,
  normalizeBillingPlanId
} from "../src/shared/pricing.js";
import {
  buildActivitySeries,
  computeLocalPresetSinceMs,
  computePriorTimeRangeBounds,
  FIVE_HOURS_MS,
  resolveTimeRangeBounds
} from "../src/shared/timeRange.js";
import {
  deltaBadgeTone,
  fmtDateSpan,
  fmtDeltaPct,
  fmtDeltaPp,
  formatTimeRangeSummary,
  KPI_HELP_COPY
} from "../src/ui/format.js";

test("analyzeConversation attributes tokens, cache carry, cache misses, parallel time, and user idle", () => {
  const t0 = Date.parse("2026-11-21T21:00:00Z");
  const parsed: ParsedTranscript = {
    conversationId: "conv-ana-1",
    transcriptPath: "/tmp/t.jsonl",
    title: "Optimize build",
    startedAtMs: t0,
    endedAtMs: t0 + 400_000,
    models: ["gemini-2.5-pro"],
    slashCommands: [],
    candidatePaths: ["/Users/dev/proj/src/a.ts"],
    turns: [
      {
        turnIndex: 0,
        stepIndex: 0,
        createdAtMs: t0,
        promptText: "Read a and b",
        promptPreview: "Read a and b",
        promptBytes: 12,
        slashCommand: null
      },
      {
        turnIndex: 1,
        stepIndex: 5,
        createdAtMs: t0 + 312_000, // ~5m idle after turn 0
        promptText: "Continue",
        promptPreview: "Continue",
        promptBytes: 8,
        slashCommand: null
      }
    ],
    plannerSteps: [
      {
        stepIndex: 1,
        turnIndex: 0,
        model: "gemini-2.5-pro",
        createdAtMs: t0,
        thinkingChars: 200,
        contentChars: 100,
        inputTokens: 10_000,
        cacheReadTokens: 0,
        outputTokens: 500,
        totalContextTokens: 10_000,
        toolCallCount: 2,
        status: "DONE"
      },
      {
        stepIndex: 4,
        turnIndex: 0,
        model: "gemini-2.5-pro",
        createdAtMs: t0 + 9_000,
        thinkingChars: 150,
        contentChars: 300,
        inputTokens: 4_000,
        cacheReadTokens: 10_000,
        outputTokens: 325,
        totalContextTokens: 14_000,
        toolCallCount: 0,
        status: "DONE"
      },
      {
        stepIndex: 6,
        turnIndex: 1,
        model: "gemini-2.5-pro",
        createdAtMs: t0 + 312_000,
        thinkingChars: 100,
        contentChars: 200,
        inputTokens: 12_000,
        cacheReadTokens: 2_000, // Cache miss (< 80% of 14,000)
        outputTokens: 200,
        totalContextTokens: 14_000,
        toolCallCount: 0,
        status: "DONE"
      }
    ],
    toolCalls: [
      {
        stepIndex: 2,
        plannerStepIndex: 1,
        turnIndex: 0,
        toolCallId: "t1",
        toolName: "read_file",
        category: "file_read",
        mcpServer: null,
        skillName: null,
        skillPlugin: null,
        targetPath: "/Users/dev/proj/src/a.ts",
        childConversationId: null,
        startedAtMs: t0 + 3_000,
        completedAtMs: t0 + 7_000,
        durationMs: 4_000,
        argsPreview: "/Users/dev/proj/src/a.ts",
        commandPathHints: [],
        resultBytes: 12_000,
        estResultTokens: 3_000,
        isError: false,
        errorPreview: null
      },
      {
        stepIndex: 3,
        plannerStepIndex: 1,
        turnIndex: 0,
        toolCallId: "t2",
        toolName: "read_file",
        category: "file_read",
        mcpServer: null,
        skillName: null,
        skillPlugin: null,
        targetPath: "/Users/dev/proj/src/b.ts",
        childConversationId: null,
        startedAtMs: t0 + 3_000,
        completedAtMs: t0 + 5_000,
        durationMs: 2_000,
        argsPreview: "/Users/dev/proj/src/b.ts",
        commandPathHints: [],
        resultBytes: 4_000,
        estResultTokens: 1_000,
        isError: false,
        errorPreview: null
      }
    ]
  };

  const result = analyzeConversation(parsed, [], {
    surface: "antigravity",
    projectPath: "/Users/dev/proj",
    projectSource: "hook",
    parentConversationId: null,
    subagentRole: null,
    subagentType: null
  });

  // Token attribution across t1 (3000 est) and t2 (1000 est) from Step 4's 4,000 input_tokens
  assert.equal(result.toolCalls[0].attributedInputTokens, 3_000);
  assert.equal(result.toolCalls[1].attributedInputTokens, 1_000);

  // Cache miss occurs at Step 6, so remaining steps after Step 4 before reset = 0.
  assert.equal(result.plannerSteps[2].isCacheMiss, true);
  assert.match(result.plannerSteps[2].cacheMissCause ?? "", /Idle gap/);

  // Parallel tool batch: sum = 6000ms, wall = 4000ms (overlapping 3s..7s & 3s..5s)
  assert.equal(result.toolSumMs, 6_000);
  assert.equal(result.toolWallMs, 4_000);
  assert.equal(result.modelMs > 0, true);
  assert.ok(result.userIdleMs > 280_000);
});

test("pricing returns Unpriced (null) for unknown models and accurate USD for known models", () => {
  const unknownOnly = aggregateCosts(
    [
      {
        model: "custom-internal-model-v1",
        inputTokens: 20_000,
        cacheReadTokens: 50_000,
        outputTokens: 2_000
      }
    ],
    DEFAULT_PRICING_RULES
  );
  assert.equal(unknownOnly.estimatedCostUsd, null);
  assert.deepEqual(unknownOnly.unpricedModels, ["custom-internal-model-v1"]);

  const proOnly = aggregateCosts(
    [
      {
        model: "gemini-2.5-pro",
        inputTokens: 1_000_000,
        cacheReadTokens: 1_000_000,
        outputTokens: 1_000_000
      }
    ],
    DEFAULT_PRICING_RULES
  );
  // 1.25 + 0.125 + 10.0 = 11.375
  assert.ok(proOnly.estimatedCostUsd !== null);
  assert.ok(Math.abs(proOnly.estimatedCostUsd - 11.375) < 1e-6);
  assert.deepEqual(proOnly.unpricedModels, []);

  // Verify official Google Gemini API & Anthropic Claude API built-in catalog rates
  const expectedPer1MSum: Array<[string, number]> = [
    ["gemini-4-neon-high", 3.0 + 0.15 + 15.0],
    ["gemini-4-hydrogen-high", 1.5 + 0.075 + 7.5],
    ["gemini-4-carbon-high", 2.0 + 0.1 + 10.0],
    ["gemini-3.1-pro-high", 2.0 + 0.2 + 12.0],
    ["gemini-3.8-flash-high", 0.75 + 0.075 + 3.75],
    ["claude-opus-5-5-medium", 4.0 + 0.2 + 20.0],
    ["claude-sonnet-5-5-high", 2.0 + 0.1 + 10.0]
  ];
  for (const [model, expectedUsd] of expectedPer1MSum) {
    const res = aggregateCosts(
      [
        {
          model,
          inputTokens: 1_000_000,
          cacheReadTokens: 1_000_000,
          outputTokens: 1_000_000
        }
      ],
      DEFAULT_PRICING_RULES
    );
    assert.ok(res.estimatedCostUsd !== null, `Expected ${model} to be priced`);
    assert.ok(
      Math.abs(res.estimatedCostUsd - expectedUsd) < 1e-6,
      `Expected ${model} total ${expectedUsd}, got ${res.estimatedCostUsd}`
    );
    assert.deepEqual(res.unpricedModels, []);
  }

  // Every built-in default pricing rule must carry explicit source attribution + URL
  for (const rule of DEFAULT_PRICING_RULES) {
    const info = DEFAULT_PRICING_SOURCE_INFO[rule.id];
    assert.ok(info, `Missing DEFAULT_PRICING_SOURCE_INFO for ${rule.id}`);
    assert.match(info.url, /^https:\/\//);
    assert.ok(info.tier.length > 0);
    assert.ok(info.verifiedDate.length > 0);

    const builtinSrc = describePricingRuleSource(rule);
    assert.equal(builtinSrc.kind, "builtin");
    assert.ok(builtinSrc.label.length > 0);
    assert.equal(builtinSrc.url, info.url);
    assert.equal(builtinSrc.tier, info.tier);
    assert.equal(builtinSrc.verifiedDate, info.verifiedDate);
    assert.match(builtinSrc.detail, /Not live-fetched/i);

    const editedSrc = describePricingRuleSource({
      ...rule,
      inputPer1M: rule.inputPer1M + 1
    });
    assert.equal(editedSrc.kind, "edited_default");
    assert.equal(editedSrc.label, "Custom (edited)");
    assert.equal(editedSrc.url, undefined);
  }
  const customSrc = describePricingRuleSource({
    id: "custom-123",
    pattern: "orchestrator-carbon*",
    label: "Orchestrator Carbon",
    inputPer1M: 0,
    cacheReadPer1M: 0,
    outputPer1M: 0,
    enabled: true
  });
  assert.equal(customSrc.kind, "custom");
  assert.equal(customSrc.label, "Custom");
});

test("project inference finds .git roots and ignores ~/.gemini and /tmp paths", () => {
  assert.equal(
    findProjectRootForPath(path.join(os.homedir(), ".gemini", "antigravity", "SKILL.md")),
    null
  );
  assert.equal(findProjectRootForPath("/tmp/scratch.txt"), null);
  assert.equal(inferProjectFromPaths(["/tmp/a.txt", "/var/log/b.log"]), null);

  // Standard .git directory inference (independent of os.tmpdir() ignore prefixes)
  assert.equal(
    findProjectRootForPath("/Users/test-home/projects/my-git-project/src/index.ts", {
      homeDir: "/Users/test-home",
      existsFn: (p) => p === "/Users/test-home/projects/my-git-project/.git",
      isFileFn: () => false
    }),
    "/Users/test-home/projects/my-git-project"
  );

  // Real checkout check (handles both standard .git dirs and git worktrees)
  const repoCheckoutRoot = path.resolve(import.meta.dirname, "..", "..");
  const dotGitPath = path.join(repoCheckoutRoot, ".git");
  let expectedRoot = repoCheckoutRoot;
  if (fs.existsSync(dotGitPath) && fs.statSync(dotGitPath).isFile()) {
    const gitdirMatch = fs.readFileSync(dotGitPath, "utf8").match(/^gitdir:\s*(.+)$/im);
    if (gitdirMatch?.[1]) {
      const resolvedGitDir = path.resolve(repoCheckoutRoot, gitdirMatch[1].trim());
      const wtMatch = resolvedGitDir
        .replace(/[\\/]+$/, "")
        .match(/^(.+)[\\/]\.git[\\/]worktrees[\\/][^\\/]+$/i);
      if (wtMatch?.[1]) {
        expectedRoot = wtMatch[1];
      }
    }
  }
  assert.equal(
    findProjectRootForPath(path.join(repoCheckoutRoot, "src", "server", "db.ts")),
    expectedRoot
  );
});

test("TrackerDatabase round-trips tool call exitCode, errorTriage, and agentTake", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-triage-db-"));
  const db = new TrackerDatabase(tmpDir);
  try {
    const t0 = Date.parse("2026-12-01T10:00:00Z");
    const baseTool = {
      plannerStepIndex: 1,
      turnIndex: 0,
      toolCallId: null,
      toolName: "run_command",
      category: "other" as const,
      mcpServer: null,
      skillName: null,
      skillPlugin: null,
      targetPath: null,
      childConversationId: null,
      startedAtMs: t0 + 1000,
      completedAtMs: t0 + 1100,
      durationMs: 100,
      commandPathHints: [],
      resultBytes: 10,
      estResultTokens: 3
    };
    const parsed: ParsedTranscript = {
      conversationId: "conv-triage-db",
      transcriptPath: "/tmp/triage.jsonl",
      title: "Triage",
      startedAtMs: t0,
      endedAtMs: t0 + 5000,
      models: ["gemini-2.5-pro"],
      slashCommands: [],
      candidatePaths: [],
      turns: [
        { turnIndex: 0, stepIndex: 0, createdAtMs: t0, promptText: "Run", promptPreview: "Run", promptBytes: 3, slashCommand: null }
      ],
      plannerSteps: [
        {
          stepIndex: 1, turnIndex: 0, model: "gemini-2.5-pro", createdAtMs: t0 + 500,
          thinkingChars: 0, contentChars: 0, inputTokens: 100, cacheReadTokens: 0,
          outputTokens: 10, totalContextTokens: 100, toolCallCount: 2, status: "DONE"
        }
      ],
      toolCalls: [
        {
          ...baseTool,
          stepIndex: 2,
          argsPreview: "grep -rn x src",
          isError: false,
          errorPreview: null,
          exitCode: 1,
          errorTriage: {
            verdict: "expected", kind: "no_match", headline: "No matches found",
            detail: null, explanation: "grep exits 1 when nothing matches.", searchQuery: null
          },
          agentTake: "Nothing found; moving on."
        },
        {
          ...baseTool,
          stepIndex: 3,
          argsPreview: "npx tsc",
          isError: true,
          errorPreview: "Command exited with code 2. error TS2304",
          exitCode: 2,
          errorTriage: {
            verdict: "error", kind: "typescript", headline: "TypeScript TS2304: Cannot find name.",
            detail: "src/a.ts(3,1)", explanation: null, searchQuery: "TypeScript TS2304 Cannot find name"
          },
          agentTake: null
        }
      ]
    };
    db.upsertConversation(
      analyzeConversation(parsed, [], {
        surface: "antigravity",
        projectPath: "Unassigned",
        projectSource: "unassigned",
        parentConversationId: null,
        subagentRole: null,
        subagentType: null
      })
    );
    const [grep, tsc] = db.getToolCallsForConversation("conv-triage-db");
    assert.equal(grep.exitCode, 1);
    assert.equal(grep.isError, false);
    assert.equal(grep.errorTriage?.kind, "no_match");
    assert.equal(grep.errorTriage?.verdict, "expected");
    assert.equal(grep.agentTake, "Nothing found; moving on.");
    assert.equal(tsc.isError, true);
    assert.equal(tsc.errorTriage?.searchQuery, "TypeScript TS2304 Cannot find name");
    assert.equal(tsc.errorTriage?.detail, "src/a.ts(3,1)");
    assert.equal(tsc.agentTake, null);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("TrackerDatabase persists conversations containing duplicate planner step_index values", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-dup-step-"));
  const db = new TrackerDatabase(tmpDir);
  try {
    const t0 = Date.parse("2026-11-21T21:00:00Z");
    const parsed: ParsedTranscript = {
      conversationId: "conv-dup-step",
      transcriptPath: "/tmp/dup.jsonl",
      title: "Dup step test",
      startedAtMs: t0,
      endedAtMs: t0 + 5000,
      models: ["gemini-2.5-pro"],
      slashCommands: [],
      candidatePaths: [],
      turns: [
        {
          turnIndex: 0,
          stepIndex: 0,
          createdAtMs: t0,
          promptText: "Run",
          promptPreview: "Run",
          promptBytes: 3,
          slashCommand: null
        }
      ],
      plannerSteps: [
        {
          stepIndex: 428,
          turnIndex: 0,
          model: "gemini-2.5-pro",
          createdAtMs: t0,
          thinkingChars: 10,
          contentChars: 10,
          inputTokens: 1000,
          cacheReadTokens: 0,
          outputTokens: 50,
          totalContextTokens: 1000,
          toolCallCount: 0,
          status: "DONE"
        },
        {
          stepIndex: 428,
          turnIndex: 0,
          model: "gemini-2.5-pro",
          createdAtMs: t0 + 2000,
          thinkingChars: 15,
          contentChars: 20,
          inputTokens: 500,
          cacheReadTokens: 1000,
          outputTokens: 80,
          totalContextTokens: 1500,
          toolCallCount: 0,
          status: "DONE"
        }
      ],
      toolCalls: []
    };

    const analyzed = analyzeConversation(parsed, [], {
      surface: "antigravity",
      projectPath: "Unassigned",
      projectSource: "unassigned",
      parentConversationId: null,
      subagentRole: null,
      subagentType: null
    });
    db.upsertConversation(analyzed);
    const stored = db.getPlannerStepsForConversation("conv-dup-step");
    assert.equal(stored.length, 2);
    assert.equal(stored[0].stepIndex, 428);
    assert.equal(stored[1].stepIndex, 428);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("projectDisplayName resolves displayName/name from manifests, git origin URLs, and falls back to basename", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "agy-proj-names-"));
  clearProjectNameCache();

  try {
    // 1. plugin.json displayName
    const pPlugin = path.join(tmpRoot, "folder-plugin");
    fs.mkdirSync(pPlugin, { recursive: true });
    fs.writeFileSync(
      path.join(pPlugin, "plugin.json"),
      JSON.stringify({ name: "my-plugin", displayName: "My Awesome Plugin" }),
      "utf8"
    );
    assert.equal(projectDisplayName(pPlugin), "My Awesome Plugin");

    // 2. package.json scoped name (and skipping generic "app")
    const pPkg = path.join(tmpRoot, "folder-pkg");
    fs.mkdirSync(pPkg, { recursive: true });
    fs.writeFileSync(
      path.join(pPkg, "package.json"),
      JSON.stringify({ name: "@org/my-widget" }),
      "utf8"
    );
    assert.equal(projectDisplayName(pPkg), "my-widget");

    const pGenericPkg = path.join(tmpRoot, "real-folder-name");
    fs.mkdirSync(pGenericPkg, { recursive: true });
    fs.writeFileSync(
      path.join(pGenericPkg, "package.json"),
      JSON.stringify({ name: "app" }),
      "utf8"
    );
    assert.equal(projectDisplayName(pGenericPkg), "real-folder-name");

    // 3. pyproject.toml
    const pPy = path.join(tmpRoot, "folder-py");
    fs.mkdirSync(pPy, { recursive: true });
    fs.writeFileSync(
      path.join(pPy, "pyproject.toml"),
      '[project]\nname = "audio-engine"\nversion = "0.1.0"\n',
      "utf8"
    );
    assert.equal(projectDisplayName(pPy), "audio-engine");

    // 4. .git/config HTTPS origin
    const pGitHttps = path.join(tmpRoot, "tempoloop");
    fs.mkdirSync(path.join(pGitHttps, ".git"), { recursive: true });
    fs.writeFileSync(
      path.join(pGitHttps, ".git", "config"),
      '[core]\n\tbare = false\n[remote "origin"]\n\turl = https://github.com/acme/musiclab.git\n',
      "utf8"
    );
    assert.equal(projectDisplayName(pGitHttps), "musiclab");

    // 5. .git/config SSH origin
    const pGitSsh = path.join(tmpRoot, "old-ssh-dir");
    fs.mkdirSync(path.join(pGitSsh, ".git"), { recursive: true });
    fs.writeFileSync(
      path.join(pGitSsh, ".git", "config"),
      '[remote "origin"]\n\turl = git@github.com:org/MusicLab.git\n',
      "utf8"
    );
    assert.equal(projectDisplayName(pGitSsh), "MusicLab");

    // 6. Plain folder fallback
    const pPlain = path.join(tmpRoot, "plain-folder");
    fs.mkdirSync(pPlain, { recursive: true });
    assert.equal(projectDisplayName(pPlain), "plain-folder");
    assert.equal(projectDisplayName("Unassigned"), "Unassigned");
    assert.equal(projectDisplayName("Conversations"), "Conversations");
  } finally {
    clearProjectNameCache();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test("multiple tool-less planner steps do not share one PostInvocation hook, and >5m approval pauses stay out of activeMs", () => {
  const t0 = Date.parse("2026-11-21T15:00:00Z");
  const twoHoursMs = 2 * 60 * 60 * 1000;

  const parsed: ParsedTranscript = {
    conversationId: "conv-hooks-and-gap",
    transcriptPath: "/tmp/h.jsonl",
    title: "Long turn with pause",
    startedAtMs: t0,
    endedAtMs: t0 + twoHoursMs + 20_000,
    models: ["gemini-2.5-pro"],
    slashCommands: [],
    candidatePaths: [],
    turns: [
      {
        turnIndex: 0,
        stepIndex: 0,
        createdAtMs: t0,
        promptText: "Build",
        promptPreview: "Build",
        promptBytes: 5,
        slashCommand: null
      }
    ],
    plannerSteps: [
      // Three tool-less planner steps in Turn 0 before the single Stop hook at t0 + 18s
      {
        stepIndex: 1,
        turnIndex: 0,
        model: "gemini-2.5-pro",
        createdAtMs: t0,
        thinkingChars: 50,
        contentChars: 50,
        inputTokens: 1000,
        cacheReadTokens: 0,
        outputTokens: 65,
        totalContextTokens: 1000,
        toolCallCount: 0,
        status: "DONE"
      },
      {
        stepIndex: 2,
        turnIndex: 0,
        model: "gemini-2.5-pro",
        createdAtMs: t0 + 4_000,
        thinkingChars: 50,
        contentChars: 50,
        inputTokens: 500,
        cacheReadTokens: 1000,
        outputTokens: 65,
        totalContextTokens: 1500,
        toolCallCount: 0,
        status: "DONE"
      },
      {
        stepIndex: 3,
        turnIndex: 0,
        model: "gemini-2.5-pro",
        createdAtMs: t0 + 10_000,
        thinkingChars: 50,
        contentChars: 50,
        inputTokens: 500,
        cacheReadTokens: 1500,
        outputTokens: 130,
        totalContextTokens: 2000,
        toolCallCount: 0,
        status: "DONE"
      },
      // Step with a 2-hour approval/sleep gap before tool starts
      {
        stepIndex: 4,
        turnIndex: 0,
        model: "gemini-2.5-pro",
        createdAtMs: t0 + 20_000,
        thinkingChars: 50,
        contentChars: 50,
        inputTokens: 500,
        cacheReadTokens: 2000,
        outputTokens: 130, // ~2s fallback
        totalContextTokens: 2500,
        toolCallCount: 1,
        status: "DONE"
      }
    ],
    toolCalls: [
      {
        stepIndex: 5,
        plannerStepIndex: 4,
        turnIndex: 0,
        toolCallId: "t-sleep",
        toolName: "run_command",
        category: "command",
        mcpServer: null,
        skillName: null,
        skillPlugin: null,
        targetPath: null,
        childConversationId: null,
        startedAtMs: t0 + twoHoursMs + 20_000,
        completedAtMs: t0 + twoHoursMs + 23_000,
        durationMs: 3_000,
        argsPreview: "npm test",
        commandPathHints: [],
        resultBytes: 100,
        estResultTokens: 25,
        isError: false,
        errorPreview: null
      }
    ]
  };

  const hooks: HookEventRow[] = [
    {
      id: 1,
      tsMs: t0 + 18_000,
      hookEventName: "Stop",
      conversationId: "conv-hooks-and-gap",
      workspacePaths: [],
      transcriptPath: null,
      modelName: null,
      cwd: null,
      stepIdx: null,
      invocationNum: 0,
      terminationReason: "NO_TOOL_CALL",
      error: null,
      lastUserInput: null,
      toolCallId: null,
      toolName: null,
      argBytes: null
    }
  ];

  const analyzed = analyzeConversation(parsed, hooks, {
    surface: "antigravity",
    projectPath: "/Users/dev/proj",
    projectSource: "hook",
    parentConversationId: null,
    subagentRole: null,
    subagentType: null
  });

  // Steps 1 & 2 should NOT match the Stop hook at +18s; only Step 3 should match (+8s)!
  assert.equal(analyzed.plannerSteps[0].modelDurationMs, 1000);
  assert.equal(analyzed.plannerSteps[1].modelDurationMs, 1000);
  assert.equal(analyzed.plannerSteps[2].modelDurationMs, 8000);
  // Step 4 had a 2h gap -> falls back to ~2s model time, and ~2h goes to userIdleMs
  assert.equal(analyzed.plannerSteps[3].modelDurationMs, 2000);
  assert.ok(analyzed.activeMs < 20_000);
  assert.ok(analyzed.userIdleMs > 7_000_000);
});

test("buildProjectDetail merges overlapping parallel subagent intervals for project activeMs while preserving subagentMs", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-parallel-proj-"));
  const db = new TrackerDatabase(tmpDir);
  const t0 = Date.parse("2026-11-21T16:00:00Z");
  const tenMin = 10 * 60 * 1000;

  try {
    const makeConv = (id: string, parentId: string | null) =>
      analyzeConversation(
        {
          conversationId: id,
          transcriptPath: `/tmp/${id}.jsonl`,
          title: id,
          startedAtMs: t0,
          endedAtMs: t0 + tenMin,
          models: ["gemini-2.5-pro"],
          slashCommands: [],
          candidatePaths: [],
          turns: [
            {
              turnIndex: 0,
              stepIndex: 0,
              createdAtMs: t0,
              promptText: "Work",
              promptPreview: "Work",
              promptBytes: 4,
              slashCommand: null
            }
          ],
          plannerSteps: [
            {
              stepIndex: 1,
              turnIndex: 0,
              model: "gemini-2.5-pro",
              createdAtMs: t0,
              thinkingChars: 10,
              contentChars: 10,
              inputTokens: 1000,
              cacheReadTokens: 0,
              outputTokens: 65,
              totalContextTokens: 1000,
              toolCallCount: 1,
              status: "DONE"
            }
          ],
          toolCalls: [
            {
              stepIndex: 2,
              plannerStepIndex: 1,
              turnIndex: 0,
              toolCallId: `${id}-tool`,
              toolName: "run_command",
              category: "command",
              mcpServer: null,
              skillName: null,
              skillPlugin: null,
              targetPath: null,
              childConversationId: null,
              startedAtMs: t0 + 1000,
              completedAtMs: t0 + tenMin,
              durationMs: tenMin - 1000,
              argsPreview: "npm run build",
              commandPathHints: [],
              resultBytes: 100,
              estResultTokens: 25,
              isError: false,
              errorPreview: null
            }
          ]
        },
        [],
        {
          surface: "antigravity",
          projectPath: "/Users/dev/parallel-proj",
          projectSource: "hook",
          parentConversationId: parentId,
          subagentRole: parentId ? "Worker" : null,
          subagentType: parentId ? "self" : null
        }
      );

    db.upsertConversation(makeConv("parent-1", null));
    db.upsertConversation(makeConv("sub-1", "parent-1"));
    db.upsertConversation(makeConv("sub-2", "parent-1"));

    const detail = buildProjectDetail(db, "/Users/dev/parallel-proj");
    assert.ok(detail);
    // Wall-clock merged across parent + 2 parallel subagents running in [t0, t0 + 10m] is 10m
    assert.equal(detail.summary.time.activeMs, tenMin);
    // Summed subagent compute time across the 2 subagents is 20m
    assert.equal(detail.summary.time.subagentMs, tenMin * 2);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("formatDurationShort avoids 1m 60s, aggregateSkillToolMetrics merges overlapping tool batches, and subagent titles & legacy telemetry propagate", () => {
  assert.equal(formatDurationShort(119_900), "2m 0s");
  assert.equal(formatDurationShort(59_900), "1m 0s");
  assert.equal(formatDurationShort(59_400), "59.4s");

  const t0 = Date.parse("2026-11-21T16:50:45Z");
  // Three overlapping batched write_file calls spanning 16:50:45..16:51:13 (28s total wall-clock)
  const metrics = aggregateSkillToolMetrics(
    [
      {
        id: 1,
        stepIndex: 94,
        plannerStepIndex: 93,
        turnIndex: 0,
        toolCallId: null,
        toolName: "write_file",
        category: "file_write",
        mcpServer: null,
        skillName: null,
        skillPlugin: null,
        targetPath: "/a.ts",
        childConversationId: null,
        startedAtMs: t0,
        completedAtMs: t0 + 13_000,
        durationMs: 13_000,
        argsPreview: "/a.ts",
        resultBytes: 100,
        estResultTokens: 25,
        attributedInputTokens: 25,
        compoundedCacheTokens: 50,
        isError: false,
        errorPreview: null
      },
      {
        id: 2,
        stepIndex: 95,
        plannerStepIndex: 93,
        turnIndex: 0,
        toolCallId: null,
        toolName: "write_file",
        category: "file_write",
        mcpServer: null,
        skillName: null,
        skillPlugin: null,
        targetPath: "/b.ts",
        childConversationId: null,
        startedAtMs: t0 + 1_000,
        completedAtMs: t0 + 20_000,
        durationMs: 19_000,
        argsPreview: "/b.ts",
        resultBytes: 100,
        estResultTokens: 25,
        attributedInputTokens: 25,
        compoundedCacheTokens: 50,
        isError: false,
        errorPreview: null
      },
      {
        id: 3,
        stepIndex: 96,
        plannerStepIndex: 93,
        turnIndex: 0,
        toolCallId: null,
        toolName: "write_file",
        category: "file_write",
        mcpServer: null,
        skillName: null,
        skillPlugin: null,
        targetPath: "/c.ts",
        childConversationId: null,
        startedAtMs: t0 + 12_000,
        completedAtMs: t0 + 28_000,
        durationMs: 16_000,
        argsPreview: "/c.ts",
        resultBytes: 100,
        estResultTokens: 25,
        attributedInputTokens: 25,
        compoundedCacheTokens: 50,
        isError: false,
        errorPreview: null
      }
    ],
    [
      {
        stepIndex: 93,
        model: "gemini-2.5-pro",
        inputTokens: 1000,
        cacheReadTokens: 0,
        outputTokens: 200
      }
    ],
    DEFAULT_PRICING_RULES
  );
  assert.equal(metrics.length, 1);
  assert.equal(metrics[0].calls, 3);
  // Summed = 48s, merged wall-clock = 28s
  assert.equal(metrics[0].totalDurationMs, 28_000);

  const analyzedSub = analyzeConversation(
    {
      conversationId: "5940d7d7-0d03-4474-a766-8e763b84342c",
      transcriptPath: "/tmp/sub.jsonl",
      title: "5940d7d7",
      hasExplicitUserPrompt: false,
      systemTaskPreview: "Implement media service endpoint",
      hasTokenTelemetry: false,
      startedAtMs: t0,
      endedAtMs: t0 + 5000,
      models: [],
      slashCommands: [],
      turns: [],
      plannerSteps: [],
      toolCalls: [],
      candidatePaths: []
    },
    [],
    {
      surface: "antigravity",
      projectPath: "/Users/dev/musiclab",
      projectSource: "parent",
      parentConversationId: "parent-id",
      subagentRole: "Backend Implementer",
      subagentType: "self"
    }
  );
  assert.equal(
    analyzedSub.title,
    "Backend Implementer — Implement media service endpoint"
  );
  assert.equal(analyzedSub.hasTokenTelemetry, false);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-legacy-tok-"));
  const db = new TrackerDatabase(tmpDir);
  try {
    db.upsertConversation(analyzedSub);
    const stored = db.getConversationRecord("5940d7d7-0d03-4474-a766-8e763b84342c");
    assert.ok(stored);
    const summary = buildConversationSummary(
      stored,
      [],
      [],
      0,
      DEFAULT_PRICING_RULES
    );
    assert.equal(summary.tokens.hasTokenTelemetry, false);
    assert.equal(
      summary.title,
      "Backend Implementer — Implement media service endpoint"
    );
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("aggregateModelUsage, mergeModelBreakdowns, extractModelSwitches, and model_split diagnostics track multi-model orchestration", () => {
  const breakdown = aggregateModelUsage(
    [
      {
        model: "gemini-2.5-pro",
        inputTokens: 10_000,
        cacheReadTokens: 30_000,
        outputTokens: 10_000, // 50,000 total (50%)
        modelDurationMs: 6_000,
        conversationId: "c1"
      },
      {
        model: "gemini-2.5-flash",
        inputTokens: 10_000,
        cacheReadTokens: 19_000,
        outputTokens: 1_000, // 30,000 total (30%)
        modelDurationMs: 2_000,
        conversationId: "c1"
      },
      {
        model: "custom-unpriced-model",
        inputTokens: 5_000,
        cacheReadTokens: 14_000,
        outputTokens: 1_000, // 20,000 total (20%)
        modelDurationMs: 2_000,
        conversationId: "c2"
      },
      {
        model: "gemini-2.5-flash",
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        modelDurationMs: 0,
        conversationId: "c2"
      }
    ],
    DEFAULT_PRICING_RULES
  );

  assert.equal(breakdown.length, 3);
  assert.equal(breakdown[0].model, "gemini-2.5-pro");
  assert.ok(Math.abs(breakdown[0].tokenShare - 0.5) < 1e-9);
  assert.ok(Math.abs(breakdown[0].stepShare - 0.25) < 1e-9);
  assert.ok(Math.abs(breakdown[0].timeShare - 0.6) < 1e-9);
  assert.ok(Math.abs(breakdown[0].cacheHitRatio - 0.75) < 1e-9);
  assert.equal(breakdown[0].chatCount, 1);
  assert.ok(breakdown[0].estimatedCostUsd !== null);

  assert.equal(breakdown[1].model, "gemini-2.5-flash");
  assert.ok(Math.abs(breakdown[1].tokenShare - 0.3) < 1e-9);
  assert.ok(Math.abs(breakdown[1].stepShare - 0.5) < 1e-9);
  assert.equal(breakdown[1].chatCount, 2);

  assert.equal(breakdown[2].model, "custom-unpriced-model");
  assert.ok(Math.abs(breakdown[2].tokenShare - 0.2) < 1e-9);
  assert.equal(breakdown[2].estimatedCostUsd, null);

  const merged = mergeModelBreakdowns([
    breakdown,
    aggregateModelUsage(
      [
        {
          model: "gemini-2.5-pro",
          inputTokens: 50_000,
          cacheReadTokens: 40_000,
          outputTokens: 10_000,
          modelDurationMs: 10_000,
          conversationId: "c3"
        }
      ],
      DEFAULT_PRICING_RULES
    )
  ]);
  assert.equal(merged[0].model, "gemini-2.5-pro");
  assert.equal(merged[0].totalTokens, 150_000);
  const sumTokenShares = merged.reduce((s, m) => s + m.tokenShare, 0);
  assert.ok(Math.abs(sumTokenShares - 1) < 1e-9);

  const switches = extractModelSwitches(
    [
      { stepIndex: 1, turnIndex: 0, model: "gemini-2.5-pro", createdAtMs: 1000, isCacheMiss: false, inputTokens: 1000 },
      { stepIndex: 3, turnIndex: 0, model: "gemini-2.5-flash", createdAtMs: 2000, isCacheMiss: true, inputTokens: 2500 },
      { stepIndex: 5, turnIndex: 1, model: "gemini-2.5-pro", createdAtMs: 3000, isCacheMiss: false, inputTokens: 400 },
      { stepIndex: 7, turnIndex: 1, model: "gemini-2.5-flash", createdAtMs: 4000, isCacheMiss: false, inputTokens: 300 }
    ],
    [
      { turnIndex: 0, promptPreview: "Plan" },
      { turnIndex: 1, promptPreview: "Verify final test output" }
    ],
    [
      { plannerStepIndex: 1, toolName: "exit_plan_mode" },
      { plannerStepIndex: 5, toolName: "read_file" }
    ]
  );
  assert.equal(switches.length, 3);
  assert.equal(switches[0].trigger, "Plan → Execute handoff (exit_plan_mode)");
  assert.equal(switches[0].isCacheMiss, true);
  assert.equal(switches[0].inputTokensAfter, 2500);
  assert.match(switches[1].trigger, /^New turn: "Verify final test output"/);
  assert.equal(switches[2].trigger, "Mid-turn model switch");

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-model-split-"));
  const db = new TrackerDatabase(tmpDir);
  const t0 = Date.parse("2026-11-22T09:00:00Z");
  try {
    const conv = analyzeConversation(
      {
        conversationId: "conv-multi-model",
        transcriptPath: "/tmp/mm.jsonl",
        title: "Orchestrated build",
        startedAtMs: t0,
        endedAtMs: t0 + 12_000,
        models: ["gemini-2.5-pro", "gemini-2.5-flash"],
        slashCommands: [],
        candidatePaths: [],
        turns: [
          {
            turnIndex: 0,
            stepIndex: 0,
            createdAtMs: t0,
            promptText: "Build & verify",
            promptPreview: "Build & verify",
            promptBytes: 14,
            slashCommand: null
          }
        ],
        plannerSteps: [
          {
            stepIndex: 1,
            turnIndex: 0,
            model: "gemini-2.5-pro",
            createdAtMs: t0,
            thinkingChars: 100,
            contentChars: 50,
            inputTokens: 10_000,
            cacheReadTokens: 0,
            outputTokens: 500,
            totalContextTokens: 10_000,
            toolCallCount: 1,
            status: "DONE"
          },
          {
            stepIndex: 3,
            turnIndex: 0,
            model: "gemini-2.5-flash",
            createdAtMs: t0 + 4_000,
            thinkingChars: 40,
            contentChars: 120,
            inputTokens: 9_000,
            cacheReadTokens: 1_500,
            outputTokens: 500,
            totalContextTokens: 10_500,
            toolCallCount: 0,
            status: "DONE"
          }
        ],
        toolCalls: [
          {
            stepIndex: 2,
            plannerStepIndex: 1,
            turnIndex: 0,
            toolCallId: "e1",
            toolName: "exit_plan_mode",
            category: "other",
            mcpServer: null,
            skillName: null,
            skillPlugin: null,
            targetPath: null,
            childConversationId: null,
            startedAtMs: t0 + 2_000,
            completedAtMs: t0 + 2_100,
            durationMs: 100,
            argsPreview: "",
            commandPathHints: [],
            resultBytes: 50,
            estResultTokens: 13,
            isError: false,
            errorPreview: null
          }
        ]
      },
      [],
      {
        surface: "antigravity",
        projectPath: "/Users/dev/multi-proj",
        projectSource: "hook",
        parentConversationId: null,
        subagentRole: null,
        subagentType: null
      }
    );

    assert.ok(conv.diagnostics.some((d) => d.category === "model_split"));
    db.upsertConversation(conv);

    const chatDetail = buildConversationDetail(db, "conv-multi-model");
    assert.ok(chatDetail);
    assert.equal(chatDetail.modelSwitches.length, 1);
    assert.equal(chatDetail.modelSwitches[0].trigger, "Plan → Execute handoff (exit_plan_mode)");
    assert.equal(chatDetail.summary.modelBreakdown.length, 2);

    const projDetail = buildProjectDetail(db, "/Users/dev/multi-proj");
    assert.ok(projDetail);
    assert.equal(projDetail.summary.modelBreakdown.length, 2);

    const dash = buildDashboardData(db);
    assert.equal(dash.totals.modelBreakdown.length, 2);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("aggregatePluginSkillMetrics rolls up plugin sub-skills, scripts, CLIs, and MCP servers without listing methods or sub-skills", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "agy-plugin-rollup-"));
  clearInstalledPluginsCache();

  try {
    // Seed fake plugins directory
    const spDir = path.join(tmpRoot, "superpowers", "skills", "executing-plans", "scripts");
    fs.mkdirSync(spDir, { recursive: true });
    fs.writeFileSync(
      path.join(tmpRoot, "superpowers", "plugin.json"),
      JSON.stringify({ name: "superpowers", displayName: "Superpowers" }),
      "utf8"
    );

    const frDir = path.join(tmpRoot, "flight-recorder");
    fs.mkdirSync(frDir, { recursive: true });
    fs.writeFileSync(
      path.join(frDir, "plugin.json"),
      JSON.stringify({ name: "flight-recorder", displayName: "Flight Recorder" }),
      "utf8"
    );

    const gmailScriptsDir = path.join(tmpRoot, "gmail", "skills", "gmail", "scripts");
    fs.mkdirSync(gmailScriptsDir, { recursive: true });
    fs.writeFileSync(
      path.join(tmpRoot, "gmail", "plugin.json"),
      JSON.stringify({ name: "gmail", displayName: "Gmail" }),
      "utf8"
    );
    fs.writeFileSync(path.join(gmailScriptsDir, "gmail"), "#!/bin/sh\n", "utf8");

    const registry = discoverInstalledPlugins(tmpRoot);
    assert.equal(registry.byId.get("superpowers")?.displayName, "Superpowers");
    assert.equal(registry.cliToPlugin.get("gmail"), "gmail");

    const t0 = Date.parse("2026-11-22T15:00:00Z");
    const steps = [
      { stepIndex: 1, model: "gemini-2.5-pro", conversationId: "c1" },
      { stepIndex: 10, model: "gemini-2.5-pro", conversationId: "c2" }
    ];

    const metrics = aggregatePluginSkillMetrics(
      [
        // Superpowers sub-skill 1
        {
          id: 1,
          stepIndex: 2,
          plannerStepIndex: 1,
          turnIndex: 0,
          toolCallId: null,
          toolName: "read_file",
          category: "skill",
          mcpServer: null,
          skillName: "test-driven-development",
          skillPlugin: "superpowers",
          targetPath: "/x/plugins/superpowers/skills/test-driven-development/SKILL.md",
          childConversationId: null,
          startedAtMs: t0,
          completedAtMs: t0 + 2_000,
          durationMs: 2_000,
          argsPreview: "",
          resultBytes: 1000,
          estResultTokens: 250,
          attributedInputTokens: 1000,
          compoundedCacheTokens: 9000,
          isError: false,
          errorPreview: null,
          conversationId: "c1"
        },
        // Superpowers sub-skill 2 (overlapping wall time)
        {
          id: 2,
          stepIndex: 3,
          plannerStepIndex: 1,
          turnIndex: 0,
          toolCallId: null,
          toolName: "read_file",
          category: "skill",
          mcpServer: null,
          skillName: "brainstorming",
          skillPlugin: "superpowers",
          targetPath: "/x/plugins/superpowers/skills/brainstorming/SKILL.md",
          childConversationId: null,
          startedAtMs: t0 + 1_000,
          completedAtMs: t0 + 4_000,
          durationMs: 3_000,
          argsPreview: "",
          resultBytes: 1000,
          estResultTokens: 250,
          attributedInputTokens: 1000,
          compoundedCacheTokens: 4000,
          isError: false,
          errorPreview: null,
          conversationId: "c1"
        },
        // Superpowers helper script invocation via run_command
        {
          id: 3,
          stepIndex: 4,
          plannerStepIndex: 1,
          turnIndex: 0,
          toolCallId: null,
          toolName: "run_command",
          category: "command",
          mcpServer: null,
          skillName: null,
          skillPlugin: null,
          targetPath: null,
          childConversationId: null,
          startedAtMs: t0 + 5_000,
          completedAtMs: t0 + 6_000,
          durationMs: 1_000,
          argsPreview:
            "cd /proj && bash /Users/dev/.gemini/config/plugins/superpowers/skills/executing-plans/scripts/task-start plan.md 1",
          resultBytes: 200,
          estResultTokens: 50,
          attributedInputTokens: 500,
          compoundedCacheTokens: 4500,
          isError: false,
          errorPreview: null,
          conversationId: "c1"
        },
        // Non-plugin inspection commands should NOT count as plugin usage
        {
          id: 4,
          stepIndex: 5,
          plannerStepIndex: 1,
          turnIndex: 0,
          toolCallId: null,
          toolName: "run_command",
          category: "command",
          mcpServer: null,
          skillName: null,
          skillPlugin: null,
          targetPath: null,
          childConversationId: null,
          startedAtMs: t0 + 7_000,
          completedAtMs: t0 + 8_000,
          durationMs: 1_000,
          argsPreview: "npm test && ls /Users/dev/.gemini/config/plugins",
          resultBytes: 200,
          estResultTokens: 50,
          attributedInputTokens: 9999,
          compoundedCacheTokens: 99999,
          isError: false,
          errorPreview: null,
          conversationId: "c1"
        },
        // Flight Recorder MCP + skill roll together under "Flight Recorder"
        {
          id: 5,
          stepIndex: 6,
          plannerStepIndex: 1,
          turnIndex: 0,
          toolCallId: null,
          toolName: "get_chat_analysis",
          category: "mcp",
          mcpServer: "flight-recorder_recorder",
          skillName: null,
          skillPlugin: null,
          targetPath: null,
          childConversationId: null,
          startedAtMs: t0 + 9_000,
          completedAtMs: t0 + 10_000,
          durationMs: 1_000,
          argsPreview: "flight-recorder_recorder/get_chat_analysis",
          resultBytes: 800,
          estResultTokens: 200,
          attributedInputTokens: 1000,
          compoundedCacheTokens: 4000,
          isError: false,
          errorPreview: null,
          conversationId: "c1"
        },
        {
          id: 6,
          stepIndex: 7,
          plannerStepIndex: 1,
          turnIndex: 0,
          toolCallId: null,
          toolName: "read_file",
          category: "skill",
          mcpServer: null,
          skillName: "flight-recorder",
          skillPlugin: null,
          targetPath: "/proj/skills/flight-recorder/SKILL.md",
          childConversationId: null,
          startedAtMs: t0 + 11_000,
          completedAtMs: t0 + 12_000,
          durationMs: 1_000,
          argsPreview: "",
          resultBytes: 400,
          estResultTokens: 100,
          attributedInputTokens: 500,
          compoundedCacheTokens: 1500,
          isError: false,
          errorPreview: null,
          conversationId: "c1"
        },
        // Standalone MCP server (not in ~/.gemini/config/plugins) rolls multiple methods into one entry
        {
          id: 7,
          stepIndex: 8,
          plannerStepIndex: 1,
          turnIndex: 0,
          toolCallId: null,
          toolName: "emby_get_libraries",
          category: "mcp",
          mcpServer: "emby-mcp",
          skillName: null,
          skillPlugin: null,
          targetPath: null,
          childConversationId: null,
          startedAtMs: t0 + 13_000,
          completedAtMs: t0 + 14_000,
          durationMs: 1_000,
          argsPreview: "emby-mcp/emby_get_libraries",
          resultBytes: 400,
          estResultTokens: 100,
          attributedInputTokens: 600,
          compoundedCacheTokens: 1400,
          isError: false,
          errorPreview: null,
          conversationId: "c1"
        },
        // Gmail skill + Gmail CLI invocation roll together
        {
          id: 8,
          stepIndex: 9,
          plannerStepIndex: 1,
          turnIndex: 0,
          toolCallId: null,
          toolName: "read_file",
          category: "skill",
          mcpServer: null,
          skillName: "gmail",
          skillPlugin: "gmail",
          targetPath: "/x/plugins/gmail/skills/gmail/SKILL.md",
          childConversationId: null,
          startedAtMs: t0 + 15_000,
          completedAtMs: t0 + 16_000,
          durationMs: 1_000,
          argsPreview: "",
          resultBytes: 300,
          estResultTokens: 75,
          attributedInputTokens: 400,
          compoundedCacheTokens: 600,
          isError: false,
          errorPreview: null,
          conversationId: "c1"
        },
        {
          id: 9,
          stepIndex: 11,
          plannerStepIndex: 10,
          turnIndex: 0,
          toolCallId: null,
          toolName: "run_command",
          category: "command",
          mcpServer: null,
          skillName: null,
          skillPlugin: null,
          targetPath: null,
          childConversationId: null,
          startedAtMs: t0 + 17_000,
          completedAtMs: t0 + 19_000,
          durationMs: 2_000,
          argsPreview: 'AGY_ACCOUNT=work gmail readonly read "from:amazon" --max 5',
          resultBytes: 600,
          estResultTokens: 150,
          attributedInputTokens: 1000,
          compoundedCacheTokens: 3000,
          isError: false,
          errorPreview: null,
          conversationId: "c2"
        },
        // Builtin standalone skill remains a Skill entry
        {
          id: 10,
          stepIndex: 12,
          plannerStepIndex: 10,
          turnIndex: 0,
          toolCallId: null,
          toolName: "read_file",
          category: "skill",
          mcpServer: null,
          skillName: "mcp-app-development",
          skillPlugin: "builtin",
          targetPath: "/x/builtin/skills/mcp-app-development/SKILL.md",
          childConversationId: null,
          startedAtMs: t0 + 20_000,
          completedAtMs: t0 + 21_000,
          durationMs: 1_000,
          argsPreview: "",
          resultBytes: 500,
          estResultTokens: 125,
          attributedInputTokens: 200,
          compoundedCacheTokens: 800,
          isError: false,
          errorPreview: null,
          conversationId: "c2"
        }
      ],
      steps,
      DEFAULT_PRICING_RULES,
      registry
    );

    const names = metrics.map((m) => m.name);
    assert.deepEqual(names, [
      "Superpowers",
      "Flight Recorder",
      "Gmail",
      "emby-mcp",
      "mcp-app-development"
    ]);
    // No sub-skills or method names exposed!
    assert.equal(names.includes("test-driven-development"), false);
    assert.equal(names.includes("brainstorming"), false);
    assert.equal(names.includes("get_chat_analysis"), false);
    assert.equal(names.includes("emby_get_libraries"), false);

    assert.equal(metrics[0].kind, "Plugin");
    assert.equal(metrics[0].calls, 3);
    assert.equal(metrics[0].totalTokens, 20_000);
    // [0..4000] merged = 4000 + [5000..6000] = 1000 => 5000ms wall-clock
    assert.equal(metrics[0].totalDurationMs, 5_000);

    assert.equal(metrics[1].kind, "Plugin");
    assert.equal(metrics[1].calls, 2);
    assert.equal(metrics[1].totalTokens, 7_000);

    assert.equal(metrics[2].kind, "Plugin");
    assert.equal(metrics[2].calls, 2);
    assert.equal(metrics[2].chatCount, 2);
    assert.equal(metrics[2].totalTokens, 5_000);

    assert.equal(metrics[4].kind, "Skill");
    assert.equal(metrics[4].totalTokens, 1_000);

    const sumShares = metrics.reduce((s, m) => s + m.tokenShare, 0);
    // Scope-wide context share: 35,000 plugin/skill tokens out of 144,998 total tool context tokens (< 100%)
    assert.ok(Math.abs(sumShares - 35_000 / 144_998) < 1e-6);
    assert.ok(sumShares < 1);

    const merged = mergePluginSkillMetrics([
      { projectPath: "/proj/a", metrics },
      { projectPath: "/proj/b", metrics: metrics.slice(0, 1) }
    ]);
    assert.equal(merged[0].name, "Superpowers");
    assert.equal(merged[0].totalTokens, 40_000);
    assert.equal(merged[0].projectCount, 2);
    assert.equal(merged[1].projectCount, 1);
  } finally {
    clearInstalledPluginsCache();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test("aggregateSkillToolMetrics captures deduplicated errorSamples with counts and chat/step context", () => {
  const t0 = Date.parse("2026-11-23T15:00:00Z");
  const baseCall = {
    plannerStepIndex: 1,
    turnIndex: 0,
    toolCallId: null,
    mcpServer: null,
    skillName: null,
    skillPlugin: null,
    targetPath: null,
    childConversationId: null,
    startedAtMs: t0,
    completedAtMs: t0 + 1000,
    durationMs: 1000,
    resultBytes: 120,
    estResultTokens: 30,
    attributedInputTokens: 100,
    compoundedCacheTokens: 200
  };

  const metrics = aggregateSkillToolMetrics(
    [
      {
        ...baseCall,
        id: 1,
        stepIndex: 2,
        toolName: "run_command",
        category: "command",
        argsPreview: "npm test",
        isError: true,
        errorPreview: "Command exited with code 1.\nTest failed",
        conversationId: "chat-1",
        conversationTitle: "Fix parser"
      },
      {
        ...baseCall,
        id: 2,
        stepIndex: 4,
        toolName: "run_command",
        category: "command",
        argsPreview: "npm test",
        isError: true,
        errorPreview: "command exited with code 1.   Test failed",
        conversationId: "chat-2",
        conversationTitle: "Retry parser"
      },
      {
        ...baseCall,
        id: 3,
        stepIndex: 5,
        toolName: "run_command",
        category: "command",
        argsPreview: "npm run lint",
        isError: true,
        errorPreview: "Command exited with code 2. Lint error",
        conversationId: "chat-2",
        conversationTitle: "Retry parser"
      },
      {
        ...baseCall,
        id: 4,
        stepIndex: 6,
        toolName: "run_command",
        category: "command",
        argsPreview: "npm run typecheck",
        isError: true,
        errorPreview: "Command exited with code 2. Type error",
        conversationId: "chat-2",
        conversationTitle: "Retry parser"
      },
      {
        ...baseCall,
        id: 5,
        stepIndex: 7,
        toolName: "run_command",
        category: "command",
        argsPreview: "npm run build",
        isError: true,
        errorPreview: "Command exited with code 2. Build error",
        conversationId: "chat-2",
        conversationTitle: "Retry parser"
      },
      {
        ...baseCall,
        id: 6,
        stepIndex: 8,
        toolName: "read_file",
        category: "file_read",
        targetPath: "/repo/src/index.ts",
        argsPreview: "/repo/src/index.ts",
        isError: false,
        errorPreview: null,
        conversationId: "chat-1",
        conversationTitle: "Fix parser"
      }
    ],
    [{ stepIndex: 1, model: "gemini-2.5-pro", inputTokens: 100, cacheReadTokens: 0, outputTokens: 50 }],
    DEFAULT_PRICING_RULES
  );

  const cmdMetric = metrics.find((m) => m.name === "run_command");
  assert.ok(cmdMetric);
  assert.equal(cmdMetric.errors, 5);
  assert.ok(cmdMetric.errorSamples);
  assert.equal(cmdMetric.errorSamples.length, 3, "Tool errorSamples must cap at 3");
  assert.equal(cmdMetric.errorSamples[0].count, 2);
  assert.equal(cmdMetric.errorSamples[0].target, "npm test");
  assert.equal(cmdMetric.errorSamples[0].conversationId, "chat-1");
  assert.equal(cmdMetric.errorSamples[0].conversationTitle, "Fix parser");
  assert.equal(cmdMetric.errorSamples[0].stepIndex, 2);

  const readMetric = metrics.find((m) => m.name === "read_file");
  assert.ok(readMetric);
  assert.equal(readMetric.errors, 0);
  assert.equal(readMetric.errorSamples, undefined);
});

test("time-range helpers and dashboard/project filtering slice conversations accurately", () => {
  // Choose a deterministic local reference instant: Nov 23, 2026 15:00 local time
  const refNow = new Date(2026, 10, 23, 15, 0, 0, 0).getTime();
  const midnightToday = new Date(2026, 10, 23, 0, 0, 0, 0).getTime();
  const sevenDaysStart = new Date(2026, 10, 17, 0, 0, 0, 0).getTime();
  const thirtyDaysStart = new Date(2026, 9, 25, 0, 0, 0, 0).getTime();

  assert.equal(computeLocalPresetSinceMs("all", refNow), null);
  assert.equal(computeLocalPresetSinceMs("5h", refNow), refNow - FIVE_HOURS_MS);
  assert.equal(computeLocalPresetSinceMs("today", refNow), midnightToday);
  assert.equal(computeLocalPresetSinceMs("7d", refNow), sevenDaysStart);
  assert.equal(computeLocalPresetSinceMs("30d", refNow), thirtyDaysStart);

  const fiveHourSummary = formatTimeRangeSummary(
    {
      preset: "5h",
      sinceMs: refNow - FIVE_HOURS_MS,
      untilMs: refNow,
      firstActivityMs: 0,
      lastActivityMs: 0
    },
    true
  );
  assert.equal(fiveHourSummary.label, "Last 5 hours");
  assert.ok(fiveHourSummary.span && fiveHourSummary.span.includes("–"));

  const customSince = midnightToday - 3_600_000;
  assert.deepEqual(
    resolveTimeRangeBounds({ preset: "today", sinceMs: customSince, untilMs: refNow }),
    { preset: "today", sinceMs: customSince, untilMs: refNow }
  );
  assert.deepEqual(
    resolveTimeRangeBounds({ preset: "all", sinceMs: customSince, untilMs: refNow }),
    { preset: "all", sinceMs: null, untilMs: refNow }
  );

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-timerange-"));
  const db = new TrackerDatabase(tmpDir);
  try {
    const insertConv = (
      id: string,
      title: string,
      projectPath: string,
      startedAtMs: number,
      endedAtMs: number,
      inputTokens: number
    ) => {
      db.upsertConversation({
        conversationId: id,
        title,
        surface: "antigravity",
        transcriptPath: `/tmp/${id}.jsonl`,
        projectPath,
        projectSource: "hook",
        parentConversationId: null,
        subagentRole: null,
        subagentType: null,
        startedAtMs,
        endedAtMs,
        terminationReason: "stop",
        models: ["gemini-2.5-pro"],
        slashCommands: [],
        skillsUsed: [],
        hasLiveHooks: false,
        hasTokenTelemetry: true,
        inputTokens,
        cacheReadTokens: 0,
        outputTokens: 100,
        peakContextTokens: inputTokens,
        activeMs: 5_000,
        modelMs: 4_000,
        toolWallMs: 1_000,
        toolSumMs: 1_000,
        userIdleMs: 0,
        wallClockMs: endedAtMs - startedAtMs,
        errorCount: 0,
        turns: [],
        plannerSteps: [
          {
            stepIndex: 1,
            turnIndex: 0,
            model: "gemini-2.5-pro",
            createdAtMs: endedAtMs - 4_000,
            completedAtMs: endedAtMs,
            modelDurationMs: 4_000,
            thinkingChars: 100,
            contentChars: 100,
            inputTokens,
            cacheReadTokens: 0,
            outputTokens: 100,
            totalContextTokens: inputTokens,
            cacheHitRatio: 0,
            toolCallCount: 0,
            status: "DONE",
            attributedSummary: "Work",
            isCacheMiss: false,
            cacheMissCause: null
          }
        ],
        toolCalls: [],
        diagnostics: [],
        filesTouched: [],
        indexedAtMs: endedAtMs
      });
    };

    // 1. Conversation strictly today
    insertConv(
      "conv-today",
      "Today work",
      "/proj/alpha",
      midnightToday + 3_600_000,
      midnightToday + 7_200_000,
      1_000
    );
    // 2. Conversation spanning midnight (started yesterday, ended today -> counts in Today)
    insertConv(
      "conv-midnight",
      "Overnight work",
      "/proj/alpha",
      midnightToday - 1_800_000,
      midnightToday + 900_000,
      2_000
    );
    // 3. Conversation 5 days ago
    insertConv(
      "conv-5d",
      "Five days ago",
      "/proj/beta",
      midnightToday - 5 * 86_400_000 + 1_000,
      midnightToday - 5 * 86_400_000 + 6_000,
      4_000
    );
    // 4. Conversation 45 days ago
    insertConv(
      "conv-45d",
      "Old work",
      "/proj/gamma",
      midnightToday - 45 * 86_400_000,
      midnightToday - 45 * 86_400_000 + 6_000,
      8_000
    );

    const dashAll = buildDashboardData(db, { preset: "all", untilMs: refNow });
    assert.equal(dashAll.totals.projectCount, 3);
    assert.equal(dashAll.totals.chatCount, 4);
    assert.equal(dashAll.timeRange.preset, "all");
    assert.equal(dashAll.timeRange.sinceMs, null);
    assert.equal(dashAll.timeRange.firstActivityMs, midnightToday - 45 * 86_400_000);
    assert.equal(dashAll.timeRange.lastActivityMs, midnightToday + 7_200_000);

    const dashToday = buildDashboardData(db, {
      preset: "today",
      sinceMs: midnightToday,
      untilMs: refNow
    });
    assert.equal(dashToday.totals.projectCount, 1);
    assert.equal(dashToday.totals.chatCount, 2);
    assert.equal(dashToday.totals.tokens.inputTokens, 3_000);
    assert.equal(dashToday.recentChats.length, 2);
    assert.equal(dashToday.timeRange.preset, "today");
    assert.equal(dashToday.timeRange.sinceMs, midnightToday);

    const dash7d = buildDashboardData(db, {
      preset: "7d",
      sinceMs: sevenDaysStart,
      untilMs: refNow
    });
    assert.equal(dash7d.totals.projectCount, 2);
    assert.equal(dash7d.totals.chatCount, 3);
    assert.equal(dash7d.totals.tokens.inputTokens, 7_000);

    const dash30d = buildDashboardData(db, {
      preset: "30d",
      sinceMs: thirtyDaysStart,
      untilMs: refNow
    });
    assert.equal(dash30d.totals.projectCount, 2);
    assert.equal(dash30d.totals.chatCount, 3);

    // Project exists all-time (/proj/gamma) but has 0 chats in Today -> non-null empty ProjectDetail
    const emptyProj = buildProjectDetail(db, "/proj/gamma", {
      preset: "today",
      sinceMs: midnightToday,
      untilMs: refNow
    });
    assert.ok(emptyProj);
    assert.equal(emptyProj.summary.chatCount, 0);
    assert.equal(emptyProj.summary.tokens.estimatedCostUsd, 0);
    assert.deepEqual(emptyProj.chats, []);
    assert.equal(emptyProj.timeRange.preset, "today");

    // Non-existent project still returns null
    assert.equal(
      buildProjectDetail(db, "/proj/does-not-exist", {
        preset: "today",
        sinceMs: midnightToday,
        untilMs: refNow
      }),
      null
    );

    // Date-span formatting
    const sameDaySpan = fmtDateSpan(
      new Date(2026, 10, 23, 9, 0).getTime(),
      new Date(2026, 10, 23, 18, 0).getTime(),
      refNow
    );
    assert.ok(sameDaySpan.includes("23"));
    assert.equal(sameDaySpan.includes("2026"), false);

    const crossYearSpan = fmtDateSpan(
      new Date(2025, 11, 20, 12, 0).getTime(),
      new Date(2026, 0, 5, 12, 0).getTime(),
      refNow
    );
    assert.ok(crossYearSpan.includes("2025"));
    assert.ok(crossYearSpan.includes("2026"));

    const emptyAllSummary = formatTimeRangeSummary(
      { preset: "all", sinceMs: null, untilMs: refNow, firstActivityMs: 0, lastActivityMs: 0 },
      false
    );
    assert.deepEqual(emptyAllSummary, { label: "All time", span: null });
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("computeContextHealth and ContextHealthSummary aggregate calibrated <80%/≥80%/≥95% ceilings, compactions, and legacy chats", () => {
  const unitHealth = computeContextHealth(
    [
      { hasTokenTelemetry: true, peakContextTokens: 80_000 },
      { hasTokenTelemetry: true, peakContextTokens: 210_000 },
      { hasTokenTelemetry: true, peakContextTokens: 270_000 },
      { hasTokenTelemetry: false, peakContextTokens: 999_000 },
      { hasTokenTelemetry: true, peakContextTokens: 0 }
    ],
    2
  );
  assert.equal(unitHealth.measuredChatCount, 3);
  assert.equal(unitHealth.avgPeakContextTokens, Math.round((80_000 + 210_000 + 270_000) / 3));
  assert.equal(unitHealth.maxPeakContextTokens, 270_000);
  assert.equal(unitHealth.under80PctCount, 1);
  assert.ok(Math.abs(unitHealth.under80PctRatio - 1 / 3) < 1e-9);
  assert.equal(unitHealth.warning80PctChats, 2);
  assert.equal(unitHealth.critical95PctChats, 1);
  assert.ok(
    Math.abs(
      unitHealth.avgPeakFillRatio -
        (80_000 + 210_000 + 270_000) / (3 * 256_000)
    ) < 1e-9
  );
  assert.equal(unitHealth.compactionEventCount, 2);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fr-ctx-health-"));
  try {
    const db = new TrackerDatabase(tmpDir);
    const t0 = Date.parse("2026-11-23T10:00:00Z");

    const addConv = (opts: {
      id: string;
      projectPath: string;
      hasTokenTelemetry: boolean;
      peakContextTokens: number;
      compactionResets?: number;
      ttlMisses?: number;
    }) => {
      const steps = [] as Array<{
        stepIndex: number;
        turnIndex: number;
        model: string;
        createdAtMs: number;
        completedAtMs: number;
        modelDurationMs: number;
        thinkingChars: number;
        contentChars: number;
        inputTokens: number;
        cacheReadTokens: number;
        outputTokens: number;
        totalContextTokens: number;
        cacheHitRatio: number;
        toolCallCount: number;
        status: string;
        attributedSummary: string;
        isCacheMiss: boolean;
        cacheMissCause: string | null;
        isCompaction?: boolean;
        compactedTokens?: number;
      }>;
      let stepIdx = 1;
      for (let i = 0; i < (opts.compactionResets ?? 0); i++) {
        steps.push({
          stepIndex: stepIdx++,
          turnIndex: 0,
          model: "gemini-2.5-pro",
          createdAtMs: t0 + stepIdx * 1_000,
          completedAtMs: t0 + stepIdx * 1_000 + 500,
          modelDurationMs: 500,
          thinkingChars: 10,
          contentChars: 10,
          inputTokens: opts.peakContextTokens,
          cacheReadTokens: 0,
          outputTokens: 50,
          totalContextTokens: opts.peakContextTokens,
          cacheHitRatio: 0,
          toolCallCount: 0,
          status: "DONE",
          attributedSummary: "Compaction",
          isCacheMiss: true,
          cacheMissCause: "Context compaction (-100.0k)",
          isCompaction: true,
          compactedTokens: 100_000
        });
      }
      for (let i = 0; i < (opts.ttlMisses ?? 0); i++) {
        steps.push({
          stepIndex: stepIdx++,
          turnIndex: 1,
          model: "gemini-2.5-pro",
          createdAtMs: t0 + stepIdx * 1_000,
          completedAtMs: t0 + stepIdx * 1_000 + 500,
          modelDurationMs: 500,
          thinkingChars: 10,
          contentChars: 10,
          inputTokens: 1_000,
          cacheReadTokens: 0,
          outputTokens: 50,
          totalContextTokens: opts.peakContextTokens,
          cacheHitRatio: 0,
          toolCallCount: 0,
          status: "DONE",
          attributedSummary: "TTL",
          isCacheMiss: true,
          cacheMissCause: "Idle gap expired prompt cache TTL"
        });
      }
      if (steps.length === 0) {
        steps.push({
          stepIndex: 1,
          turnIndex: 0,
          model: "gemini-2.5-pro",
          createdAtMs: t0,
          completedAtMs: t0 + 1_000,
          modelDurationMs: 1_000,
          thinkingChars: 10,
          contentChars: 10,
          inputTokens: opts.hasTokenTelemetry ? opts.peakContextTokens : 0,
          cacheReadTokens: 0,
          outputTokens: 50,
          totalContextTokens: opts.hasTokenTelemetry ? opts.peakContextTokens : 0,
          cacheHitRatio: 0,
          toolCallCount: 0,
          status: "DONE",
          attributedSummary: "Work",
          isCacheMiss: false,
          cacheMissCause: null
        });
      }

      db.upsertConversation({
        conversationId: opts.id,
        title: opts.id,
        surface: "antigravity",
        transcriptPath: `/tmp/${opts.id}.jsonl`,
        projectPath: opts.projectPath,
        projectSource: "hook",
        parentConversationId: null,
        subagentRole: null,
        subagentType: null,
        startedAtMs: t0,
        endedAtMs: t0 + 5_000,
        terminationReason: "stop",
        models: ["gemini-2.5-pro"],
        slashCommands: [],
        skillsUsed: [],
        hasLiveHooks: false,
        hasTokenTelemetry: opts.hasTokenTelemetry,
        inputTokens: opts.hasTokenTelemetry ? opts.peakContextTokens : 0,
        cacheReadTokens: 0,
        outputTokens: 50,
        peakContextTokens: opts.peakContextTokens,
        activeMs: 1_000,
        modelMs: 1_000,
        toolWallMs: 0,
        toolSumMs: 0,
        userIdleMs: 0,
        wallClockMs: 5_000,
        errorCount: 0,
        turns: [],
        plannerSteps: steps,
        toolCalls: [],
        diagnostics: [],
        filesTouched: [],
        indexedAtMs: t0 + 5_000
      });
    };

    // Proj A: 1 healthy (<200k), 1 >=200k + 1 compaction reset + 1 TTL miss
    addConv({
      id: "ctx-a1",
      projectPath: "/proj/ctx-a",
      hasTokenTelemetry: true,
      peakContextTokens: 100_000
    });
    addConv({
      id: "ctx-a2",
      projectPath: "/proj/ctx-a",
      hasTokenTelemetry: true,
      peakContextTokens: 220_000,
      compactionResets: 1,
      ttlMisses: 1
    });
    // Legacy chat should be excluded from measuredChatCount and avg
    addConv({
      id: "ctx-a-legacy",
      projectPath: "/proj/ctx-a",
      hasTokenTelemetry: false,
      peakContextTokens: 0
    });

    // Proj B: 1 >=256k with 2 compaction resets
    addConv({
      id: "ctx-b1",
      projectPath: "/proj/ctx-b",
      hasTokenTelemetry: true,
      peakContextTokens: 280_000,
      compactionResets: 2
    });

    const projA = buildProjectDetail(db, "/proj/ctx-a");
    assert.ok(projA);
    assert.equal(projA.summary.contextHealth.measuredChatCount, 2);
    assert.equal(projA.summary.contextHealth.avgPeakContextTokens, 160_000);
    assert.equal(projA.summary.contextHealth.maxPeakContextTokens, 220_000);
    assert.equal(projA.summary.contextHealth.under80PctCount, 1);
    assert.equal(projA.summary.contextHealth.under80PctRatio, 0.5);
    assert.equal(projA.summary.contextHealth.warning80PctChats, 1);
    assert.equal(projA.summary.contextHealth.critical95PctChats, 0);
    assert.equal(projA.summary.contextHealth.compactionEventCount, 1);

    // Global totals should average across all 3 measured chats directly: (100k + 220k + 280k) / 3 = 200k
    const dash = buildDashboardData(db);
    assert.equal(dash.totals.contextHealth.measuredChatCount, 3);
    assert.equal(dash.totals.contextHealth.avgPeakContextTokens, 200_000);
    assert.equal(dash.totals.contextHealth.maxPeakContextTokens, 280_000);
    assert.equal(dash.totals.contextHealth.under80PctCount, 1);
    assert.equal(dash.totals.contextHealth.warning80PctChats, 2);
    assert.equal(dash.totals.contextHealth.critical95PctChats, 1);
    assert.equal(dash.totals.contextHealth.compactionEventCount, 3);

    db.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("computePriorTimeRangeBounds, buildDashboardData/buildProjectDetail periodComparison, and delta formatters handle window boundaries and edge cases", () => {
  const refNow = new Date(2026, 10, 24, 15, 0, 0).getTime();
  const todaySince = computeLocalPresetSinceMs("today", refNow)!;
  const sevenSince = computeLocalPresetSinceMs("7d", refNow)!;
  const thirtySince = computeLocalPresetSinceMs("30d", refNow)!;

  assert.equal(
    computePriorTimeRangeBounds({ preset: "all", sinceMs: null, untilMs: refNow }),
    null
  );

  const fiveHoursSince = computeLocalPresetSinceMs("5h", refNow)!;
  const prior5h = computePriorTimeRangeBounds({
    preset: "5h",
    sinceMs: fiveHoursSince,
    untilMs: refNow
  });
  assert.ok(prior5h);
  assert.equal(prior5h.label, "vs prior 5h");
  assert.equal(prior5h.priorUntilMs, fiveHoursSince);
  assert.equal(prior5h.priorSinceMs, fiveHoursSince - FIVE_HOURS_MS);

  const priorToday = computePriorTimeRangeBounds({
    preset: "today",
    sinceMs: todaySince,
    untilMs: refNow
  });
  assert.ok(priorToday);
  assert.equal(priorToday.label, "vs yesterday");
  assert.equal(priorToday.priorUntilMs, todaySince);
  assert.equal(
    priorToday.priorSinceMs,
    new Date(2026, 10, 23, 0, 0, 0).getTime()
  );

  const prior7d = computePriorTimeRangeBounds({
    preset: "7d",
    sinceMs: sevenSince,
    untilMs: refNow
  });
  assert.ok(prior7d);
  assert.equal(prior7d.label, "vs prior 7d");
  assert.equal(prior7d.priorUntilMs, sevenSince);

  const prior30d = computePriorTimeRangeBounds({
    preset: "30d",
    sinceMs: thirtySince,
    untilMs: refNow
  });
  assert.ok(prior30d);
  assert.equal(prior30d.label, "vs prior 30d");
  assert.equal(prior30d.priorUntilMs, thirtySince);

  // UI delta formatter edge cases
  assert.equal(fmtDeltaPct(null), null);
  assert.equal(fmtDeltaPct(Number.NaN), null);
  assert.equal(fmtDeltaPct(0), "0%");
  assert.equal(fmtDeltaPct(0.134), "+13%");
  assert.equal(fmtDeltaPct(-0.256), "-26%");
  assert.equal(fmtDeltaPct(12.5), ">+999%");
  assert.equal(fmtDeltaPct(-12.5), "<-999%");

  assert.equal(fmtDeltaPp(null), null);
  assert.equal(fmtDeltaPp(0.2), null);
  assert.equal(fmtDeltaPp(6.4), "+6pp");
  assert.equal(fmtDeltaPp(-4.6), "-5pp");

  assert.equal(deltaBadgeTone(-0.1, "lower-is-better"), "success");
  assert.equal(deltaBadgeTone(0.1, "lower-is-better"), "warning");
  assert.equal(deltaBadgeTone(0.1, "higher-is-better"), "success");
  assert.equal(deltaBadgeTone(-0.1, "higher-is-better"), "warning");
  assert.equal(deltaBadgeTone(0.002, "lower-is-better"), "neutral");
  assert.equal(deltaBadgeTone(0.5, "neutral"), "neutral");
  assert.equal(deltaBadgeTone(null, "lower-is-better"), "neutral");

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fr-period-cmp-"));
  const db = new TrackerDatabase(tmpDir);
  try {
    const insertConv = (opts: {
      id: string;
      projectPath: string;
      endedAtMs: number;
      model: string;
      inputTokens: number;
      cacheReadTokens: number;
      outputTokens: number;
      peakContextTokens: number;
      activeMs: number;
    }) => {
      const startMs = opts.endedAtMs - opts.activeMs;
      const denom = opts.inputTokens + opts.cacheReadTokens;
      db.upsertConversation({
        conversationId: opts.id,
        title: opts.id,
        surface: "antigravity",
        transcriptPath: `/tmp/${opts.id}.jsonl`,
        projectPath: opts.projectPath,
        projectSource: "hook",
        parentConversationId: null,
        subagentRole: null,
        subagentType: null,
        startedAtMs: startMs,
        endedAtMs: opts.endedAtMs,
        terminationReason: "stop",
        models: [opts.model],
        slashCommands: [],
        skillsUsed: [],
        hasLiveHooks: false,
        hasTokenTelemetry: true,
        inputTokens: opts.inputTokens,
        cacheReadTokens: opts.cacheReadTokens,
        outputTokens: opts.outputTokens,
        peakContextTokens: opts.peakContextTokens,
        activeMs: opts.activeMs,
        modelMs: opts.activeMs,
        toolWallMs: 0,
        toolSumMs: 0,
        userIdleMs: 0,
        wallClockMs: opts.activeMs,
        errorCount: 0,
        turns: [],
        plannerSteps: [
          {
            stepIndex: 1,
            turnIndex: 0,
            model: opts.model,
            createdAtMs: startMs,
            completedAtMs: opts.endedAtMs,
            modelDurationMs: opts.activeMs,
            thinkingChars: 100,
            contentChars: 100,
            inputTokens: opts.inputTokens,
            cacheReadTokens: opts.cacheReadTokens,
            outputTokens: opts.outputTokens,
            totalContextTokens: opts.peakContextTokens,
            cacheHitRatio: denom > 0 ? opts.cacheReadTokens / denom : 0,
            toolCallCount: 0,
            status: "DONE",
            attributedSummary: "Work",
            isCacheMiss: false,
            cacheMissCause: null
          }
        ],
        toolCalls: [],
        diagnostics: [],
        filesTouched: [],
        indexedAtMs: opts.endedAtMs
      });
    };

    // Boundary check: ends EXACTLY at todaySince -> belongs only to Today, NOT yesterday
    insertConv({
      id: "curr-boundary",
      projectPath: "/proj/cmp-a",
      endedAtMs: todaySince,
      model: "gemini-2.5-pro",
      inputTokens: 20_000,
      cacheReadTokens: 80_000, // 80% cache hit
      outputTokens: 1_000,
      peakContextTokens: 100_000,
      activeMs: 5_000
    });
    // Yesterday conversation in /proj/cmp-a
    insertConv({
      id: "prev-1",
      projectPath: "/proj/cmp-a",
      endedAtMs: todaySince - 3_600_000,
      model: "gemini-2.5-pro",
      inputTokens: 50_000,
      cacheReadTokens: 150_000, // 75% cache hit
      outputTokens: 2_000,
      peakContextTokens: 200_000,
      activeMs: 10_000
    });
    // /proj/cmp-b was active yesterday ONLY (dropped to 0 today -> -100% in ProjectDetail)
    insertConv({
      id: "prev-b-only",
      projectPath: "/proj/cmp-b",
      endedAtMs: todaySince - 7_200_000,
      model: "gemini-2.5-pro",
      inputTokens: 10_000,
      cacheReadTokens: 10_000,
      outputTokens: 500,
      peakContextTokens: 50_000,
      activeMs: 4_000
    });
    // /proj/cmp-unpriced has an unpriced model in prior window -> suppresses costDeltaPct
    insertConv({
      id: "curr-u",
      projectPath: "/proj/cmp-unpriced",
      endedAtMs: todaySince + 3_600_000,
      model: "gemini-2.5-pro",
      inputTokens: 10_000,
      cacheReadTokens: 0,
      outputTokens: 100,
      peakContextTokens: 10_000,
      activeMs: 2_000
    });
    insertConv({
      id: "prev-u",
      projectPath: "/proj/cmp-unpriced",
      endedAtMs: todaySince - 1_000,
      model: "custom-unknown-model-xyz",
      inputTokens: 10_000,
      cacheReadTokens: 0,
      outputTokens: 100,
      peakContextTokens: 10_000,
      activeMs: 2_000
    });

    // 1. "all" preset returns null periodComparison
    assert.equal(buildDashboardData(db, { preset: "all", untilMs: refNow }).periodComparison, null);
    const projAll = buildProjectDetail(db, "/proj/cmp-a", { preset: "all", untilMs: refNow });
    assert.ok(projAll);
    assert.equal(projAll.periodComparison, null);

    // 2. Project /proj/cmp-a Today vs yesterday (boundary not double-counted)
    const projAToday = buildProjectDetail(db, "/proj/cmp-a", {
      preset: "today",
      sinceMs: todaySince,
      untilMs: refNow
    });
    assert.ok(projAToday);
    assert.ok(projAToday.periodComparison);
    assert.equal(projAToday.periodComparison.hasPriorActivity, true);
    assert.equal(projAToday.periodComparison.label, "vs yesterday");
    assert.equal(projAToday.periodComparison.priorChatCount, 1);
    assert.equal(projAToday.periodComparison.priorTotalTokens, 202_000);
    assert.equal(projAToday.periodComparison.priorFreshOutputTokens, 52_000);
    assert.equal(projAToday.periodComparison.priorActiveMs, 10_000);
    assert.equal(projAToday.periodComparison.priorAvgPeakContextTokens, 200_000);
    assert.equal(projAToday.periodComparison.chatsDeltaPct, 0);
    assert.ok(
      Math.abs((projAToday.periodComparison.tokensDeltaPct ?? 0) - -0.5) < 1e-9
    );
    assert.ok(
      Math.abs((projAToday.periodComparison.freshOutputDeltaPct ?? 0) - -31 / 52) < 1e-9
    );
    assert.equal(projAToday.periodComparison.cacheHitDeltaPp, 5); // 80% vs 75%
    assert.ok(
      Math.abs((projAToday.periodComparison.activeMsDeltaPct ?? 0) - -0.5) < 1e-9
    );
    assert.ok(
      Math.abs((projAToday.periodComparison.avgPeakContextDeltaPct ?? 0) - -0.5) < 1e-9
    );
    assert.ok(projAToday.periodComparison.costDeltaPct !== null && projAToday.periodComparison.costDeltaPct < 0);

    // 3. Project /proj/cmp-b Today: 0 chats today vs 1 yesterday -> -100% (-1)
    const projBToday = buildProjectDetail(db, "/proj/cmp-b", {
      preset: "today",
      sinceMs: todaySince,
      untilMs: refNow
    });
    assert.ok(projBToday?.periodComparison);
    assert.equal(projBToday.periodComparison.hasPriorActivity, true);
    assert.equal(projBToday.periodComparison.chatsDeltaPct, -1);
    assert.equal(projBToday.periodComparison.tokensDeltaPct, -1);
    assert.equal(projBToday.periodComparison.freshOutputDeltaPct, -1);
    assert.equal(projBToday.periodComparison.activeMsDeltaPct, -1);
    assert.equal(projBToday.periodComparison.costDeltaPct, -1);
    assert.equal(projBToday.periodComparison.cacheHitDeltaPp, null);
    assert.equal(projBToday.periodComparison.avgPeakContextDeltaPct, null);

    // 4. Unpriced model in prior suppresses costDeltaPct
    const projUToday = buildProjectDetail(db, "/proj/cmp-unpriced", {
      preset: "today",
      sinceMs: todaySince,
      untilMs: refNow
    });
    assert.ok(projUToday?.periodComparison);
    assert.equal(projUToday.periodComparison.costDeltaPct, null);

    // 5. Global dashboard periodComparison for 30d when prior 30d has no activity -> hasPriorActivity: false
    const dash30d = buildDashboardData(db, {
      preset: "30d",
      sinceMs: thirtySince,
      untilMs: refNow
    });
    assert.ok(dash30d.periodComparison);
    assert.equal(dash30d.periodComparison.label, "vs prior 30d");
    assert.equal(dash30d.periodComparison.hasPriorActivity, false);
    assert.equal(dash30d.periodComparison.tokensDeltaPct, null);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("analyzeConversation prioritizes transcript model > hookEvents[].modelName > USER_SETTINGS_CHANGE > unknown", () => {
  const t0 = Date.parse("2026-11-20T10:00:00Z");
  const parsed: ParsedTranscript = {
    conversationId: "conv-precedence",
    transcriptPath: "/tmp/precedence.jsonl",
    title: "Model precedence",
    startedAtMs: t0,
    endedAtMs: t0 + 20_000,
    models: ["gemini-4-neon-xhigh", "gemini-4-carbon-medium"],
    slashCommands: [],
    candidatePaths: [],
    turns: [
      {
        turnIndex: 0,
        stepIndex: 0,
        createdAtMs: t0,
        promptText: "Start",
        promptPreview: "Start",
        promptBytes: 5,
        slashCommand: null
      }
    ],
    plannerSteps: [
      {
        stepIndex: 1,
        turnIndex: 0,
        model: "gemini-4-neon-xhigh",
        modelSource: "transcript",
        createdAtMs: t0 + 1_000,
        thinkingChars: 10,
        contentChars: 20,
        inputTokens: 1000,
        cacheReadTokens: 0,
        outputTokens: 50,
        totalContextTokens: 1000,
        toolCallCount: 0,
        status: "DONE"
      },
      {
        stepIndex: 2,
        turnIndex: 0,
        model: "gemini-4-carbon-medium",
        modelSource: "settings_change",
        createdAtMs: t0 + 5_000,
        thinkingChars: 10,
        contentChars: 20,
        inputTokens: 1000,
        cacheReadTokens: 0,
        outputTokens: 50,
        totalContextTokens: 1000,
        toolCallCount: 0,
        status: "DONE"
      },
      {
        stepIndex: 3,
        turnIndex: 0,
        model: "gemini-4-carbon-medium",
        modelSource: "settings_change",
        createdAtMs: t0 + 9_000,
        thinkingChars: 10,
        contentChars: 20,
        inputTokens: 1000,
        cacheReadTokens: 0,
        outputTokens: 50,
        totalContextTokens: 1000,
        toolCallCount: 0,
        status: "DONE"
      },
      {
        stepIndex: 4,
        turnIndex: 0,
        model: "unknown",
        modelSource: "unknown",
        createdAtMs: t0 + 15_000,
        thinkingChars: 10,
        contentChars: 20,
        inputTokens: 1000,
        cacheReadTokens: 0,
        outputTokens: 50,
        totalContextTokens: 1000,
        toolCallCount: 0,
        status: "DONE"
      }
    ],
    toolCalls: []
  };

  const makeHook = (
    id: number,
    tsMs: number,
    stepIdx: number | null,
    modelName: string | null
  ): HookEventRow => ({
    id,
    tsMs,
    hookEventName: "PostInvocation",
    conversationId: "conv-precedence",
    workspacePaths: [],
    transcriptPath: null,
    modelName,
    cwd: null,
    stepIdx,
    invocationNum: null,
    terminationReason: null,
    error: null,
    lastUserInput: null,
    toolCallId: null,
    toolName: null,
    argBytes: null
  });

  const hooks: HookEventRow[] = [
    // Exact stepIdx=1 tries to set another model, but transcript model must win
    makeHook(1, t0 + 1_000, 1, "gemini-2.5-flash"),
    // Exact stepIdx=2 overrides settings_change fallback
    makeHook(2, t0 + 5_000, 2, "gemini-4-hydrogen-high")
  ];

  const analyzed = analyzeConversation(parsed, hooks, {
    surface: "antigravity",
    projectPath: "/repo/prec",
    projectSource: "hook",
    parentConversationId: null,
    subagentRole: null,
    subagentType: null
  });

  assert.equal(analyzed.plannerSteps[0].model, "gemini-4-neon-xhigh");
  assert.equal(analyzed.plannerSteps[1].model, "gemini-4-hydrogen-high");
  // Step 3 and Step 4 match latest preceding usable hook event by timestamp
  assert.equal(analyzed.plannerSteps[2].model, "gemini-4-hydrogen-high");
  assert.equal(analyzed.plannerSteps[3].model, "gemini-4-hydrogen-high");
  assert.deepEqual(analyzed.models, [
    "gemini-4-neon-xhigh",
    "gemini-4-hydrogen-high"
  ]);

  // "auto" / "unknown" hook modelNames must be ignored so settings_change and unknown apply
  const analyzedAutoOnlyHooks = analyzeConversation(
    parsed,
    [
      makeHook(3, t0 + 9_000, 3, "auto"),
      makeHook(4, t0 + 15_000, 4, "unknown")
    ],
    {
      surface: "antigravity",
      projectPath: "/repo/prec",
      projectSource: "hook",
      parentConversationId: null,
      subagentRole: null,
      subagentType: null
    }
  );
  assert.equal(analyzedAutoOnlyHooks.plannerSteps[0].model, "gemini-4-neon-xhigh");
  assert.equal(analyzedAutoOnlyHooks.plannerSteps[1].model, "gemini-4-carbon-medium");
  assert.equal(analyzedAutoOnlyHooks.plannerSteps[2].model, "gemini-4-carbon-medium");
  assert.equal(analyzedAutoOnlyHooks.plannerSteps[3].model, "unknown");
  assert.deepEqual(analyzedAutoOnlyHooks.models, [
    "gemini-4-neon-xhigh",
    "gemini-4-carbon-medium"
  ]);
});

test("buildConversationDetail and get_chat_analysis expose combinedModelBreakdown and subagentModelBreakdown", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-orch-submodels-"));
  const db = new TrackerDatabase(tmpDir);
  const t0 = Date.parse("2026-11-24T14:00:00Z");

  try {
    const parentConv = analyzeConversation(
      {
        conversationId: "orch-parent",
        transcriptPath: "/tmp/orch-parent.jsonl",
        title: "Build Orchestrated Feature",
        startedAtMs: t0,
        endedAtMs: t0 + 10_000,
        models: ["gemini-4-neon-xhigh"],
        slashCommands: [],
        candidatePaths: [],
        turns: [
          {
            turnIndex: 0,
            stepIndex: 0,
            createdAtMs: t0,
            promptText: "Build feature",
            promptPreview: "Build feature",
            promptBytes: 13,
            slashCommand: null
          }
        ],
        plannerSteps: [
          {
            stepIndex: 1,
            turnIndex: 0,
            model: "gemini-4-neon-xhigh",
            createdAtMs: t0,
            thinkingChars: 100,
            contentChars: 50,
            inputTokens: 10_000,
            cacheReadTokens: 0,
            outputTokens: 500,
            totalContextTokens: 10_000,
            toolCallCount: 0,
            status: "DONE"
          }
        ],
        toolCalls: []
      },
      [],
      {
        surface: "antigravity",
        projectPath: "/repo/orch",
        projectSource: "hook",
        parentConversationId: null,
        subagentRole: null,
        subagentType: null
      }
    );

    const sub1 = analyzeConversation(
      {
        conversationId: "orch-sub-1",
        transcriptPath: "/tmp/orch-sub-1.jsonl",
        title: "Implementer",
        startedAtMs: t0 + 1_000,
        endedAtMs: t0 + 6_000,
        models: ["gemini-4-hydrogen-tiered-high"],
        slashCommands: [],
        candidatePaths: [],
        turns: [
          {
            turnIndex: 0,
            stepIndex: 0,
            createdAtMs: t0 + 1_000,
            promptText: "Implement",
            promptPreview: "Implement",
            promptBytes: 9,
            slashCommand: null
          }
        ],
        plannerSteps: [
          {
            stepIndex: 1,
            turnIndex: 0,
            model: "gemini-4-hydrogen-tiered-high",
            createdAtMs: t0 + 1_000,
            thinkingChars: 40,
            contentChars: 100,
            inputTokens: 20_000,
            cacheReadTokens: 9_000,
            outputTokens: 500,
            totalContextTokens: 29_000,
            toolCallCount: 0,
            status: "DONE"
          }
        ],
        toolCalls: []
      },
      [],
      {
        surface: "antigravity",
        projectPath: "/repo/orch",
        projectSource: "parent",
        parentConversationId: "orch-parent",
        subagentRole: "Implementer",
        subagentType: "self"
      }
    );

    const sub2 = analyzeConversation(
      {
        conversationId: "orch-sub-2",
        transcriptPath: "/tmp/orch-sub-2.jsonl",
        title: "Reviewer",
        startedAtMs: t0 + 6_000,
        endedAtMs: t0 + 9_000,
        models: ["gemini-4-carbon-high"],
        slashCommands: [],
        candidatePaths: [],
        turns: [
          {
            turnIndex: 0,
            stepIndex: 0,
            createdAtMs: t0 + 6_000,
            promptText: "Review",
            promptPreview: "Review",
            promptBytes: 6,
            slashCommand: null
          }
        ],
        plannerSteps: [
          {
            stepIndex: 1,
            turnIndex: 0,
            model: "gemini-4-carbon-high",
            createdAtMs: t0 + 6_000,
            thinkingChars: 20,
            contentChars: 60,
            inputTokens: 9_000,
            cacheReadTokens: 0,
            outputTokens: 1_000,
            totalContextTokens: 9_000,
            toolCallCount: 0,
            status: "DONE"
          }
        ],
        toolCalls: []
      },
      [],
      {
        surface: "antigravity",
        projectPath: "/repo/orch",
        projectSource: "parent",
        parentConversationId: "orch-parent",
        subagentRole: "Reviewer",
        subagentType: "self"
      }
    );

    db.upsertConversation(parentConv);
    db.upsertConversation(sub1);
    db.upsertConversation(sub2);

    const detail = buildConversationDetail(db, "orch-parent");
    assert.ok(detail);
    assert.equal(detail.summary.modelBreakdown.length, 1);
    assert.equal(detail.summary.modelBreakdown[0].model, "gemini-4-neon-xhigh");
    assert.equal(detail.subagentModelBreakdown?.length, 2);
    assert.equal(detail.subagentModelBreakdown?.[0].model, "gemini-4-hydrogen-tiered-high");
    assert.equal(detail.subagentModelBreakdown?.[1].model, "gemini-4-carbon-high");
    assert.equal(detail.combinedModelBreakdown?.length, 3);
    assert.equal(detail.combinedModelBreakdown?.[0].model, "gemini-4-hydrogen-tiered-high");
    assert.equal(detail.combinedModelBreakdown?.[0].totalTokens, 29_500);

    const srv = createTrackerMcpServer({
      db,
      dataDir: tmpDir,
      uiHtmlPath: path.join(tmpDir, "missing.html"),
      brainRoots: []
    });
    const cli = new Client({ name: "orch-test", version: "1.0.0" });
    const [cTrans, sTrans] = InMemoryTransport.createLinkedPair();
    await Promise.all([srv.connect(sTrans), cli.connect(cTrans)]);
    try {
      const res = await cli.callTool({
        name: "get_chat_analysis",
        arguments: { conversationId: "orch-parent" }
      });
      const txt =
        Array.isArray(res.content) && res.content[0]?.type === "text"
          ? (res.content[0].text ?? "")
          : "";
      assert.match(txt, /Combined Model Mix \(Parent \+ 2 subagents\)/);
      assert.match(txt, /Subagent Model Breakdown/);
      assert.match(txt, /Spawned Subagents \(2\)/);
      assert.match(txt, /gemini-4-hydrogen-tiered-high/);
      assert.match(txt, /gemini-4-carbon-high/);
      const sc = res.structuredContent as {
        combinedModelBreakdown?: unknown[];
        subagentModelBreakdown?: unknown[];
      };
      assert.equal(sc.combinedModelBreakdown?.length, 3);
      assert.equal(sc.subagentModelBreakdown?.length, 2);
    } finally {
      await cli.close();
      await srv.close();
    }
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("aggregateCosts excludes unknown/auto placeholders from unpricedModels and isModelRetired handles defaults + DB overrides", () => {
  assert.equal(isUnpriceablePlaceholderModel("unknown"), true);
  assert.equal(isUnpriceablePlaceholderModel("auto"), true);
  assert.equal(isUnpriceablePlaceholderModel("  "), true);
  assert.equal(isUnpriceablePlaceholderModel("gemini-4-neon-high"), false);

  const placeholderOnly = aggregateCosts(
    [
      { model: "unknown", inputTokens: 1000, cacheReadTokens: 0, outputTokens: 100 },
      { model: "auto", inputTokens: 1000, cacheReadTokens: 0, outputTokens: 100 },
      { model: "", inputTokens: 1000, cacheReadTokens: 0, outputTokens: 100 }
    ],
    DEFAULT_PRICING_RULES
  );
  assert.equal(placeholderOnly.estimatedCostUsd, null);
  assert.deepEqual(placeholderOnly.unpricedModels, []);

  const mixed = aggregateCosts(
    [
      { model: "unknown", inputTokens: 1000, cacheReadTokens: 0, outputTokens: 100 },
      { model: "custom-internal-model-v1", inputTokens: 1000, cacheReadTokens: 0, outputTokens: 100 }
    ],
    DEFAULT_PRICING_RULES
  );
  assert.deepEqual(mixed.unpricedModels, ["custom-internal-model-v1"]);

  // Default retired patterns
  assert.equal(isModelRetired("gemini-2.5-pro", DEFAULT_PRICING_RULES), true);
  assert.equal(isModelRetired("gemini-4-argon-medium", DEFAULT_PRICING_RULES), true);
  assert.equal(isModelRetired("claude-sonnet-4", DEFAULT_PRICING_RULES), true);
  assert.equal(isModelRetired("gemini-4-neon-xhigh", DEFAULT_PRICING_RULES), false);
  assert.equal(isModelRetired("claude-opus-5-5-high", DEFAULT_PRICING_RULES), false);
  assert.equal(isModelRetired("unknown", DEFAULT_PRICING_RULES), false);

  // Manual override + SQLite persistence
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-retired-db-"));
  const db = new TrackerDatabase(tmpDir);
  try {
    const initialRules = db.getPricingRules();
    assert.equal(
      initialRules.find((r) => r.id === "gemini-2.5-pro")?.retired,
      true
    );

    const updated = initialRules.map((r) => {
      if (r.id === "gemini-2.5-pro") return { ...r, retired: false };
      if (r.id === "gemini-4-neon") return { ...r, retired: true };
      return r;
    });
    db.savePricingRules(updated);

    const reloaded = db.getPricingRules();
    assert.equal(isModelRetired("gemini-2.5-pro", reloaded), false);
    assert.equal(isModelRetired("gemini-4-neon-xhigh", reloaded), true);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("getModelAvailability auto-detects Unavailable (self-healing) and 30d Inactive models, merges DB/hook signals, and respects manual overrides", () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const latestMs = Date.parse("2026-11-26T12:00:00Z");

  // 1. Unavailable when error is newer than last successful step; self-heals when step is >= error
  const unavailSig = {
    "gemini-4-beta": {
      model: "gemini-4-beta",
      lastSeenAtMs: latestMs - 2 * dayMs,
      lastUnavailableErrorAtMs: latestMs - 1 * dayMs,
      lastUnavailableReason: "models/gemini-4-beta is not found"
    },
    "gemini-4-recovered": {
      model: "gemini-4-recovered",
      lastSeenAtMs: latestMs,
      lastUnavailableErrorAtMs: latestMs - 1 * dayMs,
      lastUnavailableReason: "No capacity available for model gemini-4-recovered"
    },
    "gemini-4-old-custom": {
      model: "gemini-4-old-custom",
      lastSeenAtMs: latestMs - MODEL_INACTIVE_THRESHOLD_MS - dayMs,
      lastUnavailableErrorAtMs: null,
      lastUnavailableReason: null
    },
    "gemini-4-recent-custom": {
      model: "gemini-4-recent-custom",
      lastSeenAtMs: latestMs - 10 * dayMs,
      lastUnavailableErrorAtMs: null,
      lastUnavailableReason: null
    }
  };

  assert.equal(
    getModelAvailability("gemini-4-beta", [], unavailSig, latestMs).status,
    "unavailable"
  );
  assert.equal(
    getModelAvailability("gemini-4-beta", [], unavailSig, latestMs).badge,
    "Unavailable"
  );
  // Self-healed
  assert.equal(
    getModelAvailability("gemini-4-recovered", [], unavailSig, latestMs).status,
    "active"
  );
  // Relative 30d inactivity
  assert.equal(
    getModelAvailability("gemini-4-old-custom", [], unavailSig, latestMs).status,
    "inactive"
  );
  assert.equal(
    getModelAvailability("gemini-4-old-custom", [], unavailSig, latestMs).badge,
    "Inactive"
  );
  assert.equal(
    getModelAvailability("gemini-4-recent-custom", [], unavailSig, latestMs).status,
    "active"
  );

  // Manual rule override: retired === false suppresses auto Unavailable/Inactive
  const overrideRules = [
    {
      id: "r1",
      pattern: "gemini-4-beta",
      label: "Beta",
      inputPer1M: 1,
      cacheReadPer1M: 0.2,
      outputPer1M: 5,
      enabled: true,
      retired: false
    },
    {
      id: "r2",
      pattern: "gemini-4-recent-custom",
      label: "Recent",
      inputPer1M: 1,
      cacheReadPer1M: 0.2,
      outputPer1M: 5,
      enabled: true,
      retired: true
    }
  ];
  assert.equal(
    getModelAvailability("gemini-4-beta", overrideRules, unavailSig, latestMs).status,
    "active"
  );
  assert.equal(
    getModelAvailability("gemini-4-recent-custom", overrideRules, unavailSig, latestMs).status,
    "retired"
  );

  // 2. End-to-end SQLite merging of planner_steps + model_error_signals + hook_events into buildDashboardData
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-avail-signals-"));
  const db = new TrackerDatabase(tmpDir);
  try {
    const conv1 = analyzeConversation(
      {
        conversationId: "conv-avail-1",
        transcriptPath: "/tmp/a1.jsonl",
        title: "Old & unavailable models",
        startedAtMs: latestMs - 35 * dayMs,
        endedAtMs: latestMs - 35 * dayMs,
        models: ["gemini-4-stale", "gemini-4-beta"],
        slashCommands: [],
        candidatePaths: [],
        turns: [
          {
            turnIndex: 0,
            stepIndex: 0,
            createdAtMs: latestMs - 35 * dayMs,
            promptText: "Hi",
            promptPreview: "Hi",
            promptBytes: 2,
            slashCommand: null
          }
        ],
        plannerSteps: [
          {
            stepIndex: 1,
            turnIndex: 0,
            model: "gemini-4-stale",
            createdAtMs: latestMs - 35 * dayMs,
            thinkingChars: 0,
            contentChars: 10,
            inputTokens: 100,
            cacheReadTokens: 0,
            outputTokens: 10,
            totalContextTokens: 100,
            toolCallCount: 0,
            status: "DONE"
          },
          {
            stepIndex: 2,
            turnIndex: 0,
            model: "gemini-4-beta",
            createdAtMs: latestMs - 5 * dayMs,
            thinkingChars: 0,
            contentChars: 10,
            inputTokens: 100,
            cacheReadTokens: 0,
            outputTokens: 10,
            totalContextTokens: 100,
            toolCallCount: 0,
            status: "DONE"
          }
        ],
        toolCalls: [],
        modelUnavailableErrors: [
          {
            model: "gemini-4-beta",
            tsMs: latestMs - 2 * dayMs,
            reason: "models/gemini-4-beta is not found"
          }
        ]
      },
      [],
      {
        surface: "antigravity",
        projectPath: "/repo/avail",
        projectSource: "hook",
        parentConversationId: null,
        subagentRole: null,
        subagentType: null
      }
    );

    const conv2 = analyzeConversation(
      {
        conversationId: "conv-avail-2",
        transcriptPath: "/tmp/a2.jsonl",
        title: "Recent model",
        startedAtMs: latestMs,
        endedAtMs: latestMs,
        models: ["gemini-4-neon-xhigh"],
        slashCommands: [],
        candidatePaths: [],
        turns: [
          {
            turnIndex: 0,
            stepIndex: 0,
            createdAtMs: latestMs,
            promptText: "Now",
            promptPreview: "Now",
            promptBytes: 3,
            slashCommand: null
          }
        ],
        plannerSteps: [
          {
            stepIndex: 1,
            turnIndex: 0,
            model: "gemini-4-neon-xhigh",
            createdAtMs: latestMs,
            thinkingChars: 0,
            contentChars: 10,
            inputTokens: 100,
            cacheReadTokens: 0,
            outputTokens: 10,
            totalContextTokens: 100,
            toolCallCount: 0,
            status: "DONE"
          }
        ],
        toolCalls: []
      },
      [],
      {
        surface: "antigravity",
        projectPath: "/repo/avail",
        projectSource: "hook",
        parentConversationId: null,
        subagentRole: null,
        subagentType: null
      }
    );

    db.upsertConversation(conv1);
    db.upsertConversation(conv2);

    // Also inject a hook error for a model never seen in planner_steps
    db.insertHookEvents([
      {
        tsMs: latestMs - 1000,
        hookEventName: "Error",
        conversationId: "conv-avail-2",
        workspacePaths: [],
        transcriptPath: null,
        modelName: null,
        cwd: null,
        stepIdx: null,
        invocationNum: null,
        terminationReason: null,
        error: "No capacity available for model gemini-4-hook-err on the server",
        lastUserInput: null,
        toolCallId: null,
        toolName: null,
        argBytes: null,
        dedupKey: "hook-err-1"
      }
    ]);

    const dash = buildDashboardData(db);
    assert.equal(dash.latestGlobalActivityMs, conv2.endedAtMs);
    assert.ok(dash.modelSignals);
    assert.equal(
      getModelAvailability(
        "gemini-4-stale",
        dash.pricingRules,
        dash.modelSignals,
        dash.latestGlobalActivityMs
      ).status,
      "inactive"
    );
    assert.equal(
      getModelAvailability(
        "gemini-4-beta",
        dash.pricingRules,
        dash.modelSignals,
        dash.latestGlobalActivityMs
      ).status,
      "unavailable"
    );
    assert.equal(
      getModelAvailability(
        "gemini-4-hook-err",
        dash.pricingRules,
        dash.modelSignals,
        dash.latestGlobalActivityMs
      ).status,
      "unavailable"
    );
    assert.equal(
      getModelAvailability(
        "gemini-4-neon-xhigh",
        dash.pricingRules,
        dash.modelSignals,
        dash.latestGlobalActivityMs
      ).status,
      "active"
    );
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("rescanAll skips dashboard rebuild when onlyIfChanged is true and nothing changed", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-rescan-opt-"));
  const db = new TrackerDatabase(tmpDir);
  try {
    const appService = createTrackerAppService({
      db,
      dataDir: tmpDir,
      brainRoots: [],
      eventsPath: path.join(tmpDir, "missing-events.jsonl")
    });

    const res1 = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(res1.changed, false);
    assert.ok(typeof res1.scannedAtMs === "number" && res1.scannedAtMs > 0);
    assert.equal(res1.dashboard, undefined);

    const res2 = await appService.rescanAll({});
    assert.equal(res2.changed, false);
    assert.ok(typeof res2.scannedAtMs === "number" && res2.scannedAtMs > 0);
    assert.ok(res2.dashboard !== undefined);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("swarm_wait is excluded from activeMs, toolWallMs, toolSumMs, slow_step diagnostics, and userIdleMs; worktrees resolve to main repo; swarm switch trigger is labeled", () => {
  const t0 = Date.parse("2026-11-25T12:00:00Z");
  const parsed: ParsedTranscript = {
    conversationId: "swarm-wait-conv",
    transcriptPath: "/tmp/swarm-wait.jsonl",
    title: "Worker check",
    hasExplicitUserPrompt: false,
    hasTokenTelemetry: true,
    startedAtMs: t0,
    endedAtMs: t0 + 605_000,
    models: ["gemini-4-neon-high"],
    slashCommands: [],
    turns: [
      {
        turnIndex: 0,
        stepIndex: 0,
        createdAtMs: t0,
        promptText: "(implicit start)",
        promptPreview: "(implicit start)",
        promptBytes: 0,
        slashCommand: null
      }
    ],
    plannerSteps: [
      {
        stepIndex: 1,
        turnIndex: 0,
        model: "gemini-4-neon-high",
        createdAtMs: t0,
        thinkingChars: 10,
        contentChars: 20,
        inputTokens: 1000,
        cacheReadTokens: 0,
        outputTokens: 100,
        totalContextTokens: 1000,
        toolCallCount: 2,
        status: "DONE"
      }
    ],
    toolCalls: [
      {
        stepIndex: 2,
        plannerStepIndex: 1,
        turnIndex: 0,
        toolCallId: "tc-read",
        toolName: "read_file",
        category: "file_read",
        mcpServer: null,
        skillName: null,
        skillPlugin: null,
        targetPath: "/Users/dev/app/src/index.ts",
        childConversationId: null,
        childConversationIds: [],
        childLinks: [],
        startedAtMs: t0 + 1000,
        completedAtMs: t0 + 3000,
        durationMs: 2000,
        argsPreview: "/Users/dev/app/src/index.ts",
        commandPathHints: [],
        resultBytes: 200,
        estResultTokens: 50,
        isError: false,
        errorPreview: null
      },
      {
        stepIndex: 3,
        plannerStepIndex: 1,
        turnIndex: 0,
        toolCallId: "tc-wait",
        toolName: "swarm_wait",
        category: "other",
        mcpServer: null,
        skillName: null,
        skillPlugin: null,
        targetPath: null,
        childConversationId: null,
        childConversationIds: [],
        childLinks: [],
        startedAtMs: t0 + 3000,
        completedAtMs: t0 + 603_000,
        durationMs: 600_000,
        argsPreview: "{\"since\":1}",
        commandPathHints: [],
        resultBytes: 40,
        estResultTokens: 10,
        isError: false,
        errorPreview: null
      }
    ],
    candidatePaths: [],
    detectedSwarmRole: "worker"
  };

  const analyzed = analyzeConversation(parsed, [], {
    surface: "antigravity",
    projectPath: "/Users/dev/app",
    projectSource: "parent",
    parentConversationId: "coord-1",
    subagentRole: "worker-1",
    subagentType: "swarm",
    swarmRole: "worker"
  });

  // Model step: t0 -> t0+1000 (1000ms), read_file: 2000ms, swarm_wait (600,000ms) excluded!
  assert.equal(analyzed.modelMs, 1000);
  assert.equal(analyzed.toolWallMs, 2000);
  assert.equal(analyzed.toolSumMs, 2000);
  assert.equal(analyzed.activeMs, 3000);
  assert.equal(analyzed.userIdleMs, 0);
  assert.equal(analyzed.toolCalls.length, 2);
  assert.equal(
    analyzed.diagnostics.some((d) => d.category === "slow_step" && d.title.includes("swarm_wait")),
    false
  );

  // Worktree .git file resolution back to primary repository root
  const wtRoot = findProjectRootForPath("/Users/dev/worktrees/wt-1/src/index.ts", {
    homeDir: "/Users/dev",
    existsFn: (p) => p === "/Users/dev/worktrees/wt-1/.git",
    isFileFn: (p) => p === "/Users/dev/worktrees/wt-1/.git",
    readFileFn: (p) => {
      if (p === "/Users/dev/worktrees/wt-1/.git") {
        return "gitdir: /Users/dev/main-repo/.git/worktrees/wt-1\n";
      }
      if (p === "/Users/dev/main-repo/.git/worktrees/wt-1/commondir") {
        return "../..\n";
      }
      return null;
    }
  });
  assert.equal(wtRoot, "/Users/dev/main-repo");

  // Windows worktree .git file resolution back to primary repository root
  const winWtRoot = findProjectRootForPath("C:\\Users\\dev\\worktrees\\wt-1\\src\\index.ts", {
    homeDir: "C:\\Users\\dev",
    existsFn: (p) => p === "C:\\Users\\dev\\worktrees\\wt-1\\.git",
    isFileFn: (p) => p === "C:\\Users\\dev\\worktrees\\wt-1\\.git",
    readFileFn: (p) => {
      if (p === "C:\\Users\\dev\\worktrees\\wt-1\\.git") {
        return "gitdir: C:\\Users\\dev\\main-repo\\.git\\worktrees\\wt-1\n";
      }
      if (p === "C:\\Users\\dev\\main-repo\\.git\\worktrees\\wt-1\\commondir") {
        return "../..\n";
      }
      return null;
    }
  });
  assert.equal(winWtRoot, "C:\\Users\\dev\\main-repo");

  // Swarm model switch trigger label
  const switches = extractModelSwitches(
    [
      {
        stepIndex: 1,
        turnIndex: 0,
        model: "gemini-4-neon-high",
        createdAtMs: t0,
        isCacheMiss: false,
        inputTokens: 1000
      },
      {
        stepIndex: 2,
        turnIndex: 0,
        model: "claude-sonnet-5-5-high",
        createdAtMs: t0 + 1000,
        isCacheMiss: true,
        inputTokens: 1200
      }
    ],
    [{ turnIndex: 0, promptPreview: "Run swarm" }],
    [{ plannerStepIndex: 1, toolName: "swarm" }]
  );
  assert.equal(switches.length, 1);
  assert.equal(switches[0].trigger, "Swarm orchestration / model switch");
});

test("getRemainingUnpricedModels and addPricingRuleForModel update draft pricing rules without duplicates", () => {
  const unpriced = [
    "unknown",
    "auto",
    "custom-internal-alpha",
    "custom-internal-beta",
    "orchestrator-carbon"
  ];

  assert.deepEqual(getRemainingUnpricedModels(unpriced, DEFAULT_PRICING_RULES), [
    "custom-internal-alpha",
    "custom-internal-beta",
    "orchestrator-carbon"
  ]);

  let seq = 0;
  const nextId = () => `custom-test-${++seq}`;

  // Adds an unlisted model at $0 once and immediately hides it from remaining unpriced models
  const afterFirstAdd = addPricingRuleForModel(
    DEFAULT_PRICING_RULES,
    "custom-internal-alpha",
    nextId
  );
  assert.equal(afterFirstAdd.length, DEFAULT_PRICING_RULES.length + 1);
  const addedRule = afterFirstAdd[afterFirstAdd.length - 1];
  assert.equal(addedRule.id, "custom-test-1");
  assert.equal(addedRule.pattern, "custom-internal-alpha");
  assert.equal(addedRule.label, "custom-internal-alpha");
  assert.equal(addedRule.enabled, true);
  assert.equal(addedRule.inputPer1M, 0);
  assert.deepEqual(getRemainingUnpricedModels(unpriced, afterFirstAdd), [
    "custom-internal-beta",
    "orchestrator-carbon"
  ]);

  // Repeated clicks / calls for the same model are idempotent
  const afterDuplicateAdd = addPricingRuleForModel(
    afterFirstAdd,
    "custom-internal-alpha",
    nextId
  );
  assert.equal(afterDuplicateAdd, afterFirstAdd);
  assert.equal(afterDuplicateAdd.length, DEFAULT_PRICING_RULES.length + 1);

  // Wildcard rule in draft removes all matching unpriced models and blocks duplicate adds
  const withWildcard = addPricingRuleForModel(
    afterFirstAdd,
    "custom-internal-*",
    nextId
  );
  assert.deepEqual(getRemainingUnpricedModels(unpriced, withWildcard), [
    "orchestrator-carbon"
  ]);
  const afterCoveredAdd = addPricingRuleForModel(
    withWildcard,
    "custom-internal-beta",
    nextId
  );
  assert.equal(afterCoveredAdd, withWildcard);

  // Disabling or removing a draft rule restores the model to the unpriced list
  const withDisabled = afterFirstAdd.map((r) =>
    r.id === "custom-test-1" ? { ...r, enabled: false } : r
  );
  assert.deepEqual(getRemainingUnpricedModels(unpriced, withDisabled), [
    "custom-internal-alpha",
    "custom-internal-beta",
    "orchestrator-carbon"
  ]);

  // Re-adding a model with an existing disabled exact-match rule re-enables it instead of duplicating
  const reenabled = addPricingRuleForModel(
    withDisabled,
    "custom-internal-alpha",
    nextId
  );
  assert.equal(reenabled.length, withDisabled.length);
  assert.equal(reenabled.find((r) => r.id === "custom-test-1")?.enabled, true);
  assert.deepEqual(getRemainingUnpricedModels(unpriced, reenabled), [
    "custom-internal-beta",
    "orchestrator-carbon"
  ]);

  // Removing the rule restores it to remaining unpriced models
  const removed = reenabled.filter((r) => r.id !== "custom-test-1");
  assert.deepEqual(getRemainingUnpricedModels(unpriced, removed), [
    "custom-internal-alpha",
    "custom-internal-beta",
    "orchestrator-carbon"
  ]);

  // Adding a cataloged model missing from current rules restores its exact official rule & rates
  const restoredOfficial = addPricingRuleForModel([], "claude-opus-5-5-medium", nextId);
  assert.equal(restoredOfficial.length, 1);
  assert.equal(restoredOfficial[0].id, "claude-opus-5-5");
  assert.equal(restoredOfficial[0].pattern, "claude-opus-5-5*");
  assert.equal(restoredOfficial[0].inputPer1M, 4.0);
  assert.equal(restoredOfficial[0].cacheReadPer1M, 0.2);
  assert.equal(restoredOfficial[0].outputPer1M, 20.0);

  // If the official rule ID is present but disabled, adding a specific variant uses official rates with a fresh ID
  const disabledOfficial = restoredOfficial.map((r) => ({ ...r, enabled: false }));
  const filledCustom = addPricingRuleForModel(
    disabledOfficial,
    "claude-opus-5-5-medium",
    nextId
  );
  assert.equal(filledCustom.length, 2);
  assert.equal(filledCustom[1].id, "custom-test-3");
  assert.equal(filledCustom[1].pattern, "claude-opus-5-5-medium");
  assert.equal(filledCustom[1].inputPer1M, 4.0);
  assert.equal(filledCustom[1].cacheReadPer1M, 0.2);
  assert.equal(filledCustom[1].outputPer1M, 20.0);

  // Placeholders and blanks are ignored
  assert.equal(addPricingRuleForModel(removed, "unknown", nextId), removed);
  assert.equal(addPricingRuleForModel(removed, "  ", nextId), removed);

  // SettingsModal removes redundant header Close button while keeping Cancel and Save Pricing
  const modalPath = path.resolve(
    import.meta.dirname,
    "../../src/ui/components/SettingsModal.tsx"
  );
  const modalSource = fs.readFileSync(modalPath, "utf8");
  assert.doesNotMatch(modalSource, />\s*Close\s*<\/button>/);
  assert.match(modalSource, />\s*Cancel\s*<\/button>/);
  assert.match(modalSource, /"Save Pricing"/);
});

test("SettingsModal uses a fixed-height scrollable table, hides retired rules when active rules exist, and renders toolbar controls", async () => {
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
  const tmpDir = fs.mkdtempSync(path.join(tmpBase, "fr-settings-ssr-"));
  try {
    const outFile = path.join(tmpDir, "settings-modal.mjs");
    await esbuild.build({
      stdin: {
        contents: [
          'export { SettingsModal } from "./src/ui/components/SettingsModal.tsx";',
          'export { AllProjectsView } from "./src/ui/components/ProjectOverview.tsx";',
          'export { ModelBreakdownPanel } from "./src/ui/components/ModelBreakdown.tsx";',
          'export { PluginSkillLeaderboard } from "./src/ui/components/PluginSkillLeaderboard.tsx";',
          'export { SkillToolMatrix } from "./src/ui/components/SkillToolMatrix.tsx";'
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
    const {
      SettingsModal,
      AllProjectsView,
      ModelBreakdownPanel,
      PluginSkillLeaderboard,
      SkillToolMatrix
    } = (await import(pathToFileURL(outFile).href)) as {
      SettingsModal: React.ComponentType<Record<string, unknown>>;
      AllProjectsView: React.ComponentType<Record<string, unknown>>;
      ModelBreakdownPanel: React.ComponentType<Record<string, unknown>>;
      PluginSkillLeaderboard: React.ComponentType<Record<string, unknown>>;
      SkillToolMatrix: React.ComponentType<Record<string, unknown>>;
    };

    const noop = () => {};
    const noopAsync = async () => {};

    const activeCount = DEFAULT_PRICING_RULES.filter((r) => !r.retired).length;
    const retiredCount = DEFAULT_PRICING_RULES.filter((r) => Boolean(r.retired)).length;

    // 1. Pay-as-you-go catalog: active + retired rules, unpriced banner, clickable official sources
    const withActiveHtml = renderToStaticMarkup(
      React.createElement(SettingsModal, {
        rules: DEFAULT_PRICING_RULES,
        billingPlan: "payg",
        unpricedModels: ["gemini-4-neon-high", "orchestrator-carbon"],
        saving: false,
        onClose: noop,
        onSave: noopAsync
      })
    );
    assert.match(withActiveHtml, /Antigravity billing plan/);
    for (const plan of BILLING_PLANS) {
      assert.ok(
        withActiveHtml.includes(plan.pillLabel),
        `Expected SettingsModal to render plan pill "${plan.pillLabel}"`
      );
    }
    assert.doesNotMatch(withActiveHtml, /\$19\.99|\$99\.99|\$199\.99/);
    assert.match(withActiveHtml, /subscription, license, or AI-credit billing/);
    assert.match(withActiveHtml, /class="modal-card"/);
    assert.match(withActiveHtml, /class="pricing-table-toolbar"/);
    assert.match(withActiveHtml, /class="pricing-table-scroll"/);
    assert.match(withActiveHtml, /Filter rules by pattern or label/);
    assert.match(withActiveHtml, new RegExp(`Show retired \\(${retiredCount}\\)`));
    assert.match(
      withActiveHtml,
      new RegExp(`${activeCount} of ${DEFAULT_PRICING_RULES.length} rules`)
    );
    assert.match(withActiveHtml, /value="gemini-4-neon\*"/);
    assert.match(withActiveHtml, /value="claude-opus-5-5\*"/);
    assert.doesNotMatch(withActiveHtml, /value="gemini-2\.5-pro\*"/);
    assert.match(withActiveHtml, /badge-source-link/);
    assert.match(withActiveHtml, /\+ Add rate for orchestrator-carbon/);
    assert.doesNotMatch(withActiveHtml, /\+ Add rate for gemini-4-neon-high/);
    assert.doesNotMatch(withActiveHtml, />\s*Close\s*<\/button>/);
    assert.match(withActiveHtml, />\s*Cancel\s*<\/button>/);
    assert.match(withActiveHtml, />\s*Save Pricing\s*<\/button>/);

    // 1b. Quota & license plan modes in SettingsModal collapse USD table and suppress Unpriced alerts by default
    const googleAiModalHtml = renderToStaticMarkup(
      React.createElement(SettingsModal, {
        rules: DEFAULT_PRICING_RULES,
        billingPlan: "google_ai",
        unpricedModels: ["orchestrator-carbon"],
        saving: false,
        onClose: noop,
        onSave: noopAsync
      })
    );
    assert.match(googleAiModalHtml, /class="pricing-quota-note"/);
    assert.match(googleAiModalHtml, /Quota &amp; license plan mode hides USD estimates across the dashboard and chat tools/);
    assert.match(googleAiModalHtml, /USD estimates hidden on Individual \/ Google AI Plans/);
    assert.match(googleAiModalHtml, /switch back to Pay-as-you-go \/ API/);
    assert.match(googleAiModalHtml, /Show model USD rates/);
    assert.match(googleAiModalHtml, />\s*Save Plan\s*<\/button>/);
    assert.doesNotMatch(googleAiModalHtml, /Unpriced models detected/);
    assert.doesNotMatch(googleAiModalHtml, /class="pricing-table-scroll"/);

    const enterpriseModalHtml = renderToStaticMarkup(
      React.createElement(SettingsModal, {
        rules: DEFAULT_PRICING_RULES,
        billingPlan: "enterprise",
        unpricedModels: ["orchestrator-carbon"],
        saving: false,
        onClose: noop,
        onSave: noopAsync
      })
    );
    assert.match(enterpriseModalHtml, /class="pricing-quota-note"/);
    assert.match(enterpriseModalHtml, /USD estimates hidden on Business \/ Gemini Enterprise/);
    assert.match(enterpriseModalHtml, /pooled seat credits/);
    assert.match(enterpriseModalHtml, />\s*Save Plan\s*<\/button>/);
    assert.doesNotMatch(enterpriseModalHtml, /Unpriced models detected/);
    assert.doesNotMatch(enterpriseModalHtml, /class="pricing-table-scroll"/);

    // KPI help copy reflects both Individual / Google AI Plans and Business / Gemini Enterprise
    assert.match(KPI_HELP_COPY.estCost.meaning, /enterprise license/);
    assert.match(
      KPI_HELP_COPY.freshOutput.meaning,
      /Individual \/ Google AI Plans and Business \/ Gemini Enterprise/
    );
    assert.match(KPI_HELP_COPY.freshOutput.impact, /pooled org seat credits/);

    // 2. Only retired rules on PAYG: Show retired defaults to checked and rows render immediately
    const retiredOnly = DEFAULT_PRICING_RULES.filter((r) => Boolean(r.retired));
    const defaultsOnlyHtml = renderToStaticMarkup(
      React.createElement(SettingsModal, {
        rules: retiredOnly,
        billingPlan: "payg",
        unpricedModels: ["orchestrator-carbon"],
        saving: false,
        onClose: noop,
        onSave: noopAsync
      })
    );
    assert.match(defaultsOnlyHtml, new RegExp(`Show retired \\(${retiredOnly.length}\\)`));
    assert.match(defaultsOnlyHtml, new RegExp(`${retiredOnly.length} rules`));
    assert.match(defaultsOnlyHtml, /value="gemini-2\.5-pro\*"/);

    // 3. AllProjectsView hides USD and shows exact token shares & Fresh + Output on quota plans vs Est. Cost on PAYG
    const sampleProject = {
      projectPath: "/proj/demo",
      projectName: "demo",
      chatCount: 3,
      subagentCount: 0,
      swarmCount: 0,
      firstActivityMs: 1_764_000_000_000,
      lastActivityMs: 1_764_290_000_000,
      models: ["gemini-4-neon"],
      modelBreakdown: [],
      topSkills: [],
      topPluginsSkills: [],
      topTools: [],
      mcpServers: [],
      slashCommands: [],
      tokens: {
        inputTokens: 1_000_000,
        cacheReadTokens: 2_000_000,
        outputTokens: 500_000,
        peakContextTokens: 80_000,
        cacheHitRatio: 2 / 3,
        hasTokenTelemetry: true,
        estimatedCostUsd: 185.9,
        cacheSavingsUsd: 25,
        unpricedModels: []
      },
      time: {
        activeMs: 60_000,
        modelMs: 40_000,
        toolWallMs: 20_000,
        toolSumMs: 20_000,
        parallelismFactor: 1,
        subagentMs: 0,
        userIdleMs: 0,
        wallClockMs: 60_000
      },
      contextHealth: {
        measuredChatCount: 3,
        avgPeakContextTokens: 50_000,
        maxPeakContextTokens: 80_000,
        avgPeakFillRatio: 0.2,
        under80PctCount: 3,
        under80PctRatio: 1,
        warning80PctChats: 0,
        critical95PctChats: 0,
        compactionEventCount: 0
      },
      errorCount: 0
    };
    const baseDash = {
      generatedAtMs: 1_764_300_000_000,
      timeRange: {
        preset: "30d",
        sinceMs: 1_761_708_000_000,
        untilMs: 1_764_300_000_000,
        firstActivityMs: 1_764_000_000_000,
        lastActivityMs: 1_764_290_000_000
      },
      periodComparison: null,
      totals: {
        projectCount: 1,
        chatCount: 3,
        subagentCount: 0,
        swarmCount: 0,
        tokens: {
          inputTokens: 1_000_000,
          cacheReadTokens: 2_000_000,
          outputTokens: 500_000,
          peakContextTokens: 80_000,
          cacheHitRatio: 2 / 3,
          hasTokenTelemetry: true,
          estimatedCostUsd: 185.9,
          cacheSavingsUsd: 25,
          unpricedModels: []
        },
        time: {
          activeMs: 60_000,
          modelMs: 40_000,
          toolWallMs: 20_000,
          toolSumMs: 20_000,
          parallelismFactor: 1,
          subagentMs: 0,
          userIdleMs: 0,
          wallClockMs: 60_000
        },
        contextHealth: {
          measuredChatCount: 3,
          avgPeakContextTokens: 50_000,
          maxPeakContextTokens: 80_000,
          avgPeakFillRatio: 0.2,
          under80PctCount: 3,
          under80PctRatio: 1,
          warning80PctChats: 0,
          critical95PctChats: 0,
          compactionEventCount: 0
        },
        errorCount: 0,
        modelBreakdown: []
      },
      projects: [sampleProject],
      pluginSkillMetrics: [],
      recentChats: [],
      pricingRules: DEFAULT_PRICING_RULES,
      billingPlan: "google_ai",
      unpricedModels: []
    };
    for (const planId of ["google_ai", "enterprise"] as const) {
      const quotaHomeHtml = renderToStaticMarkup(
        React.createElement(AllProjectsView, {
          dashboard: { ...baseDash, billingPlan: planId },
          billingPlan: planId,
          timeRange: "30d",
          onSelectProject: noop,
          onSelectChat: noop,
          onOpenSettings: noop
        })
      );
      assert.match(quotaHomeHtml, /class="home-stat-strip"/);
      assert.match(quotaHomeHtml, /aria-selected="true"[^>]*>Overview</);
      assert.match(quotaHomeHtml, /Fresh \+ Output/);
      assert.match(quotaHomeHtml, /1\.50M/);
      assert.match(quotaHomeHtml, /1\.00M in · 500\.0k out/);
      assert.match(quotaHomeHtml, /100%/);
      assert.doesNotMatch(quotaHomeHtml, /Est\. Cost/);
      assert.doesNotMatch(quotaHomeHtml, /\$185\.90/);
      assert.doesNotMatch(quotaHomeHtml, /API-Equiv Value/);

      const quotaProjectsHtml = renderToStaticMarkup(
        React.createElement(AllProjectsView, {
          dashboard: { ...baseDash, billingPlan: planId },
          billingPlan: planId,
          timeRange: "30d",
          initialTab: "projects",
          onSelectProject: noop,
          onSelectChat: noop,
          onOpenSettings: noop
        })
      );
      assert.match(quotaProjectsHtml, /Window Share/);
      assert.match(quotaProjectsHtml, /100%/);
      assert.doesNotMatch(quotaProjectsHtml, /Est\. Cost/);
      assert.doesNotMatch(quotaProjectsHtml, /\$185\.90/);
    }

    const paygHomeHtml = renderToStaticMarkup(
      React.createElement(AllProjectsView, {
        dashboard: { ...baseDash, billingPlan: "payg" },
        billingPlan: "payg",
        timeRange: "30d",
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.match(paygHomeHtml, /class="home-stat-strip"/);
    assert.match(paygHomeHtml, /Est\. Cost/);
    assert.match(paygHomeHtml, /\$185\.90/);
    assert.doesNotMatch(paygHomeHtml, /Fresh \+ Output/);
    assert.doesNotMatch(paygHomeHtml, /Window Share/);

    const paygProjectsHtml = renderToStaticMarkup(
      React.createElement(AllProjectsView, {
        dashboard: { ...baseDash, billingPlan: "payg" },
        billingPlan: "payg",
        timeRange: "30d",
        initialTab: "projects",
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.match(paygProjectsHtml, /Est\. Cost/);
    assert.match(paygProjectsHtml, /\$185\.90/);
    assert.doesNotMatch(paygProjectsHtml, /Window Share/);

    // 4. ModelBreakdownPanel, PluginSkillLeaderboard, and SkillToolMatrix suppress USD & Unpriced on quota/license plans
    const enterpriseModelHtml = renderToStaticMarkup(
      React.createElement(ModelBreakdownPanel, {
        breakdown: [
          {
            model: "custom-model",
            steps: 2,
            stepShare: 1,
            inputTokens: 100_000,
            cacheReadTokens: 200_000,
            outputTokens: 50_000,
            totalTokens: 350_000,
            tokenShare: 1,
            cacheHitRatio: 200_000 / 300_000,
            modelDurationMs: 5_000,
            timeShare: 1,
            estimatedCostUsd: null,
            chatCount: 1
          }
        ],
        pricingRules: DEFAULT_PRICING_RULES,
        billingPlan: "enterprise",
        unpricedModels: ["custom-model"],
        onOpenSettings: noop
      })
    );
    assert.match(enterpriseModelHtml, /Fresh \+ Output/);
    assert.match(enterpriseModelHtml, /150\.0k/);
    assert.match(enterpriseModelHtml, /100\.0k in · 50\.0k out/);
    assert.doesNotMatch(enterpriseModelHtml, /\$\d|Unpriced|Est\. Cost/);

    const enterprisePluginHtml = renderToStaticMarkup(
      React.createElement(PluginSkillLeaderboard, {
        metrics: [
          {
            id: "p1",
            name: "superpowers",
            kind: "Plugin",
            calls: 4,
            errors: 0,
            totalDurationMs: 4_000,
            drivenActiveMs: 12_000,
            timeShare: 1,
            drivenCostUsd: null,
            costShare: null,
            instructionTokens: 100_000,
            executionTokens: 400_000,
            directTokens: 100_000,
            compoundedCacheTokens: 400_000,
            totalTokens: 500_000,
            tokenShare: 1,
            estimatedCostUsd: null,
            warningCount: 0,
            warnings: [],
            prescription: null,
            targetPaths: [],
            children: [],
            chatCount: 1
          }
        ],
        billingPlan: "enterprise"
      })
    );
    assert.match(enterprisePluginHtml, /Context Share/);
    assert.match(enterprisePluginHtml, /\+500\.0k/);
    assert.match(enterprisePluginHtml, /Sort: Context Tokens/);
    assert.match(enterprisePluginHtml, /Sort: Active Time/);
    assert.doesNotMatch(enterprisePluginHtml, /\$\d|Unpriced|Spend &amp; Time/);

    const enterpriseToolHtml = renderToStaticMarkup(
      React.createElement(SkillToolMatrix, {
        metrics: [
          {
            key: "t1",
            name: "read_file",
            category: "Tool",
            pluginOrServer: null,
            calls: 3,
            errors: 0,
            totalDurationMs: 1_200,
            resultBytes: 8_192,
            directTokens: 100_000,
            compoundedCacheTokens: 300_000,
            estimatedCostUsd: 4.5
          }
        ],
        billingPlan: "enterprise"
      })
    );
    assert.match(enterpriseToolHtml, /Context Share/);
    assert.match(enterpriseToolHtml, /100%/);
    assert.doesNotMatch(enterpriseToolHtml, /Est\. Cost|\$\d|Unpriced/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Verify fixed-height flex column + sticky header + capped unpriced banner styles exist
  const cssPath = path.join(repoRoot, "src/ui/styles.css");
  const css = fs.readFileSync(cssPath, "utf8");
  assert.match(css, /\.modal-card\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;[^}]*overflow:\s*hidden;/s);
  assert.match(css, /\.pricing-unpriced-banner\s*\{[^}]*max-height:\s*96px;[^}]*overflow-y:\s*auto;/s);
  assert.match(css, /\.pricing-table-scroll\s*\{[^}]*flex:\s*1;[^}]*min-height:\s*0;[^}]*overflow:\s*auto;/s);
  assert.match(css, /\.pricing-table-scroll\s+table\.data-table\s+thead\s+th\s*\{[^}]*position:\s*sticky;[^}]*top:\s*0;/s);
});

test("TrackerDatabase automatically syncs new official pricing rules for existing DBs without overwriting user edits or resurrecting deleted rules", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-pricing-sync-"));
  try {
    // 1. Seed a legacy v0.6.2 database state with the 5 old built-in rows (one user-edited)
    const db1 = new TrackerDatabase(tmpDir);
    db1.db.exec("DELETE FROM app_meta WHERE key = 'seeded_builtin_pricing_ids_json';");
    db1.savePricingRules([
      {
        id: "gemini-2.5-pro",
        pattern: "gemini-2.5-pro*",
        label: "Gemini 2.5 Pro",
        inputPer1M: 1.25,
        cacheReadPer1M: 0.3125,
        outputPer1M: 10.0,
        enabled: true,
        retired: true
      },
      {
        id: "gemini-2.5-flash",
        pattern: "gemini-2.5-flash*",
        label: "Gemini 2.5 Flash",
        inputPer1M: 0.15,
        cacheReadPer1M: 0.0375,
        outputPer1M: 0.6,
        enabled: true,
        retired: true
      },
      {
        id: "gemini-2.0-flash",
        pattern: "gemini-2.0-flash*",
        label: "Gemini 2.0 Flash",
        inputPer1M: 0.1,
        cacheReadPer1M: 0.025,
        outputPer1M: 0.4,
        enabled: true,
        retired: true
      },
      {
        id: "claude-sonnet-4",
        pattern: "claude-sonnet-4*",
        label: "Claude Sonnet 4",
        inputPer1M: 9.99,
        cacheReadPer1M: 0.99,
        outputPer1M: 99.99,
        enabled: true,
        retired: true
      },
      {
        id: "claude-opus-4",
        pattern: "claude-opus-4*",
        label: "Claude Opus 4",
        inputPer1M: 15.0,
        cacheReadPer1M: 1.5,
        outputPer1M: 75.0,
        enabled: true,
        retired: true
      }
    ]);
    db1.close();

    // 2. Reopen DB: new official rules are added, untouched legacy 2.5 rates are updated, user edits stay intact
    const db2 = new TrackerDatabase(tmpDir);
    const synced = db2.getPricingRules();
    assert.equal(synced.length, DEFAULT_PRICING_RULES.length);

    const neon = synced.find((r) => r.id === "gemini-4-neon");
    assert.ok(neon);
    assert.equal(neon.inputPer1M, 3.0);
    assert.equal(neon.cacheReadPer1M, 0.15);
    assert.equal(neon.outputPer1M, 15.0);

    const opus55 = synced.find((r) => r.id === "claude-opus-5-5");
    assert.ok(opus55);
    assert.equal(opus55.inputPer1M, 4.0);
    assert.equal(opus55.cacheReadPer1M, 0.2);
    assert.equal(opus55.outputPer1M, 20.0);

    const pro25 = synced.find((r) => r.id === "gemini-2.5-pro");
    assert.equal(pro25?.cacheReadPer1M, 0.125);

    const flash25 = synced.find((r) => r.id === "gemini-2.5-flash");
    assert.equal(flash25?.inputPer1M, 0.3);
    assert.equal(flash25?.cacheReadPer1M, 0.03);
    assert.equal(flash25?.outputPer1M, 2.5);

    const customSonnet = synced.find((r) => r.id === "claude-sonnet-4");
    assert.equal(customSonnet?.inputPer1M, 9.99);
    assert.equal(customSonnet?.cacheReadPer1M, 0.99);
    assert.equal(customSonnet?.outputPer1M, 99.99);

    // 3. Deleting an official rule via savePricingRules() must not resurrect it on next startup
    db2.savePricingRules(synced.filter((r) => r.id !== "gemini-4-neon"));
    db2.close();

    const db3 = new TrackerDatabase(tmpDir);
    const afterRestart = db3.getPricingRules();
    assert.equal(
      afterRestart.some((r) => r.id === "gemini-4-neon"),
      false
    );
    assert.equal(afterRestart.length, DEFAULT_PRICING_RULES.length - 1);
    db3.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("billing plan helpers, TrackerDatabase billingPlan persistence, and appService updatePricing", async () => {
  assert.deepEqual(
    BILLING_PLANS.map((p) => p.id),
    ["payg", "google_ai", "enterprise"]
  );
  assert.deepEqual(
    BILLING_PLANS.map((p) => p.pillLabel),
    ["Pay-as-you-go", "Google AI Plans", "Business / Enterprise"]
  );

  assert.equal(isValidBillingPlanId("payg"), true);
  assert.equal(isValidBillingPlanId("google_ai"), true);
  assert.equal(isValidBillingPlanId("enterprise"), true);
  assert.equal(isValidBillingPlanId("free"), false);
  assert.equal(isValidBillingPlanId("pro"), false);
  assert.equal(isValidBillingPlanId("ultra_5x"), false);
  assert.equal(isValidBillingPlanId("ultra_20x"), false);
  assert.equal(isValidBillingPlanId("bogus"), false);

  assert.equal(normalizeBillingPlanId("payg"), "payg");
  assert.equal(normalizeBillingPlanId("google_ai"), "google_ai");
  assert.equal(normalizeBillingPlanId("enterprise"), "enterprise");
  assert.equal(normalizeBillingPlanId("free"), "google_ai");
  assert.equal(normalizeBillingPlanId("pro"), "google_ai");
  assert.equal(normalizeBillingPlanId("ultra_5x"), "google_ai");
  assert.equal(normalizeBillingPlanId("ultra_20x"), "google_ai");
  assert.equal(normalizeBillingPlanId("bogus"), "payg");
  assert.equal(normalizeBillingPlanId(undefined), "payg");

  assert.equal(getBillingPlanOption(undefined).id, "payg");
  assert.equal(getBillingPlanOption("google_ai").shortLabel, "Google AI");
  assert.equal(getBillingPlanOption("enterprise").shortLabel, "Business / Enterprise");
  assert.equal(getBillingPlanOption("pro").id, "google_ai");

  assert.equal(isQuotaBillingPlan("payg"), false);
  assert.equal(isQuotaBillingPlan("google_ai"), true);
  assert.equal(isQuotaBillingPlan("enterprise"), true);
  assert.equal(isQuotaBillingPlan("free"), true);
  assert.equal(isQuotaBillingPlan("pro"), true);
  assert.equal(isQuotaBillingPlan("ultra_5x"), true);
  assert.equal(isQuotaBillingPlan("ultra_20x"), true);
  assert.equal(isQuotaBillingPlan(undefined), false);

  assert.equal(formatTokenSharePct(0, 100), "0%");
  assert.equal(formatTokenSharePct(10, 0), "0%");
  assert.equal(formatTokenSharePct(5, 10_000), "<0.1%");
  assert.equal(formatTokenSharePct(412, 1_000), "41.2%");
  assert.equal(formatTokenSharePct(9_996, 10_000), "100%");

  assert.equal(getCostKpiLabel("payg"), "Est. Cost");
  assert.equal(getCostKpiLabel("google_ai"), "Fresh + Output");
  assert.equal(getCostKpiLabel("enterprise"), "Fresh + Output");

  assert.equal(billingPlanSchema.safeParse("payg").data, "payg");
  assert.equal(billingPlanSchema.safeParse("google_ai").data, "google_ai");
  assert.equal(billingPlanSchema.safeParse("enterprise").data, "enterprise");
  assert.equal(billingPlanSchema.safeParse("ultra_5x").data, "google_ai");
  assert.equal(billingPlanSchema.safeParse("pro").data, "google_ai");
  assert.equal(billingPlanSchema.safeParse("bogus").success, false);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-billing-plan-"));
  const brainDir = path.join(tmpDir, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  try {
    const db1 = new TrackerDatabase(tmpDir);
    assert.equal(db1.getBillingPlan(), "payg");

    // Seamless migration of legacy consumer plan IDs saved in SQLite app_meta
    for (const legacy of ["free", "pro", "ultra_5x", "ultra_20x"]) {
      db1.setAppMeta("billing_plan_id", legacy);
      assert.equal(
        db1.getBillingPlan(),
        "google_ai",
        `Expected legacy plan "${legacy}" to migrate to "google_ai"`
      );
    }

    db1.saveBillingPlan("enterprise");
    assert.equal(db1.getBillingPlan(), "enterprise");
    db1.close();

    const db2 = new TrackerDatabase(tmpDir);
    assert.equal(db2.getBillingPlan(), "enterprise");
    const appService = createTrackerAppService({
      db: db2,
      dataDir: tmpDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath: path.join(tmpDir, "events.jsonl")
    });
    const entRes = await appService.updatePricing({
      rules: db2.getPricingRules(),
      billingPlan: "enterprise",
      timeRange: "5h"
    });
    assert.equal(entRes.dashboard.billingPlan, "enterprise");
    assert.equal(entRes.dashboard.timeRange.preset, "5h");
    assert.equal(db2.getBillingPlan(), "enterprise");

    // Stale pre-upgrade client posting legacy ID normalizes to "google_ai"
    const legacyParsed = billingPlanSchema.parse("ultra_5x");
    const migratedRes = await appService.updatePricing({
      rules: db2.getPricingRules(),
      billingPlan: legacyParsed,
      timeRange: "5h"
    });
    assert.equal(migratedRes.dashboard.billingPlan, "google_ai");
    assert.equal(db2.getBillingPlan(), "google_ai");
    db2.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("alignGenMetadataToSteps handles partial WAL, ±2 offset matching, and preserves authoritative transcript models", () => {
  const t0 = Date.parse("2026-11-30T10:00:00Z");
  const parsed: ParsedTranscript = {
    conversationId: "conv-wal-align",
    transcriptPath: "/tmp/wal.jsonl",
    title: "WAL alignment",
    startedAtMs: t0,
    endedAtMs: t0 + 40_000,
    models: ["gemini-4-neon-high"],
    slashCommands: [],
    candidatePaths: [],
    turns: [
      {
        turnIndex: 0,
        stepIndex: 0,
        createdAtMs: t0,
        promptText: "Run",
        promptPreview: "Run",
        promptBytes: 3,
        slashCommand: null
      }
    ],
    plannerSteps: [
      {
        stepIndex: 1,
        turnIndex: 0,
        model: "gemini-4-neon-high",
        modelSource: "transcript",
        createdAtMs: t0 + 1_000,
        thinkingChars: 100,
        contentChars: 50,
        inputTokens: 20_000,
        cacheReadTokens: 30_000,
        outputTokens: 2_963,
        totalContextTokens: 50_000,
        toolCallCount: 0,
        status: "DONE"
      },
      {
        stepIndex: 2,
        turnIndex: 0,
        model: "unknown",
        modelSource: "unknown",
        createdAtMs: t0 + 10_000,
        thinkingChars: 80,
        contentChars: 40,
        inputTokens: 10_000,
        cacheReadTokens: 50_000,
        outputTokens: 1_500,
        totalContextTokens: 60_000,
        toolCallCount: 0,
        status: "DONE"
      },
      {
        stepIndex: 3,
        turnIndex: 0,
        model: "gemini-4-neon-high",
        modelSource: "transcript",
        createdAtMs: t0 + 20_000,
        thinkingChars: 60,
        contentChars: 40,
        inputTokens: 12_000,
        cacheReadTokens: 58_000,
        outputTokens: 900,
        totalContextTokens: 70_000,
        toolCallCount: 0,
        status: "DONE"
      },
      {
        stepIndex: 4,
        turnIndex: 0,
        model: "gemini-4-neon-high",
        modelSource: "transcript",
        createdAtMs: t0 + 30_000,
        thinkingChars: 40,
        contentChars: 40,
        inputTokens: 15_000,
        cacheReadTokens: 65_000,
        outputTokens: 600,
        totalContextTokens: 80_000,
        toolCallCount: 0,
        status: "DONE"
      }
    ],
    toolCalls: []
  };

  const genRows: GenMetadataStep[] = [
    {
      idx: 0,
      modelSlug: "gemini-4-carbon",
      modelLabel: "Gemini 4 Carbon (Medium)",
      resolvedModel: "gemini-4-carbon-medium",
      nonCachedTokens: 20_000,
      cachedTokens: 30_000,
      outputTokens: 2_963,
      thinkingTokens: 2_140,
      responseTokens: 823,
      liveContextTokens: 54_200,
      contextLimitTokens: 512_000,
      modelDurationMs: 4_200
    },
    {
      idx: 1,
      modelSlug: "gemini-4-hydrogen",
      modelLabel: "Gemini 4 Hydrogen (High)",
      resolvedModel: "gemini-4-hydrogen-high",
      nonCachedTokens: 10_000,
      cachedTokens: 50_000,
      outputTokens: 1_500,
      thinkingTokens: 900,
      responseTokens: 600,
      liveContextTokens: 66_000,
      contextLimitTokens: 512_000,
      modelDurationMs: 2_500
    }
  ];

  const aligned = alignGenMetadataToSteps(parsed.plannerSteps, genRows);
  assert.equal(aligned.size, 2);
  assert.equal(aligned.get(0)?.idx, 0);
  assert.equal(aligned.get(1)?.idx, 1);

  const analyzed = analyzeConversation(parsed, [], {
    surface: "antigravity",
    projectPath: "/proj/wal",
    projectSource: "hook",
    parentConversationId: null,
    subagentRole: null,
    subagentType: null,
    genMetadata: genRows
  });

  // Step 0 keeps explicit transcript model despite gen_metadata resolvedModel differing
  assert.equal(analyzed.plannerSteps[0].model, "gemini-4-neon-high");
  assert.equal(analyzed.plannerSteps[0].liveContextTokens, 54_200);
  assert.equal(analyzed.plannerSteps[0].contextLimitTokens, 512_000);
  assert.equal(analyzed.plannerSteps[0].thinkingTokens, 2_140);
  assert.equal(analyzed.plannerSteps[0].responseTokens, 823);

  // Step 1 had "unknown" model, so gen_metadata fills resolvedModel
  assert.equal(analyzed.plannerSteps[1].model, "gemini-4-hydrogen-high");
  assert.equal(analyzed.plannerSteps[1].liveContextTokens, 66_000);
  assert.equal(analyzed.plannerSteps[1].contextLimitTokens, 512_000);
  assert.equal(analyzed.plannerSteps[1].thinkingTokens, 900);
  assert.equal(analyzed.plannerSteps[1].responseTokens, 600);

  // Trailing steps 2 and 3 fall back to resolveStepContextLimit (512_000 for Gemini 4) & null thinking
  assert.equal(analyzed.plannerSteps[2].liveContextTokens, null);
  assert.equal(analyzed.plannerSteps[2].contextLimitTokens, 512_000);
  assert.equal(analyzed.plannerSteps[2].thinkingTokens, null);
  assert.equal(analyzed.plannerSteps[2].responseTokens, null);
  assert.equal(analyzed.plannerSteps[3].liveContextTokens, null);
  assert.equal(analyzed.plannerSteps[3].contextLimitTokens, 512_000);
  assert.equal(analyzed.plannerSteps[3].thinkingTokens, null);

  // Offset ±2 alignment: gen_metadata includes an extra transient row at idx 1,
  // plus slightly within-tolerance token count, and rejects completely mismatched rows.
  const offsetAligned = alignGenMetadataToSteps(parsed.plannerSteps.slice(0, 2), [
    { ...genRows[0], idx: 0, nonCachedTokens: 20_020 }, // within 64 tokens
    {
      idx: 1,
      modelSlug: "transient",
      modelLabel: null,
      resolvedModel: "transient",
      nonCachedTokens: 999_000,
      cachedTokens: 0,
      outputTokens: 99_000,
      thinkingTokens: 0,
      responseTokens: 0,
      liveContextTokens: 999_000,
      contextLimitTokens: 256_000,
      modelDurationMs: 100
    },
    { ...genRows[1], idx: 2 }
  ]);
  assert.equal(offsetAligned.get(0)?.idx, 0);
  assert.equal(offsetAligned.get(1)?.idx, 2);
});

test("alignGenMetadataToSteps keeps cumulative drift >= 3 aligned for trailing steps while blocking distant unrelated rows", () => {
  const t0 = Date.parse("2026-11-30T10:30:00Z");
  const makeStep = (stepIndex: number, inputTokens: number, cacheReadTokens: number, outputTokens: number) => ({
    stepIndex,
    turnIndex: 0,
    model: "gemini-4-neon-high",
    modelSource: "transcript" as const,
    createdAtMs: t0 + stepIndex * 5_000,
    thinkingChars: 50,
    contentChars: 50,
    inputTokens,
    cacheReadTokens,
    outputTokens,
    totalContextTokens: inputTokens + cacheReadTokens,
    toolCallCount: 0,
    status: "DONE"
  });
  const makeGen = (
    idx: number,
    nonCachedTokens: number,
    cachedTokens: number,
    outputTokens: number,
    liveContextTokens: number
  ): GenMetadataStep => ({
    idx,
    modelSlug: "gemini-4-neon",
    modelLabel: "Gemini 4 Neon (High)",
    resolvedModel: "gemini-4-neon-high",
    nonCachedTokens,
    cachedTokens,
    outputTokens,
    thinkingTokens: Math.round(outputTokens * 0.7),
    responseTokens: outputTokens - Math.round(outputTokens * 0.7),
    liveContextTokens,
    contextLimitTokens: 512_000,
    modelDurationMs: 1_500
  });

  // 5 transcript steps, with 3 extra unmatched transient gen_metadata rows interleaved
  // mid-session (indices 1, 3, 5) before the 2 trailing matching steps (steps 3 & 4 -> idx 6 & 7).
  const steps = [
    makeStep(1, 10_000, 0, 100),
    makeStep(2, 10_000, 10_000, 200),
    makeStep(3, 10_000, 20_000, 300),
    makeStep(4, 10_000, 30_000, 400),
    makeStep(5, 10_000, 40_000, 500)
  ];
  const genRows: GenMetadataStep[] = [
    makeGen(0, 10_000, 0, 100, 12_000),
    makeGen(1, 901_000, 0, 9_001, 901_000), // unmatched transient #1
    makeGen(2, 10_000, 10_000, 200, 24_000),
    makeGen(3, 902_000, 0, 9_002, 902_000), // unmatched transient #2
    makeGen(4, 10_000, 20_000, 300, 36_000),
    makeGen(5, 903_000, 0, 9_003, 903_000), // unmatched transient #3 (cumulative drift = +3)
    makeGen(6, 10_000, 30_000, 400, 48_000), // trailing step 3
    makeGen(7, 10_000, 40_000, 500, 60_000)  // trailing step 4
  ];

  const aligned = alignGenMetadataToSteps(steps, genRows);
  assert.equal(aligned.size, 5);
  assert.equal(aligned.get(0)?.idx, 0);
  assert.equal(aligned.get(1)?.idx, 2);
  assert.equal(aligned.get(2)?.idx, 4);
  assert.equal(aligned.get(3)?.idx, 6);
  assert.equal(aligned.get(4)?.idx, 7);

  const analyzed = analyzeConversation(
    {
      conversationId: "conv-drift-3",
      transcriptPath: "/tmp/drift.jsonl",
      title: "Cumulative drift alignment",
      startedAtMs: t0,
      endedAtMs: t0 + 30_000,
      models: ["gemini-4-neon-high"],
      slashCommands: [],
      candidatePaths: [],
      turns: [],
      plannerSteps: steps,
      toolCalls: []
    },
    [],
    {
      surface: "antigravity",
      projectPath: "/proj/drift",
      projectSource: "hook",
      parentConversationId: null,
      subagentRole: null,
      subagentType: null,
      genMetadata: genRows
    }
  );
  assert.equal(analyzed.plannerSteps[3].liveContextTokens, 48_000);
  assert.equal(analyzed.plannerSteps[3].thinkingTokens, 280);
  assert.equal(analyzed.plannerSteps[4].liveContextTokens, 60_000);
  assert.equal(analyzed.plannerSteps[4].thinkingTokens, 350);

  // Distant unrelated row (> ±2 away from i + drift) must still be blocked
  const distantBlocked = alignGenMetadataToSteps(
    [makeStep(1, 10_000, 0, 100), makeStep(2, 10_000, 10_000, 200)],
    [
      makeGen(0, 10_000, 0, 100, 12_000),
      makeGen(1, 901_000, 0, 9_001, 901_000),
      makeGen(2, 902_000, 0, 9_002, 902_000),
      makeGen(3, 903_000, 0, 9_003, 903_000),
      makeGen(4, 10_000, 10_000, 200, 24_000)
    ]
  );
  assert.equal(distantBlocked.get(0)?.idx, 0);
  assert.equal(distantBlocked.get(1), undefined);
});

test("detectTrueCompactions, cacheMissCause, peakFillRatio, and computeContextHealth separate V-dips and prefix misses from true compactions", () => {
  // Multi-model sequence:
  // Gemini 3 (256k): [100k, 230k, 180k (V-dip rebounds to 220k >= 230k*0.85), 220k]
  // Gemini 4 (512k): [240k, 504k, 40k (true compaction -464k), 42k, 45k]
  const seq = [100_000, 230_000, 180_000, 220_000, 240_000, 504_000, 40_000, 42_000, 45_000];
  const compactions = detectTrueCompactions(seq);
  assert.equal(compactions.length, seq.length);
  assert.equal(compactions[2].isCompaction, false);
  assert.equal(compactions[2].compactedTokens, 0);
  assert.equal(compactions[6].isCompaction, true);
  assert.equal(compactions[6].compactedTokens, 464_000);
  assert.equal(compactions.filter((c) => c.isCompaction).length, 1);

  // Aborted/empty trailing step (curr === 0) must never be misclassified as a compaction
  const abortedZeroSeq = detectTrueCompactions([50_000, 100_000, 0]);
  assert.deepEqual(abortedZeroSeq[2], { isCompaction: false, compactedTokens: 0 });
  assert.equal(abortedZeroSeq.filter((c) => c.isCompaction).length, 0);

  const t0 = Date.parse("2026-11-30T11:00:00Z");
  const multiSteps = seq.map((ctx, i) => {
    const isG4 = i >= 4;
    const isDropMiss = i === 6;
    return {
      stepIndex: i + 1,
      turnIndex: 0,
      model: isG4 ? "gemini-4-neon-high" : "gemini-3.1-pro-high",
      modelSource: "transcript" as const,
      createdAtMs: t0 + i * 5_000,
      thinkingChars: 50,
      contentChars: 50,
      inputTokens: isDropMiss ? 30_000 : 10_000,
      cacheReadTokens: isDropMiss ? 10_000 : ctx - 10_000,
      outputTokens: 500,
      totalContextTokens: ctx,
      toolCallCount: 0,
      status: "DONE"
    };
  });

  const multiAnalyzed = analyzeConversation(
    {
      conversationId: "conv-multi-compaction",
      transcriptPath: "/tmp/multi.jsonl",
      title: "Multi model compaction",
      startedAtMs: t0,
      endedAtMs: t0 + 60_000,
      models: ["gemini-3.1-pro-high", "gemini-4-neon-high"],
      slashCommands: [],
      candidatePaths: [],
      turns: [
        {
          turnIndex: 0,
          stepIndex: 0,
          createdAtMs: t0,
          promptText: "Work",
          promptPreview: "Work",
          promptBytes: 4,
          slashCommand: null
        }
      ],
      plannerSteps: multiSteps,
      toolCalls: []
    },
    [],
    {
      surface: "antigravity",
      projectPath: "/proj/multi",
      projectSource: "hook",
      parentConversationId: null,
      subagentRole: null,
      subagentType: null
    }
  );

  assert.equal(multiAnalyzed.plannerSteps[2].isCompaction, false);
  assert.equal(multiAnalyzed.plannerSteps[6].isCompaction, true);
  assert.equal(multiAnalyzed.plannerSteps[6].compactedTokens, 464_000);
  assert.equal(multiAnalyzed.plannerSteps[6].cacheMissCause, "Context compaction (-464.0k)");
  assert.equal(multiAnalyzed.compactionCount, 1);
  assert.equal(multiAnalyzed.contextLimitTokens, 512_000);
  assert.ok(Math.abs((multiAnalyzed.peakFillRatio ?? 0) - 504_000 / 512_000) < 1e-6);

  // Non-drop cache miss (100k -> 105k, cacheRead = 10k, gap 10s, same model)
  const prefixAnalyzed = analyzeConversation(
    {
      conversationId: "conv-prefix-miss",
      transcriptPath: "/tmp/prefix.jsonl",
      title: "Prefix miss",
      startedAtMs: t0,
      endedAtMs: t0 + 20_000,
      models: ["gemini-4-neon-high"],
      slashCommands: [],
      candidatePaths: [],
      turns: [
        {
          turnIndex: 0,
          stepIndex: 0,
          createdAtMs: t0,
          promptText: "Work",
          promptPreview: "Work",
          promptBytes: 4,
          slashCommand: null
        }
      ],
      plannerSteps: [
        {
          stepIndex: 1,
          turnIndex: 0,
          model: "gemini-4-neon-high",
          modelSource: "transcript",
          createdAtMs: t0,
          thinkingChars: 10,
          contentChars: 10,
          inputTokens: 10_000,
          cacheReadTokens: 90_000,
          outputTokens: 300,
          totalContextTokens: 100_000,
          toolCallCount: 0,
          status: "DONE"
        },
        {
          stepIndex: 2,
          turnIndex: 0,
          model: "gemini-4-neon-high",
          modelSource: "transcript",
          createdAtMs: t0 + 10_000,
          thinkingChars: 10,
          contentChars: 10,
          inputTokens: 95_000,
          cacheReadTokens: 10_000,
          outputTokens: 300,
          totalContextTokens: 105_000,
          toolCallCount: 0,
          status: "DONE"
        }
      ],
      toolCalls: []
    },
    [],
    {
      surface: "antigravity",
      projectPath: "/proj/multi",
      projectSource: "hook",
      parentConversationId: null,
      subagentRole: null,
      subagentType: null
    }
  );
  assert.equal(prefixAnalyzed.plannerSteps[1].isCacheMiss, true);
  assert.equal(prefixAnalyzed.plannerSteps[1].isCompaction, false);
  assert.equal(
    prefixAnalyzed.plannerSteps[1].cacheMissCause,
    "Prefix change or cache eviction"
  );
  assert.equal(prefixAnalyzed.compactionCount, 0);

  // V-dip-only chat: 230k/256k then switches to Gemini 4 (512k) at 240k
  const vdipOnly = analyzeConversation(
    {
      conversationId: "conv-vdip-only",
      transcriptPath: "/tmp/vdip.jsonl",
      title: "V-dip multi model",
      startedAtMs: t0,
      endedAtMs: t0 + 30_000,
      models: ["gemini-3.1-pro-high", "gemini-4-neon-high"],
      slashCommands: [],
      candidatePaths: [],
      turns: [],
      plannerSteps: [
        {
          stepIndex: 1,
          turnIndex: 0,
          model: "gemini-3.1-pro-high",
          modelSource: "transcript",
          createdAtMs: t0,
          thinkingChars: 0,
          contentChars: 0,
          inputTokens: 10_000,
          cacheReadTokens: 220_000,
          outputTokens: 200,
          totalContextTokens: 230_000,
          toolCallCount: 0,
          status: "DONE"
        },
        {
          stepIndex: 2,
          turnIndex: 0,
          model: "gemini-3.1-pro-high",
          modelSource: "transcript",
          createdAtMs: t0 + 5_000,
          thinkingChars: 0,
          contentChars: 0,
          inputTokens: 10_000,
          cacheReadTokens: 170_000,
          outputTokens: 200,
          totalContextTokens: 180_000,
          toolCallCount: 0,
          status: "DONE"
        },
        {
          stepIndex: 3,
          turnIndex: 0,
          model: "gemini-3.1-pro-high",
          modelSource: "transcript",
          createdAtMs: t0 + 10_000,
          thinkingChars: 0,
          contentChars: 0,
          inputTokens: 10_000,
          cacheReadTokens: 210_000,
          outputTokens: 200,
          totalContextTokens: 220_000,
          toolCallCount: 0,
          status: "DONE"
        },
        {
          stepIndex: 4,
          turnIndex: 0,
          model: "gemini-4-neon-high",
          modelSource: "transcript",
          createdAtMs: t0 + 15_000,
          thinkingChars: 0,
          contentChars: 0,
          inputTokens: 10_000,
          cacheReadTokens: 230_000,
          outputTokens: 200,
          totalContextTokens: 240_000,
          toolCallCount: 0,
          status: "DONE"
        }
      ],
      toolCalls: []
    },
    [],
    {
      surface: "antigravity",
      projectPath: "/proj/vdip",
      projectSource: "hook",
      parentConversationId: null,
      subagentRole: null,
      subagentType: null
    }
  );
  assert.ok((vdipOnly.peakFillRatio ?? 0) >= 0.89);
  assert.equal(vdipOnly.contextLimitTokens, 512_000);
  assert.equal(vdipOnly.compactionCount, 0);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fr-vdip-health-"));
  try {
    const db = new TrackerDatabase(tmpDir);
    db.upsertConversation(vdipOnly);
    const detail = buildProjectDetail(db, "/proj/vdip");
    assert.ok(detail);
    assert.equal(detail.summary.contextHealth.warning80PctChats, 1);
    assert.equal(detail.summary.contextHealth.critical95PctChats, 0);
    assert.equal(detail.summary.contextHealth.under80PctCount, 0);
    assert.equal(detail.summary.contextHealth.compactionEventCount, 0);
    assert.ok((detail.summary.contextHealth.avgPeakFillRatio ?? 0) >= 0.89);
    db.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("consistent live Peak, pure billed cost/cache, and thinking token rollups across TokenSummary and ModelUsageMetric", () => {
  const t0 = Date.parse("2026-11-30T12:00:00Z");
  const parsed: ParsedTranscript = {
    conversationId: "conv-live-peak",
    transcriptPath: "/tmp/live-peak.jsonl",
    title: "Live peak & thinking",
    startedAtMs: t0,
    endedAtMs: t0 + 20_000,
    models: ["gemini-4-neon-high"],
    slashCommands: [],
    candidatePaths: [],
    turns: [
      {
        turnIndex: 0,
        stepIndex: 0,
        createdAtMs: t0,
        promptText: "Analyze",
        promptPreview: "Analyze",
        promptBytes: 7,
        slashCommand: null
      }
    ],
    plannerSteps: [
      {
        stepIndex: 1,
        turnIndex: 0,
        model: "gemini-4-neon-high",
        modelSource: "transcript",
        createdAtMs: t0,
        thinkingChars: 500,
        contentChars: 200,
        inputTokens: 28_480,
        cacheReadTokens: 70_000,
        outputTokens: 2_963,
        totalContextTokens: 98_480,
        toolCallCount: 0,
        status: "DONE"
      }
    ],
    toolCalls: []
  };
  const genRows: GenMetadataStep[] = [
    {
      idx: 0,
      modelSlug: "gemini-4-neon",
      modelLabel: "Gemini 4 Neon (High)",
      resolvedModel: "gemini-4-neon-high",
      nonCachedTokens: 28_480,
      cachedTokens: 70_000,
      outputTokens: 2_963,
      thinkingTokens: 2_140,
      responseTokens: 823,
      liveContextTokens: 105_414,
      contextLimitTokens: 512_000,
      modelDurationMs: 12_000
    }
  ];

  const analyzed = analyzeConversation(parsed, [], {
    surface: "antigravity",
    projectPath: "/proj/live-peak",
    projectSource: "hook",
    parentConversationId: null,
    subagentRole: null,
    subagentType: null,
    genMetadata: genRows
  });

  assert.equal(analyzed.peakLiveContextTokens, 105_414);
  assert.equal(analyzed.peakContextTokens, 98_480);
  assert.equal(analyzed.thinkingTokens, 2_140);
  assert.equal(analyzed.responseTokens, 823);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fr-live-peak-"));
  try {
    const db = new TrackerDatabase(tmpDir);
    db.upsertConversation(analyzed);
    const detail = buildConversationDetail(db, "conv-live-peak");
    assert.ok(detail);
    assert.equal(detail.summary.tokens.peakContextTokens, 105_414);
    assert.equal(detail.summary.tokens.inputTokens, 28_480);
    assert.equal(detail.summary.tokens.cacheReadTokens, 70_000);
    assert.ok(Math.abs(detail.summary.tokens.cacheHitRatio - 70_000 / 98_480) < 1e-6);
    assert.equal(detail.summary.tokens.thinkingTokens, 2_140);
    assert.equal(detail.summary.tokens.responseTokens, 823);
    assert.equal(detail.summary.tokens.hasThinkingTelemetry, true);
    assert.equal(detail.summary.tokens.contextLimitTokens, 512_000);

    const expectedCost = aggregateCosts(
      [
        {
          model: "gemini-4-neon-high",
          inputTokens: 28_480,
          cacheReadTokens: 70_000,
          outputTokens: 2_963
        }
      ],
      DEFAULT_PRICING_RULES
    ).estimatedCostUsd;
    assert.equal(detail.summary.tokens.estimatedCostUsd, expectedCost);

    const modelMetric = detail.summary.modelBreakdown[0];
    assert.equal(modelMetric.thinkingTokens, 2_140);
    assert.equal(modelMetric.responseTokens, 823);
    assert.equal(modelMetric.hasThinkingTelemetry, true);
    assert.ok(Math.abs((modelMetric.thinkingShare ?? 0) - 2_140 / 2_963) < 1e-6);

    const projDetail = buildProjectDetail(db, "/proj/live-peak");
    assert.ok(projDetail);
    assert.equal(projDetail.summary.tokens.peakContextTokens, 105_414);
    assert.equal(projDetail.summary.tokens.thinkingTokens, 2_140);
    assert.equal(projDetail.summary.tokens.responseTokens, 823);
    assert.equal(projDetail.summary.tokens.hasThinkingTelemetry, true);
    assert.equal(projDetail.summary.contextHealth.avgPeakContextTokens, 105_414);
    assert.equal(projDetail.summary.contextHealth.maxPeakContextTokens, 105_414);
    assert.equal(projDetail.summary.contextHealth.under80PctCount, 1);

    const mergedModels = mergeModelBreakdowns([
      detail.summary.modelBreakdown,
      [
        {
          model: "gemini-4-neon-high",
          steps: 1,
          stepShare: 1,
          inputTokens: 1_000,
          cacheReadTokens: 0,
          outputTokens: 1_000,
          totalTokens: 2_000,
          tokenShare: 1,
          cacheHitRatio: 0,
          modelDurationMs: 1_000,
          timeShare: 1,
          estimatedCostUsd: 0.01,
          chatCount: 1,
          thinkingTokens: 0,
          responseTokens: 0,
          hasThinkingTelemetry: false,
          thinkingShare: null
        }
      ]
    ]);
    assert.equal(mergedModels[0].hasThinkingTelemetry, true);
    assert.equal(mergedModels[0].thinkingTokens, 2_140);
    assert.ok(Math.abs((mergedModels[0].thinkingShare ?? 0) - 2_140 / 3_963) < 1e-6);
    db.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("analyzeDbOnlyConversation synthesizes PersistConversationInput with real Tag 12 duration, calibrated ceilings, compactions, and thinking tokens", () => {
  const t0 = Date.parse("2026-11-30T13:00:00Z");
  const persisted = analyzeDbOnlyConversation({
    conversationId: "conv-db-only-1",
    surface: "antigravity",
    projectPath: "/proj/db-only",
    projectSource: "summary_db",
    title: "Native IDE DB-only session",
    parentConversationId: null,
    subagentRole: null,
    subagentType: null,
    runStatus: "running",
    startedAtMs: t0,
    endedAtMs: t0 + 30_000,
    dbPath: "/Users/dev/.gemini/antigravity/conversations/conv-db-only-1.db",
    dbMtimeMs: t0 + 30_000,
    dbWalSize: 4096,
    genMetadata: [
      {
        idx: 0,
        modelSlug: "gemini-4-neon",
        modelLabel: "Gemini 4 Neon (High)",
        resolvedModel: "gemini-4-neon-high",
        nonCachedTokens: 20_000,
        cachedTokens: 484_000,
        outputTokens: 2_963,
        thinkingTokens: 2_140,
        responseTokens: 823,
        liveContextTokens: 504_000,
        contextLimitTokens: 512_000,
        modelDurationMs: 12_000
      },
      {
        idx: 1,
        modelSlug: "gemini-4-neon",
        modelLabel: "Gemini 4 Neon (High)",
        resolvedModel: "gemini-4-neon-high",
        nonCachedTokens: 30_000,
        cachedTokens: 10_000,
        outputTokens: 1_000,
        thinkingTokens: 600,
        responseTokens: 400,
        liveContextTokens: 40_000,
        contextLimitTokens: 512_000,
        modelDurationMs: 3_500
      }
    ]
  });

  assert.equal(persisted.telemetrySource, "db_only");
  assert.equal(persisted.runStatus, "running");
  assert.deepEqual(persisted.turns, []);
  assert.deepEqual(persisted.toolCalls, []);
  assert.deepEqual(persisted.filesTouched, []);
  assert.equal(persisted.modelMs, 15_500);
  assert.equal(persisted.activeMs, 15_500);
  assert.equal(persisted.toolWallMs, 0);
  assert.equal(persisted.contextLimitTokens, 512_000);
  assert.equal(persisted.peakLiveContextTokens, 504_000);
  assert.ok(Math.abs((persisted.peakFillRatio ?? 0) - 504_000 / 512_000) < 1e-6);
  assert.equal(persisted.thinkingTokens, 2_740);
  assert.equal(persisted.responseTokens, 1_223);
  assert.equal(persisted.compactionCount, 1);
  assert.equal(persisted.plannerSteps[1].isCompaction, true);
  assert.equal(persisted.plannerSteps[1].compactedTokens, 464_000);
  assert.equal(persisted.plannerSteps[1].cacheMissCause, "Context compaction (-464.0k)");

  const slowDiag = persisted.diagnostics.find((d) => d.category === "slow_step");
  assert.ok(slowDiag);
  assert.match(slowDiag.detail, /\(2\.1k thinking · 823 reply\)/);

  // When trajectory_metadata has no start time (startedAtMs: 0), wallClockMs must fall back to activeMs
  const noStart = analyzeDbOnlyConversation({
    conversationId: "conv-db-only-no-start",
    surface: "antigravity",
    projectPath: "/proj/db-only",
    projectSource: "summary_db",
    title: "No start timestamp DB-only session",
    parentConversationId: null,
    subagentRole: null,
    subagentType: null,
    runStatus: "idle",
    startedAtMs: 0,
    endedAtMs: 1_796_056_846_000,
    dbPath: "/Users/dev/.gemini/antigravity/conversations/conv-db-only-no-start.db",
    dbMtimeMs: 1_796_056_846_000,
    dbWalSize: 0,
    genMetadata: [
      {
        idx: 0,
        modelSlug: "gemini-4-neon",
        modelLabel: "Gemini 4 Neon (High)",
        resolvedModel: "gemini-4-neon-high",
        nonCachedTokens: 10_000,
        cachedTokens: 20_000,
        outputTokens: 500,
        thinkingTokens: 300,
        responseTokens: 200,
        liveContextTokens: 32_000,
        contextLimitTokens: 512_000,
        modelDurationMs: 4_500
      }
    ]
  });
  assert.equal(noStart.activeMs, 4_500);
  assert.equal(noStart.wallClockMs, noStart.activeMs);
});

test("ProjectOverview, ModelBreakdownPanel, and ChatDetailView SSR render calibrated ceilings, thinking share, .db-only notice, and quiet live status", async () => {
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
  const tmpDir = fs.mkdtempSync(path.join(tmpBase, "fr-ui-task6-ssr-"));
  try {
    const outFile = path.join(tmpDir, "ui-task6.mjs");
    await esbuild.build({
      stdin: {
        contents: [
          'export { AllProjectsView, ProjectDetailView } from "./src/ui/components/ProjectOverview.tsx";',
          'export { ModelBreakdownPanel } from "./src/ui/components/ModelBreakdown.tsx";',
          'export { ChatDetailView } from "./src/ui/components/ChatDetail.tsx";'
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
    const { AllProjectsView, ProjectDetailView, ModelBreakdownPanel, ChatDetailView } =
      (await import(pathToFileURL(outFile).href)) as {
        AllProjectsView: React.ComponentType<Record<string, unknown>>;
        ProjectDetailView: React.ComponentType<Record<string, unknown>>;
        ModelBreakdownPanel: React.ComponentType<Record<string, unknown>>;
        ChatDetailView: React.ComponentType<Record<string, unknown>>;
      };

    const noop = () => {};
    const noopAsync = async () => {};
    const baseTime = {
      activeMs: 45_000,
      modelMs: 30_000,
      toolWallMs: 15_000,
      toolSumMs: 15_000,
      parallelismFactor: 1,
      subagentMs: 0,
      userIdleMs: 5_000,
      wallClockMs: 50_000
    };
    const makeChat = (
      id: string,
      title: string,
      overrides: Record<string, unknown> = {}
    ) => ({
      conversationId: id,
      title,
      surface: "antigravity",
      projectPath: "/proj/ui-test",
      projectName: "ui-test",
      projectSource: "summary_db",
      parentConversationId: null,
      subagentRole: null,
      subagentType: null,
      startedAtMs: 1_795_000_000_000,
      endedAtMs: 1_795_000_050_000,
      terminationReason: null,
      models: ["gemini-4-neon-high"],
      modelBreakdown: [],
      slashCommands: [],
      turnCount: 2,
      stepCount: 3,
      toolCallCount: 1,
      errorCount: 0,
      skillsUsed: [],
      topPluginsSkills: [],
      tokens: {
        inputTokens: 28_480,
        cacheReadTokens: 70_000,
        outputTokens: 2_963,
        peakContextTokens: 105_414,
        cacheHitRatio: 70_000 / 98_480,
        hasTokenTelemetry: true,
        estimatedCostUsd: 0.15,
        cacheSavingsUsd: 0.35,
        unpricedModels: [],
        contextLimitTokens: 512_000,
        peakFillRatio: 105_414 / 512_000,
        thinkingTokens: 2_140,
        responseTokens: 823,
        hasThinkingTelemetry: true
      },
      time: baseTime,
      hasLiveHooks: false,
      telemetrySource: "transcript",
      runStatus: "idle",
      compactionCount: 0,
      ...overrides
    });

    // 1. AllProjectsView Context Health renders % <80% pill, concise sub-line, and zero emoji
    const ctxHealth = {
      measuredChatCount: 10,
      avgPeakContextTokens: 142_000,
      maxPeakContextTokens: 490_000,
      avgPeakFillRatio: 0.45,
      under80PctCount: 8,
      under80PctRatio: 0.8,
      warning80PctChats: 2,
      critical95PctChats: 1,
      compactionEventCount: 1
    };
    const allHtml = renderToStaticMarkup(
      React.createElement(AllProjectsView, {
        dashboard: {
          generatedAtMs: 1_795_000_050_000,
          totals: {
            projectCount: 1,
            chatCount: 3,
            subagentCount: 0,
            swarmCount: 0,
            tokens: makeChat("c1", "A").tokens,
            time: baseTime,
            contextHealth: ctxHealth,
            errorCount: 0,
            modelBreakdown: []
          },
          projects: [],
          pluginSkillMetrics: [],
          recentChats: [],
          pricingRules: DEFAULT_PRICING_RULES,
          billingPlan: "payg"
        },
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.match(allHtml, /80% &lt;80%/);
    assert.doesNotMatch(allHtml, /&lt;200k/);
    assert.match(allHtml, /2 ≥80% · 1 ≥95% · 1 compaction/);
    assert.equal(/\p{Extended_Pictographic}/u.test(allHtml), false);

    // 1b. AllProjectsView Recent Chats tab renders Running & Killed pills only on non-idle chats
    const runningChat = makeChat("c-run", "Active Build Chat", { runStatus: "running" });
    const killedChat = makeChat("c-kill", "Aborted Worker", { runStatus: "killed" });
    const idleChat = makeChat("c-idle", "Normal Finished Chat", { runStatus: "idle" });
    const allRecentChatsHtml = renderToStaticMarkup(
      React.createElement(AllProjectsView, {
        initialTab: "chats",
        dashboard: {
          generatedAtMs: 1_795_000_050_000,
          totals: {
            projectCount: 1,
            chatCount: 3,
            subagentCount: 0,
            swarmCount: 0,
            tokens: makeChat("c1", "A").tokens,
            time: baseTime,
            contextHealth: ctxHealth,
            errorCount: 0,
            modelBreakdown: []
          },
          projects: [],
          pluginSkillMetrics: [],
          recentChats: [runningChat, killedChat, idleChat],
          pricingRules: DEFAULT_PRICING_RULES,
          billingPlan: "payg"
        },
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.match(allRecentChatsHtml, /class="badge status-pill-running"/);
    assert.match(allRecentChatsHtml, /class="running-dot"/);
    assert.match(allRecentChatsHtml, />Running</);
    assert.match(allRecentChatsHtml, /class="badge status-pill-killed"[^>]*>Killed</);
    assert.doesNotMatch(allRecentChatsHtml, />Idle</);
    assert.doesNotMatch(allRecentChatsHtml, />Completed</);

    // 2. ProjectDetailView Recent Chats renders quiet Running & Killed pills only on non-idle chats
    const projHtml = renderToStaticMarkup(
      React.createElement(ProjectDetailView, {
        detail: {
          summary: {
            projectPath: "/proj/ui-test",
            projectName: "ui-test",
            chatCount: 3,
            subagentCount: 0,
            swarmCount: 0,
            firstActivityMs: 1_795_000_000_000,
            lastActivityMs: 1_795_000_050_000,
            models: ["gemini-4-neon-high"],
            modelBreakdown: [],
            topSkills: [],
            topPluginsSkills: [],
            topTools: [],
            mcpServers: [],
            slashCommands: [],
            tokens: runningChat.tokens,
            time: baseTime,
            contextHealth: {
              measuredChatCount: 3,
              avgPeakContextTokens: 105_414,
              maxPeakContextTokens: 105_414,
              avgPeakFillRatio: 105_414 / 512_000,
              under80PctCount: 3,
              under80PctRatio: 1,
              warning80PctChats: 0,
              critical95PctChats: 0,
              compactionEventCount: 0
            },
            errorCount: 0
          },
          chats: [runningChat, killedChat, idleChat],
          skillToolMetrics: [],
          pluginSkillMetrics: [],
          filesTouched: [],
          diagnostics: [],
          periodComparison: null
        },
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.match(projHtml, /100% &lt;80%/);
    assert.match(projHtml, /Max 105\.4k/);
    assert.match(projHtml, /class="badge status-pill-running"/);
    assert.match(projHtml, /class="running-dot"/);
    assert.match(projHtml, />Running</);
    assert.match(projHtml, /class="badge status-pill-killed"[^>]*>Killed</);
    assert.doesNotMatch(projHtml, />Idle</);
    assert.doesNotMatch(projHtml, />Completed</);
    assert.equal(/\p{Extended_Pictographic}/u.test(projHtml), false);

    // 3. ModelBreakdownPanel shows Think % only when thinking telemetry exists
    const modelWithThinkHtml = renderToStaticMarkup(
      React.createElement(ModelBreakdownPanel, {
        breakdown: [
          {
            model: "gemini-4-neon-high",
            steps: 3,
            stepShare: 0.75,
            inputTokens: 28_480,
            cacheReadTokens: 70_000,
            outputTokens: 2_963,
            totalTokens: 101_443,
            tokenShare: 0.8,
            cacheHitRatio: 70_000 / 98_480,
            modelDurationMs: 12_000,
            timeShare: 0.8,
            estimatedCostUsd: 0.12,
            chatCount: 1,
            thinkingTokens: 2_140,
            responseTokens: 823,
            hasThinkingTelemetry: true,
            thinkingShare: 2_140 / 2_963
          },
          {
            model: "gemini-3.1-pro-high",
            steps: 1,
            stepShare: 0.25,
            inputTokens: 5_000,
            cacheReadTokens: 20_000,
            outputTokens: 400,
            totalTokens: 25_400,
            tokenShare: 0.2,
            cacheHitRatio: 0.8,
            modelDurationMs: 3_000,
            timeShare: 0.2,
            estimatedCostUsd: 0.03,
            chatCount: 1,
            hasThinkingTelemetry: false,
            thinkingShare: null
          }
        ],
        pricingRules: DEFAULT_PRICING_RULES,
        billingPlan: "payg",
        onOpenSettings: noop
      })
    );
    assert.match(modelWithThinkHtml, /<th scope="col" class="text-right">Think %<\/th>/);
    assert.match(modelWithThinkHtml, />72%</);
    assert.match(modelWithThinkHtml, />—</);
    assert.doesNotMatch(modelWithThinkHtml, />N\/A</);

    const modelNoThinkHtml = renderToStaticMarkup(
      React.createElement(ModelBreakdownPanel, {
        breakdown: [
          {
            model: "gemini-3.1-pro-high",
            steps: 2,
            stepShare: 1,
            inputTokens: 5_000,
            cacheReadTokens: 20_000,
            outputTokens: 400,
            totalTokens: 25_400,
            tokenShare: 1,
            cacheHitRatio: 0.8,
            modelDurationMs: 3_000,
            timeShare: 1,
            estimatedCostUsd: 0.03,
            chatCount: 1
          }
        ],
        pricingRules: DEFAULT_PRICING_RULES,
        billingPlan: "payg",
        onOpenSettings: noop
      })
    );
    assert.doesNotMatch(modelNoThinkHtml, /Think %/);
    assert.doesNotMatch(modelNoThinkHtml, /N\/A/);

    // 4. ChatDetailView renders (72% thinking), quiet Running pill, and calm .db-only notice only for db_only
    const dbOnlyChatHtml = renderToStaticMarkup(
      React.createElement(ChatDetailView, {
        detail: {
          summary: makeChat("c-db-only", "DB Only Running Session", {
            telemetrySource: "db_only",
            runStatus: "running"
          }),
          turns: [],
          plannerSteps: [],
          modelSwitches: [],
          toolCalls: [],
          skillToolMetrics: [],
          pluginSkillMetrics: [],
          filesTouched: [],
          diagnostics: [],
          subagents: []
        },
        knownProjects: ["/proj/ui-test"],
        canSendMessage: false,
        onAssignProject: noopAsync,
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.match(dbOnlyChatHtml, /class="badge status-pill-running"/);
    assert.match(dbOnlyChatHtml, /Peak 105\.4k \(72% thinking\)/);
    assert.match(
      dbOnlyChatHtml,
      /db-only-notice[^>]*>Token &amp; context telemetry only — no transcript log available for step-level tool\/plugin attribution\.</
    );
    assert.equal(/\p{Extended_Pictographic}/u.test(dbOnlyChatHtml), false);

    const transcriptIdleChatHtml = renderToStaticMarkup(
      React.createElement(ChatDetailView, {
        detail: {
          summary: makeChat("c-transcript-idle", "Normal Transcript Chat", {
            telemetrySource: "transcript",
            runStatus: "idle",
            tokens: {
              ...makeChat("c-t", "T").tokens,
              thinkingTokens: 0,
              responseTokens: 0,
              hasThinkingTelemetry: false
            }
          }),
          turns: [],
          plannerSteps: [],
          modelSwitches: [],
          toolCalls: [],
          skillToolMetrics: [],
          pluginSkillMetrics: [],
          filesTouched: [],
          diagnostics: [],
          subagents: []
        },
        knownProjects: ["/proj/ui-test"],
        canSendMessage: false,
        onAssignProject: noopAsync,
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.doesNotMatch(transcriptIdleChatHtml, /db-only-notice/);
    assert.doesNotMatch(transcriptIdleChatHtml, /status-pill-running|status-pill-killed/);
    assert.doesNotMatch(transcriptIdleChatHtml, />Idle</);
    assert.doesNotMatch(transcriptIdleChatHtml, /% thinking/);
    assert.doesNotMatch(transcriptIdleChatHtml, /N\/A/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("buildActivitySeries buckets 5h, today, 7d, 30d, all, empty, legacy, and resumed multi-day chats", () => {
  const untilMs = new Date(2026, 10, 30, 15, 30, 0, 0).getTime(); // Nov 30, 2026 15:30 local
  const hourMs = 60 * 60 * 1000;
  const dayMs = 24 * hourMs;

  // 1. "5h" preset: 10 x 30m buckets, multi-day chat resumed inside last 5h must not leak old steps
  const fiveHBounds = resolveTimeRangeBounds({ preset: "5h", untilMs }, untilMs);
  const fiveHSeries = buildActivitySeries(
    [
      // Old step from 2 days earlier on the same chat
      {
        conversationId: "chat-resumed",
        createdAtMs: untilMs - 2 * dayMs,
        inputTokens: 400_000,
        cacheReadTokens: 100_000,
        outputTokens: 50_000
      },
      // Resumed step 20m ago inside bucket 9
      {
        conversationId: "chat-resumed",
        createdAtMs: untilMs - 20 * 60 * 1000,
        inputTokens: 10_000,
        cacheReadTokens: 30_000,
        outputTokens: 5_000
      },
      // Second chat 2h 10m ago
      {
        conversationId: "chat-fresh",
        createdAtMs: untilMs - 130 * 60 * 1000,
        inputTokens: 20_000,
        cacheReadTokens: 40_000,
        outputTokens: 10_000
      }
    ],
    [
      {
        conversationId: "chat-resumed",
        title: "Long multi-day refactor",
        startedAtMs: untilMs - 2 * dayMs,
        endedAtMs: untilMs - 20 * 60 * 1000,
        activeMs: 7_200_000,
        hasTokenTelemetry: true,
        inputTokens: 410_000,
        cacheReadTokens: 130_000,
        outputTokens: 55_000
      },
      {
        conversationId: "chat-fresh",
        title: "Quick fix",
        startedAtMs: untilMs - 135 * 60 * 1000,
        endedAtMs: untilMs - 125 * 60 * 1000,
        activeMs: 600_000,
        hasTokenTelemetry: true,
        inputTokens: 20_000,
        cacheReadTokens: 40_000,
        outputTokens: 10_000
      }
    ],
    fiveHBounds
  );
  assert.equal(fiveHSeries.granularity, "30m");
  assert.equal(fiveHSeries.peakBucketLabel, "Peak 30m");
  assert.equal(fiveHSeries.buckets.length, 10);
  const fiveHTotal = fiveHSeries.buckets.reduce((s, b) => s + b.totalTokens, 0);
  assert.equal(fiveHTotal, 45_000 + 70_000);
  assert.equal(fiveHSeries.peakBucketTokens, 70_000);
  assert.ok(fiveHSeries.peakBucketDate);
  assert.equal(fiveHSeries.longestChatId, "chat-resumed");
  assert.equal(fiveHSeries.longestChatTitle, "Long multi-day refactor");
  assert.equal(fiveHSeries.longestChatActiveMs, 7_200_000);
  assert.equal(fiveHSeries.activeDays, 1);

  // 2. "today" preset: hourly buckets (min 6, max 24)
  const earlyMorningMs = new Date(2026, 10, 30, 1, 20, 0, 0).getTime();
  const earlyTodayBounds = resolveTimeRangeBounds(
    { preset: "today", untilMs: earlyMorningMs },
    earlyMorningMs
  );
  const earlyTodaySeries = buildActivitySeries([], [], earlyTodayBounds);
  assert.equal(earlyTodaySeries.granularity, "hour");
  assert.equal(earlyTodaySeries.peakBucketLabel, "Peak hour");
  assert.equal(earlyTodaySeries.buckets.length, 6);
  assert.equal(earlyTodaySeries.peakBucketTokens, 0);
  assert.equal(earlyTodaySeries.peakBucketDate, null);

  const afternoonTodayBounds = resolveTimeRangeBounds({ preset: "today", untilMs }, untilMs);
  const afternoonTodaySeries = buildActivitySeries([], [], afternoonTodayBounds);
  assert.equal(afternoonTodaySeries.buckets.length, 16); // 00:00..15:00 inclusive

  // 3. "7d" preset: 7 daily buckets + distinct chatCount + activeDays
  const sevenDBounds = resolveTimeRangeBounds({ preset: "7d", untilMs }, untilMs);
  const dayA = new Date(2026, 10, 27, 10, 0, 0, 0).getTime();
  const dayB = new Date(2026, 10, 29, 14, 0, 0, 0).getTime();
  const sevenDSeries = buildActivitySeries(
    [
      { conversationId: "c1", createdAtMs: dayA, inputTokens: 1_000, cacheReadTokens: 2_000, outputTokens: 500 },
      { conversationId: "c1", createdAtMs: dayA + 60_000, inputTokens: 2_000, cacheReadTokens: 3_000, outputTokens: 500 },
      { conversationId: "c2", createdAtMs: dayA + 120_000, inputTokens: 5_000, cacheReadTokens: 5_000, outputTokens: 1_000 },
      { conversationId: "c3", createdAtMs: dayB, inputTokens: 3_000, cacheReadTokens: 1_000, outputTokens: 500 }
    ],
    [
      { conversationId: "c1", title: "Alpha", startedAtMs: dayA, endedAtMs: dayA + 60_000, activeMs: 120_000, hasTokenTelemetry: true, inputTokens: 3_000, cacheReadTokens: 5_000, outputTokens: 1_000 },
      { conversationId: "c2", title: "Beta", startedAtMs: dayA + 120_000, endedAtMs: dayA + 300_000, activeMs: 420_000, hasTokenTelemetry: true, inputTokens: 5_000, cacheReadTokens: 5_000, outputTokens: 1_000 },
      { conversationId: "c3", title: "Gamma", startedAtMs: dayB, endedAtMs: dayB + 60_000, activeMs: 90_000, hasTokenTelemetry: true, inputTokens: 3_000, cacheReadTokens: 1_000, outputTokens: 500 }
    ],
    sevenDBounds
  );
  assert.equal(sevenDSeries.granularity, "day");
  assert.equal(sevenDSeries.peakBucketLabel, "Peak day");
  assert.equal(sevenDSeries.buckets.length, 7);
  assert.equal(sevenDSeries.activeDays, 2);
  const nov27Bucket = sevenDSeries.buckets.find((b) => b.label === "Nov 27");
  assert.ok(nov27Bucket);
  assert.equal(nov27Bucket.chatCount, 2); // c1 deduplicated + c2
  assert.equal(nov27Bucket.totalTokens, 20_000);
  assert.equal(nov27Bucket.freshOutputTokens, 10_000);
  assert.equal(sevenDSeries.peakBucketTokens, 20_000);
  assert.equal(sevenDSeries.peakBucketDate, "Nov 27");
  assert.equal(sevenDSeries.longestChatId, "c2");

  // 4. "30d" preset: 30 daily buckets with sparse 7-day axisLabel ticks
  const thirtyDBounds = resolveTimeRangeBounds({ preset: "30d", untilMs }, untilMs);
  const thirtyDSeries = buildActivitySeries([], [], thirtyDBounds);
  assert.equal(thirtyDSeries.granularity, "day");
  assert.equal(thirtyDSeries.buckets.length, 30);
  const nonEmptyTicks = thirtyDSeries.buckets.filter((b) => b.axisLabel.length > 0);
  assert.ok(nonEmptyTicks.length >= 4 && nonEmptyTicks.length <= 6);
  assert.ok(thirtyDSeries.buckets[0].axisLabel.length > 0);
  assert.ok(thirtyDSeries.buckets[7].axisLabel.length > 0);
  assert.ok(thirtyDSeries.buckets[29].axisLabel.length > 0);
  assert.equal(thirtyDSeries.buckets[1].axisLabel, "");

  // 5. "all" preset adaptive granularity <= 30 bars
  const allShortSeries = buildActivitySeries(
    [{ conversationId: "s1", createdAtMs: untilMs - 10 * dayMs, inputTokens: 500, cacheReadTokens: 0, outputTokens: 100 }],
    [{ conversationId: "s1", title: "Short", startedAtMs: untilMs - 10 * dayMs, endedAtMs: untilMs - 10 * dayMs, activeMs: 10_000, hasTokenTelemetry: true, inputTokens: 500, cacheReadTokens: 0, outputTokens: 100 }],
    { preset: "all", sinceMs: null, untilMs }
  );
  assert.equal(allShortSeries.granularity, "day");
  assert.equal(allShortSeries.peakBucketLabel, "Peak day");
  assert.ok(allShortSeries.buckets.length <= 30 && allShortSeries.buckets.length >= 10);

  const allMidSeries = buildActivitySeries(
    [{ conversationId: "m1", createdAtMs: untilMs - 90 * dayMs, inputTokens: 500, cacheReadTokens: 0, outputTokens: 100 }],
    [{ conversationId: "m1", title: "Mid", startedAtMs: untilMs - 90 * dayMs, endedAtMs: untilMs - 90 * dayMs, activeMs: 10_000, hasTokenTelemetry: true, inputTokens: 500, cacheReadTokens: 0, outputTokens: 100 }],
    { preset: "all", sinceMs: null, untilMs }
  );
  assert.equal(allMidSeries.granularity, "week");
  assert.equal(allMidSeries.peakBucketLabel, "Peak week");
  assert.ok(allMidSeries.buckets.length <= 30 && allMidSeries.buckets.length >= 12);

  const allLongSeries = buildActivitySeries(
    [{ conversationId: "l1", createdAtMs: untilMs - 400 * dayMs, inputTokens: 500, cacheReadTokens: 0, outputTokens: 100 }],
    [{ conversationId: "l1", title: "Long", startedAtMs: untilMs - 400 * dayMs, endedAtMs: untilMs - 400 * dayMs, activeMs: 10_000, hasTokenTelemetry: true, inputTokens: 500, cacheReadTokens: 0, outputTokens: 100 }],
    { preset: "all", sinceMs: null, untilMs }
  );
  assert.equal(allLongSeries.granularity, "month");
  assert.equal(allLongSeries.peakBucketLabel, "Peak month");
  assert.ok(allLongSeries.buckets.length <= 30 && allLongSeries.buckets.length >= 13);

  // 6. Legacy zero-token chats keep 0 tokens while recording chatCount, activeDays, and longest chat
  const legacySeries = buildActivitySeries(
    [],
    [
      {
        conversationId: "legacy-1",
        title: "Legacy chat",
        startedAtMs: dayB,
        endedAtMs: dayB + 60_000,
        activeMs: 180_000,
        hasTokenTelemetry: false,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0
      }
    ],
    sevenDBounds
  );
  assert.equal(legacySeries.peakBucketTokens, 0);
  assert.equal(legacySeries.peakBucketDate, null);
  assert.equal(legacySeries.activeDays, 1);
  assert.equal(legacySeries.longestChatId, "legacy-1");
  const nov29Legacy = legacySeries.buckets.find((b) => b.label === "Nov 29");
  assert.ok(nov29Legacy);
  assert.equal(nov29Legacy.chatCount, 1);
  assert.equal(nov29Legacy.totalTokens, 0);
});

test("buildDashboardData populates activitySeries from SQLite planner_steps", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ag-activity-series-"));
  const db = new TrackerDatabase(path.join(tmpDir, "tracker.db"));
  try {
    const untilMs = new Date(2026, 10, 30, 16, 0, 0, 0).getTime();
    const tStep1 = new Date(2026, 10, 28, 11, 0, 0, 0).getTime();
    const tStep2 = new Date(2026, 10, 30, 10, 0, 0, 0).getTime();

    const parsed: ParsedTranscript = {
      conversationId: "conv-act-1",
      transcriptPath: "/tmp/conv-act-1.jsonl",
      title: "Build dashboard ribbon",
      startedAtMs: tStep1,
      endedAtMs: tStep2 + 5_000,
      models: ["gemini-2.5-pro"],
      slashCommands: [],
      candidatePaths: ["/proj/activity-app/src/index.ts"],
      hasTokenTelemetry: true,
      turns: [
        {
          turnIndex: 0,
          stepIndex: 0,
          createdAtMs: tStep1,
          promptText: "Build ribbon",
          promptPreview: "Build ribbon",
          promptBytes: 12,
          slashCommand: null
        },
        {
          turnIndex: 1,
          stepIndex: 2,
          createdAtMs: tStep2,
          promptText: "Polish",
          promptPreview: "Polish",
          promptBytes: 6,
          slashCommand: null
        }
      ],
      plannerSteps: [
        {
          stepIndex: 1,
          turnIndex: 0,
          model: "gemini-2.5-pro",
          createdAtMs: tStep1,
          inputTokens: 12_000,
          cacheReadTokens: 28_000,
          outputTokens: 2_000,
          totalContextTokens: 40_000,
          thinkingChars: 0,
          contentChars: 200,
          toolCallCount: 0,
          status: "DONE"
        },
        {
          stepIndex: 3,
          turnIndex: 1,
          model: "gemini-2.5-pro",
          createdAtMs: tStep2,
          inputTokens: 20_000,
          cacheReadTokens: 80_000,
          outputTokens: 5_000,
          totalContextTokens: 100_000,
          thinkingChars: 0,
          contentChars: 300,
          toolCallCount: 0,
          status: "DONE"
        }
      ],
      toolCalls: []
    };

    const analyzed = analyzeConversation(parsed, [], {
      surface: "cli",
      projectPath: "/proj/activity-app",
      projectSource: "hook",
      parentConversationId: null,
      subagentRole: null,
      subagentType: null
    });
    db.upsertConversation(analyzed);

    const dashboard = buildDashboardData(db, { preset: "30d", untilMs });
    assert.ok(dashboard.activitySeries);
    assert.equal(dashboard.activitySeries.granularity, "day");
    assert.equal(dashboard.activitySeries.buckets.length, 30);
    assert.equal(dashboard.activitySeries.activeDays, 2);
    assert.equal(dashboard.activitySeries.peakBucketLabel, "Peak day");
    assert.equal(dashboard.activitySeries.peakBucketTokens, 105_000);
    assert.equal(dashboard.activitySeries.peakBucketDate, "Nov 30");
    assert.equal(dashboard.activitySeries.longestChatId, "conv-act-1");
    assert.equal(dashboard.activitySeries.longestChatTitle, "Build dashboard ribbon");
    const totalFromBuckets = dashboard.activitySeries.buckets.reduce(
      (sum, b) => sum + b.totalTokens,
      0
    );
    assert.equal(totalFromBuckets, 42_000 + 105_000);

    // Also persist a .db-only conversation (planner_steps have createdAtMs === 0)
    // and verify buildDashboardData includes its tokens in activitySeries instead of dropping them.
    const tDbOnly = new Date(2026, 10, 29, 14, 0, 0, 0).getTime();
    const dbOnlyPersisted = analyzeDbOnlyConversation({
      conversationId: "conv-act-db-only",
      surface: "antigravity",
      projectPath: "/proj/activity-app",
      projectSource: "summary_db",
      title: "DB-only live session",
      parentConversationId: null,
      subagentRole: null,
      subagentType: null,
      runStatus: "idle",
      startedAtMs: tDbOnly,
      endedAtMs: tDbOnly + 20_000,
      dbPath: "/tmp/conv-act-db-only.db",
      dbMtimeMs: tDbOnly + 20_000,
      dbWalSize: 0,
      genMetadata: [
        {
          idx: 0,
          modelSlug: "gemini-4-neon",
          modelLabel: "Gemini 4 Neon (High)",
          resolvedModel: "gemini-4-neon-high",
          nonCachedTokens: 15_000,
          cachedTokens: 60_000,
          outputTokens: 5_000,
          thinkingTokens: 3_000,
          responseTokens: 2_000,
          liveContextTokens: 75_000,
          contextLimitTokens: 512_000,
          modelDurationMs: 10_000
        }
      ]
    });
    db.upsertConversation(dbOnlyPersisted);

    const dashWithDbOnly = buildDashboardData(db, { preset: "30d", untilMs });
    assert.ok(dashWithDbOnly.activitySeries);
    assert.equal(dashWithDbOnly.activitySeries.activeDays, 3);
    const nov29Bucket = dashWithDbOnly.activitySeries.buckets.find(
      (b) => b.label === "Nov 29"
    );
    assert.ok(nov29Bucket);
    assert.equal(nov29Bucket.chatCount, 1);
    assert.equal(nov29Bucket.totalTokens, 80_000);
    assert.equal(nov29Bucket.freshOutputTokens, 20_000);

    // Fall-back DST 25-hour day: step at +24.5h after local midnight still lands in "today"
    const dstSinceMs = new Date(2026, 10, 1, 0, 0, 0, 0).getTime();
    const dstUntilMs = dstSinceMs + 24.5 * 60 * 60 * 1000;
    const dstSeries = buildActivitySeries(
      [
        {
          conversationId: "dst-chat",
          createdAtMs: dstSinceMs + 24.25 * 60 * 60 * 1000,
          inputTokens: 1_000,
          cacheReadTokens: 2_000,
          outputTokens: 500
        }
      ],
      [
        {
          conversationId: "dst-chat",
          title: "DST late night",
          startedAtMs: dstSinceMs + 24.25 * 60 * 60 * 1000,
          endedAtMs: dstSinceMs + 24.3 * 60 * 60 * 1000,
          activeMs: 60_000,
          hasTokenTelemetry: true,
          inputTokens: 1_000,
          cacheReadTokens: 2_000,
          outputTokens: 500
        }
      ],
      { preset: "today", sinceMs: dstSinceMs, untilMs: dstUntilMs }
    );
    assert.equal(
      dstSeries.buckets.reduce((s, b) => s + b.totalTokens, 0),
      3_500
    );
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("buildActivitySeries aggregates per-host breakdown including db-only fallback and zero-activity hosts", () => {
  const untilMs = new Date(2026, 11, 29, 18, 0, 0, 0).getTime();
  const dec23 = new Date(2026, 11, 23, 12, 0, 0, 0).getTime();
  const dec25 = new Date(2026, 11, 25, 14, 0, 0, 0).getTime();
  const sinceMs = new Date(2026, 11, 23, 0, 0, 0, 0).getTime();

  const series = buildActivitySeries(
    [
      {
        conversationId: "local-1",
        hostId: "local",
        createdAtMs: dec23,
        inputTokens: 10_000,
        cacheReadTokens: 40_000,
        outputTokens: 5_000
      },
      {
        conversationId: "san-1",
        hostId: "san",
        createdAtMs: dec23,
        inputTokens: 8_000,
        cacheReadTokens: 20_000,
        outputTokens: 2_000
      },
      {
        conversationId: "san-1",
        hostId: "san",
        createdAtMs: dec25,
        inputTokens: 5_000,
        cacheReadTokens: 10_000,
        outputTokens: 1_000
      }
    ],
    [
      {
        conversationId: "local-1",
        hostId: "local",
        title: "Local work",
        startedAtMs: dec23,
        endedAtMs: dec23 + 10_000,
        activeMs: 10_000,
        hasTokenTelemetry: true,
        inputTokens: 10_000,
        cacheReadTokens: 40_000,
        outputTokens: 5_000
      },
      {
        conversationId: "san-1",
        hostId: "san",
        title: "Remote work",
        startedAtMs: dec23,
        endedAtMs: dec25 + 10_000,
        activeMs: 20_000,
        hasTokenTelemetry: true,
        inputTokens: 13_000,
        cacheReadTokens: 30_000,
        outputTokens: 3_000
      },
      {
        conversationId: "local-db-only",
        hostId: "local",
        title: "DB only local",
        startedAtMs: dec25,
        endedAtMs: dec25 + 5_000,
        activeMs: 5_000,
        hasTokenTelemetry: true,
        inputTokens: 2_000,
        cacheReadTokens: 6_000,
        outputTokens: 1_000
      }
    ],
    { preset: "7d", sinceMs, untilMs },
    {
      includeHostBreakdown: true,
      knownHosts: [
        { hostId: "san", label: "san" },
        { hostId: "local", label: "Local" },
        { hostId: "element-os", label: "element-os" }
      ]
    }
  );

  assert.ok(series.hosts);
  assert.deepEqual(
    series.hosts.map((h) => h.hostId),
    ["local", "san", "element-os"]
  );
  assert.equal(series.hosts[0].label, "Local");
  assert.equal(series.hosts[0].totalTokens, 55_000 + 9_000);
  assert.equal(series.hosts[0].freshOutputTokens, 15_000 + 3_000);
  assert.equal(series.hosts[0].chatCount, 2);
  assert.equal(series.hosts[1].totalTokens, 30_000 + 16_000);
  assert.equal(series.hosts[1].chatCount, 1);
  assert.equal(series.hosts[2].totalTokens, 0);
  assert.equal(series.hosts[2].chatCount, 0);

  for (const b of series.buckets) {
    const byHostSum = Object.values(b.byHost ?? {}).reduce(
      (s, h) => s + h.totalTokens,
      0
    );
    assert.equal(byHostSum, b.totalTokens);
  }

  const dec23Bucket = series.buckets.find((b) => b.label === "Dec 23");
  assert.ok(dec23Bucket?.byHost);
  assert.equal(dec23Bucket.byHost.local.totalTokens, 55_000);
  assert.equal(dec23Bucket.byHost.san.totalTokens, 30_000);
  assert.equal(dec23Bucket.byHost["element-os"], undefined);

  const dec25Bucket = series.buckets.find((b) => b.label === "Dec 25");
  assert.ok(dec25Bucket?.byHost);
  assert.equal(dec25Bucket.byHost.local.totalTokens, 9_000);
  assert.equal(dec25Bucket.byHost.san.totalTokens, 16_000);

  // When includeHostBreakdown is omitted, byHost and hosts remain undefined
  const plainSeries = buildActivitySeries([], [], { preset: "7d", sinceMs, untilMs });
  assert.equal(plainSeries.hosts, undefined);
  assert.equal(plainSeries.buckets[0].byHost, undefined);
});

test("buildDashboardData includes host breakdown only when viewing All Hosts with remotes", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ag-activity-hosts-"));
  const db = new TrackerDatabase(path.join(tmpDir, "tracker.db"));
  try {
    const untilMs = new Date(2026, 11, 29, 18, 0, 0, 0).getTime();
    const tDec23 = new Date(2026, 11, 23, 12, 0, 0, 0).getTime();
    const tDec24 = new Date(2026, 11, 24, 15, 0, 0, 0).getTime();
    const sinceMs = new Date(2026, 11, 23, 0, 0, 0, 0).getTime();

    const makeParsed = (id: string, ts: number, input: number, cache: number, output: number): ParsedTranscript => ({
      conversationId: id,
      transcriptPath: `/tmp/${id}.jsonl`,
      title: `Chat ${id}`,
      startedAtMs: ts,
      endedAtMs: ts + 5_000,
      models: ["gemini-2.5-pro"],
      slashCommands: [],
      candidatePaths: ["/proj/app/index.ts"],
      hasTokenTelemetry: true,
      turns: [
        {
          turnIndex: 0,
          stepIndex: 0,
          createdAtMs: ts,
          promptText: "hi",
          promptPreview: "hi",
          promptBytes: 2,
          slashCommand: null
        }
      ],
      plannerSteps: [
        {
          stepIndex: 1,
          turnIndex: 0,
          model: "gemini-2.5-pro",
          createdAtMs: ts,
          inputTokens: input,
          cacheReadTokens: cache,
          outputTokens: output,
          totalContextTokens: input + cache,
          thinkingChars: 0,
          contentChars: 50,
          toolCallCount: 0,
          status: "DONE"
        }
      ],
      toolCalls: []
    });

    db.upsertConversation({
      ...analyzeConversation(makeParsed("conv-local", tDec23, 10_000, 30_000, 2_000), [], {
        surface: "antigravity",
        projectPath: "/proj/app",
        projectSource: "hook",
        parentConversationId: null,
        subagentRole: null,
        subagentType: null
      }),
      hostId: "local"
    });
    db.upsertConversation({
      ...analyzeConversation(makeParsed("conv-san", tDec23, 5_000, 15_000, 1_000), [], {
        surface: "antigravity",
        projectPath: "/proj/app",
        projectSource: "hook",
        parentConversationId: null,
        subagentRole: null,
        subagentType: null
      }),
      hostId: "san"
    });
    db.upsertConversation({
      ...analyzeConversation(makeParsed("conv-el", tDec24, 4_000, 8_000, 500), [], {
        surface: "antigravity",
        projectPath: "/proj/el",
        projectSource: "hook",
        parentConversationId: null,
        subagentRole: null,
        subagentType: null
      }),
      hostId: "element-os"
    });

    db.upsertRemoteHost({
      hostId: "san",
      displayName: "san",
      sourceFile: "san.sqlite",
      fileSize: 1024,
      fileMtimeMs: untilMs,
      lastSyncedAtMs: untilMs,
      conversationCount: 1,
      lastError: null
    });
    db.upsertRemoteHost({
      hostId: "element-os",
      displayName: "element-os",
      sourceFile: "element-os.sqlite",
      fileSize: 1024,
      fileMtimeMs: untilMs - 10_000,
      lastSyncedAtMs: untilMs - 10_000,
      conversationCount: 1,
      lastError: null
    });

    const allDash = buildDashboardData(db, {
      preset: "7d",
      sinceMs,
      untilMs,
      hostId: "all"
    });
    assert.ok(allDash.activitySeries?.hosts);
    assert.deepEqual(
      allDash.activitySeries.hosts.map((h) => h.hostId),
      ["local", "san", "element-os"]
    );
    const dec23 = allDash.activitySeries.buckets.find((b) => b.label === "Dec 23");
    assert.equal(dec23?.byHost?.local?.totalTokens, 42_000);
    assert.equal(dec23?.byHost?.san?.totalTokens, 21_000);
    const dec24 = allDash.activitySeries.buckets.find((b) => b.label === "Dec 24");
    assert.equal(dec24?.byHost?.["element-os"]?.totalTokens, 12_500);

    const singleDash = buildDashboardData(db, {
      preset: "7d",
      sinceMs,
      untilMs,
      hostId: "san"
    });
    assert.equal(singleDash.activitySeries?.hosts, undefined);
    for (const b of singleDash.activitySeries?.buckets ?? []) {
      assert.equal(b.byHost, undefined);
    }
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
