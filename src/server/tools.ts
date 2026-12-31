import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { isRemoteHost, LOCAL_HOST_ID } from "../shared/hosts.js";
import { pathBaseName, sameLocalPath, unwrapFileUri } from "../shared/paths.js";
import { formatPluginOriginScope } from "../shared/plugins.js";
import {
  formatTokenSharePct,
  getBillingPlanOption,
  isQuotaBillingPlan
} from "../shared/pricing.js";
import {
  isStandaloneConversationsProject,
  isUnassignedProject,
  isVirtualProjectPath
} from "../shared/projects.js";
import type {
  ChatLifecycleStatus,
  ContextHealthSummary,
  DiagnosticFinding,
  ModelUsageMetric,
  PeriodComparison,
  PluginSkillMetric
} from "../shared/types.js";
import {
  buildConversationDetail,
  buildDashboardData,
  buildProjectDetail
} from "./analytics.js";
import {
  buildSidecarDeepLink,
  createTrackerAppService,
  resolveSyncScriptPath,
  timeRangeSchema,
  type TrackerServerContext
} from "./appService.js";
import type { TrackerDatabase } from "./db.js";
import {
  getRemotesDir,
  loadSavedRemoteHostConfigs
} from "./remoteSnapshots.js";
import { readInstalledVersion } from "./updateCheck.js";

export type { TrackerServerContext };

function formatConversationLink(
  title: string,
  conversationId: string,
  hostId?: string,
  lifecycleStatus?: ChatLifecycleStatus
): string {
  if (isRemoteHost(hostId) || lifecycleStatus === "deleted") {
    return `**${title}**`;
  }
  const safeTitle = title.replace(/[\[\]]/g, (ch) => `\\${ch}`);
  return `[${safeTitle}](conversation://${conversationId})`;
}

