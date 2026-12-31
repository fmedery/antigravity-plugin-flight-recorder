import React, { useId, useMemo, useState } from "react";
import { ALL_HOSTS_FILTER, isRemoteHost, makeProjectKey } from "../../shared/hosts";
import { TIME_RANGE_PRESETS } from "../../shared/timeRange.js";
import {
  formatTokenSharePct,
  getBillingPlanOption,
  getCostKpiLabel,
  isQuotaBillingPlan
} from "../../shared/pricing";
import {
  isStandaloneConversationsProject,
  isVirtualProjectPath,
  projectScopeLabel,
  projectSubtitle
} from "../../shared/projects";
import type {
  BillingPlanId,
  ContextHealthSummary,
  ConversationSummary,
  DashboardData,
  ModelAvailabilitySignal,
  ModelPricingRule,
  PeriodComparison,
  ProjectDetail,
  ProjectSummary,
  TimeRangePreset,
  TimeRangeWindow,
  TroubleshootPromptOptions
} from "../../shared/types";
import {
  deltaBadgeTone,
  fmtBytes,
  fmtDateShort,
  fmtDeltaPct,
  fmtDeltaPp,
  fmtDuration,
  fmtK,
  fmtPct,
  fmtRelativeAge,
  fmtUsdCompact,
  groupProjectChats,
  type GroupedProjectChat
} from "../format";
import { CostCell } from "./CostCell";
import { BadgeInfoTip } from "./BadgeInfoTip";
import { HomeOverview } from "./HomeOverview";
import { HostFilterBar } from "./HostFilterBar";
import { KpiHelpTip } from "./KpiHelpTip";
import { KpiInfoTip, type KpiInfoFact } from "./KpiInfoTip";
import { KpiPopover } from "./KpiPopover";
import { KpiStatusPill, KpiToolErrorPill } from "./KpiStatusPill";
import {
  ModelBreakdownPanel,
  ModelInlinePill,
  ModelMixBar,
  type ModelShareBasis
} from "./ModelBreakdown";
import { OpenChatIcon } from "./OpenChatIcon";
import { PluginSkillLeaderboard } from "./PluginSkillLeaderboard";
import {
  LifecycleFilterBar,
  matchesLifecycleFilter,
  RunStatusBadge,
  type ChatLifecycleFilter
} from "./RunStatusBadge";

function chatRowTitleTooltip(chat: ConversationSummary): string {
  if (
    chat.titleSource === "sidebar" &&
    chat.firstPromptPreview &&
    chat.firstPromptPreview !== chat.title
  ) {
    return `${chat.title}\nFirst prompt: ${chat.firstPromptPreview}`;
  }
  return chat.title;
}
import { SkillToolMatrix } from "./SkillToolMatrix";
import { TabStrip, type TabItem } from "./TabStrip";
import { TimeRangeBar } from "./TimeRangeBar";

function rangeLongLabel(preset: TimeRangePreset): string {
  return TIME_RANGE_PRESETS.find((p) => p.key === preset)?.longLabel ?? "All time";
}

function fallbackDashboardTimeRange(dashboard: DashboardData): TimeRangeWindow {
  if (dashboard.timeRange) return dashboard.timeRange;
  const starts = dashboard.projects.map((p) => p.firstActivityMs).filter((x) => x > 0);
  const ends = dashboard.projects.map((p) => p.lastActivityMs).filter((x) => x > 0);
  return {
    preset: "all",
    sinceMs: null,
    untilMs: dashboard.generatedAtMs || Date.now(),
    firstActivityMs: starts.length > 0 ? Math.min(...starts) : 0,
    lastActivityMs: ends.length > 0 ? Math.max(...ends) : 0
  };
}

function fallbackProjectTimeRange(detail: ProjectDetail): TimeRangeWindow {
  if (detail.timeRange) return detail.timeRange;
  return {
    preset: "all",
    sinceMs: null,
    untilMs: Date.now(),
    firstActivityMs: detail.summary.firstActivityMs,
    lastActivityMs: detail.summary.lastActivityMs
  };
}

const EMPTY_CONTEXT_HEALTH: ContextHealthSummary = {
  measuredChatCount: 0,
  avgPeakContextTokens: 0,
  maxPeakContextTokens: 0,
  avgPeakFillRatio: 0,
  under80PctCount: 0,
  under80PctRatio: 0,
  warning80PctChats: 0,
  critical95PctChats: 0,
  compactionEventCount: 0
};

interface DeltaPillProps {
  idPrefix?: string;
  text: string | null;
  tone: "success" | "warning" | "neutral";
  title?: string;
  detail?: string;
  impact?: string;
  tooltip?: string;
}

const DeltaPill: React.FC<DeltaPillProps> = ({
  idPrefix = "kpi-delta",
  text,
  tone,
  title,
  detail,
  impact,
  tooltip
}) => {
  if (!text) return null;
  const bodyText = detail ?? tooltip ?? `${text} vs prior period`;
  const ariaLabel = tooltip ?? detail ?? `${title ?? "Period Comparison"}: ${text}`;

  return (
    <KpiPopover
      idPrefix={idPrefix}
      triggerClassName={`badge badge-${tone} kpi-delta-pill`}
      triggerAriaLabel={ariaLabel}
      triggerContent={<span>{text}</span>}
    >
      <div className="kpi-help-title kpi-status-pop-head">
        <span>{title ?? "Period Comparison"}</span>
        <span className={`badge badge-${tone} kpi-status-pop-badge`}>{text}</span>
      </div>
      <div className="kpi-help-row">{bodyText}</div>
      {impact && <div className="kpi-help-row kpi-help-impact">{impact}</div>}
    </KpiPopover>
  );
};

interface ContextHealthCardProps {
  contextHealth?: ContextHealthSummary;
  hasAnyChats: boolean;
  periodComparison?: PeriodComparison | null;
  variant?: "card" | "strip";
}

const ContextHealthCard: React.FC<ContextHealthCardProps> = ({
  contextHealth,
  hasAnyChats,
  periodComparison,
  variant = "card"
}) => {
  const ch = contextHealth ?? EMPTY_CONTEXT_HEALTH;
  const cmp = periodComparison?.hasPriorActivity ? periodComparison : null;
  const deltaText = cmp ? fmtDeltaPct(cmp.avgPeakContextDeltaPct) : null;
  const deltaTone = cmp
    ? deltaBadgeTone(cmp.avgPeakContextDeltaPct, "lower-is-better")
    : "neutral";
  const deltaTooltip =
    cmp && deltaText
      ? `${deltaText} avg peak context ${cmp.label} (${fmtK(ch.avgPeakContextTokens)} vs ${fmtK(cmp.priorAvgPeakContextTokens)})`
      : undefined;
  const deltaDetail =
    cmp && deltaText
      ? `${deltaText} ${cmp.label} (${fmtK(ch.avgPeakContextTokens)} avg peak vs ${fmtK(cmp.priorAvgPeakContextTokens)} prior).`
      : undefined;
  const deltaImpact =
    cmp && deltaText
      ? deltaTone === "success"
        ? "Lower average peak context keeps more headroom below the 80% recall threshold."
        : deltaTone === "warning"
          ? "Higher average peak context pushes sessions closer to the 80% threshold and compaction."
          : "Average peak context stayed roughly unchanged vs. the prior window."
      : undefined;

  let subDetail = "";
  if (ch.measuredChatCount > 0) {
    if (
      ch.warning80PctChats === 0 &&
      ch.critical95PctChats === 0 &&
      ch.compactionEventCount === 0
    ) {
      subDetail = `Max ${fmtK(ch.maxPeakContextTokens)}`;
    } else {
      const parts: string[] = [];
      if (ch.warning80PctChats > 0) parts.push(`${ch.warning80PctChats} ≥80%`);
      if (ch.critical95PctChats > 0) parts.push(`${ch.critical95PctChats} ≥95%`);
      if (ch.compactionEventCount > 0) {
        parts.push(
          `${ch.compactionEventCount} compaction${ch.compactionEventCount === 1 ? "" : "s"}`
        );
      }
      subDetail = parts.join(" · ");
    }
  }

  const sessionNoun = ch.measuredChatCount === 1 ? "session" : "sessions";
  const healthDetail =
    ch.warning80PctChats === 0 &&
    ch.critical95PctChats === 0 &&
    ch.compactionEventCount === 0
      ? `${fmtPct(ch.under80PctRatio)} of ${ch.measuredChatCount} measured ${sessionNoun} stayed under 80% of calibrated ceiling (max ${fmtK(ch.maxPeakContextTokens)}).`
      : `${fmtPct(ch.under80PctRatio)} of ${ch.measuredChatCount} measured ${sessionNoun} stayed under 80% of calibrated ceiling (${subDetail}).`;

  const hasElevations =
    ch.warning80PctChats > 0 ||
    ch.critical95PctChats > 0 ||
    ch.compactionEventCount > 0;
  const subFacts: KpiInfoFact[] = [
    { label: "Max peak context", value: fmtK(ch.maxPeakContextTokens) },
    { label: "Avg peak context", value: fmtK(ch.avgPeakContextTokens) },
    {
      label: "Stayed <80%",
      value: `${ch.under80PctCount} / ${ch.measuredChatCount}`
    },
    { label: "Reached ≥80%", value: String(ch.warning80PctChats) },
    { label: "Reached ≥95%", value: String(ch.critical95PctChats) },
    { label: "True compactions", value: String(ch.compactionEventCount) }
  ];

  const valueContent =
    ch.measuredChatCount > 0 ? (
      <>
        <span>{fmtK(ch.avgPeakContextTokens)}</span>
        <KpiInfoTip
          variant="unit"
          idPrefix="kpi-ctx-avg-peak"
          label="avg peak"
          ariaLabel={`Average peak context: ${fmtK(ch.avgPeakContextTokens)} across ${ch.measuredChatCount} measured ${sessionNoun}`}
          title="Average Peak Context Size"
          summary="Mean highest single-step context size across measured sessions in this window."
          facts={[
            { label: "Avg peak", value: fmtK(ch.avgPeakContextTokens) },
            { label: "Avg ceiling fill", value: fmtPct(ch.avgPeakFillRatio) },
            { label: "Max peak", value: fmtK(ch.maxPeakContextTokens) },
            { label: "Measured sessions", value: String(ch.measuredChatCount) }
          ]}
          note="Uses Antigravity's live context window counter when available so heavy sessions stand out early."
        />
        <DeltaPill
          idPrefix="kpi-delta-context"
          text={deltaText}
          tone={deltaTone}
          title="Avg Peak Context Change"
          detail={deltaDetail}
          impact={deltaImpact}
          tooltip={deltaTooltip}
        />
      </>
    ) : (
      <span>{hasAnyChats ? "N/A (legacy)" : "—"}</span>
    );

  const subContent =
    ch.measuredChatCount > 0 ? (
      <>
        <KpiStatusPill
          kind="contextHealth"
          ratio={ch.under80PctRatio}
          pillLabel={`${fmtPct(ch.under80PctRatio)} <80%`}
          title="Context Health"
          detail={healthDetail}
        />
        <KpiInfoTip
          idPrefix="kpi-ctx-sub"
          label={subDetail}
          ariaLabel={`${subDetail} — inspect peak context and compaction counts`}
          title={
            hasElevations
              ? "Threshold & Compaction Breakdown"
              : "Peak Context Ceiling Summary"
          }
          summary={
            hasElevations
              ? "Counts of measured sessions crossing 80% warning or 95% critical context ceilings, plus true context compactions."
              : `Largest single-step context reached across ${ch.measuredChatCount} measured ${sessionNoun}; none crossed 80%.`
          }
          facts={subFacts}
          note={
            hasElevations
              ? "True compactions shrink prompt history mid-chat and force subsequent files and skills to re-read uncached."
              : "Keeping max peak under 80% preserves model recall and prevents surprise cache resets."
          }
        />
      </>
    ) : (
      <KpiInfoTip
        idPrefix="kpi-ctx-empty"
        label={
          hasAnyChats
            ? "Legacy transcripts without context size"
            : "No sessions in range"
        }
        ariaLabel={
          hasAnyChats
            ? "Legacy transcripts without context size — why context health is unavailable"
            : "No sessions in range — why context health is empty"
        }
        title={hasAnyChats ? "No Context Size Telemetry" : "No Activity in Window"}
        summary={
          hasAnyChats
            ? "Sessions in this scope came from legacy transcripts or DB entries that lack per-step context window size."
            : "No tracked sessions fell inside this time range, so peak context fill could not be computed."
        }
      />
    );

  if (variant === "strip") {
    return (
      <div className="home-stat-cell">
        <div className="home-stat-value tabular">{valueContent}</div>
        <div className="home-stat-label">
          <KpiHelpTip helpKey="contextHealth" label="Context Health" />
        </div>
        <div className="home-stat-sub">{subContent}</div>
      </div>
    );
  }

  return (
    <div className="kpi-card">
      <div className="kpi-label">
        <KpiHelpTip helpKey="contextHealth" label="Context Health" />
      </div>
      <div className="kpi-value">{valueContent}</div>
      <div className="kpi-sub">{subContent}</div>
    </div>
  );
};

