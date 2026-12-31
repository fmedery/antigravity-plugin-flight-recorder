export function fmtK(n: number): string {
  if (!Number.isFinite(n)) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(Math.round(n));
}

export function fmtBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${Math.round(bytes)} B`;
}

export function fmtDuration(ms: number): string {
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

export function fmtPct(ratio: number): string {
  if (!Number.isFinite(ratio)) return "0%";
  return `${Math.round(ratio * 100)}%`;
}

export type DeltaPolarity = "lower-is-better" | "higher-is-better" | "neutral";

export function fmtDeltaPct(ratio: number | null): string | null {
  if (ratio === null || !Number.isFinite(ratio)) return null;
  const pct = Math.round(ratio * 100);
  if (pct > 999) return ">+999%";
  if (pct < -999) return "<-999%";
  if (pct === 0) return "0%";
  return pct > 0 ? `+${pct}%` : `${pct}%`;
}

export function fmtDeltaPp(pp: number | null): string | null {
  if (pp === null || !Number.isFinite(pp)) return null;
  const rounded = Math.round(pp);
  if (rounded === 0) return null;
  return rounded > 0 ? `+${rounded}pp` : `${rounded}pp`;
}

export function deltaBadgeTone(
  delta: number | null,
  direction: DeltaPolarity
): "success" | "warning" | "neutral" {
  if (
    delta === null ||
    !Number.isFinite(delta) ||
    direction === "neutral" ||
    Math.abs(delta) < 0.005
  ) {
    return "neutral";
  }
  if (direction === "lower-is-better") {
    return delta < 0 ? "success" : "warning";
  }
  return delta > 0 ? "success" : "warning";
}

export function fmtUsd(usd: number | null): string {
  if (usd === null || !Number.isFinite(usd)) return "Unpriced";
  if (usd === 0) return "$0.00";
  if (usd < 0.01) return `$${usd.toFixed(4)} est.`;
  return `$${usd.toFixed(2)} est.`;
}

export function fmtUsdCompact(usd: number | null): string {
  if (usd === null || !Number.isFinite(usd)) return "Unpriced";
  if (usd === 0) return "$0.00";
  if (usd < 0.01) return `$${usd.toFixed(4)}`;
  return `$${usd.toFixed(2)}`;
}

export function fmtDateShort(ms: number): string {
  if (!ms || ms <= 0) return "—";
  try {
    return new Date(ms).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return "—";
  }
}

export function fmtRelativeAge(
  tsMs: number | null | undefined,
  nowMs = Date.now()
): string {
  if (!tsMs || !Number.isFinite(tsMs) || tsMs <= 0) return "";
  const diffMs = Math.max(0, nowMs - tsMs);
  if (diffMs < 10_000) return "just now";
  if (diffMs < 60_000) return `${Math.floor(diffMs / 1000)}s ago`;
  if (diffMs < 3_600_000) return `${Math.floor(diffMs / 60_000)}m ago`;
  if (diffMs < 86_400_000) return `${Math.floor(diffMs / 3_600_000)}h ago`;
  return fmtDateShort(tsMs);
}

export function fmtDateSpan(
  startMs: number,
  endMs: number,
  nowMs = Date.now()
): string {
  if ((!startMs || startMs <= 0) && (!endMs || endMs <= 0)) return "";
  const a = startMs > 0 ? startMs : endMs;
  const b = endMs > 0 ? endMs : startMs;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);

  try {
    const dLo = new Date(lo);
    const dHi = new Date(hi);
    const curYear = new Date(nowMs).getFullYear();
    const sameDay =
      dLo.getFullYear() === dHi.getFullYear() &&
      dLo.getMonth() === dHi.getMonth() &&
      dLo.getDate() === dHi.getDate();
    const showYear =
      dLo.getFullYear() !== curYear || dHi.getFullYear() !== curYear;
    const opts: Intl.DateTimeFormatOptions = showYear
      ? { month: "short", day: "numeric", year: "numeric" }
      : { month: "short", day: "numeric" };
    const fmt = new Intl.DateTimeFormat(undefined, opts);
    if (sameDay) {
      return fmt.format(dLo);
    }
    if (typeof fmt.formatRange === "function") {
      return fmt.formatRange(dLo, dHi);
    }
    return `${fmt.format(dLo)} – ${fmt.format(dHi)}`;
  } catch {
    return "";
  }
}

import type {
  ConversationSummary,
  PluginSkillChildKind,
  TimeRangeWindow,
  ToolErrorSample
} from "../shared/types.js";
import { redactSecrets } from "../shared/redact.js";
import {
  explainToolError,
  withAntigravitySearchContext,
  type ToolErrorExplanation
} from "../shared/errorTriage.js";
export { explainToolError, withAntigravitySearchContext, type ToolErrorExplanation };
export {
  formatPluginOriginScope,
  type PluginOriginScopeMeta
} from "../shared/plugins.js";

function fmtTimeWindowSpan(startMs: number, endMs: number): string {
  if ((!startMs || startMs <= 0) && (!endMs || endMs <= 0)) return "";
  const a = startMs > 0 ? startMs : endMs;
  const b = endMs > 0 ? endMs : startMs;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  try {
    const fmt = new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit"
    });
    return `${fmt.format(new Date(lo))} – ${fmt.format(new Date(hi))}`;
  } catch {
    return "";
  }
}

export function formatTimeRangeSummary(
  tr: TimeRangeWindow,
  hasActivity: boolean
): { label: string; span: string | null } {
  switch (tr.preset) {
    case "5h":
      return {
        label: "Last 5 hours",
        span: fmtTimeWindowSpan(tr.sinceMs ?? tr.untilMs, tr.untilMs) || null
      };
    case "today":
      return {
        label: "Today",
        span: fmtDateSpan(tr.sinceMs ?? tr.untilMs, tr.untilMs, tr.untilMs) || null
      };
    case "7d":
      return {
        label: "Last 7 days",
        span: fmtDateSpan(tr.sinceMs ?? tr.untilMs, tr.untilMs, tr.untilMs) || null
      };
    case "30d":
      return {
        label: "Last 30 days",
        span: fmtDateSpan(tr.sinceMs ?? tr.untilMs, tr.untilMs, tr.untilMs) || null
      };
    case "all":
    default:
      return {
        label: "All time",
        span:
          hasActivity && (tr.firstActivityMs > 0 || tr.lastActivityMs > 0)
            ? fmtDateSpan(tr.firstActivityMs, tr.lastActivityMs, tr.untilMs) || null
            : null
      };
  }
}

export type StatusBadgeTone = "success" | "warning" | "danger";

export type PctScaleKind = "contextHealth" | "cacheHit";

export interface PctScaleBand {
  tone: StatusBadgeTone;
  glyph: string;
  range: string;
  label: string;
  colorLabel: string;
}

export interface PctStatusInfo {
  pct: number;
  tone: StatusBadgeTone;
  glyph: string;
  label: string;
  colorLabel: string;
}

export interface KpiHelpLegend {
  title: string;
  bands: readonly PctScaleBand[];
}

export const PCT_SCALE_BANDS: Record<PctScaleKind, readonly PctScaleBand[]> = {
  contextHealth: [
    {
      tone: "success",
      glyph: "●",
      range: "≥85%",
      label: "Healthy",
      colorLabel: "Green"
    },
    {
      tone: "warning",
      glyph: "▲",
      range: "60–84%",
      label: "Watch",
      colorLabel: "Yellow"
    },
    {
      tone: "danger",
      glyph: "◆",
      range: "<60%",
      label: "High risk",
      colorLabel: "Red"
    }
  ],
  cacheHit: [
    {
      tone: "success",
      glyph: "●",
      range: "≥80%",
      label: "Healthy",
      colorLabel: "Green"
    },
    {
      tone: "warning",
      glyph: "▲",
      range: "60–79%",
      label: "Watch",
      colorLabel: "Yellow"
    },
    {
      tone: "danger",
      glyph: "◆",
      range: "<60%",
      label: "Low",
      colorLabel: "Red"
    }
  ]
};

export function classifyPctStatus(
  kind: PctScaleKind,
  ratio: number
): PctStatusInfo {
  const pct = Number.isFinite(ratio)
    ? Math.max(0, Math.min(100, Math.round(ratio * 100)))
    : 0;
  const bands = PCT_SCALE_BANDS[kind];
  const greenMin = kind === "contextHealth" ? 85 : 80;
  const band = pct >= greenMin ? bands[0] : pct >= 60 ? bands[1] : bands[2];
  return {
    pct,
    tone: band.tone,
    glyph: band.glyph,
    label: band.label,
    colorLabel: band.colorLabel
  };
}

export const TOOL_ERROR_SCALE_BANDS: readonly PctScaleBand[] = [
  {
    tone: "success",
    glyph: "●",
    range: "0",
    label: "Clean",
    colorLabel: "Green"
  },
  {
    tone: "warning",
    glyph: "▲",
    range: "<10%",
    label: "Watch",
    colorLabel: "Yellow"
  },
  {
    tone: "danger",
    glyph: "◆",
    range: "≥10%",
    label: "High",
    colorLabel: "Red"
  }
];

export interface ToolErrorStatusInfo {
  tone: StatusBadgeTone;
  glyph: string;
  label: string;
  colorLabel: string;
  errorRatePct: number | null;
  errorsPerSession: number;
}

export function classifyToolErrorStatus(
  errorCount: number,
  totalToolCalls: number,
  sessionCount: number
): ToolErrorStatusInfo {
  const safeErrors = Number.isFinite(errorCount) ? Math.max(0, errorCount) : 0;
  const safeCalls = Number.isFinite(totalToolCalls) ? Math.max(0, totalToolCalls) : 0;
  const safeSessions = Number.isFinite(sessionCount) ? Math.max(0, sessionCount) : 0;

  const errorRatePct =
    safeErrors <= 0
      ? 0
      : safeCalls > 0
        ? Math.round((safeErrors / safeCalls) * 100)
        : null;
  const errorsPerSession = safeSessions > 0 ? safeErrors / safeSessions : safeErrors;

  let band: PctScaleBand;
  if (safeErrors <= 0) {
    band = TOOL_ERROR_SCALE_BANDS[0];
  } else if (
    safeErrors >= 3 &&
    ((safeCalls > 0 && safeErrors / safeCalls >= 0.1) ||
      (safeSessions > 0 && safeErrors / safeSessions >= 5) ||
      (safeCalls === 0 && safeErrors >= 10))
  ) {
    band = TOOL_ERROR_SCALE_BANDS[2];
  } else {
    band = TOOL_ERROR_SCALE_BANDS[1];
  }

  return {
    tone: band.tone,
    glyph: band.glyph,
    label: band.label,
    colorLabel: band.colorLabel,
    errorRatePct,
    errorsPerSession
  };
}

export type KpiHelpKey =
  | "projects"
  | "chatsSubagents"
  | "totalTokens"
  | "cacheHitRatio"
  | "tokensAndCache"
  | "activeAgentTime"
  | "userWaitIdle"
  | "contextHealth"
  | "estCost"
  | "freshOutput";

export interface KpiHelpEntry {
  title: string;
  meaning: string;
  impact: string;
  legend?: KpiHelpLegend;
}

export const KPI_HELP_COPY: Record<KpiHelpKey, KpiHelpEntry> = {
  projects: {
    title: "Tracked Projects & Sessions",
    meaning:
      "Distinct workspaces inferred from Antigravity Hub, IDE, and CLI transcripts, broken down into root chats you started, Swarm coordinator runs, and child subagents or Swarm workers they spawned.",
    impact:
      "Offloading heavy codebase searches, browser checks, or parallel Swarm tasks to workers isolates their tokens in separate context windows, keeping your main chat smaller and less likely to hit context compaction."
  },
  chatsSubagents: {
    title: "Chats, Swarms & Spawned Workers",
    meaning:
      "Top-level conversations you started in this project (including Swarm coordinators) alongside background subagents or Swarm workers they launched.",
    impact:
      "Subagents and Swarm workers run in isolated context windows so parallel edits and searches do not bloat your coordinator chat's prompt cache or push it toward compaction.",
    legend: {
      title: "Tool error color scale",
      bands: TOOL_ERROR_SCALE_BANDS
    }
  },
  totalTokens: {
    title: "Total Tokens & Cache Hit",
    meaning:
      "Sum of three separate, non-overlapping buckets across every model step: cached reads + uncached new input + generated output. Neither new input nor output tokens are inside the cache count. The % cache hit badge shows the share of input served from prompt cache (cached reads ÷ total input; output excluded).",
    impact:
      "High cache hits cut input cost 75–90% and prefill faster. Large files, SKILL.md docs, or verbose tool outputs added early get re-read on every following step, while idle pauses (>4–5 min), model switches, or compaction resets break the cache.",
    legend: {
      title: "Cache hit color scale",
      bands: PCT_SCALE_BANDS.cacheHit
    }
  },
  cacheHitRatio: {
    title: "Prompt Cache Hit Ratio",
    meaning:
      "Share of total input context served from the prompt cache: cached reads ÷ (cached reads + new input). Output tokens are excluded because generated tokens are never cached on the step they are produced—only prior input context is.",
    impact:
      "Cached reads typically cost 75–90% less than fresh input and prefill faster (Saved ~$ shows the estimated discount vs. paying full input rates). Idle pauses over ~4–5 min (TTL expiry), model switches, or context compaction break the cache and trigger full-rate re-reads.",
    legend: {
      title: "Cache hit color scale",
      bands: PCT_SCALE_BANDS.cacheHit
    }
  },
  tokensAndCache: {
    title: "Tokens, Peak Context & Cache",
    meaning:
      "Total billed tokens processed in this chat (cached reads + uncached new input + generated output), the share of input served from cache (output excluded), and peak single-step context size. Ceiling and peak context use Antigravity's live window counter when available, while billing and cache metrics use billed tokens.",
    impact:
      "High cache hits cut input cost 75–90% and speed up responses, while crossing ≥80% or ≥95% of a chat's calibrated ceiling (128k–840k) degrades recall and risks true context compaction—forcing files and skills to be re-read at full uncached cost.",
    legend: {
      title: "Cache hit color scale",
      bands: PCT_SCALE_BANDS.cacheHit
    }
  },
  activeAgentTime: {
    title: "Active Agent Time",
    meaning:
      "Wall-clock time the agent spent thinking and running tools, excluding your idle/approval pauses and Swarm board parking (swarm_wait). Overlapping parallel tools and concurrent workers/subagents are merged into real wall time, so model + tools can sum higher than the merged total.",
    impact:
      "Shows whether slowness comes from model reasoning or tool/command execution—helping you spot sequential tool bottlenecks, slow scripts or MCP servers, or heavier-than-needed models."
  },
  userWaitIdle: {
    title: "User Wait & Idle Time",
    meaning:
      "Elapsed time between turns or during permission/review pauses when no model step or tool was actively running.",
    impact:
      "Kept separate from Active Agent Time so your pauses never skew agent speed metrics, though idle gaps longer than ~4–5 minutes can expire the prompt cache and cause a cache miss on your next message."
  },
  contextHealth: {
    title: "Context & Compaction Health",
    meaning:
      "Average peak single-step context size across sessions with token telemetry, the % <80% badge showing what share stayed under 80% of their calibrated per-chat ceiling (128k–840k), counts reaching ≥80% or ≥95%, and true compactions. Ceiling health uses Antigravity's live window counter when available, while billing and cache metrics use billed tokens.",
    impact:
      "Keeping peak context below 80% of the calibrated ceiling preserves model recall and avoids true compactions and full-rate cache re-reads. High fill ratios point to noisy skills, large file reads, or long threads that should be trimmed or delegated to subagents.",
    legend: {
      title: "Under-80% ceiling color scale",
      bands: PCT_SCALE_BANDS.contextHealth
    }
  },
  estCost: {
    title: "Estimated API Equivalent Cost",
    meaning:
      "Estimated API-equivalent USD across priced models, billed separately for uncached new input (full rate), cached reads (discounted rate), and output tokens (highest rate). Built-in defaults are static public Google Gemini API (≤200k standard tier) and Anthropic API reference rates—not live-fetched and not official Antigravity subscription, enterprise license, or credit billing. Unlisted models are excluded and flagged as Unpriced.",
    impact:
      "Shows which projects, models, plugins, and skills drive budget or subscription rate-limit usage. Open Pricing (or click the unpriced badge) to review rate sources or add your own per-1M rates so totals cover every model."
  },
  freshOutput: {
    title: "Fresh Input & Output Tokens",
    meaning:
      "Exact uncached new input plus generated output tokens recorded in your local transcripts (excluding prompt cache reads). On Individual / Google AI Plans and Business / Gemini Enterprise licenses, this replaces estimated USD with an exact non-cached workload counter — zero pricing assumptions.",
    impact:
      "Prompt cache reads are lightweight compared to fresh prefill and generated output, so Fresh + Output tracks the exact new workload driving individual quotas or pooled org seat credits across 5h, daily, and weekly windows."
  }
};

export interface GroupedProjectChat {
  root: ConversationSummary;
  subagents: ConversationSummary[];
  lastActivityMs: number;
}

export function groupProjectChats(
  chats: ConversationSummary[]
): GroupedProjectChat[] {
  if (chats.length === 0) return [];
  const byId = new Map<string, ConversationSummary>(
    chats.map((c) => [c.conversationId, c])
  );

  const resolveRootId = (chat: ConversationSummary): string => {
    const visited = new Set<string>([chat.conversationId]);
    let cur = chat;
    while (cur.parentConversationId && byId.has(cur.parentConversationId)) {
      if (visited.has(cur.parentConversationId)) {
        return chat.conversationId;
      }
      visited.add(cur.parentConversationId);
      cur = byId.get(cur.parentConversationId)!;
    }
    return cur.conversationId;
  };

  const roots: ConversationSummary[] = [];
  const subagentsByRoot = new Map<string, ConversationSummary[]>();

  for (const chat of chats) {
    const rootId = resolveRootId(chat);
    if (rootId === chat.conversationId) {
      roots.push(chat);
    } else {
      const list = subagentsByRoot.get(rootId) ?? [];
      list.push(chat);
      subagentsByRoot.set(rootId, list);
    }
  }

  return roots
    .map((root) => {
      const subagents = [
        ...(subagentsByRoot.get(root.conversationId) ?? [])
      ].sort(
        (a, b) =>
          b.endedAtMs - a.endedAtMs ||
          a.conversationId.localeCompare(b.conversationId)
      );
      const lastActivityMs = subagents.reduce(
        (max, sub) => Math.max(max, sub.endedAtMs),
        root.endedAtMs
      );
      return { root, subagents, lastActivityMs };
    })
    .sort(
      (a, b) =>
        b.lastActivityMs - a.lastActivityMs ||
        a.root.conversationId.localeCompare(b.root.conversationId)
    );
}

export interface PluginWarningGuidance {
  meaning: string;
  remediation: string;
}

const PLUGIN_WARNING_GUIDANCE: Record<string, PluginWarningGuidance> = {
  "Unused load": {
    meaning:
      "A tool-backed skill stayed in context without invoking its CLI or MCP tools in that chat.",
    remediation:
      "Disable this plugin in Plugins Manager if you do not need it on this project, or tighten its trigger if you authored the skill."
  },
  "Duplicate read": {
    meaning:
      "The same skill instructions were loaded multiple times in a single conversation, carrying redundant tokens.",
    remediation:
      "This often happens in long sessions or after context compaction; starting a fresh chat avoids paying to carry them again."
  },
  "High markdown carry": {
    meaning:
      "Over 75% of this plugin or skill's token footprint came from static instruction markdown rather than tool outputs.",
    remediation:
      "Worth disabling when not actively used on a project, or keeping chats shorter so instructions are not carried across as many turns."
  }
};

export function describePluginWarning(warning: string): PluginWarningGuidance {
  return (
    PLUGIN_WARNING_GUIDANCE[warning] ?? {
      meaning: `Flight Recorder flagged "${warning}" while analyzing this plugin or skill's context carry.`,
      remediation:
        "Expand this row to inspect which sub-skills and tools drove context carry."
    }
  );
}