function fmtK(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function fmtDur(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "0s";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const totalSec = Math.round(ms / 1000);
  if (totalSec < 60) return `${(ms / 1000).toFixed(1)}s`;
  const min = Math.floor(totalSec / 60);
  const remSec = totalSec % 60;
  if (min < 60) return `${min}m ${remSec}s`;
  const hr = Math.floor(min / 60);
  const remMin = min % 60;
  return `${hr}h ${remMin}m`;
}

function fmtTokenTotal(tokens: {
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  cacheHitRatio: number;
  hasTokenTelemetry: boolean;
}): string {
  if (!tokens.hasTokenTelemetry) return "N/A (legacy)";
  const total = tokens.inputTokens + tokens.cacheReadTokens + tokens.outputTokens;
  return `${fmtK(total)} tokens (${Math.round(tokens.cacheHitRatio * 100)}% cache)`;
}

function fmtCost(usd: number | null, unpriced: string[]): string {
  if (usd === null) {
    return unpriced.length > 0 ? `Unpriced (${unpriced.join(", ")})` : "N/A";
  }
  const base = `$${usd.toFixed(usd < 0.1 ? 4 : 2)} est.`;
  return unpriced.length > 0 ? `${base} (+ ${unpriced.length} unpriced model)` : base;
}

function fmtFreshOutput(
  tokens: {
    inputTokens: number;
    outputTokens: number;
    hasTokenTelemetry: boolean;
  },
  detailed = false
): string {
  if (!tokens.hasTokenTelemetry) return "N/A (legacy)";
  const freshOut = tokens.inputTokens + tokens.outputTokens;
  if (detailed) {
    return `${fmtK(freshOut)} (${fmtK(tokens.inputTokens)} uncached input + ${fmtK(tokens.outputTokens)} output)`;
  }
  return `${fmtK(freshOut)} fresh+out`;
}

function fmtContextHealth(ch: ContextHealthSummary): string | null {
  if (ch.measuredChatCount === 0) return null;
  const under80Ratio = ch.under80PctRatio ?? 0;
  const warnChats = ch.warning80PctChats ?? 0;
  const critChats = ch.critical95PctChats ?? 0;
  const underPct = Math.round(under80Ratio * 100);
  if (warnChats === 0 && critChats === 0 && ch.compactionEventCount === 0) {
    return `${fmtK(ch.avgPeakContextTokens)} avg peak (${underPct}% <80% ceiling, max ${fmtK(ch.maxPeakContextTokens)})`;
  }
  return `${fmtK(ch.avgPeakContextTokens)} avg peak (${underPct}% <80% ceiling, ${warnChats} ≥80%, ${critChats} ≥95%, ${ch.compactionEventCount} compaction${ch.compactionEventCount === 1 ? "" : "s"})`;
}

function fmtRunStatusTag(runStatus: string | undefined): string {
  if (runStatus === "running") return " [Running]";
  if (runStatus === "killed") return " [Killed]";
  return "";
}

function fmtLifecycleTag(lifecycleStatus?: ChatLifecycleStatus): string {
  if (lifecycleStatus === "archived") return " [Archived]";
  if (lifecycleStatus === "deleted") return " [Deleted]";
  return "";
}

function fmtSignedPct(ratio: number | null): string | null {
  if (ratio === null || !Number.isFinite(ratio)) return null;
  const pct = Math.round(ratio * 100);
  if (pct > 999) return ">+999%";
  if (pct < -999) return "<-999%";
  return pct > 0 ? `+${pct}%` : `${pct}%`;
}

function fmtPeriodComparison(
  cmp: PeriodComparison | null,
  quotaMode = false
): string | null {
  if (!cmp || !cmp.hasPriorActivity) return null;
  const parts: string[] = [];
  const chats = fmtSignedPct(cmp.chatsDeltaPct);
  if (chats) parts.push(`${chats} chats`);
  const tokens = fmtSignedPct(cmp.tokensDeltaPct);
  if (tokens) parts.push(`${tokens} tokens`);
  if (cmp.cacheHitDeltaPp !== null && Math.round(cmp.cacheHitDeltaPp) !== 0) {
    const pp = Math.round(cmp.cacheHitDeltaPp);
    parts.push(`${pp > 0 ? "+" : ""}${pp}pp cache`);
  }
  const active = fmtSignedPct(cmp.activeMsDeltaPct);
  if (active) parts.push(`${active} active`);
  if (quotaMode) {
    const freshOut = fmtSignedPct(cmp.freshOutputDeltaPct ?? null);
    if (freshOut) parts.push(`${freshOut} fresh+out`);
  } else {
    const cost = fmtSignedPct(cmp.costDeltaPct);
    if (cost) parts.push(`${cost} cost`);
  }
  const avgPeak = fmtSignedPct(cmp.avgPeakContextDeltaPct);
  if (avgPeak) parts.push(`${avgPeak} avg peak`);
  return parts.length > 0 ? `${cmp.label}: ${parts.join(", ")}` : null;
}

function fmtModelMix(breakdown: ModelUsageMetric[], maxItems = 4): string {
  if (breakdown.length === 0) return "unknown";
  const hasTokens = breakdown.some((m) => m.totalTokens > 0);
  const sorted = [...breakdown].sort((a, b) =>
    hasTokens ? b.tokenShare - a.tokenShare : b.stepShare - a.stepShare
  );
  const visible = sorted.slice(0, maxItems);
  const parts = visible.map((m) => {
    const share = hasTokens ? m.tokenShare : m.stepShare;
    return `${m.model} ${Math.round(share * 100)}%`;
  });
  const rest = sorted.length - visible.length;
  if (rest > 0) parts.push(`+${rest} more`);
  return `${parts.join(", ")}${hasTokens ? "" : " (by steps)"}`;
}

function fmtModelBreakdownLines(
  breakdown: ModelUsageMetric[],
  includeChats: boolean,
  quotaMode = false
): string[] {
  if (breakdown.length === 0) return ["  - unknown"];
  const hasAnyTokens = breakdown.some((m) => m.totalTokens > 0);
  return breakdown.map((m) => {
    const tokSegment =
      m.totalTokens > 0 || hasAnyTokens
        ? `${Math.round(m.tokenShare * 100)}% tokens (${fmtK(m.totalTokens)}, ${Math.round(m.cacheHitRatio * 100)}% cache)`
        : `0 tokens (legacy)`;
    const thinkingSegment =
      m.hasThinkingTelemetry && m.outputTokens > 0
        ? ` · ${Math.round((m.thinkingShare ?? 0) * 100)}% thinking (${fmtK(m.thinkingTokens ?? 0)} think / ${fmtK(m.responseTokens ?? 0)} reply)`
        : "";
    const costSegment = quotaMode
      ? m.totalTokens > 0 || hasAnyTokens
        ? `${fmtK(m.inputTokens + m.outputTokens)} fresh+out (${fmtK(m.inputTokens)} in / ${fmtK(m.outputTokens)} out)`
        : "N/A (legacy)"
      : m.estimatedCostUsd === null
        ? "Unpriced"
        : `$${m.estimatedCostUsd.toFixed(m.estimatedCostUsd < 0.1 ? 4 : 2)} est.`;
    const chatSegment = includeChats ? ` · ${m.chatCount} chats` : "";
    return `  - \`${m.model}\`: ${tokSegment}${thinkingSegment} · ${Math.round(m.stepShare * 100)}% steps (${m.steps}) · ${Math.round(m.timeShare * 100)}% model time (${fmtDur(m.modelDurationMs)})${chatSegment} · ${costSegment}`;
  });
}

function orderPluginSkillMetricsForPlan(
  metrics: PluginSkillMetric[],
  quotaMode: boolean
): PluginSkillMetric[] {
  if (!quotaMode) return metrics;
  return [...metrics]
    .sort(
      (a, b) =>
        b.totalTokens - a.totalTokens ||
        b.drivenActiveMs - a.drivenActiveMs ||
        a.name.localeCompare(b.name)
    )
    .map((m) => ({
      ...m,
      children: [...m.children].sort(
        (a, b) =>
          b.totalTokens - a.totalTokens ||
          b.drivenActiveMs - a.drivenActiveMs ||
          a.name.localeCompare(b.name)
      )
    }));
}

function fmtPluginSkillLines(
  metrics: PluginSkillMetric[],
  includeProjects: boolean,
  quotaMode = false
): string[] {
  const ordered = orderPluginSkillMetricsForPlan(metrics, quotaMode);
  return ordered.slice(0, 12).map((m) => {
    const scopePart =
      includeProjects && m.projectCount
        ? ` · ${m.projectCount} projects`
        : ` · ${m.chatCount} chats`;
    const leadPart = quotaMode
      ? `${Math.round(m.tokenShare * 100)}% context share · `
      : m.drivenCostUsd !== null
        ? `${m.costShare !== null ? `${Math.round(m.costShare * 100)}% spend ` : ""}($$${m.drivenCostUsd.toFixed(m.drivenCostUsd < 0.1 ? 4 : 2)} est.) · `.replace("$$", "$")
        : "";
    const timePart = `${Math.round(m.timeShare * 100)}% active time (${fmtDur(m.drivenActiveMs)})`;
    const childPart =
      m.children.length > 1 ? ` · ${m.children.length} sub-skills/tools` : ` · ${m.calls} calls`;
    const errPart = m.errors > 0 ? ` · ${m.errors} err` : "";
    const originMeta = formatPluginOriginScope(m.origin, m.scope);
    const originPart = originMeta.scopeLabel ? ` · ${originMeta.scopeLabel}` : "";
    const warnPart =
      m.warnings.length > 0 ? ` [${m.warnings.join(", ")}]` : "";
    return `  - [${m.kind}] **${m.name}**: ${leadPart}${timePart} · +${fmtK(m.totalTokens)} context (+${fmtK(m.instructionTokens)} instr / +${fmtK(m.executionTokens)} exec)${childPart}${scopePart}${originPart}${errPart}${warnPart}`;
  });
}

function resolveProjectMatch(
  db: TrackerDatabase,
  projectPath?: string,
  projectName?: string,
  hostId?: string
): { projectPath: string; hostId?: string } | null {
  const dash = buildDashboardData(db, { hostId });
  if (dash.projects.length === 0) return null;

  if (projectPath) {
    const cleanInput = unwrapFileUri(projectPath);
    const exact = dash.projects.find((p) => sameLocalPath(p.projectPath, cleanInput));
    if (exact) return { projectPath: exact.projectPath, hostId: exact.hostId };
    const byBasename = dash.projects.find(
      (p) => p.projectName.toLowerCase() === pathBaseName(cleanInput).toLowerCase()
    );
    if (byBasename) {
      return { projectPath: byBasename.projectPath, hostId: byBasename.hostId };
    }
  }

  if (projectName) {
    const lower = projectName.toLowerCase();
    const match = dash.projects.find(
      (p) =>
        p.projectName.toLowerCase() === lower ||
        p.projectPath.toLowerCase().includes(lower)
    );
    if (match) return { projectPath: match.projectPath, hostId: match.hostId };
  }

  // Default to the most recently active assigned project, else first project.
  const nonVirtual = dash.projects.find(
    (p) => !isVirtualProjectPath(p.projectPath)
  );
  const picked = nonVirtual ?? dash.projects[0];
  return { projectPath: picked.projectPath, hostId: picked.hostId };
}

export function createTrackerMcpServer(ctx: TrackerServerContext): McpServer {
  const server = new McpServer({
    name: "flight-recorder",
    version: readInstalledVersion(ctx.pluginRoot)
  });

  const appService = createTrackerAppService(ctx);
  const scanNow = () => appService.scanNow();

  // 1. Primary dashboard launcher tool (returns live summary + sidecar:// deep link)
  server.registerTool(
    "open_flight_recorder",
    {
      title: "Flight Recorder",
      description:
        "Scan latest telemetry and return a summary plus a sidecar:// link to open the interactive Flight Recorder dashboard (projects, chats, skills, tools, token/cache attribution, timing waterfalls, and estimated USD on Pay-as-you-go or exact Fresh + Output & token shares on Google AI Plans and Business / Gemini Enterprise). All arguments are optional.",
      inputSchema: {
        projectPath: z
          .string()
          .optional()
          .describe("Optional absolute project workspace path to open directly."),
        hostId: z
          .string()
          .optional()
          .describe("Optional host filter ('all', 'local', or a synced remote host ID)."),
        conversationId: z
          .string()
          .optional()
          .describe("Optional conversation UUID to open directly on a specific chat."),
        view: z
          .enum(["projects", "project", "chat"])
          .optional()
          .describe("Initial view tab ('projects', 'project', or 'chat')."),
        timeRange: timeRangeSchema.describe(
          "Optional time window preset ('5h', 'today', '7d', '30d', or 'all'). Defaults to 'all'."
        )
      }
    },
    async ({ projectPath, hostId, conversationId, view, timeRange }) => {
      await scanNow();
      const dashboard = buildDashboardData(ctx.db, { preset: timeRange, hostId });

      const resolvedProject = projectPath
        ? resolveProjectMatch(ctx.db, projectPath, undefined, hostId)
        : null;
      const initialView =
        view ?? (conversationId ? "chat" : resolvedProject ? "project" : "projects");

      const slimProjects = dashboard.projects.slice(0, 40).map((p) => ({
        ...p,
        topSkills: p.topSkills.slice(0, 5),
        topTools: p.topTools.slice(0, 5)
      }));

      // Keep persisted CallToolResult compact and well under Antigravity's 1 MiB trajectory cap.
      const slimPluginSkills = dashboard.pluginSkillMetrics
        .slice(0, 30)
        .map((m) => ({
          ...m,
          targetPaths: m.targetPaths.slice(0, 5),
          errorSamples: m.errorSamples?.slice(0, 3),
          children: m.children.slice(0, 15).map((ch) => ({
            ...ch,
            targetPaths: ch.targetPaths.slice(0, 3),
            errorSamples: ch.errorSamples?.slice(0, 2)
          }))
        }));

      const sidecarLink = buildSidecarDeepLink({
        view: initialView,
        projectPath: resolvedProject?.projectPath ?? null,
        hostId: resolvedProject?.hostId ?? hostId ?? null,
        conversationId: conversationId ?? null,
        timeRange
      });

      const remotesDir = getRemotesDir(ctx.dataDir);
      const syncScriptPath = resolveSyncScriptPath(ctx.pluginRoot);
      const savedRemoteHosts = loadSavedRemoteHostConfigs(ctx.dataDir);

      const structured = {
        initialView,
        selectedProjectPath: resolvedProject?.projectPath ?? null,
        selectedHostId: resolvedProject?.hostId ?? null,
        selectedConversationId: conversationId ?? null,
        sidecarLink,
        dataDir: ctx.dataDir,
        remotesDir,
        syncScriptPath,
        savedRemoteHosts,
        dashboard: {
          ...dashboard,
          remotesDir,
          syncScriptPath,
          savedRemoteHosts,
          projects: slimProjects,
          pluginSkillMetrics: slimPluginSkills,
          recentChats: dashboard.recentChats.slice(0, 20)
        }
      };

      const billingPlan = dashboard.billingPlan ?? ctx.db.getBillingPlan();
      const quotaMode = isQuotaBillingPlan(billingPlan);
      const activePlan = getBillingPlanOption(billingPlan);
      const globalMix =
        dashboard.totals.modelBreakdown.length > 0
          ? `, model mix: ${fmtModelMix(dashboard.totals.modelBreakdown, 4)}`
          : "";
      const ctxSummary = fmtContextHealth(dashboard.totals.contextHealth);
      const cmpSummary = fmtPeriodComparison(dashboard.periodComparison, quotaMode);
      const swarmCount = dashboard.totals.swarmCount ?? 0;
      const swarmPart =
        swarmCount > 0
          ? `, ${swarmCount} swarm${swarmCount === 1 ? "" : "s"}`
          : "";
      const hasAnySessions =
        dashboard.totals.chatCount + dashboard.totals.subagentCount > 0;
      const planPart = quotaMode
        ? `, plan: ${activePlan.label}${hasAnySessions ? ` (${fmtFreshOutput(dashboard.totals.tokens)})` : ""}`
        : "";
      const summaryText = `Flight Recorder loaded: ${dashboard.totals.projectCount} projects, ${dashboard.totals.chatCount} chats (+${dashboard.totals.subagentCount} subagents${swarmPart}), ${fmtK(dashboard.totals.tokens.inputTokens + dashboard.totals.tokens.cacheReadTokens + dashboard.totals.tokens.outputTokens)} total tokens (${Math.round(dashboard.totals.tokens.cacheHitRatio * 100)}% cache hit), ${fmtDur(dashboard.totals.time.activeMs)} active agent time${planPart}${ctxSummary ? `, context health: ${ctxSummary}` : ""}${cmpSummary ? ` (${cmpSummary})` : ""}${globalMix}.\n\nOpen dashboard in side panel: [Flight Recorder](${sidecarLink})`;

      return {
        content: [{ type: "text", text: summaryText }],
        structuredContent: structured
      };
    }
  );

  // 2. Model-callable: list_projects
  server.registerTool(
    "list_projects",
    {
      title: "List Tracked Projects",
      description:
        "List all Antigravity projects discovered from transcripts and live hooks with chat counts, per-model usage percentages, token usage, cache hit ratio, active time, and estimated USD cost (Pay-as-you-go) or exact window share & Fresh + Output (Google AI Plans / Business / Gemini Enterprise).",
      inputSchema: {
        limit: z.number().int().min(1).max(100).optional(),
        timeRange: timeRangeSchema,
        hostId: z
          .string()
          .optional()
          .describe("Optional host filter ('all', 'local', or a synced remote host ID).")
      }
    },
    async ({ limit, timeRange, hostId }) => {
      await scanNow();
      const dash = buildDashboardData(ctx.db, { preset: timeRange, hostId });
      const billingPlan = dash.billingPlan ?? ctx.db.getBillingPlan();
      const quotaMode = isQuotaBillingPlan(billingPlan);
      const activePlan = getBillingPlanOption(billingPlan);
      const grandTokens =
        dash.totals.tokens.inputTokens +
        dash.totals.tokens.cacheReadTokens +
        dash.totals.tokens.outputTokens;
      const list = dash.projects.slice(0, limit ?? 30);

      const runningByProject = new Map<string, number>();
      const sinceMs = dash.timeRange.sinceMs;
      for (const r of ctx.db.getAllConversationRecords()) {
        if (r.runStatus !== "running") continue;
        if (hostId && hostId !== "all" && r.hostId !== hostId) continue;
        const activityMs = r.endedAtMs > 0 ? r.endedAtMs : r.startedAtMs;
        if (sinceMs !== null && activityMs < sinceMs) continue;
        const key = `${r.hostId ?? LOCAL_HOST_ID}::${r.projectPath}`;
        runningByProject.set(key, (runningByProject.get(key) ?? 0) + 1);
      }

      const lines = list.map((p) => {
        const sc = p.swarmCount ?? 0;
        const swarmStr = sc > 0 ? `, ${sc} swarm${sc === 1 ? "" : "s"}` : "";
        const hostTag = isRemoteHost(p.hostId) ? ` [SSH: ${p.hostId}]` : "";
        const locationLabel = isStandaloneConversationsProject(p.projectPath)
          ? "standalone chats, no project"
          : isUnassignedProject(p.projectPath)
            ? "no workspace path"
            : `\`${p.projectPath}\``;
        const runningKey = `${p.hostId ?? LOCAL_HOST_ID}::${p.projectPath}`;
        const runningCount = runningByProject.get(runningKey) ?? 0;
        const runningTag =
          runningCount === 1
            ? " [Running]"
            : runningCount > 1
              ? ` [Running] (${runningCount})`
              : "";
        const pTok =
          p.tokens.inputTokens + p.tokens.cacheReadTokens + p.tokens.outputTokens;
        const pFreshOut = p.tokens.inputTokens + p.tokens.outputTokens;
        const costOrShare = quotaMode
          ? p.tokens.hasTokenTelemetry
            ? `${formatTokenSharePct(pTok, grandTokens)} window share (${fmtK(pFreshOut)} fresh+out)`
            : "N/A (legacy)"
          : fmtCost(p.tokens.estimatedCostUsd, p.tokens.unpricedModels);
        return `- **${p.projectName}**${hostTag} (${locationLabel})${runningTag}${fmtLifecycleTag(p.lifecycleStatus)}: ${p.chatCount} chats (+${p.subagentCount} subagents${swarmStr}), ${fmtTokenTotal(p.tokens)}, ${fmtDur(p.time.activeMs)} active, ${costOrShare}, models: [${fmtModelMix(p.modelBreakdown, 3)}], plugins/skills: [${p.topPluginsSkills.join(", ") || "none"}]`;
      });

      const orderedPluginSkills = orderPluginSkillMetricsForPlan(
        dash.pluginSkillMetrics,
        quotaMode
      );
      const pluginSection =
        orderedPluginSkills.length > 0
          ? `\n\nMost Token-Hungry Plugins & Skills (All Projects):\n${fmtPluginSkillLines(orderedPluginSkills, true, quotaMode).join("\n")}`
          : "";
      const ctxSummary = fmtContextHealth(dash.totals.contextHealth);
      const cmpSummary = fmtPeriodComparison(dash.periodComparison, quotaMode);
      const remotesSummary =
        dash.remoteHosts && dash.remoteHosts.length > 0
          ? `Synced remote hosts: ${dash.remoteHosts.map((h) => `${h.hostId} (${h.conversationCount} chats)`).join(", ")}`
          : null;
      const metaSummary = [
        ...(remotesSummary ? [remotesSummary] : []),
        ...(quotaMode
          ? [
              `Billing Plan: ${activePlan.label} (exact token shares & Fresh + Output; USD hidden)`
            ]
          : []),
        ...(ctxSummary ? [`Context Health: ${ctxSummary}`] : []),
        ...(cmpSummary ? [`Period Trend: ${cmpSummary}`] : [])
      ];
      const metaHeader = metaSummary.length > 0 ? `\n${metaSummary.join("\n")}` : "";

      return {
        content: [
          {
            type: "text",
            text:
              list.length > 0
                ? `Tracked Projects (${dash.projects.length} total):${metaHeader}\n${lines.join("\n")}${pluginSection}`
                : "No projects found in Antigravity transcripts yet."
          }
        ],
        structuredContent: {
          billingPlan,
          totals: dash.totals,
          periodComparison: dash.periodComparison,
          projects: list,
          pluginSkillMetrics: orderedPluginSkills
        }
      };
    }
  );

  // 3. Model-callable: get_project_summary
  server.registerTool(
    "get_project_summary",
    {
      title: "Get Project Summary",
      description:
        "Get a full breakdown of what tasks, skills, tools, MCP servers, subagents, per-model usage breakdown, files, tokens, cache hits, time, and estimated cost (Pay-as-you-go) or Fresh + Output & exact token shares (Google AI Plans / Business / Gemini Enterprise) built a project.",
      inputSchema: {
        projectPath: z.string().optional(),
        projectName: z.string().optional(),
        hostId: z
          .string()
          .optional()
          .describe("Optional host filter ('all', 'local', or a synced remote host ID)."),
        timeRange: timeRangeSchema
      }
    },
    async ({ projectPath, projectName, hostId, timeRange }) => {
      await scanNow();
      const resolved = resolveProjectMatch(ctx.db, projectPath, projectName, hostId);
      if (!resolved) {
        return {
          content: [{ type: "text", text: "No tracked projects found." }]
        };
      }
      const detail = buildProjectDetail(ctx.db, resolved.projectPath, {
        preset: timeRange,
        hostId: resolved.hostId ?? hostId
      });
      if (!detail) {
        return {
          content: [
            { type: "text", text: `Project not found: ${projectPath ?? projectName}` }
          ]
        };
      }

      const billingPlan = ctx.db.getBillingPlan();
      const quotaMode = isQuotaBillingPlan(billingPlan);
      const activePlan = getBillingPlanOption(billingPlan);
      const s = detail.summary;
      const totalTok =
        s.tokens.inputTokens + s.tokens.cacheReadTokens + s.tokens.outputTokens;
      const topMetrics = detail.skillToolMetrics.slice(0, 10).map(
        (m) =>
          `  - ${m.category} \`${m.name}\`: ${m.calls} calls, ${fmtDur(m.totalDurationMs)}, +${fmtK(m.directTokens)} direct / +${fmtK(m.compoundedCacheTokens)} cache carry`
      );
      const topChats = detail.chats.slice(0, 10).map((c) => {
        const statusTag =
          c.runStatus === "running"
            ? "[Running] "
            : c.runStatus === "killed"
              ? "[Killed] "
              : "";
        const lifecycleTag =
          c.lifecycleStatus === "archived"
            ? "[Archived] "
            : c.lifecycleStatus === "deleted"
              ? "[Deleted] "
              : "";
        const modeTag =
          c.swarmRole === "coordinator"
            ? "[Swarm] "
            : c.swarmRole === "worker" || c.subagentType === "swarm"
              ? `[Swarm Worker: ${c.subagentRole || "worker"}] `
              : "";
        const cTok =
          c.tokens.inputTokens + c.tokens.cacheReadTokens + c.tokens.outputTokens;
        const sharePart =
          quotaMode && c.tokens.hasTokenTelemetry && totalTok > 0
            ? `, ${formatTokenSharePct(cTok, totalTok)} project share`
            : "";
        return `  - ${statusTag}${lifecycleTag}${modeTag}${formatConversationLink(c.title, c.conversationId, c.hostId, c.lifecycleStatus)} (\`${c.conversationId}\`): ${c.tokens.hasTokenTelemetry ? `${fmtK(cTok)} tok (${Math.round(c.tokens.cacheHitRatio * 100)}% cache)${sharePart}` : "N/A (legacy)"}, ${fmtDur(c.time.activeMs)} active`;
      });

      const ctxSummary = fmtContextHealth(s.contextHealth);
      const cmpSummary = fmtPeriodComparison(detail.periodComparison, quotaMode);
      const projSwarmCount = s.swarmCount ?? 0;
      const projThinkingPart =
        s.tokens.hasThinkingTelemetry && s.tokens.outputTokens > 0
          ? ` (${fmtK(s.tokens.thinkingTokens ?? 0)} thinking / ${fmtK(s.tokens.responseTokens ?? 0)} reply)`
          : "";
      const projectHeading = isStandaloneConversationsProject(s.projectPath)
        ? `# ${s.projectName} (outside of project)`
        : `# Project: ${s.projectName} (\`${s.projectPath}\`)${fmtLifecycleTag(s.lifecycleStatus)}`;
      const hostLine = isRemoteHost(s.hostId)
        ? [`- **Host**: ${s.hostId} (remote SSH snapshot)`]
        : [];
      const missingFolderLine = s.isPathMissing
        ? [
            `- **Note**: Project folder no longer exists on disk — recorded telemetry is preserved as read-only history.`
          ]
        : [];
      const orderedPluginSkills = orderPluginSkillMetricsForPlan(
        detail.pluginSkillMetrics,
        quotaMode
      );
      const billingLines = quotaMode
        ? [
            `- **Billing Plan**: ${activePlan.label} (USD hidden)`,
            `- **Fresh + Output**: ${detail.chats.length === 0 ? "0 (no activity in range)" : fmtFreshOutput(s.tokens, true)}`
          ]
        : [
            `- **Estimated Cost**: ${fmtCost(s.tokens.estimatedCostUsd, s.tokens.unpricedModels)}`
          ];
      const text = [
        projectHeading,
        ...hostLine,
        ...missingFolderLine,
        `- **Chats**: ${s.chatCount} top-level, ${s.subagentCount} subagents${projSwarmCount > 0 ? ` (${projSwarmCount} swarm${projSwarmCount === 1 ? "" : "s"})` : ""}`,
        ...(projSwarmCount > 0
          ? [`- **Swarm Runs**: ${projSwarmCount}`]
          : []),
        `- **Model Mix**: ${fmtModelMix(s.modelBreakdown, 6)}`,
        `- **Model Breakdown**:`,
        ...fmtModelBreakdownLines(s.modelBreakdown, true, quotaMode),
        `- **Tokens**: ${s.tokens.hasTokenTelemetry ? `${fmtK(totalTok)} total (${fmtK(s.tokens.inputTokens)} new input, ${fmtK(s.tokens.cacheReadTokens)} cache read [${Math.round(s.tokens.cacheHitRatio * 100)}% hit], ${fmtK(s.tokens.outputTokens)} output${projThinkingPart}), peak context ${fmtK(s.tokens.peakContextTokens)}` : "N/A (legacy transcripts without token counters)"}`,
        ...(ctxSummary ? [`- **Context Health**: ${ctxSummary}`] : []),
        ...(cmpSummary ? [`- **Period Trend**: ${cmpSummary}`] : []),
        ...billingLines,
        `- **Time**: ${fmtDur(s.time.activeMs)} active (${fmtDur(s.time.modelMs)} model, ${fmtDur(s.time.toolWallMs)} tools @ ${s.time.parallelismFactor}x parallel, ${fmtDur(s.time.subagentMs)} subagents), ${fmtDur(s.time.userIdleMs)} user idle excluded`,
        ...(orderedPluginSkills.length > 0
          ? [
              `- **Most Token-Hungry Plugins & Skills**:`,
              ...fmtPluginSkillLines(orderedPluginSkills, false, quotaMode)
            ]
          : []),
        `- **MCP Servers**: ${s.mcpServers.join(", ") || "none"}`,
        `- **Top Tools & Skills**:`,
        ...topMetrics,
        `- **Recent Chats**:`,
        ...topChats
      ].join("\n");

      return {
        content: [{ type: "text", text }],
        structuredContent: {
          billingPlan,
          summary: detail.summary,
          periodComparison: detail.periodComparison,
          chats: detail.chats.slice(0, 25),
          pluginSkillMetrics: orderedPluginSkills,
          skillToolMetrics: detail.skillToolMetrics.slice(0, 25),
          filesTouched: detail.filesTouched.slice(0, 30),
          diagnostics: detail.diagnostics
        }
      };
    }
  );

  // 4. Model-callable: get_chat_analysis
  server.registerTool(
    "get_chat_analysis",
    {
      title: "Get Chat Analysis",
      description:
        "Inspect a specific chat (by conversationId, or latest chat in projectPath) turn by turn and step by step: per-model breakdown, orchestrator model switches, tools, skills, token/cache growth, and active vs idle time.",
      inputSchema: {
        conversationId: z.string().optional(),
        projectPath: z.string().optional()
      }
    },
    async ({ conversationId, projectPath }) => {
      await scanNow();
      let targetId = conversationId;
      if (!targetId) {
        const dash = buildDashboardData(ctx.db);
        const candidates = projectPath
          ? dash.recentChats.filter((c) => sameLocalPath(c.projectPath, projectPath))
          : dash.recentChats;
        targetId = candidates[0]?.conversationId;
      }

      if (!targetId) {
        return {
          content: [{ type: "text", text: "No matching conversation found." }]
        };
      }

      const detail = buildConversationDetail(ctx.db, targetId);
      if (!detail) {
        return {
          content: [
            { type: "text", text: `Conversation not found: ${targetId}` }
          ]
        };
      }

      const billingPlan = ctx.db.getBillingPlan();
      const quotaMode = isQuotaBillingPlan(billingPlan);
      const activePlan = getBillingPlanOption(billingPlan);
      const s = detail.summary;
      const totalTok =
        s.tokens.inputTokens + s.tokens.cacheReadTokens + s.tokens.outputTokens;
      const turnLines = detail.turns.map(
        (t) =>
          `  - Turn ${t.turnIndex + 1}${t.slashCommand ? ` (${t.slashCommand})` : ""}: "${t.promptPreview}" — ${fmtDur(t.activeMs)} active (${fmtDur(t.modelMs)} model, ${fmtDur(t.toolWallMs)} tools)${t.userIdleBeforeMs > 0 ? `, ${fmtDur(t.userIdleBeforeMs)} idle before` : ""}, ${s.tokens.hasTokenTelemetry ? `${fmtK(t.inputTokens)} new / ${fmtK(t.cacheReadTokens)} cache (${Math.round(t.cacheHitRatio * 100)}% hit)` : "N/A (legacy)"}`
      );
      const stepLines = detail.plannerSteps.slice(0, 30).map((p) => {
        const outputStr = !s.tokens.hasTokenTelemetry
          ? "N/A (legacy)"
          : p.thinkingTokens !== null && p.thinkingTokens !== undefined
            ? `${fmtK(p.inputTokens)} in, ${fmtK(p.cacheReadTokens)} cache (${Math.round(p.cacheHitRatio * 100)}%), ${fmtK(p.outputTokens)} out (${fmtK(p.thinkingTokens)} think / ${fmtK(p.responseTokens ?? Math.max(0, p.outputTokens - p.thinkingTokens))} reply)`
            : `${fmtK(p.inputTokens)} in, ${fmtK(p.cacheReadTokens)} cache (${Math.round(p.cacheHitRatio * 100)}%), ${fmtK(p.outputTokens)} out`;
        const missTag = p.isCacheMiss ? ` [CACHE MISS: ${p.cacheMissCause}]` : "";
        const compactTag = p.isCompaction
          ? ` [COMPACTION: -${fmtK(p.compactedTokens ?? 0)}]`
          : "";
        return `  - Step ${p.stepIndex} (${p.model}): ${outputStr}, ${fmtDur(p.modelDurationMs)}${missTag}${compactTag} — ${p.attributedSummary}`;
      });
      const switchLines = detail.modelSwitches.slice(0, 20).map(
        (sw) =>
          `  - Step ${sw.stepIndex} (Turn ${sw.turnIndex + 1}): \`${sw.fromModel}\` → \`${sw.toModel}\` — ${sw.trigger}${sw.isCacheMiss ? ` [CACHE MISS, +${fmtK(sw.inputTokensAfter)} uncached]` : ""}`
      );
      const isSwarmCoordinator = s.swarmRole === "coordinator";
      const isSwarmWorker = s.swarmRole === "worker" || s.subagentType === "swarm";
      const hasSwarmWorkers = detail.subagents.some(
        (sub) => sub.swarmRole === "worker" || sub.subagentType === "swarm"
      );
      const isSwarmParent = isSwarmCoordinator || hasSwarmWorkers;
      const subagentLines = detail.subagents.slice(0, 20).map((sub) => {
        const subTok =
          sub.tokens.inputTokens +
          sub.tokens.cacheReadTokens +
          sub.tokens.outputTokens;
        const subLabel =
          sub.subagentRole ||
          (sub.subagentType === "swarm" ? "worker" : sub.subagentType) ||
          sub.title;
        const subModels = fmtModelMix(sub.modelBreakdown, 3);
        const tokPart = sub.tokens.hasTokenTelemetry ? fmtK(subTok) : "N/A (legacy)";
        const isSwarmChild =
          sub.swarmRole === "worker" || sub.subagentType === "swarm";
        const swarmTag = isSwarmChild ? " `[swarm]`" : "";
        const subStatusTag = `${fmtRunStatusTag(sub.runStatus)}${fmtLifecycleTag(sub.lifecycleStatus)}`;
        const taskDesc = sub.subagentRole
          ? detail.swarmTasks?.[sub.subagentRole]
          : undefined;
        const taskPart = taskDesc ? ` — ${taskDesc}` : "";
        return `  - **${subLabel}**${swarmTag}${subStatusTag} (\`${sub.conversationId.slice(0, 8)}\`): ${subModels} · ${tokPart} tok · ${fmtDur(sub.time.activeMs)}${taskPart}`;
      });

      const modeLine = isSwarmCoordinator
        ? `- **Mode**: Swarm coordinator${s.swarmTitle ? ` ("${s.swarmTitle}")` : ""}`
        : isSwarmWorker
          ? `- **Mode**: Swarm worker (${s.subagentRole ?? "worker"}${s.parentConversationId ? `, parent \`${s.parentConversationId.slice(0, 8)}\`` : ""})`
          : null;

      const combinedSwarmLines: string[] = [];
      if (isSwarmParent && detail.subagents.length > 0 && detail.combinedTokens) {
        const cTok =
          detail.combinedTokens.inputTokens +
          detail.combinedTokens.cacheReadTokens +
          detail.combinedTokens.outputTokens;
        const combinedCostOrWorkload = quotaMode
          ? fmtFreshOutput(detail.combinedTokens)
          : fmtCost(
              detail.combinedTokens.estimatedCostUsd,
              detail.combinedTokens.unpricedModels
            );
        combinedSwarmLines.push(
          `- **Combined Swarm Totals (Coordinator + ${detail.subagents.length} workers)**: ${detail.combinedTokens.hasTokenTelemetry ? `${fmtK(cTok)} tokens (${Math.round(detail.combinedTokens.cacheHitRatio * 100)}% cache)` : "N/A (legacy)"} · ${combinedCostOrWorkload} · ${fmtDur(detail.scopeActiveMs ?? s.time.activeMs)} merged active time`
        );
      }

      const scopeLine = isStandaloneConversationsProject(s.projectPath)
        ? `- **Scope**: ${s.projectName} (standalone, source: ${s.projectSource})`
        : `- **Project**: ${s.projectName} (\`${s.projectPath}\`, source: ${s.projectSource})`;
      const dbOnlyNoteLine =
        s.telemetrySource === "db_only"
          ? `- **Note**: Token & context telemetry only — no transcript log available for tool/plugin/turn attribution.`
          : null;
      const lastStep = detail.plannerSteps[detail.plannerSteps.length - 1];
      const currentCtx = lastStep
        ? lastStep.liveContextTokens !== null &&
          lastStep.liveContextTokens !== undefined &&
          lastStep.liveContextTokens > 0
          ? lastStep.liveContextTokens
          : lastStep.totalContextTokens
        : s.tokens.peakContextTokens;
      const ceiling =
        s.tokens.contextLimitTokens ?? lastStep?.contextLimitTokens ?? null;
      const peakFillPct =
        ceiling && ceiling > 0
          ? Math.round(
              (s.tokens.peakFillRatio && s.tokens.peakFillRatio > 0
                ? s.tokens.peakFillRatio
                : s.tokens.peakContextTokens / ceiling) * 100
            )
          : null;
      const ceilingPart =
        ceiling && ceiling > 0
          ? `, ceiling ${fmtK(ceiling)} (headroom ${fmtK(Math.max(0, ceiling - currentCtx))}), ${peakFillPct}% peak fill`
          : "";
      const chatThinkingPart =
        s.tokens.hasThinkingTelemetry && s.tokens.outputTokens > 0
          ? `, ${fmtK(s.tokens.outputTokens)} output (${fmtK(s.tokens.thinkingTokens ?? 0)} thinking / ${fmtK(s.tokens.responseTokens ?? 0)} reply)`
          : "";
      const orderedChatPluginSkills = orderPluginSkillMetricsForPlan(
        detail.pluginSkillMetrics,
        quotaMode
      );
      const chatBillingLines = quotaMode
        ? [
            `- **Billing Plan**: ${activePlan.label} (USD hidden)`,
            `- **Fresh + Output**: ${fmtFreshOutput(s.tokens, true)}`
          ]
        : [
            `- **Estimated Cost**: ${fmtCost(s.tokens.estimatedCostUsd, s.tokens.unpricedModels)}`
          ];
      const textParts = [
        `# Chat: ${formatConversationLink(s.title, s.conversationId, s.hostId, s.lifecycleStatus)} (\`${s.conversationId}\`)${fmtRunStatusTag(s.runStatus)}${fmtLifecycleTag(s.lifecycleStatus)}`,
        ...(isRemoteHost(s.hostId)
          ? [`- **Host**: ${s.hostId} (remote SSH snapshot)`]
          : []),
        scopeLine,
        ...(dbOnlyNoteLine ? [dbOnlyNoteLine] : []),
        ...(modeLine ? [modeLine] : []),
        ...combinedSwarmLines,
        `- **Model Mix**: ${fmtModelMix(s.modelBreakdown, 6)}`,
        `- **Model Breakdown**:`,
        ...fmtModelBreakdownLines(s.modelBreakdown, false, quotaMode),
        ...(detail.subagents.length > 0
          ? [
              `- **Combined Model Mix (${isSwarmParent ? "Coordinator" : "Parent"} + ${detail.subagents.length} ${isSwarmParent ? "workers" : "subagents"})**: ${fmtModelMix(detail.combinedModelBreakdown ?? s.modelBreakdown, 6)}`,
              ...((detail.subagentModelBreakdown?.length ?? 0) > 0
                ? [
                    `- **${isSwarmParent ? "Swarm Worker" : "Subagent"} Model Breakdown**:`,
                    ...fmtModelBreakdownLines(
                      detail.subagentModelBreakdown!,
                      true,
                      quotaMode
                    )
                  ]
                : []),
              `- **${isSwarmParent ? "Swarm Workers" : "Spawned Subagents"} (${detail.subagents.length})**:`,
              ...subagentLines
            ]
          : []),
        ...(orderedChatPluginSkills.length > 0
          ? [
              `- **Most Token-Hungry Plugins & Skills**:`,
              ...fmtPluginSkillLines(orderedChatPluginSkills, false, quotaMode)
            ]
          : []),
        ...(detail.modelSwitches.length > 0
          ? [`- **Model Switches (${detail.modelSwitches.length})**:`, ...switchLines]
          : []),
        `- **Tokens**: ${s.tokens.hasTokenTelemetry ? `${fmtK(totalTok)} total, peak context ${fmtK(s.tokens.peakContextTokens)}${ceilingPart}, ${Math.round(s.tokens.cacheHitRatio * 100)}% cache hit${chatThinkingPart}` : "N/A (legacy transcript without token counters)"}`,
        ...chatBillingLines,
        `- **Time**: ${fmtDur(s.time.activeMs)} active (${fmtDur(s.time.modelMs)} model, ${fmtDur(s.time.toolWallMs)} tool wall @ ${s.time.parallelismFactor}x parallel, ${fmtDur(s.time.subagentMs)} subagents) · ${fmtDur(s.time.userIdleMs)} user idle`,
        `- **Turns (${detail.turns.length})**:`,
        ...turnLines,
        `- **Planner Steps (${detail.plannerSteps.length})**:`,
        ...stepLines
      ];

      return {
        content: [{ type: "text", text: textParts.join("\n") }],
        structuredContent: {
          billingPlan,
          summary: detail.summary,
          turns: detail.turns,
          plannerSteps: detail.plannerSteps.slice(0, 60),
          modelSwitches: detail.modelSwitches,
          combinedModelBreakdown: detail.combinedModelBreakdown,
          subagentModelBreakdown: detail.subagentModelBreakdown,
          pluginSkillMetrics: orderedChatPluginSkills,
          skillToolMetrics: detail.skillToolMetrics.slice(0, 30),
          diagnostics: detail.diagnostics,
          subagents: detail.subagents,
          ...(detail.swarmTasks ? { swarmTasks: detail.swarmTasks } : {}),
          ...(detail.combinedTokens ? { combinedTokens: detail.combinedTokens } : {})
        }
      };
    }
  );

  // 5. Model-callable: explain_bottlenecks
  server.registerTool(
    "explain_bottlenecks",
    {
      title: "Explain Token & Time Bottlenecks",
      description:
        "Explain why tokens spiked (direct + compounded cache carry + cache misses) and where time went across a chat or project, citing exact steps and tools.",
      inputSchema: {
        conversationId: z.string().optional(),
        projectPath: z.string().optional(),
        hostId: z
          .string()
          .optional()
          .describe("Optional host filter ('all', 'local', or a synced remote host ID)."),
        focus: z.enum(["all", "tokens", "time"]).optional()
      }
    },
    async ({ conversationId, projectPath, hostId, focus }) => {
      await scanNow();
      const mode = focus ?? "all";
      let diagnostics = [];
      let scopeLabel = "";

      if (conversationId) {
        const chat = buildConversationDetail(ctx.db, conversationId);
        if (!chat) {
          return {
            content: [{ type: "text", text: `Conversation not found: ${conversationId}` }]
          };
        }
        diagnostics = chat.diagnostics;
        scopeLabel = `Chat "${chat.summary.title}" (${conversationId})`;
      } else {
        const resolved = resolveProjectMatch(ctx.db, projectPath, undefined, hostId);
        if (!resolved) {
          return {
            content: [{ type: "text", text: "No tracked conversations or projects found." }]
          };
        }
        const proj = buildProjectDetail(ctx.db, resolved.projectPath, {
          hostId: resolved.hostId ?? hostId
        });
        if (!proj) {
          return {
            content: [{ type: "text", text: `Project not found: ${resolved.projectPath}` }]
          };
        }
        diagnostics = proj.diagnostics;
        scopeLabel = `Project ${proj.summary.projectName}`;
      }

      const filtered = diagnostics.filter((d) => {
        if (mode === "tokens") {
          return (
            d.category === "token_driver" ||
            d.category === "cache_miss" ||
            d.category === "repeated_read" ||
            d.category === "model_split" ||
            d.category === "unused_skill" ||
            d.category === "high_skill_overhead" ||
            d.category === "tool_thrash" ||
            d.category === "subagent_candidate" ||
            d.category === "compaction_cliff"
          );
        }
        if (mode === "time") {
          return (
            d.category === "slow_step" ||
            d.category === "error_retry" ||
            d.category === "tool_thrash"
          );
        }
        return true;
      });

      const lines = filtered.map(
        (d, idx) =>
          `${idx + 1}. **[${d.severity.toUpperCase()}] ${d.title}** (${d.citation}) — ${d.detail}`
      );

      return {
        content: [
          {
            type: "text",
            text:
              lines.length > 0
                ? `# Bottleneck Diagnosis for ${scopeLabel}\n${lines.join("\n")}`
                : `No notable token or timing bottlenecks found for ${scopeLabel}.`
          }
        ],
        structuredContent: {
          scope: scopeLabel,
          focus: mode,
          findings: filtered
        }
      };
    }
  );

  // 5b. Model-callable: get_skill_optimization
  server.registerTool(
    "get_skill_optimization",
    {
      title: "Get Skill & Plugin Optimization Analysis",
      description:
        "Inspect parent plugins and skills (or drill down into a specific plugin/skill) across a chat, project, or all projects—showing share of total spend (Pay-as-you-go) or exact context token share (Google AI Plans / Business / Gemini Enterprise), share of active time, instruction markdown carry vs. tool execution tokens, child sub-skills/tools, file paths, and optimization prescriptions.",
      inputSchema: {
        pluginOrSkill: z
          .string()
          .optional()
          .describe("Optional parent plugin or skill name/id to filter and drill into."),
        projectPath: z
          .string()
          .optional()
          .describe("Optional project workspace path or name."),
        conversationId: z
          .string()
          .optional()
          .describe("Optional conversation UUID for single-chat (+ subagents) analysis."),
        hostId: z
          .string()
          .optional()
          .describe("Optional host filter ('all', 'local', or a synced remote host ID).")
      }
    },
    async ({ pluginOrSkill, projectPath, conversationId, hostId }) => {
      await scanNow();

      const billingPlan = ctx.db.getBillingPlan();
      const quotaMode = isQuotaBillingPlan(billingPlan);
      const activePlan = getBillingPlanOption(billingPlan);

      let scopeLabel = "All Projects";
      let totalActiveMs = 0;
      let totalEstimatedCostUsd: number | null = null;
      let metrics: PluginSkillMetric[] = [];
      let diagnostics: DiagnosticFinding[] = [];

      if (conversationId) {
        const chat = buildConversationDetail(ctx.db, conversationId);
        if (!chat) {
          return {
            content: [{ type: "text", text: `Conversation not found: ${conversationId}` }]
          };
        }
        const subCostSum = chat.subagents.reduce(
          (acc, sub) => acc + (sub.tokens.estimatedCostUsd ?? 0),
          0
        );
        const anyCost =
          chat.summary.tokens.estimatedCostUsd !== null ||
          chat.subagents.some((s) => s.tokens.estimatedCostUsd !== null);
        scopeLabel = `Chat "${chat.summary.title}" (${conversationId})${chat.subagents.length > 0 ? ` + ${chat.subagents.length} subagent(s)` : ""}`;
        totalActiveMs = chat.scopeActiveMs ?? chat.summary.time.activeMs;
        totalEstimatedCostUsd = anyCost
          ? (chat.summary.tokens.estimatedCostUsd ?? 0) + subCostSum
          : null;
        metrics = chat.pluginSkillMetrics;
        diagnostics = chat.diagnostics;
      } else if (projectPath) {
        const resolved = resolveProjectMatch(ctx.db, projectPath, undefined, hostId);
        if (!resolved) {
          return {
            content: [{ type: "text", text: `Project not found: ${projectPath}` }]
          };
        }
        const proj = buildProjectDetail(ctx.db, resolved.projectPath, {
          hostId: resolved.hostId ?? hostId
        });
        if (!proj) {
          return {
            content: [{ type: "text", text: `Project not found: ${resolved.projectPath}` }]
          };
        }
        scopeLabel = isStandaloneConversationsProject(proj.summary.projectPath)
          ? `${proj.summary.projectName} (standalone chats)`
          : `Project ${proj.summary.projectName} (${proj.summary.projectPath})`;
        totalActiveMs = proj.summary.time.activeMs;
        totalEstimatedCostUsd = proj.summary.tokens.estimatedCostUsd;
        metrics = proj.pluginSkillMetrics;
        diagnostics = proj.diagnostics;
      } else {
        const dash = buildDashboardData(ctx.db, { hostId });
        totalActiveMs = dash.totals.time.activeMs;
        totalEstimatedCostUsd = dash.totals.tokens.estimatedCostUsd;
        metrics = dash.pluginSkillMetrics;
      }

      const needle = (pluginOrSkill || "").trim().toLowerCase();
      const filteredMatched = needle
        ? metrics.filter(
            (m) =>
              m.name.toLowerCase().includes(needle) ||
              m.id.toLowerCase().includes(needle) ||
              m.children.some((ch) => ch.name.toLowerCase().includes(needle))
          )
        : metrics;
      const matched = orderPluginSkillMetricsForPlan(filteredMatched, quotaMode);

      const relatedDiagnostics = diagnostics.filter(
        (d) =>
          d.category === "unused_skill" ||
          d.category === "high_skill_overhead" ||
          d.category === "tool_thrash" ||
          d.category === "subagent_candidate" ||
          d.category === "compaction_cliff" ||
          (needle && d.title.toLowerCase().includes(needle))
      );

      if (matched.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: needle
                ? `No plugin or skill matching "${pluginOrSkill}" found in ${scopeLabel}.`
                : `No plugin or skill activity recorded in ${scopeLabel}.`
            }
          ],
          structuredContent: {
            billingPlan,
            scope: scopeLabel,
            totalActiveMs,
            totalEstimatedCostUsd: quotaMode ? null : totalEstimatedCostUsd,
            items: [],
            relatedDiagnostics
          }
        };
      }

      const blocks = matched.slice(0, 10).map((m, idx) => {
        const spendStr =
          m.drivenCostUsd !== null
            ? `${m.costShare !== null ? `${Math.round(m.costShare * 100)}% of spend ` : ""}($$${m.drivenCostUsd.toFixed(m.drivenCostUsd < 0.1 ? 4 : 2)} est.)`.replace("$$", "$")
            : "Unpriced";
        const childLines = m.children.slice(0, 12).map((ch) => {
          const chMetric = quotaMode
            ? ` · ${formatTokenSharePct(ch.totalTokens, m.totalTokens)} share`
            : ch.drivenCostUsd !== null
              ? ` · $$${ch.drivenCostUsd.toFixed(ch.drivenCostUsd < 0.1 ? 4 : 2)}`.replace("$$", "$")
              : "";
          const flags = [
            ch.errors > 0 ? `${ch.errors} err` : "",
            ch.isUnusedLoad ? "UNUSED LOAD" : "",
            ch.duplicateReads > 0 ? `${ch.duplicateReads}× dup read` : ""
          ]
            .filter(Boolean)
            .join(", ");
          return `    - [${ch.kind}] \`${ch.name}\`: ${fmtDur(ch.drivenActiveMs)}${chMetric} · +${fmtK(ch.instructionTokens)} instr / +${fmtK(ch.executionTokens)} exec · ${ch.calls} calls${flags ? ` [${flags}]` : ""}`;
        });

        const errSamplesNote =
          m.errorSamples && m.errorSamples.length > 0
            ? m.errorSamples
                .slice(0, 3)
                .map(
                  (s) =>
                    `\`${s.toolName}\`${s.target ? ` (${s.target})` : ""}: ${s.message}${s.count > 1 ? ` (${s.count}×)` : ""}`
                )
                .join(" | ")
            : "Inspect child tools or chat waterfall for details.";

        const originMeta = formatPluginOriginScope(m.origin, m.scope);
        return [
          `## ${idx + 1}. [${m.kind}] ${m.name}`,
          ...(originMeta.provenanceLabel
            ? [`- **Origin & Scope**: ${originMeta.provenanceLabel}`]
            : []),
          ...(quotaMode
            ? [
                `- **Context Share**: ${Math.round(m.tokenShare * 100)}% of scope (+${fmtK(m.totalTokens)} tokens — +${fmtK(m.instructionTokens)} instruction / +${fmtK(m.executionTokens)} execution)`,
                `- **Driven Active Time**: ${Math.round(m.timeShare * 100)}% of scope (${fmtDur(m.drivenActiveMs)}; raw tool calls: ${fmtDur(m.totalDurationMs)})`
              ]
            : [
                `- **Driven Spend**: ${spendStr}`,
                `- **Driven Active Time**: ${Math.round(m.timeShare * 100)}% of scope (${fmtDur(m.drivenActiveMs)}; raw tool calls: ${fmtDur(m.totalDurationMs)})`,
                `- **Context Footprint**: +${fmtK(m.totalTokens)} tokens (${Math.round(m.tokenShare * 100)}% of context reads — +${fmtK(m.instructionTokens)} instruction / +${fmtK(m.executionTokens)} execution)`
              ]),
          ...(m.targetPaths.length > 0
            ? [`- **Skill / Target Paths**: ${m.targetPaths.map((p) => `\`${p}\``).join(", ")}`]
            : []),
          ...(m.errors > 0 ? [`- **Errors (${m.errors})**: ${errSamplesNote}`] : []),
          ...(m.prescription ? [`- **Prescription**: ${m.prescription}`] : []),
          `- **Breakdown (${m.children.length})**:`,
          ...childLines
        ].join("\n");
      });

      const planNote = quotaMode
        ? `\nBilling Plan: ${activePlan.label} (USD hidden — ranked by exact context tokens & active time)`
        : "";
      return {
        content: [
          {
            type: "text",
            text: `# Skill & Plugin Optimization (${scopeLabel})${planNote}\n\n${blocks.join("\n\n")}`
          }
        ],
        structuredContent: {
          billingPlan,
          scope: scopeLabel,
          totalActiveMs,
          totalEstimatedCostUsd: quotaMode ? null : totalEstimatedCostUsd,
          items: matched,
          relatedDiagnostics
        }
      };
    }
  );

  return server;
}