function renderTokenEmptySubTip(
  idPrefix: string,
  hasSessions: boolean,
  hasTokenTelemetry: boolean,
  legacyLabel: string
): React.ReactNode {
  if (!hasSessions) {
    return (
      <KpiInfoTip
        idPrefix={`${idPrefix}-no-sessions`}
        label="No sessions in range"
        ariaLabel="No sessions in range — why token cache metrics are empty"
        title="No Sessions in Range"
        summary="No tracked conversations fell inside the selected time window."
      />
    );
  }
  if (hasTokenTelemetry) {
    return (
      <KpiInfoTip
        idPrefix={`${idPrefix}-no-input`}
        label="No input tokens"
        ariaLabel="No input tokens — why cache hit ratio is unavailable"
        title="Zero Input Tokens"
        summary="Sessions in this scope recorded output tokens without billed input or cache-read tokens, so prompt cache hit ratio does not apply."
      />
    );
  }
  return (
    <KpiInfoTip
      idPrefix={`${idPrefix}-legacy`}
      label={legacyLabel}
      ariaLabel={`${legacyLabel} — why token metrics are unavailable`}
      title="Token Telemetry Unavailable"
      summary="These older transcripts or DB-only entries do not include per-step input, cache-read, and output token counters."
    />
  );
}

function renderFreshOutputSubTip(args: {
  idPrefix: string;
  hasSessions: boolean;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  hasTokenTelemetry: boolean;
  activePlanLabel: string;
}): React.ReactNode {
  const {
    idPrefix,
    hasSessions,
    inputTokens,
    cacheReadTokens,
    outputTokens,
    hasTokenTelemetry,
    activePlanLabel
  } = args;

  if (!hasSessions) {
    return (
      <KpiInfoTip
        idPrefix={`${idPrefix}-empty`}
        label="No sessions in range"
        ariaLabel="No sessions in range — why Fresh + Output is empty"
        title="No Sessions in Range"
        summary="No tracked conversations fell inside the selected time window."
      />
    );
  }
  if (!hasTokenTelemetry) {
    return (
      <KpiInfoTip
        idPrefix={`${idPrefix}-legacy`}
        label="Legacy transcripts without token counters"
        ariaLabel="Legacy transcripts without token counters"
        title="Missing Token Counters"
        summary="These legacy transcripts or DB entries do not include uncached input and output token counts."
      />
    );
  }

  const freshTotal = inputTokens + outputTokens;
  return (
    <KpiInfoTip
      idPrefix={idPrefix}
      label={`${fmtK(inputTokens)} in · ${fmtK(outputTokens)} out`}
      ariaLabel={`${fmtK(inputTokens)} uncached input and ${fmtK(outputTokens)} output under ${activePlanLabel}`}
      title="Uncached Input & Output Breakdown"
      summary="Splits your non-cached workload into new prompt input tokens and generated output tokens."
      facts={[
        { label: "Uncached input", value: fmtK(inputTokens) },
        { label: "Generated output", value: fmtK(outputTokens) },
        { label: "Fresh + Output", value: fmtK(freshTotal) },
        { label: "Cache reads (excl.)", value: fmtK(cacheReadTokens) },
        { label: "Active plan", value: activePlanLabel }
      ]}
      note="Prompt cache reads are excluded so this matches the new workload counting against plan quotas or org credits."
    />
  );
}

function renderEstCostSubTip(args: {
  idPrefix: string;
  estimatedCostUsd: number | null;
  cacheSavingsUsd: number | null;
  cacheReadTokens: number;
  inputTokens: number;
  cacheHitRatio: number;
  unpricedModels: string[];
  warningLabel: string;
  onOpenSettings: () => void;
}): React.ReactNode {
  const {
    idPrefix,
    estimatedCostUsd,
    cacheSavingsUsd,
    cacheReadTokens,
    inputTokens,
    cacheHitRatio,
    unpricedModels,
    warningLabel,
    onOpenSettings
  } = args;

  if (unpricedModels.length > 0) {
    return (
      <button
        type="button"
        className="kpi-warning-btn"
        title={`Open Pricing settings to set rates for: ${unpricedModels.join(", ")}`}
        onClick={onOpenSettings}
      >
        {warningLabel}
      </button>
    );
  }
  if (cacheSavingsUsd !== null) {
    return (
      <KpiInfoTip
        idPrefix={`${idPrefix}-savings`}
        label={`Saved ~${fmtUsdCompact(cacheSavingsUsd)}`}
        ariaLabel={`Estimated prompt cache savings of ${fmtUsdCompact(cacheSavingsUsd)}`}
        title="Estimated Prompt Cache Savings"
        summary="Discount saved by serving prior context from prompt cache instead of paying full uncached input rates."
        facts={[
          { label: "Est. cache savings", value: fmtUsdCompact(cacheSavingsUsd) },
          { label: "Cached reads", value: fmtK(cacheReadTokens) },
          { label: "Uncached input", value: fmtK(inputTokens) },
          { label: "Cache hit rate", value: fmtPct(cacheHitRatio) }
        ]}
        note="Computed from active per-1M model pricing rules (input rate minus cache-read rate)."
      />
    );
  }
  if (estimatedCostUsd === null) {
    return (
      <KpiInfoTip
        idPrefix={`${idPrefix}-unrateable`}
        label="No rateable model"
        ariaLabel="No rateable model — why cost could not be estimated"
        title="No Rateable Model"
        summary="Sessions in this scope did not record a priced model with token counts (for example, empty range or legacy DB records)."
      />
    );
  }
  return (
    <KpiInfoTip
      idPrefix={`${idPrefix}-all-priced`}
      label="All models priced"
      ariaLabel="All models priced — pricing coverage status"
      title="Full Pricing Coverage"
      summary="Every model used in this scope matched a configured USD pricing rule."
      note="Open Pricing in the top bar anytime to inspect or customize per-1M token rates."
    />
  );
}

function buildKpiDeltas(
  periodComparison: PeriodComparison | null | undefined,
  curr: {
    chatCount: number;
    totalTokens: number;
    freshOutputTokens: number;
    hasTokenTelemetry: boolean;
    cacheHitRatio: number;
    activeMs: number;
    estimatedCostUsd: number | null;
  }
) {
  const cmp = periodComparison?.hasPriorActivity ? periodComparison : null;
  const chatsText = cmp ? fmtDeltaPct(cmp.chatsDeltaPct) : null;
  const tokensText = cmp ? fmtDeltaPct(cmp.tokensDeltaPct) : null;
  const freshOutputText = cmp ? fmtDeltaPct(cmp.freshOutputDeltaPct ?? null) : null;
  const cacheHitText =
    cmp && curr.hasTokenTelemetry ? fmtDeltaPp(cmp.cacheHitDeltaPp) : null;
  const activeText = cmp ? fmtDeltaPct(cmp.activeMsDeltaPct) : null;
  const costText = cmp ? fmtDeltaPct(cmp.costDeltaPct) : null;

  return {
    chats: {
      text: chatsText,
      tone: "neutral" as const,
      title: "Chat Volume Change",
      detail:
        cmp && chatsText
          ? `${chatsText} ${cmp.label} (${curr.chatCount} root chats vs ${cmp.priorChatCount} prior).`
          : undefined,
      impact:
        "Reflects root session count compared to the prior matching window (informational).",
      tooltip:
        cmp && chatsText
          ? `${chatsText} chats ${cmp.label} (${curr.chatCount} vs ${cmp.priorChatCount})`
          : undefined
    },
    tokens: {
      text: tokensText,
      tone: cmp
        ? deltaBadgeTone(cmp.tokensDeltaPct, "lower-is-better")
        : ("neutral" as const),
      title: "Total Token Change",
      detail:
        cmp && tokensText
          ? `${tokensText} ${cmp.label} (${fmtK(curr.totalTokens)} total tokens vs ${fmtK(cmp.priorTotalTokens)} prior).`
          : undefined,
      impact:
        "Lower total tokens than the prior window generally indicates lighter context carry or fewer sessions.",
      tooltip:
        cmp && tokensText
          ? `${tokensText} tokens ${cmp.label} (${fmtK(curr.totalTokens)} vs ${fmtK(cmp.priorTotalTokens)})`
          : undefined
    },
    freshOutput: {
      text: freshOutputText,
      tone: cmp
        ? deltaBadgeTone(cmp.freshOutputDeltaPct ?? null, "lower-is-better")
        : ("neutral" as const),
      title: "Fresh + Output Change",
      detail:
        cmp && freshOutputText
          ? `${freshOutputText} ${cmp.label} (${fmtK(curr.freshOutputTokens)} fresh+output vs ${fmtK(cmp.priorFreshOutputTokens ?? 0)} prior).`
          : undefined,
      impact:
        "Tracks uncached input + output workload change against the previous matching window (lower saves quota).",
      tooltip:
        cmp && freshOutputText
          ? `${freshOutputText} fresh + output ${cmp.label} (${fmtK(curr.freshOutputTokens)} vs ${fmtK(cmp.priorFreshOutputTokens ?? 0)})`
          : undefined
    },
    cacheHit: {
      text: cacheHitText,
      tone:
        cmp && cmp.cacheHitDeltaPp !== null
          ? deltaBadgeTone(cmp.cacheHitDeltaPp / 100, "higher-is-better")
          : ("neutral" as const),
      title: "Cache Hit Change (pp)",
      detail:
        cmp && cacheHitText
          ? `${cacheHitText} ${cmp.label} (${fmtPct(curr.cacheHitRatio)} vs ${fmtPct(cmp.priorCacheHitRatio)} prior).`
          : undefined,
      impact:
        "pp = percentage points (absolute difference between cache hit % rates). Higher cache hit cuts input cost and prefill latency.",
      tooltip:
        cmp && cacheHitText
          ? `${cacheHitText} cache hit ${cmp.label} (${fmtPct(curr.cacheHitRatio)} vs ${fmtPct(cmp.priorCacheHitRatio)})`
          : undefined
    },
    active: {
      text: activeText,
      tone: cmp
        ? deltaBadgeTone(cmp.activeMsDeltaPct, "lower-is-better")
        : ("neutral" as const),
      title: "Active Time Change",
      detail:
        cmp && activeText
          ? `${activeText} ${cmp.label} (${fmtDuration(curr.activeMs)} active vs ${fmtDuration(cmp.priorActiveMs)} prior).`
          : undefined,
      impact:
        "Compares merged wall-clock model + tool execution time against the prior window (user idle time excluded).",
      tooltip:
        cmp && activeText
          ? `${activeText} active time ${cmp.label} (${fmtDuration(curr.activeMs)} vs ${fmtDuration(cmp.priorActiveMs)})`
          : undefined
    },
    cost: {
      text: costText,
      tone: cmp
        ? deltaBadgeTone(cmp.costDeltaPct, "lower-is-better")
        : ("neutral" as const),
      title: "Estimated Cost Change",
      detail:
        cmp && costText
          ? `${costText} ${cmp.label} (${fmtUsdCompact(curr.estimatedCostUsd)} vs ${fmtUsdCompact(cmp.priorEstimatedCostUsd)} prior).`
          : undefined,
      impact:
        "Compares estimated API-equivalent USD across priced models against the prior window.",
      tooltip:
        cmp && costText
          ? `${costText} est. cost ${cmp.label} (${fmtUsdCompact(curr.estimatedCostUsd)} vs ${fmtUsdCompact(cmp.priorEstimatedCostUsd)})`
          : undefined
    }
  };
}