export type ErrorBadgeKind =
  | "Plugin"
  | "Skill"
  | PluginSkillChildKind
  | "Tool"
  | "Subagent";

export interface ErrorBadgeGuidance {
  summary: string;
  meaning: string;
  remediation: string;
}

const GENERIC_BUILTIN_TOOLS = new Set([
  "run_command",
  "read_file",
  "write_file",
  "edit_file",
  "list_dir",
  "find_by_name",
  "grep_search"
]);

export function buildErrorSearchQuery(
  errorText: string,
  options?: { toolName?: string; includeAntigravityContext?: boolean }
): string {
  const redacted = redactSecrets(errorText || "");
  const trimmedRaw = redacted.trim();
  const wasTruncated = /(?:\.{3}|…)$/.test(trimmedRaw);

  let cleaned = trimmedRaw;
  let prev = "";
  while (cleaned !== prev) {
    prev = cleaned;
    cleaned = cleaned.replace(
      /^(?:encountered error in step execution|encountered error in tool execution|error)\s*:\s*/i,
      ""
    );
  }

  cleaned = cleaned
    .replace(
      /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
      " "
    )
    .replace(
      /(?:\/Users\/|\/home\/|\/private\/|\/var\/|\/tmp\/)[^\s"'`<>:;,)]*?((?:\.git|node_modules)\/[^\s"'`<>:;,)]+)/g,
      "$1"
    )
    .replace(
      /\b[A-Za-z]:\\[^\s"'`<>:;,)]*?((?:\.git|node_modules)\\[^\s"'`<>:;,)]+)/g,
      "$1"
    )
    .replace(/(?:\/Users\/|\/home\/|\/private\/|\/var\/|\/tmp\/)[^\s"'`<>:;,)]+/g, " ")
    .replace(/\b[A-Za-z]:\\[^\s"'`<>:;,)]+/g, " ")
    .replace(/\[REDACTED\]+\]*/g, " ")
    .replace(/(['"`])\s*\1/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (wasTruncated) {
    cleaned = cleaned.replace(/(?:\.{3}|…)+$/, "").trim();
    const words = cleaned.split(/\s+/).filter(Boolean);
    if (words.length >= 4) {
      words.pop();
      cleaned = words.join(" ");
    }
  }

  if (cleaned.length > 420) {
    const sliced = cleaned.slice(0, 420);
    const lastSpace = sliced.lastIndexOf(" ");
    cleaned = (lastSpace > 120 ? sliced.slice(0, lastSpace) : sliced).trim();
  }

  const toolName = options?.toolName?.trim();
  const isMcp = Boolean(
    toolName &&
      (toolName.startsWith("mcp_") ||
        toolName === "call_mcp_tool" ||
        toolName === "list_resources" ||
        toolName === "read_resource")
  );
  const isSandbox =
    /\bsandbox(?:-exec)?\b|operation not permitted|\beperm\b|read-only file system|\berofs\b|\bbypasssandbox\b/i.test(
      cleaned
    );
  const isHook = /\bpre-tool\s+hook\b/i.test(cleaned);
  const needsAntigravity =
    Boolean(options?.includeAntigravityContext) ||
    isMcp ||
    isSandbox ||
    isHook ||
    /\b(?:plan mode|exit_plan_mode|antigravity|sidecar|permission denied|eacces)\b/i.test(
      cleaned
    );

  if (!cleaned) {
    return `${toolName || "Google Antigravity"} error`;
  }

  if (
    toolName &&
    !GENERIC_BUILTIN_TOOLS.has(toolName.toLowerCase()) &&
    !cleaned.toLowerCase().includes(toolName.toLowerCase())
  ) {
    cleaned = `${toolName} ${cleaned}`;
  }

  if (needsAntigravity) {
    return (
      withAntigravitySearchContext(
        cleaned,
        isSandbox ? "sandbox" : isMcp ? "MCP" : isHook ? "pre-tool hook" : undefined
      ) ?? `Google Antigravity ${cleaned}`
    );
  }

  return cleaned;
}

export function buildGoogleSearchUrl(query: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(query.trim())}`;
}

export interface ToolErrorSummary {
  /** Short, human-readable failure reason (e.g. "Exit code 1", "Plan mode is on"). */
  headline: string;
  /** Most relevant supporting text (first output, rest of message), or null. */
  detail: string | null;
}

function clipAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const sliced = text.slice(0, max);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${(lastSpace > max * 0.5 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

/**
 * Turns a raw (whitespace-collapsed) tool error preview into a headline and a
 * short detail line, so the timeline can say *what* failed instead of dumping
 * the whole tool output.
 */
export function summarizeToolError(errorText: string): ToolErrorSummary {
  let text = (errorText || "").replace(/\s+/g, " ").trim();
  let prev = "";
  while (text !== prev) {
    prev = text;
    text = text
      .replace(/^encountered error in (?:step|tool) execution\s*:\s*/i, "")
      .trim();
  }
  if (!text) return { headline: "Tool returned an error", detail: null };

  const exit = text.match(/^Command exited with code (\d+)\.?\s*/i);
  if (exit) {
    const rest = text
      .slice(exit[0].length)
      .replace(/^Command output:\s*/i, "")
      .trim();
    if (exit[1] === "0") {
      return {
        headline: "Command completed (exit code 0)",
        detail: rest ? clipAtWord(rest, 220) : null
      };
    }
    return {
      headline: `Command failed (exit code ${exit[1]})`,
      detail: rest ? clipAtWord(rest, 220) : null
    };
  }

  const hook = text.match(/^tool call denied by pre-tool hook\s*:\s*/i);
  if (hook) {
    const rest = text.slice(hook[0].length).trim();
    const sentence = rest.match(/^(.+?[.!?])(?:\s|$)/);
    const headline = sentence ? sentence[1] : clipAtWord(rest, 120);
    const remainder = rest.slice(headline.length).trim();
    return {
      headline: `Blocked by hook: ${headline}`,
      detail: remainder ? clipAtWord(remainder, 220) : null
    };
  }

  const sentence = text.match(/^(.{8,160}?[.!?])(?:\s|$)/);
  if (sentence) {
    const remainder = text.slice(sentence[1].length).trim();
    return {
      headline: sentence[1],
      detail: remainder ? clipAtWord(remainder, 220) : null
    };
  }
  if (text.length <= 160) return { headline: text, detail: null };
  return { headline: clipAtWord(text, 120), detail: clipAtWord(text, 340) };
}

export function buildStepErrorPrompt(input: {
  stepIndex: number;
  toolName: string;
  errorText: string;
  argsPreview?: string;
  conversationTitle?: string;
  conversationId?: string;
}): string {
  const locationParts = [
    input.conversationTitle ? `conversation "${input.conversationTitle}"` : "",
    input.conversationId ? `(${input.conversationId.slice(0, 8)})` : ""
  ].filter(Boolean);
  const locationSuffix =
    locationParts.length > 0 ? ` in ${locationParts.join(" ")}` : "";
  const lines = [
    `Help me explain the error on Step ${input.stepIndex} (${input.toolName})${locationSuffix}.`
  ];
  if (input.argsPreview && input.argsPreview.trim()) {
    lines.push(`Arguments: ${input.argsPreview.trim()}`);
  }
  lines.push(`Error: ${(input.errorText || "Tool returned an error.").trim()}`);
  lines.push(
    "Please explain what caused this error, whether it is benign/self-recovered or needs attention, and what concrete fix to apply if needed."
  );
  return lines.join("\n");
}

function detectSampleRemediation(
  kind: ErrorBadgeKind,
  samples?: ToolErrorSample[]
): string | null {
  if (!samples || samples.length === 0) return null;
  const combined = samples
    .map((s) => `${s.toolName} ${s.target ?? ""} ${s.message}`)
    .join(" ");

  if (/plan mode is on|plan mode is read-only|exit_plan_mode/i.test(combined)) {
    return "Plan mode is read-only, so file-editing and mutating tool calls are denied until the plan is finished and exit_plan_mode is called. Usually benign if the agent recovered on the next step.";
  }
  if (/denied by pre-tool hook|blocked by .*hook|pre_tool_use/i.test(combined)) {
    return "A configured pre-tool hook rejected this tool call based on workspace policy or safety rules. Check the hook message for which rule triggered.";
  }
  if (
    /\bsandbox\b|operation not permitted|read-only file system|bypasssandbox|network access.*disabled/i.test(
      combined
    )
  ) {
    return "The command hit a terminal sandbox filesystem or network boundary. Retry with BypassSandbox or adjust sandbox permissions if the access is intended.";
  }
  if (
    /\b(?:429|rate limit|too many requests|quota exceeded|resource_exhausted)\b/i.test(
      combined
    )
  ) {
    return "The upstream API or model rejected the request due to rate limiting or quota exhaustion. Wait briefly before retrying or switch models/accounts.";
  }
  if (
    /\b(?:command not found|not recognized as|unknown option|unknown flag|unrecognized option|invalid argument|usage:)\b/i.test(
      combined
    )
  ) {
    return "A CLI binary is missing from PATH or was invoked with an unrecognized flag or subcommand. Verify the tool is installed and check whether the skill instructions pass outdated CLI flags.";
  }
  if (
    /\b(?:401|403|unauthorized|unauthenticated|forbidden|sign in|login|token expired|permission denied|eacces|eperm)\b/i.test(
      combined
    )
  ) {
    return "Authentication or permissions blocked the call. Reconnect the plugin account in Plugins Manager, refresh expired credentials, or verify file and sandbox permissions.";
  }
  if (/\b(?:enoent|no such file|does not exist|not found|cannot find)\b/i.test(combined)) {
    if (kind === "SubSkill" || kind === "Reference" || kind === "Skill") {
      return "The error points to a missing or renamed file path. Check whether SKILL.md references an outdated file under references/ or scripts/, or ignore if it was a one-off guessed path that recovered on the next step.";
    }
    return "The error points to a missing file, script, or resource path. Verify the referenced file or script exists in the workspace or plugin bundle, or ignore if it was a one-off typo that self-recovered.";
  }
  if (/\b(?:timeout|timed out|econnrefused|enotfound|socket hang up|502|503|network)\b/i.test(combined)) {
    return "A network request, local server, or MCP backend timed out or refused the connection. Verify the target service is running and reachable, or reduce batch sizes if a script is hanging.";
  }
  return null;
}

export function describeErrorBadge(
  kind: ErrorBadgeKind,
  errorCount: number,
  name?: string,
  samples?: ToolErrorSample[]
): ErrorBadgeGuidance {
  const plural = errorCount === 1 ? "" : "s";
  const targetSuffix = name ? ` on ${name}` : "";
  const matchedRemediation = detectSampleRemediation(kind, samples);

  switch (kind) {
    case "SubSkill":
    case "Reference":
    case "Skill":
      return {
        summary: `${errorCount} failed skill file read${plural}${targetSuffix} — click to inspect error details and what to do`,
        meaning:
          "Tool call(s) reading this skill's SKILL.md or reference files returned an error (such as a missing or moved path), not a failing code test in your repository. Each failed read added error text to context and required a recovery step.",
        remediation:
          matchedRemediation ??
          "Inspect the recorded error preview below to see which path failed. A one-off mis-guessed path that recovered immediately needs no action; if the same SKILL.md or reference file fails repeatedly, fix the broken path or link inside the skill."
      };

    case "CLI":
      return {
        summary: `${errorCount} failed CLI/script execution${plural}${targetSuffix} — click to inspect error details and what to do`,
        meaning:
          "Invocation(s) of this plugin's CLI binary or helper script exited with a non-zero exit code or execution error, adding failure output to prompt context and triggering a recovery step.",
        remediation:
          matchedRemediation ??
          "Check the error preview below for the command and exit output. Guard scripts rejecting invalid state (such as TDD or verification checks) or one-off command typos that self-recovered need no action; fix recurring missing-binary, bad-flag, or broken-script errors."
      };

    case "MCP":
      return {
        summary: `${errorCount} failed MCP call${plural}${targetSuffix} — click to inspect error details and what to do`,
        meaning:
          "MCP tool call(s) returned an error response (isError or step failure), burning extra model turns and carrying error output across subsequent steps.",
        remediation:
          matchedRemediation ??
          "Check the error preview below. If failures stem from expired credentials, rate limits, or an unreachable MCP server, reconnect the plugin account or check the server; one-off validation errors that self-recovered need no action."
      };

    case "Plugin":
      return {
        summary: `${errorCount} tool, CLI, MCP, or skill-file error${plural}${targetSuffix} — click to inspect what failed and what to do`,
        meaning:
          "Tool, CLI script, MCP server, or skill-file calls attributed to this plugin returned errors across this scope, adding failure output to context and potentially triggering retries.",
        remediation:
          matchedRemediation ??
          "Inspect the error previews below or click any child err badge in the breakdown table to pinpoint which sub-skill, script, or MCP tool failed. One-off self-recovered errors or expected guard rejections need no action; fix recurring auth, missing-path, or bad-flag failures."
      };

    case "Subagent":
      return {
        summary: `${errorCount} failed subagent dispatch${errorCount === 1 ? "" : "es"}${targetSuffix} — click to inspect error details and what to do`,
        meaning:
          "Subagent dispatch call(s) returned an error (launch failure, invalid arguments, or execution timeout), requiring the parent agent to retry or fall back.",
        remediation:
          matchedRemediation ??
          "Check the error preview below for invalid subagent type/role arguments, workspace conflicts, or timeouts, then inspect the failing chat step."
      };

    case "Tool":
      return {
        summary: `${errorCount} failed tool call${plural}${targetSuffix} — click to inspect error details and what to do`,
        meaning:
          "Calls to this tool returned execution errors (such as a non-zero exit code, stale edit target, or failed file read), adding error text to context and triggering recovery.",
        remediation:
          matchedRemediation ??
          "Check the error preview below. Harmless one-off failures (such as an expected red TDD test run or a stale edit target that self-corrected) need no action; investigate only if the same command, path, or permission failure recurs across chats."
      };
  }
}

export function buildErrorTroubleshootingPrompt(input: {
  name: string;
  kind: ErrorBadgeKind;
  parentName?: string;
  errorCount: number;
  scopeLabel: string;
  targetPaths?: string[];
  samples?: ToolErrorSample[];
}): string {
  const qualified = input.parentName
    ? `${input.kind} "${input.name}" under ${input.parentName}`
    : `${input.kind} "${input.name}"`;
  const guidance = describeErrorBadge(
    input.kind,
    input.errorCount,
    input.name,
    input.samples
  );
  const sampleLines = (input.samples ?? []).slice(0, 5).map((s) => {
    const locParts = [
      s.childName && (input.kind === "Plugin" || input.kind === "Skill")
        ? `${s.childKind ?? "Item"}: ${s.childName}`
        : "",
      s.target ? `target: ${s.target}` : "",
      s.conversationTitle ? `chat: "${s.conversationTitle}"` : "",
      s.stepIndex !== undefined ? `step ${s.stepIndex}` : ""
    ].filter(Boolean);
    const repeat = s.count > 1 ? ` (${s.count}x)` : "";
    return `- [${s.toolName}]${repeat}${locParts.length > 0 ? ` (${locParts.join(", ")})` : ""}: ${s.message}`;
  });
  const pathsLine =
    input.targetPaths && input.targetPaths.length > 0
      ? `\nRelevant paths: ${input.targetPaths.slice(0, 5).join(", ")}`
      : "";

  return [
    `In ${input.scopeLabel}, help me investigate ${input.errorCount} recorded error${input.errorCount === 1 ? "" : "s"} for ${qualified}.`,
    `Context: ${guidance.meaning}${pathsLine}`,
    ...(sampleLines.length > 0
      ? ["Recorded error previews:", ...sampleLines]
      : [
          "No sample previews were attached; inspect the relevant chat steps or SKILL.md files."
        ]),
    "Please determine whether each error is benign/self-recovered (such as an expected TDD test failure or one-off typo) or an actionable issue (broken SKILL.md path/flag, missing auth, or failing script), and propose or apply a concrete fix if needed."
  ].join("\n");
}