interface AllProjectsProps {
  dashboard: DashboardData;
  billingPlan?: BillingPlanId;
  hostFilter?: string;
  canSendMessage?: boolean;
  canStartConversation?: boolean;
  timeRange?: TimeRangePreset;
  updatingRange?: boolean;
  initialTab?: HomeTab;
  onTimeRangeChange?: (preset: TimeRangePreset) => void;
  onHostFilterChange?: (hostId: string) => void;
  onSelectProject: (projectPath: string, hostId?: string) => void;
  onSelectChat: (conversationId: string, stepIndex?: number) => void;
  onOpenConversation?: (conversationId: string) => void;
  onOpenSettings: (focusModel?: string) => void;
  onOpenRemotes?: () => void;
  onTroubleshootPrompt?: (prompt: string, options?: TroubleshootPromptOptions) => void;
  onOpenExternalUrl?: (url: string) => void;
  onCopyText?: (text: string, notice: string) => void;
}

type HomeTab = "overview" | "projects" | "plugins" | "chats";
type ProjectSort = "lastActivityMs" | "cost" | "tokens" | "activeMs" | "chats";

export const AllProjectsView: React.FC<AllProjectsProps> = ({
  dashboard,
  billingPlan,
  hostFilter,
  canSendMessage = false,
  canStartConversation = false,
  timeRange = "all",
  updatingRange = false,
  initialTab = "overview",
  onTimeRangeChange,
  onHostFilterChange,
  onSelectProject,
  onSelectChat,
  onOpenConversation,
  onOpenSettings,
  onOpenRemotes,
  onTroubleshootPrompt,
  onOpenExternalUrl,
  onCopyText
}) => {
  const [tab, setTab] = useState<HomeTab>(initialTab);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<ProjectSort>("lastActivityMs");
  const [modelBasis, setModelBasis] = useState<ModelShareBasis>("tokens");
  const [chatLifecycleFilter, setChatLifecycleFilter] =
    useState<ChatLifecycleFilter>("all");
  const [projectLifecycleFilter, setProjectLifecycleFilter] =
    useState<ChatLifecycleFilter>("all");

  const effectivePlan = billingPlan ?? dashboard.billingPlan ?? "payg";
  const quotaMode = isQuotaBillingPlan(effectivePlan);
  const activePlan = getBillingPlanOption(effectivePlan);

  const rawTabId = useId();
  const tabIdPrefix = `home-tab-${rawTabId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const projectsTitleId = `${tabIdPrefix}-projects-title`;
  const outsideTitleId = `${tabIdPrefix}-outside-title`;

  const { activeRecentChatCount, inactiveRecentChatCount, filteredRecentChats } =
    useMemo(() => {
      let active = 0;
      let inactive = 0;
      for (const c of dashboard.recentChats) {
        if (c.lifecycleStatus === "archived" || c.lifecycleStatus === "deleted") {
          inactive += 1;
        } else {
          active += 1;
        }
      }
      return {
        activeRecentChatCount: active,
        inactiveRecentChatCount: inactive,
        filteredRecentChats: dashboard.recentChats.filter((c) =>
          matchesLifecycleFilter(c.lifecycleStatus, chatLifecycleFilter)
        )
      };
    }, [dashboard.recentChats, chatLifecycleFilter]);

  const workspaceProjects = useMemo(
    () => dashboard.projects.filter((p) => !isVirtualProjectPath(p.projectPath)),
    [dashboard.projects]
  );

  const nonProjectBuckets = useMemo(() => {
    const buckets = dashboard.projects.filter((p) =>
      isVirtualProjectPath(p.projectPath)
    );
    return [...buckets].sort((a, b) => {
      const aStandalone = isStandaloneConversationsProject(a.projectPath) ? 0 : 1;
      const bStandalone = isStandaloneConversationsProject(b.projectPath) ? 0 : 1;
      return aStandalone - bStandalone || a.projectName.localeCompare(b.projectName);
    });
  }, [dashboard.projects]);

  const matchesProjectQuery = (p: ProjectSummary, q: string): boolean =>
    p.projectName.toLowerCase().includes(q) ||
    p.projectPath.toLowerCase().includes(q) ||
    (Boolean(p.hostId) && p.hostId!.toLowerCase().includes(q)) ||
    (isRemoteHost(p.hostId) && q.length >= 2 && "ssh".includes(q)) ||
    projectSubtitle(p.projectPath).toLowerCase().includes(q) ||
    p.models.some((m) => m.toLowerCase().includes(q)) ||
    p.topPluginsSkills.some((s) => s.toLowerCase().includes(q)) ||
    p.topSkills.some((s) => s.toLowerCase().includes(q)) ||
    p.topTools.some((t) => t.toLowerCase().includes(q)) ||
    ((p.swarmCount ?? 0) > 0 && q.length >= 2 && "swarm".includes(q));

  const { activeWorkspaceCount, inactiveWorkspaceCount } = useMemo(() => {
    let active = 0;
    let inactive = 0;
    for (const p of workspaceProjects) {
      if (p.lifecycleStatus === "archived" || p.lifecycleStatus === "deleted") {
        inactive += 1;
      } else {
        active += 1;
      }
    }
    return { activeWorkspaceCount: active, inactiveWorkspaceCount: inactive };
  }, [workspaceProjects]);

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    const byLifecycle = workspaceProjects.filter((p) =>
      matchesLifecycleFilter(p.lifecycleStatus, projectLifecycleFilter)
    );
    const list = q
      ? byLifecycle.filter((p) => matchesProjectQuery(p, q))
      : byLifecycle;

    return [...list].sort((a, b) => {
      if (sortBy === "cost") {
        if (quotaMode) {
          const fa = a.tokens.inputTokens + a.tokens.outputTokens;
          const fb = b.tokens.inputTokens + b.tokens.outputTokens;
          return fb - fa || b.lastActivityMs - a.lastActivityMs;
        }
        return (
          (b.tokens.estimatedCostUsd ?? -1) - (a.tokens.estimatedCostUsd ?? -1) ||
          b.time.activeMs - a.time.activeMs
        );
      }
      if (sortBy === "tokens") {
        const ta =
          a.tokens.inputTokens + a.tokens.cacheReadTokens + a.tokens.outputTokens;
        const tb =
          b.tokens.inputTokens + b.tokens.cacheReadTokens + b.tokens.outputTokens;
        return tb - ta;
      }
      if (sortBy === "activeMs") return b.time.activeMs - a.time.activeMs;
      if (sortBy === "chats") return b.chatCount - a.chatCount;
      return b.lastActivityMs - a.lastActivityMs;
    });
  }, [workspaceProjects, query, sortBy, quotaMode, projectLifecycleFilter]);

  const filteredNonProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? nonProjectBuckets.filter((p) => matchesProjectQuery(p, q))
      : nonProjectBuckets;
  }, [nonProjectBuckets, query]);

  const tot = dashboard.totals;
  const displayProjectCount =
    dashboard.projects.length > 0 ? workspaceProjects.length : tot.projectCount;
  const grandTokens =
    tot.tokens.inputTokens + tot.tokens.cacheReadTokens + tot.tokens.outputTokens;
  const windowFreshOutput = tot.tokens.inputTokens + tot.tokens.outputTokens;
  const effectiveTimeRange = fallbackDashboardTimeRange(dashboard);
  const activeRangeLabel = rangeLongLabel(timeRange);
  const periodComparison = dashboard.periodComparison ?? null;
  const deltas = buildKpiDeltas(periodComparison, {
    chatCount: tot.chatCount,
    totalTokens: grandTokens,
    freshOutputTokens: windowFreshOutput,
    hasTokenTelemetry: tot.tokens.hasTokenTelemetry,
    cacheHitRatio: tot.tokens.cacheHitRatio,
    activeMs: tot.time.activeMs,
    estimatedCostUsd: tot.tokens.estimatedCostUsd
  });

  const homeTabs: Array<TabItem<HomeTab>> = [
    { key: "overview", label: "Overview" },
    { key: "projects", label: `Projects (${workspaceProjects.length})` },
    { key: "plugins", label: "Plugins & Models" },
    { key: "chats", label: `Recent Chats (${dashboard.recentChats.length})` }
  ];

  const activeHostFilter = hostFilter ?? dashboard.hostFilter ?? ALL_HOSTS_FILTER;

  const hostHealthById = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const rh of dashboard.remoteHosts ?? []) {
      const unhealthy =
        rh.syncStatus === "unreachable" ||
        rh.syncStatus === "error" ||
        Boolean(rh.lastError);
      if (unhealthy) {
        map.set(rh.hostId, false);
      } else if (rh.syncStatus === "ok") {
        map.set(rh.hostId, true);
      }
    }
    for (const [hostId, st] of Object.entries(dashboard.remoteSyncStatuses ?? {})) {
      if (st.status === "unreachable" || st.status === "error") {
        map.set(hostId, false);
      } else if (!map.has(hostId)) {
        map.set(hostId, true);
      }
    }
    return map;
  }, [dashboard.remoteHosts, dashboard.remoteSyncStatuses]);

  const unhealthyRemoteHosts = useMemo(() => {
    const byId = new Map<
      string,
      {
        hostId: string;
        status: "unreachable" | "error";
        checkedAtMs: number | null;
        message: string | null;
      }
    >();
    for (const ah of dashboard.availableHosts ?? []) {
      if (!isRemoteHost(ah.hostId)) continue;
      if (ah.syncStatus === "unreachable" || ah.syncStatus === "error" || ah.lastError) {
        byId.set(ah.hostId, {
          hostId: ah.hostId,
          status: ah.syncStatus === "unreachable" ? "unreachable" : "error",
          checkedAtMs: ah.lastCheckedAtMs ?? null,
          message: ah.lastError ?? null
        });
      }
    }
    for (const [hostId, st] of Object.entries(dashboard.remoteSyncStatuses ?? {})) {
      if (st.status === "unreachable" || st.status === "error") {
        if (!byId.has(hostId)) {
          byId.set(hostId, {
            hostId,
            status: st.status,
            checkedAtMs: st.checkedAtMs || null,
            message: st.message ?? null
          });
        }
      }
    }
    return Array.from(byId.values())
      .filter(
        (h) => activeHostFilter === ALL_HOSTS_FILTER || h.hostId === activeHostFilter
      )
      .sort((a, b) => a.hostId.localeCompare(b.hostId));
  }, [dashboard.availableHosts, dashboard.remoteSyncStatuses, activeHostFilter]);

  const renderHostDot = (hostId?: string | null) => {
    if (!hostId || !isRemoteHost(hostId)) return null;
    const healthy = hostHealthById.get(hostId);
    if (healthy === undefined) return null;
    return (
      <span
        className={`host-status-dot ${healthy ? "is-ok" : "is-error"}`}
        aria-hidden="true"
      />
    );
  };

  const renderProjectRow = (p: ProjectSummary) => {
    const pTokens =
      p.tokens.inputTokens +
      p.tokens.cacheReadTokens +
      p.tokens.outputTokens;
    const pFreshOutput = p.tokens.inputTokens + p.tokens.outputTokens;
    const pSharePct = formatTokenSharePct(pTokens, grandTokens);

    return (
      <tr
        key={makeProjectKey(p.projectPath, p.hostId)}
        className={`clickable${p.lifecycleStatus === "deleted" ? " chat-row-deleted" : ""}`}
        onClick={() => onSelectProject(p.projectPath, p.hostId)}
      >
        <td>
          <div
            style={{
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 6,
              flexWrap: "wrap"
            }}
          >
            <span className="chat-title-text">{p.projectName}</span>
            {isRemoteHost(p.hostId) && (
              <span className="badge badge-host">
                {renderHostDot(p.hostId)}
                SSH · {p.hostId}
              </span>
            )}
            <RunStatusBadge
              lifecycleStatus={p.lifecycleStatus}
              archivedTitle="All chats in this project are archived"
              deletedTitle={
                p.isPathMissing
                  ? "Project folder deleted from disk — historical telemetry preserved"
                  : "All chats in this project were deleted in Antigravity — historical telemetry preserved"
              }
            />
            {isStandaloneConversationsProject(p.projectPath) && (
              <BadgeInfoTip
                idPrefix={`proj-standalone-${p.hostId ?? "local"}`}
                badgeVariant="info"
                label="Standalone"
                title="Standalone Conversations"
                meaning="Chats started without an attached workspace folder (Hub or scratch sessions)."
                impactLead="Grouped separately"
                impactTone="neutral"
                impact="— individual chats can be reassigned to a project from their chat header."
              />
            )}
          </div>
          <div
            className="cell-sub truncate"
            style={{ maxWidth: 340 }}
            title={projectSubtitle(p.projectPath)}
          >
            {projectSubtitle(p.projectPath)}
          </div>
        </td>
        <td className="text-right tabular">
          <div className="metric-primary">{p.chatCount}</div>
          {(p.subagentCount > 0 || (p.swarmCount ?? 0) > 0) && (
            <div className="cell-sub">
              {p.subagentCount > 0 ? `+${p.subagentCount} sub` : ""}
              {p.subagentCount > 0 && (p.swarmCount ?? 0) > 0 ? " · " : ""}
              {(p.swarmCount ?? 0) > 0
                ? `${p.swarmCount} swarm${p.swarmCount === 1 ? "" : "s"}`
                : ""}
            </div>
          )}
        </td>
        <td className="text-right tabular">
          {p.tokens.hasTokenTelemetry ? (
            <>
              <div className="metric-primary">{fmtK(pTokens)}</div>
              <div className="cell-sub metric-cache">
                {fmtPct(p.tokens.cacheHitRatio)} cache
              </div>
            </>
          ) : (
            <span className="cell-muted">N/A (legacy)</span>
          )}
        </td>
        <td className="text-right tabular">
          <div className="metric-primary">
            {fmtDuration(p.time.activeMs)}
          </div>
        </td>
        {quotaMode ? (
          <td
            className="text-right tabular"
            title={
              p.tokens.hasTokenTelemetry && grandTokens > 0
                ? `${pSharePct} of window tokens (${fmtK(pTokens)} / ${fmtK(grandTokens)}) · ${fmtK(p.tokens.inputTokens)} in + ${fmtK(p.tokens.outputTokens)} out`
                : "No token telemetry in window"
            }
          >
            {p.tokens.hasTokenTelemetry && grandTokens > 0 ? (
              <div className="cost-cell">
                <div className="cost-amount">{pSharePct}</div>
                <div className="cell-sub">
                  {fmtK(pFreshOutput)} fresh+out
                </div>
              </div>
            ) : (
              <span className="cost-unpriced">—</span>
            )}
          </td>
        ) : (
          <td className="text-right tabular">
            <CostCell
              estimatedCostUsd={p.tokens.estimatedCostUsd}
              unpricedModels={p.tokens.unpricedModels}
            />
          </td>
        )}
      </tr>
    );
  };

  return (
    <div>
      <TimeRangeBar
        value={timeRange}
        timeRange={effectiveTimeRange}
        hasActivity={tot.chatCount + tot.subagentCount > 0}
        loading={updatingRange}
        onChange={(next) => onTimeRangeChange?.(next)}
      />

      <HostFilterBar
        value={activeHostFilter}
        hosts={dashboard.availableHosts ?? []}
        loading={updatingRange}
        onChange={(next) => onHostFilterChange?.(next)}
      />

      {unhealthyRemoteHosts.length > 0 && (
        <div
          className={`host-warning-banner${unhealthyRemoteHosts.some((h) => h.status === "error") ? " is-error" : ""}`}
          role="status"
        >
          <span className="host-warning-text">
            <span className="host-status-dot is-error" aria-hidden="true" />
            <span>
              {unhealthyRemoteHosts.every((h) => h.status === "unreachable")
                ? `Remote ${unhealthyRemoteHosts.length === 1 ? "host unreachable" : "hosts unreachable"}: `
                : `Remote sync warning: `}
              <strong>
                {unhealthyRemoteHosts.map((h) => h.hostId).join(", ")}
              </strong>
              {unhealthyRemoteHosts.length === 1 && unhealthyRemoteHosts[0].checkedAtMs
                ? ` (checked ${fmtRelativeAge(unhealthyRemoteHosts[0].checkedAtMs, Date.now())})`
                : ""}
              {" — showing last synced data."}
            </span>
          </span>
          {onOpenRemotes && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onOpenRemotes}
            >
              Remotes
            </button>
          )}
        </div>
      )}

      <div
        className={updatingRange ? "is-range-updating" : undefined}
        aria-busy={updatingRange || undefined}
      >
        <div className="home-stat-strip">
          <div className="home-stat-cell">
            <div className="home-stat-value tabular">
              <span>{fmtK(grandTokens)}</span>
              <DeltaPill
                idPrefix="kpi-delta-tokens"
                text={deltas.tokens.text}
                tone={deltas.tokens.tone}
                title={deltas.tokens.title}
                detail={deltas.tokens.detail}
                impact={deltas.tokens.impact}
                tooltip={deltas.tokens.tooltip}
              />
            </div>
            <div className="home-stat-label">
              <KpiHelpTip helpKey="totalTokens" label="Total Tokens" />
            </div>
            <div className="home-stat-sub">
              {tot.tokens.hasTokenTelemetry &&
              tot.tokens.inputTokens + tot.tokens.cacheReadTokens > 0 ? (
                <>
                  <KpiStatusPill
                    kind="cacheHit"
                    ratio={tot.tokens.cacheHitRatio}
                    pillLabel={`${fmtPct(tot.tokens.cacheHitRatio)} cache hit`}
                    title="Prompt Cache Hit"
                    detail={`${fmtPct(tot.tokens.cacheHitRatio)} of input context (${fmtK(tot.tokens.cacheReadTokens)} cached ÷ ${fmtK(tot.tokens.cacheReadTokens + tot.tokens.inputTokens)} total input; output excluded) was served from prompt cache.`}
                  />
                  <DeltaPill
                    idPrefix="kpi-delta-cache"
                    text={deltas.cacheHit.text}
                    tone={deltas.cacheHit.tone}
                    title={deltas.cacheHit.title}
                    detail={deltas.cacheHit.detail}
                    impact={deltas.cacheHit.impact}
                    tooltip={deltas.cacheHit.tooltip}
                  />
                </>
              ) : (
                renderTokenEmptySubTip(
                  "kpi-home-tokens-empty",
                  tot.chatCount + tot.subagentCount > 0,
                  tot.tokens.hasTokenTelemetry,
                  "No token telemetry"
                )
              )}
            </div>
          </div>

          {quotaMode ? (
            <div className="home-stat-cell">
              <div className="home-stat-value tabular">
                <span>
                  {tot.chatCount + tot.subagentCount === 0
                    ? "—"
                    : tot.tokens.hasTokenTelemetry
                      ? fmtK(windowFreshOutput)
                      : "N/A (legacy)"}
                </span>
                <DeltaPill
                  idPrefix="kpi-delta-fresh"
                  text={deltas.freshOutput.text}
                  tone={deltas.freshOutput.tone}
                  title={deltas.freshOutput.title}
                  detail={deltas.freshOutput.detail}
                  impact={deltas.freshOutput.impact}
                  tooltip={deltas.freshOutput.tooltip}
                />
              </div>
              <div className="home-stat-label">
                <KpiHelpTip
                  helpKey="freshOutput"
                  label={getCostKpiLabel(effectivePlan)}
                />
              </div>
              <div className="home-stat-sub">
                {renderFreshOutputSubTip({
                  idPrefix: "kpi-home-fresh-sub",
                  hasSessions: tot.chatCount + tot.subagentCount > 0,
                  inputTokens: tot.tokens.inputTokens,
                  cacheReadTokens: tot.tokens.cacheReadTokens,
                  outputTokens: tot.tokens.outputTokens,
                  hasTokenTelemetry: tot.tokens.hasTokenTelemetry,
                  activePlanLabel: activePlan.label
                })}
              </div>
            </div>
          ) : (
            <div className="home-stat-cell">
              <div className="home-stat-value tabular">
                <span>
                  {tot.tokens.estimatedCostUsd === null &&
                  tot.tokens.unpricedModels.length === 0
                    ? "—"
                    : fmtUsdCompact(tot.tokens.estimatedCostUsd)}
                </span>
                <DeltaPill
                  idPrefix="kpi-delta-cost"
                  text={deltas.cost.text}
                  tone={deltas.cost.tone}
                  title={deltas.cost.title}
                  detail={deltas.cost.detail}
                  impact={deltas.cost.impact}
                  tooltip={deltas.cost.tooltip}
                />
              </div>
              <div className="home-stat-label">
                <KpiHelpTip
                  helpKey="estCost"
                  label={getCostKpiLabel(effectivePlan)}
                />
              </div>
              <div className="home-stat-sub">
                {renderEstCostSubTip({
                  idPrefix: "kpi-home-cost-sub",
                  estimatedCostUsd: tot.tokens.estimatedCostUsd,
                  cacheSavingsUsd: tot.tokens.cacheSavingsUsd,
                  cacheReadTokens: tot.tokens.cacheReadTokens,
                  inputTokens: tot.tokens.inputTokens,
                  cacheHitRatio: tot.tokens.cacheHitRatio,
                  unpricedModels: tot.tokens.unpricedModels,
                  warningLabel: `${tot.tokens.unpricedModels.length} unpriced model(s)`,
                  onOpenSettings: () => onOpenSettings()
                })}
              </div>
            </div>
          )}

          <div className="home-stat-cell">
            <div className="home-stat-value tabular">
              <span>{fmtDuration(tot.time.activeMs)}</span>
              <DeltaPill
                idPrefix="kpi-delta-active"
                text={deltas.active.text}
                tone={deltas.active.tone}
                title={deltas.active.title}
                detail={deltas.active.detail}
                impact={deltas.active.impact}
                tooltip={deltas.active.tooltip}
              />
            </div>
            <div className="home-stat-label">
              <KpiHelpTip helpKey="activeAgentTime" label="Active Time" />
            </div>
            <div className="home-stat-sub">
              <KpiInfoTip
                idPrefix="kpi-home-active-sub"
                label={`${fmtDuration(tot.time.modelMs)} model · ${fmtDuration(tot.time.toolWallMs)} tools`}
                ariaLabel={`${fmtDuration(tot.time.modelMs)} model reasoning and ${fmtDuration(tot.time.toolWallMs)} tool execution`}
                title="Model vs. Tool Execution Time"
                summary="Splits active agent wall time into model inference and tool/command execution."
                facts={[
                  { label: "Model reasoning", value: fmtDuration(tot.time.modelMs) },
                  { label: "Tool wall time", value: fmtDuration(tot.time.toolWallMs) },
                  { label: "Merged active", value: fmtDuration(tot.time.activeMs) },
                  { label: "User idle (excl.)", value: fmtDuration(tot.time.userIdleMs) }
                ]}
                note="Overlapping parallel tools and concurrent workers are merged into Active Time, so model + tools can exceed the merged total."
              />
            </div>
          </div>

          <ContextHealthCard
            contextHealth={tot.contextHealth}
            hasAnyChats={tot.chatCount + tot.subagentCount > 0}
            periodComparison={periodComparison}
            variant="strip"
          />

          <div className="home-stat-cell">
            <div className="home-stat-value tabular">
              <span>{tot.chatCount}</span>
              <DeltaPill
                idPrefix="kpi-delta-chats"
                text={deltas.chats.text}
                tone={deltas.chats.tone}
                title={deltas.chats.title}
                detail={deltas.chats.detail}
                impact={deltas.chats.impact}
                tooltip={deltas.chats.tooltip}
              />
            </div>
            <div className="home-stat-label">
              <KpiHelpTip helpKey="projects" label="Chats" />
            </div>
            <div className="home-stat-sub">
              <KpiInfoTip
                idPrefix="kpi-home-chats-sub"
                label={`${displayProjectCount} ${
                  displayProjectCount === 1 ? "project" : "projects"
                }${
                  tot.subagentCount > 0 || (tot.swarmCount ?? 0) > 0
                    ? ` · +${tot.subagentCount} sub${
                        (tot.swarmCount ?? 0) > 0
                          ? ` · ${tot.swarmCount} swarm${tot.swarmCount === 1 ? "" : "s"}`
                          : ""
                      }`
                    : ""
                }`}
                ariaLabel={`${displayProjectCount} active ${displayProjectCount === 1 ? "project" : "projects"}, ${tot.chatCount} root chats, ${tot.subagentCount} spawned subagents`}
                title="Projects, Subagents & Swarms"
                summary="Workspaces active in this window alongside child subagent and Swarm worker runs spawned from root chats."
                facts={[
                  { label: "Active projects", value: String(displayProjectCount) },
                  { label: "Root chats", value: String(tot.chatCount) },
                  { label: "Subagents / workers", value: String(tot.subagentCount) },
                  ...((tot.swarmCount ?? 0) > 0
                    ? [{ label: "Swarms", value: String(tot.swarmCount) }]
                    : []),
                  { label: "Tool errors", value: String(tot.errorCount) }
                ]}
                note="Subagents and Swarm workers run in separate context windows so parallel work stays isolated from your main chat."
              />
            </div>
          </div>
        </div>

      <TabStrip
        tabs={homeTabs}
        activeKey={tab}
        ariaLabel="Dashboard sections"
        idPrefix={tabIdPrefix}
        onSelect={setTab}
      />

      <div role="tabpanel" aria-labelledby={`${tabIdPrefix}-${tab}`}>
        {tab === "overview" && (
          <HomeOverview
            dashboard={dashboard}
            billingPlan={effectivePlan}
            timeRange={timeRange}
            rangeLabel={activeRangeLabel}
            onSelectProject={onSelectProject}
            onSelectChat={(id) => onSelectChat(id)}
            onOpenTab={(nextTab) => setTab(nextTab)}
            onSelectTimeRange={onTimeRangeChange}
            onOpenSettings={onOpenSettings}
          />
        )}

        {tab === "projects" && (
          <>
            <div className="panel">
              <div className="panel-header">
                <span id={projectsTitleId} className="panel-title">
                  All Tracked Projects
                </span>
                <div className="panel-controls">
                  <LifecycleFilterBar
                    value={projectLifecycleFilter}
                    onChange={setProjectLifecycleFilter}
                    activeCount={activeWorkspaceCount}
                    inactiveCount={inactiveWorkspaceCount}
                    entityLabel="projects"
                  />
                  <input
                    type="text"
                    className="input-field input-field-sm"
                    placeholder="Filter projects, models, skills..."
                    aria-label="Filter projects"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <select
                    className="input-field input-field-sm"
                    aria-label="Sort projects"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as ProjectSort)}
                  >
                    <option value="lastActivityMs">Sort: Recent</option>
                    <option value="cost">
                      {quotaMode ? "Sort: Fresh + Output" : "Sort: Cost"}
                    </option>
                    <option value="tokens">Sort: Tokens</option>
                    <option value="activeMs">Sort: Active Time</option>
                    <option value="chats">Sort: Chats</option>
                  </select>
                </div>
              </div>

              <div
                className="table-wrap"
                tabIndex={0}
                role="region"
                aria-labelledby={projectsTitleId}
              >
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Project</th>
                      <th scope="col" className="text-right">Chats</th>
                      <th scope="col" className="text-right">Tokens &amp; Cache</th>
                      <th scope="col" className="text-right">Active Time</th>
                      <th
                        scope="col"
                        className="text-right"
                        title={
                          quotaMode
                            ? "Exact share of total tokens in this time window (project tokens ÷ window total tokens)"
                            : undefined
                        }
                      >
                        {quotaMode ? "Window Share" : "Est. Cost"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProjects.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ color: "var(--txt-tertiary)", padding: 14 }}>
                          {workspaceProjects.length === 0 && timeRange !== "all" ? (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                              <span>
                                No workspace projects active in {activeRangeLabel.toLowerCase()}.
                              </span>
                              {onTimeRangeChange && (
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => onTimeRangeChange("all")}
                                >
                                  Show all time
                                </button>
                              )}
                            </span>
                          ) : workspaceProjects.length === 0 ? (
                            "No workspace projects found."
                          ) : projectLifecycleFilter !== "all" ? (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                              <span>
                                No {projectLifecycleFilter} workspace projects match.
                              </span>
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => setProjectLifecycleFilter("all")}
                              >
                                Show all
                              </button>
                            </span>
                          ) : (
                            "No matching projects found."
                          )}
                        </td>
                      </tr>
                    ) : (
                      filteredProjects.map(renderProjectRow)
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {filteredNonProjects.length > 0 && (
              <div className="panel" style={{ marginTop: 14 }}>
                <div className="panel-header">
                  <span id={outsideTitleId} className="panel-title">
                    Outside of Projects
                  </span>
                  <span className="cell-sub tabular">
                    {filteredNonProjects.reduce((sum, b) => sum + b.chatCount, 0)} chats
                  </span>
                </div>

                <div
                  className="table-wrap"
                  tabIndex={0}
                  role="region"
                  aria-labelledby={outsideTitleId}
                >
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Scope</th>
                        <th scope="col" className="text-right">Chats</th>
                        <th scope="col" className="text-right">Tokens &amp; Cache</th>
                        <th scope="col" className="text-right">Active Time</th>
                        <th
                          scope="col"
                          className="text-right"
                          title={
                            quotaMode
                              ? "Exact share of total tokens in this time window (scope tokens ÷ window total tokens)"
                              : undefined
                          }
                        >
                          {quotaMode ? "Window Share" : "Est. Cost"}
                        </th>
                      </tr>
                    </thead>
                    <tbody>{filteredNonProjects.map(renderProjectRow)}</tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {tab === "plugins" && (
          <div>
            {tot.modelBreakdown.length > 0 && (
              <ModelBreakdownPanel
                title="Global Model Mix Across All Projects"
                breakdown={tot.modelBreakdown}
                pricingRules={dashboard.pricingRules}
                billingPlan={effectivePlan}
                modelSignals={dashboard.modelSignals}
                latestGlobalActivityMs={dashboard.latestGlobalActivityMs}
                basis={modelBasis}
                onBasisChange={setModelBasis}
                unpricedModels={tot.tokens.unpricedModels}
                showChatsColumn
                collapsibleTable
                defaultExpanded={false}
                onOpenSettings={onOpenSettings}
              />
            )}

            {dashboard.pluginSkillMetrics.length > 0 && (
              <PluginSkillLeaderboard
                title="Plugins & Skills Impact (All Projects)"
                metrics={dashboard.pluginSkillMetrics}
                billingPlan={effectivePlan}
                showProjectsColumn
                scopeLabel="all tracked projects"
                canSendMessage={canSendMessage}
                canStartConversation={canStartConversation}
                onSelectChat={onSelectChat}
                onTroubleshootPrompt={onTroubleshootPrompt}
                onOpenExternalUrl={onOpenExternalUrl}
                onCopyText={onCopyText}
              />
            )}

            {tot.modelBreakdown.length === 0 &&
              dashboard.pluginSkillMetrics.length === 0 && (
                <div
                  className="panel"
                  style={{
                    padding: 16,
                    color: "var(--txt-tertiary)",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    flexWrap: "wrap"
                  }}
                >
                  <span>
                    {timeRange !== "all"
                      ? `No plugin, skill, or model telemetry recorded in ${activeRangeLabel.toLowerCase()}.`
                      : "No plugin, skill, or model telemetry recorded yet."}
                  </span>
                  {timeRange !== "all" && onTimeRangeChange && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onTimeRangeChange("all")}
                    >
                      Show all time
                    </button>
                  )}
                </div>
              )}
          </div>
        )}

        {tab === "chats" && (
          <div className="panel">
            <div className="panel-header">
              <span className="panel-title">Recent Chats Across All Projects</span>
              <LifecycleFilterBar
                value={chatLifecycleFilter}
                onChange={setChatLifecycleFilter}
                activeCount={activeRecentChatCount}
                inactiveCount={inactiveRecentChatCount}
              />
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Chat</th>
                    <th scope="col" className="text-right">Tokens</th>
                    <th scope="col" className="text-right">Active</th>
                    <th
                      scope="col"
                      className="text-right"
                      title={
                        quotaMode
                          ? "Exact share of total tokens in this time window (chat tokens ÷ window total tokens)"
                          : undefined
                      }
                    >
                      {quotaMode ? "Window Share" : "Est. Cost"}
                    </th>
                    <th scope="col" className="text-right">Last Active</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecentChats.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ color: "var(--txt-tertiary)", padding: 14 }}>
                        {chatLifecycleFilter !== "all" ? (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <span>No {chatLifecycleFilter} chats in this window.</span>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => setChatLifecycleFilter("all")}
                            >
                              Show all
                            </button>
                          </span>
                        ) : timeRange !== "all" ? (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <span>No chats recorded in {activeRangeLabel.toLowerCase()}.</span>
                            {onTimeRangeChange && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => onTimeRangeChange("all")}
                              >
                                Show all time
                              </button>
                            )}
                          </span>
                        ) : (
                          "No chats recorded yet."
                        )}
                      </td>
                    </tr>
                  ) : (
                    filteredRecentChats.slice(0, 20).map((c: ConversationSummary) => {
                      const cTok =
                        c.tokens.inputTokens +
                        c.tokens.cacheReadTokens +
                        c.tokens.outputTokens;
                      const cFreshOutput =
                        c.tokens.inputTokens + c.tokens.outputTokens;
                      const cSharePct = formatTokenSharePct(cTok, grandTokens);
                      return (
                        <tr
                          key={c.conversationId}
                          className={`clickable${c.lifecycleStatus === "deleted" ? " chat-row-deleted" : ""}`}
                          onClick={() => onSelectChat(c.conversationId)}
                        >
                          <td>
                            <div className="chat-title-row">
                              <div
                                className="truncate chat-title-text"
                                style={{ maxWidth: 360, fontWeight: 500 }}
                                title={chatRowTitleTooltip(c)}
                              >
                                {c.swarmRole === "coordinator" ? (
                                  <span
                                    className="badge badge-swarm"
                                    style={{ marginRight: 6 }}
                                  >
                                    Swarm
                                  </span>
                                ) : c.swarmRole === "worker" || c.subagentType === "swarm" ? (
                                  <span
                                    className="badge badge-swarm"
                                    style={{ marginRight: 6 }}
                                  >
                                    Swarm · {c.subagentRole || "worker"}
                                  </span>
                                ) : (
                                  c.parentConversationId && (
                                    <span
                                      className="badge badge-info"
                                      style={{ marginRight: 6 }}
                                    >
                                      Subagent
                                    </span>
                                  )
                                )}
                                {isRemoteHost(c.hostId) && (
                                  <span
                                    className="badge badge-host"
                                    style={{ marginRight: 6 }}
                                  >
                                    {renderHostDot(c.hostId)}
                                    SSH · {c.hostId}
                                  </span>
                                )}
                                {c.title}
                              </div>
                              <RunStatusBadge
                                runStatus={c.runStatus}
                                lifecycleStatus={c.lifecycleStatus}
                              />
                              {onOpenConversation &&
                                !isRemoteHost(c.hostId) &&
                                c.lifecycleStatus !== "deleted" && (
                                <button
                                  type="button"
                                  className="chat-jump-btn"
                                  title="Open conversation in Antigravity"
                                  aria-label={`Open conversation "${c.title}" in Antigravity`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenConversation(c.conversationId);
                                  }}
                                >
                                  <OpenChatIcon />
                                </button>
                              )}
                            </div>
                            <div
                              className="cell-sub"
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 6,
                                flexWrap: "wrap"
                              }}
                            >
                              <span>{c.projectName}</span>
                              <ModelInlinePill
                                models={c.models}
                                breakdown={c.modelBreakdown}
                                pricingRules={dashboard.pricingRules}
                                modelSignals={dashboard.modelSignals}
                                latestGlobalActivityMs={dashboard.latestGlobalActivityMs}
                                maxWidth={170}
                              />
                            </div>
                          </td>
                          <td className="text-right tabular">
                            {c.tokens.hasTokenTelemetry ? fmtK(cTok) : "N/A (legacy)"}
                          </td>
                          <td className="text-right tabular">
                            {fmtDuration(c.time.activeMs)}
                          </td>
                          {quotaMode ? (
                            <td
                              className="text-right tabular"
                              title={
                                c.tokens.hasTokenTelemetry && grandTokens > 0
                                  ? `${cSharePct} of window tokens (${fmtK(cTok)} / ${fmtK(grandTokens)}) · ${fmtK(c.tokens.inputTokens)} in + ${fmtK(c.tokens.outputTokens)} out`
                                  : "No token telemetry in window"
                              }
                            >
                              {c.tokens.hasTokenTelemetry && grandTokens > 0 ? (
                                <div className="cost-cell">
                                  <div className="cost-amount">{cSharePct}</div>
                                  <div className="cell-sub">
                                    {fmtK(cFreshOutput)} fresh+out
                                  </div>
                                </div>
                              ) : (
                                <span className="cost-unpriced">—</span>
                              )}
                            </td>
                          ) : (
                            <td className="text-right tabular">
                              <CostCell
                                estimatedCostUsd={c.tokens.estimatedCostUsd}
                                unpricedModels={c.tokens.unpricedModels}
                              />
                            </td>
                          )}
                          <td
                            className="text-right tabular"
                            style={{ color: "var(--txt-tertiary)" }}
                          >
                            {fmtDateShort(c.endedAtMs)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
  );
};

interface ProjectDetailProps {
  detail: ProjectDetail;
  pricingRules?: ModelPricingRule[];
  billingPlan?: BillingPlanId;
  modelSignals?: Record<string, ModelAvailabilitySignal>;
  latestGlobalActivityMs?: number;
  canSendMessage?: boolean;
  canStartConversation?: boolean;
  timeRange?: TimeRangePreset;
  updatingRange?: boolean;
  onTimeRangeChange?: (preset: TimeRangePreset) => void;
  onSelectChat: (conversationId: string, stepIndex?: number) => void;
  onOpenConversation?: (conversationId: string) => void;
  onOpenFile?: (filePath: string) => void;
  onOpenSettings: () => void;
  onTroubleshootPrompt?: (prompt: string, options?: TroubleshootPromptOptions) => void;
  onOpenExternalUrl?: (url: string) => void;
  onCopyText?: (text: string, notice: string) => void;
}

type ProjectTab = "overview" | "usage" | "chats";
type UsageSubtab = "plugins" | "models" | "tools" | "files";

interface ProjectChatRowProps {
  chat: ConversationSummary;
  pricingRules?: ModelPricingRule[];
  billingPlan?: BillingPlanId;
  scopeTotalTokens?: number;
  modelSignals?: Record<string, ModelAvailabilitySignal>;
  latestGlobalActivityMs?: number;
  isSubagent?: boolean;
  subagentCount?: number;
  isExpanded?: boolean;
  onToggleSubagents?: () => void;
  onSelect: (conversationId: string, stepIndex?: number) => void;
  onOpenConversation?: (conversationId: string) => void;
}

const ProjectChatRow: React.FC<ProjectChatRowProps> = ({
  chat,
  pricingRules = [],
  billingPlan = "payg",
  scopeTotalTokens = 0,
  modelSignals,
  latestGlobalActivityMs = 0,
  isSubagent = false,
  subagentCount = 0,
  isExpanded = false,
  onToggleSubagents,
  onSelect,
  onOpenConversation
}) => {
  const cTok =
    chat.tokens.inputTokens +
    chat.tokens.cacheReadTokens +
    chat.tokens.outputTokens;
  const cFreshOutput = chat.tokens.inputTokens + chat.tokens.outputTokens;
  const quotaMode = isQuotaBillingPlan(billingPlan);
  const cSharePct = formatTokenSharePct(cTok, scopeTotalTokens);
  const topSkillOrPlugin = chat.topPluginsSkills[0] || chat.skillsUsed[0] || "";

  return (
    <tr
      className={`${isSubagent ? "clickable subagent-row" : "clickable"}${chat.lifecycleStatus === "deleted" ? " chat-row-deleted" : ""}`}
      onClick={() => onSelect(chat.conversationId)}
    >
      <td style={isSubagent ? { paddingLeft: 22 } : undefined}>
        <div className="chat-title-row">
          <div
            className="truncate chat-title-text"
            style={{
              maxWidth: 380,
              fontWeight: isSubagent ? 400 : 600
            }}
            title={chatRowTitleTooltip(chat)}
          >
            {!isSubagent && chat.swarmRole === "coordinator" && (
              <span className="badge badge-swarm" style={{ marginRight: 6 }}>
                Swarm
              </span>
            )}
            {isSubagent && (
              <span
                className={
                  chat.swarmRole === "worker" || chat.subagentType === "swarm"
                    ? "badge badge-swarm"
                    : "badge badge-info"
                }
                style={{ marginRight: 6 }}
              >
                {chat.swarmRole === "worker" || chat.subagentType === "swarm"
                  ? `Swarm · ${chat.subagentRole || "worker"}`
                  : chat.subagentRole || "Subagent"}
              </span>
            )}
            {isRemoteHost(chat.hostId) && (
              <span className="badge badge-host" style={{ marginRight: 6 }}>
                SSH · {chat.hostId}
              </span>
            )}
            {chat.title}
          </div>
          <RunStatusBadge
            runStatus={chat.runStatus}
            lifecycleStatus={chat.lifecycleStatus}
          />
          {onOpenConversation &&
            !isRemoteHost(chat.hostId) &&
            chat.lifecycleStatus !== "deleted" && (
            <button
              type="button"
              className="chat-jump-btn"
              title="Open conversation in Antigravity"
              aria-label={`Open conversation "${chat.title}" in Antigravity`}
              onClick={(e) => {
                e.stopPropagation();
                onOpenConversation(chat.conversationId);
              }}
            >
              <OpenChatIcon />
            </button>
          )}
        </div>
        <div
          className="cell-sub"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            flexWrap: "wrap",
            marginTop: 2
          }}
        >
          <span>
            {fmtDateShort(chat.endedAtMs)} · {chat.turnCount} turns
            {topSkillOrPlugin ? ` · ${topSkillOrPlugin}` : ""}
          </span>
          <ModelInlinePill
            models={chat.models}
            breakdown={chat.modelBreakdown}
            pricingRules={pricingRules}
            modelSignals={modelSignals}
            latestGlobalActivityMs={latestGlobalActivityMs}
            maxWidth={190}
          />
          {subagentCount > 0 &&
            (onToggleSubagents ? (
              <button
                type="button"
                className={`subagent-toggle-btn ${chat.swarmRole === "coordinator" ? "is-swarm" : ""}`}
                aria-expanded={isExpanded}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSubagents();
                }}
              >
                <span aria-hidden="true">{isExpanded ? "▾" : "▸"}</span>
                +{subagentCount}{" "}
                {chat.swarmRole === "coordinator"
                  ? `worker${subagentCount === 1 ? "" : "s"}`
                  : "sub"}
              </button>
            ) : (
              <span
                className={
                  chat.swarmRole === "coordinator"
                    ? "badge badge-swarm"
                    : "badge badge-info"
                }
              >
                +{subagentCount}{" "}
                {chat.swarmRole === "coordinator"
                  ? `worker${subagentCount === 1 ? "" : "s"}`
                  : "sub"}
              </span>
            ))}
        </div>
      </td>
      <td className="text-right tabular">
        {chat.tokens.hasTokenTelemetry ? (
          <>
            <div className="metric-primary">{fmtK(cTok)}</div>
            <div className="cell-sub metric-cache">
              {fmtPct(chat.tokens.cacheHitRatio)} cache
            </div>
          </>
        ) : (
          <span className="cell-muted">N/A (legacy)</span>
        )}
      </td>
      <td className="text-right tabular">
        <div className="metric-primary">{fmtDuration(chat.time.activeMs)}</div>
      </td>
      {quotaMode ? (
        <td
          className="text-right tabular"
          title={
            chat.tokens.hasTokenTelemetry && scopeTotalTokens > 0
              ? `${cSharePct} of project tokens (${fmtK(cTok)} / ${fmtK(scopeTotalTokens)}) · ${fmtK(chat.tokens.inputTokens)} in + ${fmtK(chat.tokens.outputTokens)} out`
              : "No token telemetry in window"
          }
        >
          {chat.tokens.hasTokenTelemetry && scopeTotalTokens > 0 ? (
            <div className="cost-cell">
              <div className="cost-amount">{cSharePct}</div>
              <div className="cell-sub">{fmtK(cFreshOutput)} fresh+out</div>
            </div>
          ) : (
            <span className="cost-unpriced">—</span>
          )}
        </td>
      ) : (
        <td className="text-right tabular">
          <CostCell
            estimatedCostUsd={chat.tokens.estimatedCostUsd}
            unpricedModels={chat.tokens.unpricedModels}
          />
        </td>
      )}
    </tr>
  );
};

interface ProjectChatsTableProps {
  groups: GroupedProjectChat[];
  pricingRules?: ModelPricingRule[];
  billingPlan?: BillingPlanId;
  scopeTotalTokens?: number;
  modelSignals?: Record<string, ModelAvailabilitySignal>;
  latestGlobalActivityMs?: number;
  expandedChatIds: Set<string>;
  onToggleGroup: (rootId: string) => void;
  onSelectChat: (conversationId: string, stepIndex?: number) => void;
  onOpenConversation?: (conversationId: string) => void;
}

const ProjectChatsTable: React.FC<ProjectChatsTableProps> = ({
  groups,
  pricingRules = [],
  billingPlan = "payg",
  scopeTotalTokens = 0,
  modelSignals,
  latestGlobalActivityMs = 0,
  expandedChatIds,
  onToggleGroup,
  onSelectChat,
  onOpenConversation
}) => {
  const quotaMode = isQuotaBillingPlan(billingPlan);
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Chat</th>
            <th scope="col" className="text-right">Tokens &amp; Cache</th>
            <th scope="col" className="text-right">Active Time</th>
            <th
              scope="col"
              className="text-right"
              title={
                quotaMode
                  ? "Exact share of this project's tokens in this window (chat tokens ÷ project total tokens)"
                  : undefined
              }
            >
              {quotaMode ? "Project Share" : "Est. Cost"}
            </th>
          </tr>
        </thead>
        <tbody>
          {groups.length === 0 ? (
            <tr>
              <td
                colSpan={4}
                style={{ color: "var(--txt-tertiary)", padding: 14 }}
              >
                No chats recorded for this project.
              </td>
            </tr>
          ) : (
            groups.map((g) => {
              const isExpanded = expandedChatIds.has(g.root.conversationId);
              return (
                <React.Fragment key={g.root.conversationId}>
                  <ProjectChatRow
                    chat={g.root}
                    pricingRules={pricingRules}
                    billingPlan={billingPlan}
                    scopeTotalTokens={scopeTotalTokens}
                    modelSignals={modelSignals}
                    latestGlobalActivityMs={latestGlobalActivityMs}
                    subagentCount={g.subagents.length}
                    isExpanded={isExpanded}
                    onToggleSubagents={
                      g.subagents.length > 0
                        ? () => onToggleGroup(g.root.conversationId)
                        : undefined
                    }
                    onSelect={onSelectChat}
                    onOpenConversation={onOpenConversation}
                  />
                  {isExpanded &&
                    g.subagents.map((sub) => (
                      <ProjectChatRow
                        key={sub.conversationId}
                        chat={sub}
                        pricingRules={pricingRules}
                        billingPlan={billingPlan}
                        scopeTotalTokens={scopeTotalTokens}
                        modelSignals={modelSignals}
                        latestGlobalActivityMs={latestGlobalActivityMs}
                        isSubagent
                        onSelect={onSelectChat}
                        onOpenConversation={onOpenConversation}
                      />
                    ))}
                </React.Fragment>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
};

export const ProjectDetailView: React.FC<ProjectDetailProps> = ({
  detail,
  pricingRules = [],
  billingPlan = "payg",
  modelSignals,
  latestGlobalActivityMs = 0,
  canSendMessage = false,
  canStartConversation = false,
  timeRange = "all",
  updatingRange = false,
  onTimeRangeChange,
  onSelectChat,
  onOpenConversation,
  onOpenFile,
  onOpenSettings,
  onTroubleshootPrompt,
  onOpenExternalUrl,
  onCopyText
}) => {
  const [tab, setTab] = useState<ProjectTab>("overview");
  const [usageSubtab, setUsageSubtab] = useState<UsageSubtab>("plugins");
  const [expandedChatIds, setExpandedChatIds] = useState<Set<string>>(
    () => new Set()
  );
  const [chatLifecycleFilter, setChatLifecycleFilter] =
    useState<ChatLifecycleFilter>("all");
  const rawTabId = useId();
  const tabIdPrefix = `proj-tab-${rawTabId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const s = detail.summary;
  const isRemoteProject = isRemoteHost(s.hostId);
  const totalTokens =
    s.tokens.inputTokens + s.tokens.cacheReadTokens + s.tokens.outputTokens;
  const projectFreshOutput = s.tokens.inputTokens + s.tokens.outputTokens;
  const totalToolCalls = useMemo(
    () => detail.chats.reduce((sum, c) => sum + c.toolCallCount, 0),
    [detail.chats]
  );
  const totalSessions = Math.max(1, s.chatCount + s.subagentCount);
  const quotaMode = isQuotaBillingPlan(billingPlan);
  const activePlan = getBillingPlanOption(billingPlan);
  const effectiveTimeRange = fallbackProjectTimeRange(detail);
  const activeRangeLabel = rangeLongLabel(timeRange);
  const periodComparison = detail.periodComparison ?? null;
  const deltas = buildKpiDeltas(periodComparison, {
    chatCount: s.chatCount,
    totalTokens,
    freshOutputTokens: projectFreshOutput,
    hasTokenTelemetry: s.tokens.hasTokenTelemetry,
    cacheHitRatio: s.tokens.cacheHitRatio,
    activeMs: s.time.activeMs,
    estimatedCostUsd: s.tokens.estimatedCostUsd
  });

  const groupedChats = useMemo(
    () => groupProjectChats(detail.chats),
    [detail.chats]
  );

  const { activeRootCount, inactiveRootCount, filteredGroupedChats } = useMemo(() => {
    let active = 0;
    let inactive = 0;
    for (const g of groupedChats) {
      if (
        g.root.lifecycleStatus === "archived" ||
        g.root.lifecycleStatus === "deleted"
      ) {
        inactive += 1;
      } else {
        active += 1;
      }
    }
    return {
      activeRootCount: active,
      inactiveRootCount: inactive,
      filteredGroupedChats: groupedChats.filter((g) =>
        matchesLifecycleFilter(g.root.lifecycleStatus, chatLifecycleFilter)
      )
    };
  }, [groupedChats, chatLifecycleFilter]);

  const expandableIds = useMemo(
    () =>
      filteredGroupedChats
        .filter((g) => g.subagents.length > 0)
        .map((g) => g.root.conversationId),
    [filteredGroupedChats]
  );
  const allSubagentsExpanded =
    expandableIds.length > 0 &&
    expandableIds.every((id) => expandedChatIds.has(id));

  const toggleChatGroup = (rootId: string) => {
    setExpandedChatIds((prev) => {
      const next = new Set(prev);
      if (next.has(rootId)) next.delete(rootId);
      else next.add(rootId);
      return next;
    });
  };

  const toggleAllSubagents = () => {
    if (allSubagentsExpanded) {
      setExpandedChatIds(new Set());
    } else {
      setExpandedChatIds(new Set(expandableIds));
    }
  };

  const projectTabs: Array<TabItem<ProjectTab>> = [
    { key: "overview", label: "Overview" },
    { key: "usage", label: "Usage" },
    { key: "chats", label: `Chats (${detail.chats.length})` }
  ];

  return (
    <div>
      <div style={{ marginTop: 10 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap"
          }}
        >
          <h2 style={{ margin: 0, fontSize: 16 }}>{s.projectName}</h2>
          {isRemoteProject && (
            <span className="badge badge-host">SSH · {s.hostId}</span>
          )}
          <RunStatusBadge
            lifecycleStatus={s.lifecycleStatus}
            archivedTitle="All chats in this project are archived"
            deletedTitle={
              s.isPathMissing
                ? "Project folder deleted from disk — historical telemetry preserved"
                : "All chats in this project were deleted in Antigravity — historical telemetry preserved"
            }
          />
          {isStandaloneConversationsProject(s.projectPath) && (
            <BadgeInfoTip
              idPrefix="proj-detail-standalone"
              badgeVariant="info"
              label="Standalone"
              title="Standalone Conversations"
              meaning="Chats started without an attached workspace folder (Hub or scratch sessions)."
              impactLead="Grouped separately"
              impactTone="neutral"
              impact="— individual chats can be reassigned to a project from their chat header."
            />
          )}
        </div>
        <div style={{ fontSize: 12, color: "var(--txt-tertiary)" }}>
          {projectSubtitle(s.projectPath)}
        </div>
        {(s.isPathMissing || s.lifecycleStatus === "deleted") && (
          <div className="panel db-only-notice" style={{ marginTop: 10 }}>
            {s.isPathMissing
              ? "Project folder no longer exists on disk. Recorded telemetry is preserved here as read-only history."
              : "All conversations in this project were deleted in Antigravity. Recorded telemetry is preserved here as read-only history."}
          </div>
        )}
      </div>

      <TimeRangeBar
        value={timeRange}
        timeRange={effectiveTimeRange}
        hasActivity={detail.chats.length > 0}
        loading={updatingRange}
        onChange={(next) => onTimeRangeChange?.(next)}
      />

      <div
        className={updatingRange ? "is-range-updating" : undefined}
        aria-busy={updatingRange || undefined}
      >
        <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">
            <KpiHelpTip helpKey="chatsSubagents" label="Chats" />
          </div>
          <div className="kpi-value">
            <span>{s.chatCount}</span>
            <KpiInfoTip
              variant="unit"
              idPrefix="kpi-proj-sub-unit"
              label={`(+${s.subagentCount} sub)`}
              ariaLabel={`${s.subagentCount} spawned subagent or Swarm worker sessions`}
              title="Spawned Subagents & Workers"
              summary="Child sessions launched by root chats in this project via invoke_subagent or Swarm."
              facts={[
                { label: "Root chats", value: String(s.chatCount) },
                { label: "Subagents / workers", value: String(s.subagentCount) },
                ...((s.swarmCount ?? 0) > 0
                  ? [{ label: "Swarms", value: String(s.swarmCount) }]
                  : [])
              ]}
              note="Subagents isolate exploratory searches and parallel edits in separate context windows."
            />
            <DeltaPill
              idPrefix="kpi-proj-delta-chats"
              text={deltas.chats.text}
              tone={deltas.chats.tone}
              title={deltas.chats.title}
              detail={deltas.chats.detail}
              impact={deltas.chats.impact}
              tooltip={deltas.chats.tooltip}
            />
          </div>
          <div className="kpi-sub">
            {detail.chats.length > 0 && (s.errorCount > 0 || totalToolCalls > 0) ? (
              <>
                <KpiToolErrorPill
                  errorCount={s.errorCount}
                  totalToolCalls={totalToolCalls}
                  sessionCount={totalSessions}
                  chatCount={s.chatCount}
                  subagentCount={s.subagentCount}
                  swarmCount={s.swarmCount}
                />
                {(s.swarmCount ?? 0) > 0 && (
                  <KpiInfoTip
                    idPrefix="kpi-proj-swarms-sub"
                    label={`${s.swarmCount} swarm${s.swarmCount === 1 ? "" : "s"}`}
                    ariaLabel={`${s.swarmCount} Swarm coordinator run${s.swarmCount === 1 ? "" : "s"}`}
                    title="Swarm Coordinator Runs"
                    summary="Root conversations in this project that coordinated multi-worker Swarm sessions."
                    facts={[
                      { label: "Swarms", value: String(s.swarmCount) },
                      { label: "Root chats", value: String(s.chatCount) },
                      { label: "Subagents / workers", value: String(s.subagentCount) }
                    ]}
                  />
                )}
              </>
            ) : (
              <KpiInfoTip
                idPrefix="kpi-proj-chats-sub"
                label={`${
                  (s.swarmCount ?? 0) > 0
                    ? `${s.swarmCount} swarm${s.swarmCount === 1 ? "" : "s"} · `
                    : ""
                }${
                  s.errorCount > 0
                    ? `${s.errorCount} tool error${s.errorCount === 1 ? "" : "s"}`
                    : "No tool errors"
                }`}
                ariaLabel={`${s.errorCount} tool errors recorded across ${s.chatCount} root chats`}
                title="Swarms & Tool Errors"
                summary="Counts Swarm coordinator runs and failed tool, CLI, MCP, or skill-file calls across this project."
                facts={[
                  { label: "Root chats", value: String(s.chatCount) },
                  { label: "Subagents / workers", value: String(s.subagentCount) },
                  ...((s.swarmCount ?? 0) > 0
                    ? [{ label: "Swarms", value: String(s.swarmCount) }]
                    : []),
                  { label: "Tool errors", value: String(s.errorCount) }
                ]}
                note={
                  detail.chats.length === 0
                    ? "No tracked sessions fell inside the selected time range."
                    : "No failed tool or skill-file calls were recorded in this range."
                }
              />
            )}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <KpiHelpTip helpKey="totalTokens" label="Total Tokens" />
          </div>
          <div className="kpi-value">
            <span>
              {detail.chats.length === 0
                ? "—"
                : s.tokens.hasTokenTelemetry
                  ? fmtK(totalTokens)
                  : "N/A (legacy)"}
            </span>
            <DeltaPill
              idPrefix="kpi-proj-delta-tokens"
              text={deltas.tokens.text}
              tone={deltas.tokens.tone}
              title={deltas.tokens.title}
              detail={deltas.tokens.detail}
              impact={deltas.tokens.impact}
              tooltip={deltas.tokens.tooltip}
            />
          </div>
          <div className="kpi-sub">
            {s.tokens.hasTokenTelemetry &&
            s.tokens.inputTokens + s.tokens.cacheReadTokens > 0 ? (
              <>
                <KpiStatusPill
                  kind="cacheHit"
                  ratio={s.tokens.cacheHitRatio}
                  pillLabel={`${fmtPct(s.tokens.cacheHitRatio)} cache hit`}
                  title="Prompt Cache Hit"
                  detail={`${fmtPct(s.tokens.cacheHitRatio)} of input context (${fmtK(s.tokens.cacheReadTokens)} cached ÷ ${fmtK(s.tokens.cacheReadTokens + s.tokens.inputTokens)} total input; output excluded) was served from prompt cache.`}
                />
                <DeltaPill
                  idPrefix="kpi-proj-delta-cache"
                  text={deltas.cacheHit.text}
                  tone={deltas.cacheHit.tone}
                  title={deltas.cacheHit.title}
                  detail={deltas.cacheHit.detail}
                  impact={deltas.cacheHit.impact}
                  tooltip={deltas.cacheHit.tooltip}
                />
              </>
            ) : (
              renderTokenEmptySubTip(
                "kpi-proj-tokens-empty",
                detail.chats.length > 0,
                s.tokens.hasTokenTelemetry,
                "Legacy transcripts without token counters"
              )
            )}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <KpiHelpTip helpKey="activeAgentTime" label="Active Time" />
          </div>
          <div className="kpi-value">
            <span>{fmtDuration(s.time.activeMs)}</span>
            <DeltaPill
              idPrefix="kpi-proj-delta-active"
              text={deltas.active.text}
              tone={deltas.active.tone}
              title={deltas.active.title}
              detail={deltas.active.detail}
              impact={deltas.active.impact}
              tooltip={deltas.active.tooltip}
            />
          </div>
          <div className="kpi-sub">
            <KpiInfoTip
              idPrefix="kpi-proj-active-sub"
              label={`${fmtDuration(s.time.userIdleMs)} idle excluded`}
              ariaLabel={`${fmtDuration(s.time.userIdleMs)} user idle time excluded from active time`}
              title="Excluded Idle & Breakdown"
              summary="Time spent waiting between prompts or on approval prompts is excluded so Active Time reflects real agent work."
              facts={[
                { label: "Active wall time", value: fmtDuration(s.time.activeMs) },
                { label: "Model reasoning", value: fmtDuration(s.time.modelMs) },
                { label: "Tool wall time", value: fmtDuration(s.time.toolWallMs) },
                { label: "User idle (excl.)", value: fmtDuration(s.time.userIdleMs) }
              ]}
              note="Idle gaps longer than ~4–5 minutes can expire the prompt cache TTL before your next turn."
            />
          </div>
        </div>
        <ContextHealthCard
          contextHealth={s.contextHealth}
          hasAnyChats={detail.chats.length > 0}
          periodComparison={periodComparison}
        />
        {quotaMode ? (
          <div className="kpi-card">
            <div className="kpi-label">
              <KpiHelpTip
                helpKey="freshOutput"
                label={getCostKpiLabel(billingPlan)}
              />
            </div>
            <div className="kpi-value">
              <span>
                {detail.chats.length === 0
                  ? "—"
                  : s.tokens.hasTokenTelemetry
                    ? fmtK(projectFreshOutput)
                    : "N/A (legacy)"}
              </span>
              <DeltaPill
                idPrefix="kpi-proj-delta-fresh"
                text={deltas.freshOutput.text}
                tone={deltas.freshOutput.tone}
                title={deltas.freshOutput.title}
                detail={deltas.freshOutput.detail}
                impact={deltas.freshOutput.impact}
                tooltip={deltas.freshOutput.tooltip}
              />
            </div>
            <div className="kpi-sub">
              {renderFreshOutputSubTip({
                idPrefix: "kpi-proj-fresh-sub",
                hasSessions: detail.chats.length > 0,
                inputTokens: s.tokens.inputTokens,
                cacheReadTokens: s.tokens.cacheReadTokens,
                outputTokens: s.tokens.outputTokens,
                hasTokenTelemetry: s.tokens.hasTokenTelemetry,
                activePlanLabel: activePlan.label
              })}
            </div>
          </div>
        ) : (
          <div className="kpi-card">
            <div className="kpi-label">
              <KpiHelpTip
                helpKey="estCost"
                label={getCostKpiLabel(billingPlan)}
              />
            </div>
            <div className="kpi-value">
              <span>
                {s.tokens.estimatedCostUsd === null &&
                s.tokens.unpricedModels.length === 0
                  ? "—"
                  : fmtUsdCompact(s.tokens.estimatedCostUsd)}
              </span>
              <DeltaPill
                idPrefix="kpi-proj-delta-cost"
                text={deltas.cost.text}
                tone={deltas.cost.tone}
                title={deltas.cost.title}
                detail={deltas.cost.detail}
                impact={deltas.cost.impact}
                tooltip={deltas.cost.tooltip}
              />
            </div>
            <div className="kpi-sub">
              {renderEstCostSubTip({
                idPrefix: "kpi-proj-cost-sub",
                estimatedCostUsd: s.tokens.estimatedCostUsd,
                cacheSavingsUsd: s.tokens.cacheSavingsUsd,
                cacheReadTokens: s.tokens.cacheReadTokens,
                inputTokens: s.tokens.inputTokens,
                cacheHitRatio: s.tokens.cacheHitRatio,
                unpricedModels: s.tokens.unpricedModels,
                warningLabel: "Set pricing",
                onOpenSettings
              })}
            </div>
          </div>
        )}
      </div>

      {detail.chats.length === 0 && timeRange !== "all" && (
        <div className="panel range-empty-notice">
          <span>
            No activity in <strong>{s.projectName}</strong> for {activeRangeLabel.toLowerCase()}.
          </span>
          {onTimeRangeChange && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onTimeRangeChange("all")}
            >
              Show all time
            </button>
          )}
        </div>
      )}

      <TabStrip
        tabs={projectTabs}
        activeKey={tab}
        ariaLabel="Project sections"
        idPrefix={tabIdPrefix}
        onSelect={setTab}
      />

      <div role="tabpanel" aria-labelledby={`${tabIdPrefix}-${tab}`}>
        {tab === "overview" && (
          <div>
            {s.modelBreakdown.length > 0 && (
              <div className="panel">
                <div className="panel-header">
                  <span className="panel-title">Model Mix</span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setUsageSubtab("models");
                      setTab("usage");
                    }}
                  >
                    View breakdown →
                  </button>
                </div>
                <div style={{ padding: "8px 12px" }}>
                  <ModelMixBar
                    breakdown={s.modelBreakdown}
                    pricingRules={pricingRules}
                    modelSignals={modelSignals}
                    latestGlobalActivityMs={latestGlobalActivityMs}
                    maxLabels={4}
                    compact
                  />
                </div>
              </div>
            )}

            <div className="panel">
              <div className="panel-header">
                <div>
                  <span className="panel-title">Recent Chats</span>
                  {groupedChats.length > 0 && (
                    <span
                      style={{
                        marginLeft: 8,
                        fontSize: 12,
                        color: "var(--txt-tertiary)"
                      }}
                    >
                      {groupedChats.length} root · {s.subagentCount} subagents
                    </span>
                  )}
                </div>
                {detail.chats.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setTab("chats")}
                  >
                    View all ({detail.chats.length}) →
                  </button>
                )}
              </div>
              <ProjectChatsTable
                groups={groupedChats.slice(0, 5)}
                pricingRules={pricingRules}
                billingPlan={billingPlan}
                scopeTotalTokens={totalTokens}
                modelSignals={modelSignals}
                latestGlobalActivityMs={latestGlobalActivityMs}
                expandedChatIds={expandedChatIds}
                onToggleGroup={toggleChatGroup}
                onSelectChat={onSelectChat}
                onOpenConversation={onOpenConversation}
              />
            </div>

            {detail.pluginSkillMetrics.length > 0 && (
              <PluginSkillLeaderboard
                title="Top Plugins & Skills"
                metrics={detail.pluginSkillMetrics}
                billingPlan={billingPlan}
                defaultLimit={5}
                scopeLabel={projectScopeLabel(s.projectPath, s.projectName)}
                projectPath={s.projectPath}
                canSendMessage={canSendMessage}
                canStartConversation={canStartConversation}
                onSelectChat={onSelectChat}
                onTroubleshootPrompt={onTroubleshootPrompt}
                onOpenExternalUrl={onOpenExternalUrl}
                onCopyText={onCopyText}
                onViewAll={() => {
                  setUsageSubtab("plugins");
                  setTab("usage");
                }}
                viewAllLabel={`View all (${detail.pluginSkillMetrics.length}) →`}
              />
            )}
          </div>
        )}

        {tab === "usage" && (
          <div>
            <div className="subtab-bar" role="group" aria-label="Usage breakdown views">
              <button
                type="button"
                className={`basis-btn ${usageSubtab === "plugins" ? "active" : ""}`}
                onClick={() => setUsageSubtab("plugins")}
              >
                Plugins &amp; Skills ({detail.pluginSkillMetrics.length})
              </button>
              <button
                type="button"
                className={`basis-btn ${usageSubtab === "models" ? "active" : ""}`}
                onClick={() => setUsageSubtab("models")}
              >
                Models ({s.modelBreakdown.length})
              </button>
              <button
                type="button"
                className={`basis-btn ${usageSubtab === "tools" ? "active" : ""}`}
                onClick={() => setUsageSubtab("tools")}
              >
                Tools ({detail.skillToolMetrics.length})
              </button>
              <button
                type="button"
                className={`basis-btn ${usageSubtab === "files" ? "active" : ""}`}
                onClick={() => setUsageSubtab("files")}
              >
                Files ({detail.filesTouched.length})
              </button>
            </div>

            {usageSubtab === "plugins" && (
              <PluginSkillLeaderboard
                title="Plugins & Skills Impact"
                metrics={detail.pluginSkillMetrics}
                billingPlan={billingPlan}
                scopeLabel={projectScopeLabel(s.projectPath, s.projectName)}
                projectPath={s.projectPath}
                canSendMessage={canSendMessage}
                canStartConversation={canStartConversation}
                onSelectChat={onSelectChat}
                onTroubleshootPrompt={onTroubleshootPrompt}
                onOpenExternalUrl={onOpenExternalUrl}
                onCopyText={onCopyText}
              />
            )}

            {usageSubtab === "models" && (
              <ModelBreakdownPanel
                title="Project Model Breakdown"
                breakdown={s.modelBreakdown}
                pricingRules={pricingRules}
                billingPlan={billingPlan}
                modelSignals={modelSignals}
                latestGlobalActivityMs={latestGlobalActivityMs}
                unpricedModels={s.tokens.unpricedModels}
                showChatsColumn
                onOpenSettings={onOpenSettings}
              />
            )}

            {usageSubtab === "tools" && (
              <SkillToolMatrix
                metrics={detail.skillToolMetrics}
                billingPlan={billingPlan}
                scopeLabel={projectScopeLabel(s.projectPath, s.projectName)}
                projectPath={s.projectPath}
                canSendMessage={canSendMessage}
                canStartConversation={canStartConversation}
                onSelectChat={onSelectChat}
                onTroubleshootPrompt={onTroubleshootPrompt}
                onOpenExternalUrl={onOpenExternalUrl}
                onCopyText={onCopyText}
              />
            )}

            {usageSubtab === "files" && (() => {
              const canOpenLocalFiles = Boolean(
                onOpenFile && !isRemoteProject && !s.isPathMissing
              );
              return (
              <div className="panel">
                <div className="panel-caption">
                  Files touched in this project (<code>r</code> read · <code>e</code> edit · <code>c</code> create) — Context Carry is total tokens added and re-read in later steps.{canOpenLocalFiles ? " Click a path to open it." : s.isPathMissing ? " Project folder no longer exists on disk — file links are disabled." : ""}
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">File</th>
                        <th
                          scope="col"
                          className="text-right"
                          title="Counts of reads (r), edits (e), and creates (c)"
                        >
                          Touches
                        </th>
                        <th
                          scope="col"
                          className="text-right"
                          title="Total raw bytes returned when reading this file"
                        >
                          Read Size
                        </th>
                        <th
                          scope="col"
                          className="text-right"
                          title="Direct tokens from reading this file plus compounded cache re-reads across subsequent steps"
                        >
                          Context Carry
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.filesTouched.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            style={{ color: "var(--txt-tertiary)", padding: 14 }}
                          >
                            No file tool calls recorded for this project.
                          </td>
                        </tr>
                      ) : (
                        detail.filesTouched.map((f) => (
                          <tr key={f.path}>
                            <td>
                              {canOpenLocalFiles && onOpenFile ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenFile(f.path)}
                                  style={{
                                    background: "transparent",
                                    border: "none",
                                    padding: 0,
                                    cursor: "pointer",
                                    color: "var(--txt-info)",
                                    textAlign: "left",
                                    fontFamily: "monospace"
                                  }}
                                >
                                  {f.path}
                                </button>
                              ) : (
                                <span
                                  style={{ fontFamily: "monospace" }}
                                  title={
                                    s.isPathMissing
                                      ? "Project folder no longer exists on disk"
                                      : isRemoteProject
                                        ? "Remote host path — cannot open in local file viewer"
                                        : undefined
                                  }
                                >
                                  {f.path}
                                </span>
                              )}
                            </td>
                            <td className="text-right tabular">
                              {[
                                f.reads > 0 ? `${f.reads}r` : "",
                                f.edits > 0 ? `${f.edits}e` : "",
                                f.creates > 0 ? `${f.creates}c` : ""
                              ]
                                .filter(Boolean)
                                .join(" · ") || "—"}
                            </td>
                            <td className="text-right tabular">
                              {fmtBytes(f.totalBytesRead)}
                            </td>
                            <td className="text-right tabular">
                              +{fmtK(f.directTokens + f.compoundedCacheTokens)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
              );
            })()}
          </div>
        )}

        {tab === "chats" && (
          <div className="panel">
            <div className="panel-header">
              <div>
                <span className="panel-title">Chats &amp; Subagents</span>
                <span
                  style={{
                    marginLeft: 8,
                    fontSize: 12,
                    color: "var(--txt-tertiary)"
                  }}
                >
                  {chatLifecycleFilter === "all"
                    ? `${groupedChats.length} root · ${s.subagentCount} subagents`
                    : `Showing ${filteredGroupedChats.length} of ${groupedChats.length} root`}
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <LifecycleFilterBar
                  value={chatLifecycleFilter}
                  onChange={setChatLifecycleFilter}
                  activeCount={activeRootCount}
                  inactiveCount={inactiveRootCount}
                />
                {s.subagentCount > 0 && expandableIds.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={toggleAllSubagents}
                  >
                    {allSubagentsExpanded
                      ? "Collapse all subagents"
                      : `Expand all subagents (${s.subagentCount})`}
                  </button>
                )}
              </div>
            </div>
            <ProjectChatsTable
              groups={filteredGroupedChats}
              pricingRules={pricingRules}
              billingPlan={billingPlan}
              scopeTotalTokens={totalTokens}
              modelSignals={modelSignals}
              latestGlobalActivityMs={latestGlobalActivityMs}
              expandedChatIds={expandedChatIds}
              onToggleGroup={toggleChatGroup}
              onSelectChat={onSelectChat}
              onOpenConversation={onOpenConversation}
            />
          </div>
        )}
      </div>
      </div>
    </div>
  );
};
