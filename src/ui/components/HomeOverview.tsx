import React, { useMemo, useState } from "react";
import {
  ALL_HOSTS_FILTER,
  formatHostLabel,
  isRemoteHost,
  LOCAL_HOST_ID,
  makeProjectKey
} from "../../shared/hosts";
import {
  formatTokenSharePct,
  getModelAvailability,
  isQuotaBillingPlan,
  isUnpriceablePlaceholderModel
} from "../../shared/pricing";
import {
  isStandaloneConversationsProject,
  isVirtualProjectPath,
  projectSubtitle
} from "../../shared/projects";
import type {
  BillingPlanId,
  ConversationSummary,
  DashboardData,
  ModelUsageMetric,
  PluginSkillMetric,
  ProjectSummary,
  TimeRangePreset
} from "../../shared/types";
import {
  classifyPctStatus,
  fmtDuration,
  fmtK,
  fmtPct,
  fmtUsdCompact,
  formatPluginOriginScope
} from "../format";
import { buildModelColorMap } from "../modelColors";
import { CostCell } from "./CostCell";
import { KpiInfoTip } from "./KpiInfoTip";
import { KpiStatusPill } from "./KpiStatusPill";
import {
  LifecycleFilterBar,
  matchesLifecycleFilter,
  RunStatusBadge,
  type ChatLifecycleFilter
} from "./RunStatusBadge";
import { TokenActivityRibbon } from "./TokenActivityRibbon";

export type OverviewListMode = "projects" | "chats" | "outside";

export function resolveOverviewListMode(args: {
  manualSelection: { range: TimeRangePreset; mode: OverviewListMode } | null;
  timeRange: TimeRangePreset;
  initialListMode?: OverviewListMode;
  realProjectCount: number;
  recentChatCount: number;
  outsideBucketCount: number;
}): OverviewListMode {
  const {
    manualSelection,
    timeRange,
    initialListMode,
    realProjectCount,
    recentChatCount,
    outsideBucketCount
  } = args;

  if (manualSelection && manualSelection.range === timeRange) {
    if (manualSelection.mode === "outside" && outsideBucketCount === 0) {
      return realProjectCount > 0 || recentChatCount === 0 ? "projects" : "chats";
    }
    return manualSelection.mode;
  }

  if (initialListMode === "outside" && outsideBucketCount > 0) {
    return "outside";
  }
  if (initialListMode === "chats" || initialListMode === "projects") {
    return initialListMode;
  }
  if (realProjectCount > 0) return "projects";
  if (recentChatCount > 0) return "chats";
  if (outsideBucketCount > 0) return "outside";
  return "projects";
}

export interface HomeOverviewProps {
  dashboard: DashboardData;
  billingPlan: BillingPlanId;
  timeRange: TimeRangePreset;
  rangeLabel: string;
  onSelectProject: (projectPath: string, hostId?: string) => void;
  onSelectChat: (conversationId: string) => void;
  onOpenTab: (tab: "projects" | "plugins" | "chats") => void;
  onSelectTimeRange?: (preset: TimeRangePreset) => void;
  onOpenSettings: (focusModel?: string) => void;
  initialListMode?: OverviewListMode;
}

type RingTone = "success" | "warning" | "danger" | "neutral";

function projectHealthRing(p: ProjectSummary): { tone: RingTone; title: string } {
  if (p.contextHealth.measuredChatCount <= 0) {
    return { tone: "neutral", title: "Context health: no measured sessions" };
  }
  const status = classifyPctStatus("contextHealth", p.contextHealth.under80PctRatio);
  return {
    tone: status.tone,
    title: `Context health: ${status.pct}% under 80% ceiling (${status.label})`
  };
}

function chatHealthRing(c: ConversationSummary): { tone: RingTone; title: string } {
  const ratio = c.tokens.peakFillRatio;
  if (!c.tokens.hasTokenTelemetry || ratio === undefined || ratio <= 0) {
    return { tone: "neutral", title: "Context health: no token telemetry" };
  }
  const pct = Math.round(ratio * 100);
  if (ratio >= 0.95) {
    return { tone: "danger", title: `Peak context fill: ${pct}% (Critical)` };
  }
  if (ratio >= 0.8) {
    return { tone: "warning", title: `Peak context fill: ${pct}% (High)` };
  }
  return { tone: "success", title: `Peak context fill: ${pct}% (Healthy)` };
}

function formatCountLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export const HomeOverview: React.FC<HomeOverviewProps> = ({
  dashboard,
  billingPlan,
  timeRange,
  rangeLabel,
  onSelectProject,
  onSelectChat,
  onOpenTab,
  onSelectTimeRange,
  onOpenSettings,
  initialListMode
}) => {
  const quotaMode = isQuotaBillingPlan(billingPlan);
  const { totals } = dashboard;
  const ctxHealth = totals.contextHealth;
  const activitySeries = dashboard.activitySeries;

  const grandTokens =
    totals.tokens.inputTokens +
    totals.tokens.cacheReadTokens +
    totals.tokens.outputTokens;
  const freshOutput = totals.tokens.inputTokens + totals.tokens.outputTokens;

  const realProjects = useMemo(
    () =>
      dashboard.projects
        .filter((p) => !isVirtualProjectPath(p.projectPath))
        .sort((a, b) => b.lastActivityMs - a.lastActivityMs),
    [dashboard.projects]
  );

  const outsideBuckets = useMemo(
    () =>
      dashboard.projects
        .filter((p) => isVirtualProjectPath(p.projectPath))
        .sort((a, b) => {
          const aStandalone = isStandaloneConversationsProject(a.projectPath) ? 0 : 1;
          const bStandalone = isStandaloneConversationsProject(b.projectPath) ? 0 : 1;
          if (aStandalone !== bStandalone) return aStandalone - bStandalone;
          return b.lastActivityMs - a.lastActivityMs;
        }),
    [dashboard.projects]
  );

  const outsideChatCount = useMemo(
    () => outsideBuckets.reduce((sum, p) => sum + p.chatCount, 0),
    [outsideBuckets]
  );

  const [manualSelection, setManualSelection] = useState<{
    range: TimeRangePreset;
    mode: OverviewListMode;
  } | null>(null);
  const [chatLifecycleFilter, setChatLifecycleFilter] =
    useState<ChatLifecycleFilter>("all");
  const [projectLifecycleFilter, setProjectLifecycleFilter] =
    useState<ChatLifecycleFilter>("all");
  const effectiveListMode = resolveOverviewListMode({
    manualSelection,
    timeRange,
    initialListMode,
    realProjectCount: realProjects.length,
    recentChatCount: dashboard.recentChats.length,
    outsideBucketCount: outsideBuckets.length
  });
  const selectListMode = (next: OverviewListMode) => {
    setManualSelection({ range: timeRange, mode: next });
  };

  const modelBreakdown = totals.modelBreakdown ?? [];
  const hasModelTokens = useMemo(
    () => modelBreakdown.some((m) => m.totalTokens > 0),
    [modelBreakdown]
  );
  const modelColorMap = useMemo(
    () => buildModelColorMap(modelBreakdown.map((m) => m.model)),
    [modelBreakdown]
  );
  const topModels = useMemo(() => modelBreakdown.slice(0, 5), [modelBreakdown]);

  const topPlugins = useMemo(() => {
    const items = [...(dashboard.pluginSkillMetrics ?? [])];
    items.sort((a: PluginSkillMetric, b: PluginSkillMetric) => {
      if (quotaMode) {
        if (b.totalTokens !== a.totalTokens) return b.totalTokens - a.totalTokens;
        if (b.calls !== a.calls) return b.calls - a.calls;
        return a.name.localeCompare(b.name);
      }
      const aCost = a.drivenCostUsd ?? a.estimatedCostUsd ?? -1;
      const bCost = b.drivenCostUsd ?? b.estimatedCostUsd ?? -1;
      if (bCost !== aCost) return bCost - aCost;
      if (b.totalTokens !== a.totalTokens) return b.totalTokens - a.totalTokens;
      if (b.calls !== a.calls) return b.calls - a.calls;
      return a.name.localeCompare(b.name);
    });
    return items.slice(0, 6);
  }, [dashboard.pluginSkillMetrics, quotaMode]);

  const { activeChatCount, inactiveChatCount, filteredRecentChats } = useMemo(() => {
    let active = 0;
    let inactive = 0;
    for (const c of dashboard.recentChats) {
      if (c.lifecycleStatus === "archived" || c.lifecycleStatus === "deleted") {
        inactive += 1;
      } else {
        active += 1;
      }
    }
    const filtered = dashboard.recentChats.filter((c) =>
      matchesLifecycleFilter(c.lifecycleStatus, chatLifecycleFilter)
    );
    return {
      activeChatCount: active,
      inactiveChatCount: inactive,
      filteredRecentChats: filtered
    };
  }, [dashboard.recentChats, chatLifecycleFilter]);

  const { activeProjectCount, inactiveProjectCount, filteredProjects } = useMemo(() => {
    let active = 0;
    let inactive = 0;
    for (const p of realProjects) {
      if (p.lifecycleStatus === "archived" || p.lifecycleStatus === "deleted") {
        inactive += 1;
      } else {
        active += 1;
      }
    }
    const filtered = realProjects.filter((p) =>
      matchesLifecycleFilter(p.lifecycleStatus, projectLifecycleFilter)
    );
    return {
      activeProjectCount: active,
      inactiveProjectCount: inactive,
      filteredProjects: filtered
    };
  }, [realProjects, projectLifecycleFilter]);

  const displayedProjects =
    effectiveListMode === "outside" ? outsideBuckets : filteredProjects.slice(0, 8);
  const displayedChats = filteredRecentChats.slice(0, 8);

  const hasMoreProjects =
    effectiveListMode === "projects" && filteredProjects.length > 8;
  const hasMoreChats = effectiveListMode === "chats" && filteredRecentChats.length > 8;

  const subagentCount = totals.subagentCount ?? 0;
  const swarmCount = totals.swarmCount ?? 0;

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

  const knownHosts = useMemo(() => {
    const avail = (dashboard.availableHosts ?? []).filter(
      (h) => h.hostId !== ALL_HOSTS_FILTER
    );
    if (avail.length > 0) {
      return avail.map((h) => ({ hostId: h.hostId, label: h.label }));
    }
    if (activitySeries?.hosts && activitySeries.hosts.length > 0) {
      return activitySeries.hosts.map((h) => ({
        hostId: h.hostId,
        label: h.label
      }));
    }
    if (dashboard.remoteHosts && dashboard.remoteHosts.length > 0) {
      return [
        { hostId: LOCAL_HOST_ID, label: "Local" },
        ...dashboard.remoteHosts.map((rh) => ({
          hostId: rh.hostId,
          label: formatHostLabel(rh.hostId, rh.displayName)
        }))
      ];
    }
    return [{ hostId: LOCAL_HOST_ID, label: "Local" }];
  }, [dashboard.availableHosts, dashboard.remoteHosts, activitySeries?.hosts]);

  const activeHostId = dashboard.hostFilter ?? ALL_HOSTS_FILTER;

  return (
    <div className="home-overview">
      {activitySeries && (
        <TokenActivityRibbon
          series={activitySeries}
          rangeLabel={rangeLabel}
          quotaMode={quotaMode}
          knownHosts={knownHosts}
          activeHostId={activeHostId}
        />
      )}

      <div className="home-overview-split">
        {/* Left column: Activity insights + Models used */}
        <div className="overview-col-left">
          <section className="overview-section" aria-label="Activity insights">
            <div className="overview-section-head">
              <h2 className="overview-section-title">Activity insights</h2>
            </div>

            <div className="insight-rows">
              <div className="insight-row">
                <span className="insight-label">
                  <KpiInfoTip
                    idPrefix="insight-ctx-health"
                    label="Context ceiling health"
                    ariaLabel="Context ceiling health — how session fill ratios are scored"
                    title="Context Ceiling Health"
                    summary="Tracks how consistently sessions stay below 80% of their model's calibrated context ceiling (128k–840k)."
                    facts={
                      ctxHealth.measuredChatCount > 0
                        ? [
                            {
                              label: "Stayed <80%",
                              value: `${ctxHealth.under80PctCount} / ${ctxHealth.measuredChatCount}`
                            },
                            {
                              label: "Avg peak",
                              value: fmtK(ctxHealth.avgPeakContextTokens)
                            },
                            {
                              label: "Max peak",
                              value: fmtK(ctxHealth.maxPeakContextTokens)
                            },
                            {
                              label: "Compactions",
                              value: String(ctxHealth.compactionEventCount)
                            }
                          ]
                        : undefined
                    }
                    note="Uses Antigravity's live context counter when available to catch recall degradation before compaction hits."
                  />
                </span>
                <span className="insight-value insight-value-inline">
                  {ctxHealth.measuredChatCount > 0 ? (
                    <>
                      <KpiStatusPill
                        kind="contextHealth"
                        ratio={ctxHealth.under80PctRatio}
                        pillLabel={`${fmtPct(ctxHealth.under80PctRatio)} <80%`}
                        title="Context Ceiling Health"
                        detail={`${ctxHealth.under80PctCount} of ${ctxHealth.measuredChatCount} measured chats stayed under 80% of their model's context ceiling (avg peak ${fmtK(ctxHealth.avgPeakContextTokens)}, max ${fmtK(ctxHealth.maxPeakContextTokens)}).`}
                      />
                      <span className="insight-muted tabular">
                        <KpiInfoTip
                          idPrefix="insight-ctx-counts"
                          label={`${ctxHealth.warning80PctChats} ≥80% · ${ctxHealth.critical95PctChats} ≥95%${
                            ctxHealth.compactionEventCount > 0
                              ? ` · ${formatCountLabel(ctxHealth.compactionEventCount, "compaction", "compactions")}`
                              : ""
                          }`}
                          ariaLabel="Threshold crossings and compaction counts"
                          title="Context Threshold & Compaction Counts"
                          summary="Breakdown of measured sessions that reached elevated context fill bands or underwent true compaction."
                          facts={[
                            {
                              label: "Warning (≥80%)",
                              value: String(ctxHealth.warning80PctChats)
                            },
                            {
                              label: "Critical (≥95%)",
                              value: String(ctxHealth.critical95PctChats)
                            },
                            {
                              label: "True compactions",
                              value: String(ctxHealth.compactionEventCount)
                            },
                            {
                              label: "Measured chats",
                              value: String(ctxHealth.measuredChatCount)
                            }
                          ]}
                        />
                      </span>
                    </>
                  ) : (
                    <span className="insight-muted">
                      <KpiInfoTip
                        idPrefix="insight-ctx-empty"
                        label="No measured sessions"
                        ariaLabel="No measured sessions — why context ceiling health is empty"
                        title="No Context Size Telemetry"
                        summary="No sessions in this window included per-step context window counters."
                      />
                    </span>
                  )}
                </span>
              </div>

              <div className="insight-row">
                <span className="insight-label">
                  <KpiInfoTip
                    idPrefix="insight-peak-activity"
                    label={activitySeries?.peakBucketLabel ?? "Peak activity"}
                    ariaLabel={`${activitySeries?.peakBucketLabel ?? "Peak activity"} — busiest time bucket in ${rangeLabel}`}
                    title={activitySeries?.peakBucketLabel ?? "Peak Activity"}
                    summary={`Single busiest time bucket across the ${rangeLabel.toLowerCase()} token activity chart.`}
                    facts={
                      activitySeries && activitySeries.peakBucketTokens > 0
                        ? [
                            {
                              label: "Peak tokens",
                              value: fmtK(activitySeries.peakBucketTokens)
                            },
                            ...(activitySeries.peakBucketDate
                              ? [
                                  {
                                    label: "Peak bucket",
                                    value: activitySeries.peakBucketDate
                                  }
                                ]
                              : []),
                            ...(activitySeries.activeDays > 0
                              ? [
                                  {
                                    label: "Active days",
                                    value: String(activitySeries.activeDays)
                                  }
                                ]
                              : [])
                          ]
                        : undefined
                    }
                  />
                </span>
                <span className="insight-value tabular">
                  {activitySeries && activitySeries.peakBucketTokens > 0 ? (
                    <>
                      <strong>{fmtK(activitySeries.peakBucketTokens)}</strong>
                      {activitySeries.peakBucketDate && (
                        <span className="insight-muted">
                          {" "}
                          · {activitySeries.peakBucketDate}
                        </span>
                      )}
                      {activitySeries.activeDays > 0 && (
                        <span className="insight-muted">
                          {" "}
                          · {formatCountLabel(activitySeries.activeDays, "active day", "active days")}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="insight-muted">—</span>
                  )}
                </span>
              </div>

              {activitySeries?.longestChatId && activitySeries.longestChatActiveMs > 0 && (
                <div className="insight-row">
                  <span className="insight-label">
                    <KpiInfoTip
                      idPrefix="insight-longest-chat"
                      label="Longest chat"
                      ariaLabel="Longest chat — conversation with highest active agent time"
                      title="Longest Active Chat"
                      summary="Conversation with the highest merged active agent wall time (model + tool execution, excluding user idle pauses)."
                      facts={[
                        {
                          label: "Chat",
                          value:
                            activitySeries.longestChatTitle ??
                            activitySeries.longestChatId
                        },
                        {
                          label: "Active time",
                          value: fmtDuration(activitySeries.longestChatActiveMs)
                        }
                      ]}
                      note="Click the chat link on the right to inspect its step-by-step timeline."
                    />
                  </span>
                  <button
                    type="button"
                    className="overview-inline-link tabular"
                    title={`Inspect "${activitySeries.longestChatTitle ?? activitySeries.longestChatId}"`}
                    onClick={() => onSelectChat(activitySeries.longestChatId!)}
                  >
                    <strong>{fmtDuration(activitySeries.longestChatActiveMs)}</strong>
                    <span className="insight-muted truncate">
                      {" "}
                      · {activitySeries.longestChatTitle ?? activitySeries.longestChatId}
                    </span>
                  </button>
                </div>
              )}

              <div className="insight-row">
                <span className="insight-label">
                  {(() => {
                    const hasPaygSavings =
                      !quotaMode &&
                      totals.chatCount + totals.subagentCount > 0 &&
                      totals.tokens.hasTokenTelemetry &&
                      totals.tokens.cacheSavingsUsd !== null &&
                      totals.tokens.cacheSavingsUsd > 0;
                    const effLabel = quotaMode
                      ? "Fresh + Output"
                      : hasPaygSavings
                        ? "Cache savings"
                        : "Uncached + Output";
                    return (
                      <KpiInfoTip
                        idPrefix="insight-efficiency"
                        label={effLabel}
                        ariaLabel={`${effLabel} — non-cached workload and cache savings summary`}
                        title={
                          hasPaygSavings
                            ? "Prompt Cache Savings"
                            : quotaMode
                              ? "Fresh Input & Output Workload"
                              : "Uncached Input & Output Workload"
                        }
                        summary={
                          hasPaygSavings
                            ? "Estimated USD saved by serving prior context from prompt cache instead of uncached input rates."
                            : "Uncached new prompt input plus generated output tokens (excluding prompt cache reads)."
                        }
                        facts={
                          totals.tokens.hasTokenTelemetry
                            ? [
                                {
                                  label: "Uncached input",
                                  value: fmtK(totals.tokens.inputTokens)
                                },
                                {
                                  label: "Generated output",
                                  value: fmtK(totals.tokens.outputTokens)
                                },
                                {
                                  label: quotaMode
                                    ? "Fresh + Output"
                                    : "Uncached + Output",
                                  value: fmtK(freshOutput)
                                },
                                {
                                  label: "Cache hit",
                                  value: fmtPct(totals.tokens.cacheHitRatio)
                                }
                              ]
                            : undefined
                        }
                      />
                    );
                  })()}
                </span>
                <span className="insight-value tabular">
                  {totals.chatCount + totals.subagentCount === 0 ? (
                    <span className="insight-muted">No sessions in range</span>
                  ) : !totals.tokens.hasTokenTelemetry ? (
                    <span className="insight-muted">No token telemetry</span>
                  ) : !quotaMode &&
                    totals.tokens.cacheSavingsUsd !== null &&
                    totals.tokens.cacheSavingsUsd > 0 ? (
                    <>
                      <strong>{fmtUsdCompact(totals.tokens.cacheSavingsUsd)} saved</strong>
                      <span className="insight-muted">
                        {" "}
                        · {fmtK(freshOutput)} fresh+out
                      </span>
                    </>
                  ) : totals.tokens.inputTokens + totals.tokens.cacheReadTokens === 0 ? (
                    <>
                      <strong>{fmtK(freshOutput)}</strong>
                      <span className="insight-muted"> · No input tokens</span>
                    </>
                  ) : (
                    <>
                      <strong>{fmtK(freshOutput)}</strong>
                      <span className="insight-muted">
                        {" "}
                        · {fmtPct(totals.tokens.cacheHitRatio)} cache hit
                      </span>
                    </>
                  )}
                </span>
              </div>

              {(subagentCount > 0 || swarmCount > 0) && (
                <div className="insight-row">
                  <span className="insight-label">
                    <KpiInfoTip
                      idPrefix="insight-orchestration"
                      label="Orchestration"
                      ariaLabel="Orchestration — subagent and Swarm worker sessions"
                      title="Subagents & Swarm Orchestration"
                      summary="Tracks child subagents and Swarm worker runs spawned from root conversations in this window."
                      facts={[
                        {
                          label: "Subagents / workers",
                          value: String(subagentCount)
                        },
                        ...(swarmCount > 0
                          ? [{ label: "Swarms", value: String(swarmCount) }]
                          : [])
                      ]}
                      note="Delegated subagents run in separate context windows so heavy searches and parallel edits do not bloat parent chats."
                    />
                  </span>
                  <span className="insight-value tabular">
                    <strong>{formatCountLabel(subagentCount, "subagent", "subagents")}</strong>
                    {swarmCount > 0 && (
                      <span className="insight-muted">
                        {" "}
                        · {formatCountLabel(swarmCount, "swarm", "swarms")}
                      </span>
                    )}
                  </span>
                </div>
              )}
            </div>
          </section>

          <section
            className="overview-section overview-models-section"
            aria-label="Models used"
          >
            <div className="overview-section-head">
              <h2 className="overview-section-title">
                Models used{" "}
                <span className="overview-section-sub">({rangeLabel})</span>
              </h2>
              <span className="overview-section-hint">
                {hasModelTokens ? "Token share" : "Step share"}
              </span>
            </div>

            {modelBreakdown.length === 0 ? (
              <p className="overview-empty-note">
                No model calls recorded in this window.
              </p>
            ) : (
              <>
                <div
                  className="overview-model-bar"
                  role="img"
                  aria-label={modelBreakdown
                    .map((m) => {
                      const share = hasModelTokens ? m.tokenShare : m.stepShare;
                      return `${m.model}: ${formatTokenSharePct(share, 1)}`;
                    })
                    .join(", ")}
                >
                  {modelBreakdown
                    .filter((m: ModelUsageMetric) =>
                      (hasModelTokens ? m.tokenShare : m.stepShare) > 0
                    )
                    .map((m: ModelUsageMetric) => {
                      const share = hasModelTokens ? m.tokenShare : m.stepShare;
                      const widthPct = Math.max(0.5, share * 100);
                      return (
                        <span
                          key={m.model}
                          className="overview-model-seg"
                          style={{
                            width: `${widthPct}%`,
                            background: modelColorMap.get(m.model) ?? "var(--chart-model)"
                          }}
                          title={`${m.model} · ${formatTokenSharePct(share, 1)}${m.totalTokens > 0 ? ` (${fmtK(m.totalTokens)})` : ""}`}
                        />
                      );
                    })}
                </div>

                <div className="overview-model-list">
                  {topModels.map((m: ModelUsageMetric) => {
                    const share = hasModelTokens ? m.tokenShare : m.stepShare;
                    const avail = getModelAvailability(
                      m.model,
                      dashboard.pricingRules,
                      dashboard.modelSignals,
                      dashboard.latestGlobalActivityMs ?? 0
                    );
                    const hasCacheBase = m.inputTokens + m.cacheReadTokens > 0;
                    const canRateModel =
                      !quotaMode &&
                      m.estimatedCostUsd === null &&
                      !isUnpriceablePlaceholderModel(m.model);

                    return (
                      <div key={m.model} className="overview-model-row">
                        <div className="overview-model-left">
                          <span
                            className="overview-model-dot"
                            style={{
                              background:
                                modelColorMap.get(m.model) ?? "var(--chart-model)"
                            }}
                            aria-hidden="true"
                          />
                          <span
                            className={`overview-model-name truncate${avail.badge ? " model-name-retired" : ""}`}
                            title={avail.reason ? `${m.model} · ${avail.reason}` : m.model}
                          >
                            {m.model}
                          </span>
                          {avail.badge && (
                            <span className="model-retired-tag">{avail.badge}</span>
                          )}
                        </div>
                        <div className="overview-model-right tabular">
                          <strong>{formatTokenSharePct(share, 1)}</strong>
                          <span className="insight-muted">
                            {m.totalTokens > 0
                              ? fmtK(m.totalTokens)
                              : formatCountLabel(m.steps, "step", "steps")}
                          </span>
                          {quotaMode ? (
                            hasCacheBase && (
                              <span className="overview-meta-pill">
                                {fmtPct(m.cacheHitRatio)} cache
                              </span>
                            )
                          ) : canRateModel ? (
                            <button
                              type="button"
                              className="overview-unpriced-btn"
                              onClick={() => onOpenSettings(m.model)}
                              title={`Set pricing rule for ${m.model}`}
                            >
                              Unpriced
                            </button>
                          ) : m.estimatedCostUsd !== null ? (
                            <span className="overview-meta-pill">
                              {fmtUsdCompact(m.estimatedCostUsd)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {modelBreakdown.length > 5 && (
                  <button
                    type="button"
                    className="overview-more-link"
                    onClick={() => onOpenTab("plugins")}
                  >
                    +{modelBreakdown.length - 5} more models →
                  </button>
                )}
              </>
            )}
          </section>
        </div>

        {/* Right column: Top plugins & skills */}
        <div className="overview-col-right">
          <section className="overview-section" aria-label="Top plugins and skills">
            <div className="overview-section-head">
              <h2 className="overview-section-title">
                Top plugins &amp; skills{" "}
                <span className="overview-section-sub">({rangeLabel})</span>
              </h2>
              <button
                type="button"
                className="overview-action-link"
                onClick={() => onOpenTab("plugins")}
              >
                Leaderboard →
              </button>
            </div>

            {topPlugins.length === 0 ? (
              <p className="overview-empty-note">
                No plugins or skills recorded in this window.
              </p>
            ) : (
              <div className="overview-plugin-list">
                {topPlugins.map((p: PluginSkillMetric) => {
                  const primaryMetric = quotaMode
                    ? p.tokenShare > 0
                      ? formatTokenSharePct(p.tokenShare, 1)
                      : fmtK(p.totalTokens)
                    : p.drivenCostUsd !== null
                      ? fmtUsdCompact(p.drivenCostUsd)
                      : fmtK(p.totalTokens);
                  const originMeta = formatPluginOriginScope(p.origin, p.scope);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className="overview-plugin-row"
                      onClick={() => onOpenTab("plugins")}
                      title={`Inspect ${p.name}${originMeta.provenanceLabel ? ` (${originMeta.provenanceLabel})` : ""} in Plugins & Models leaderboard`}
                    >
                      <span className="overview-plugin-left">
                        <span className="overview-plugin-chip truncate">
                          {p.name}
                        </span>
                        {originMeta.badgeText && originMeta.badgeTone && (
                          <span
                            className={`overview-flag overview-flag-${originMeta.badgeTone}`}
                            title={originMeta.badgeTitle ?? undefined}
                          >
                            {originMeta.badgeText}
                          </span>
                        )}
                        {p.errors > 0 && (
                          <span className="overview-flag overview-flag-danger tabular">
                            {p.errors} err
                          </span>
                        )}
                        {p.warningCount > 0 && (
                          <span className="overview-flag overview-flag-warning tabular">
                            {p.warningCount} warn
                          </span>
                        )}
                      </span>
                      <span className="overview-plugin-right tabular">
                        <strong>{primaryMetric}</strong>
                        <span className="insight-muted">
                          {formatCountLabel(p.calls, "call", "calls")} ·{" "}
                          {formatCountLabel(p.chatCount, "chat", "chats")}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Bottom rounded card: Projects / Recent chats / Outside */}
      <section className="home-glance-card" aria-label="Tracked projects and recent chats">
        <div className="home-glance-header">
          <div
            className="home-glance-switcher"
            role="group"
            aria-label="Overview list switcher"
          >
            <button
              type="button"
              className={`home-glance-pill${effectiveListMode === "projects" ? " active" : ""}`}
              aria-pressed={effectiveListMode === "projects"}
              onClick={() => selectListMode("projects")}
            >
              Projects ({realProjects.length})
            </button>
            <button
              type="button"
              className={`home-glance-pill${effectiveListMode === "chats" ? " active" : ""}`}
              aria-pressed={effectiveListMode === "chats"}
              onClick={() => selectListMode("chats")}
            >
              Recent chats ({dashboard.recentChats.length})
            </button>
            {outsideBuckets.length > 0 && (
              <button
                type="button"
                className={`home-glance-pill${effectiveListMode === "outside" ? " active" : ""}`}
                aria-pressed={effectiveListMode === "outside"}
                onClick={() => selectListMode("outside")}
              >
                Outside ({outsideChatCount})
              </button>
            )}
          </div>

          <button
            type="button"
            className="overview-action-link"
            onClick={() =>
              onOpenTab(effectiveListMode === "chats" ? "chats" : "projects")
            }
          >
            Filter &amp; sort →
          </button>
        </div>

        {effectiveListMode === "chats" && inactiveChatCount > 0 && (
          <div style={{ margin: "0 0 8px" }}>
            <LifecycleFilterBar
              value={chatLifecycleFilter}
              onChange={setChatLifecycleFilter}
              activeCount={activeChatCount}
              inactiveCount={inactiveChatCount}
            />
          </div>
        )}

        {effectiveListMode === "projects" && inactiveProjectCount > 0 && (
          <div style={{ margin: "0 0 8px" }}>
            <LifecycleFilterBar
              value={projectLifecycleFilter}
              onChange={setProjectLifecycleFilter}
              activeCount={activeProjectCount}
              inactiveCount={inactiveProjectCount}
              entityLabel="projects"
            />
          </div>
        )}

        <div className="home-glance-list">
          {effectiveListMode === "chats" ? (
            displayedChats.length === 0 ? (
              <div className="home-glance-empty">
                <span>
                  {chatLifecycleFilter !== "all"
                    ? `No ${chatLifecycleFilter} chats in this window.`
                    : timeRange !== "all"
                      ? `No chats recorded in ${rangeLabel.toLowerCase()}.`
                      : "No chats recorded yet."}
                </span>
                {chatLifecycleFilter !== "all" ? (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setChatLifecycleFilter("all")}
                  >
                    Show all
                  </button>
                ) : (
                  timeRange !== "all" &&
                  onSelectTimeRange && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onSelectTimeRange("all")}
                    >
                      Show all time
                    </button>
                  )
                )}
              </div>
            ) : (
              displayedChats.map((c: ConversationSummary) => {
                const ring = chatHealthRing(c);
                const cTok =
                  c.tokens.inputTokens +
                  c.tokens.cacheReadTokens +
                  c.tokens.outputTokens;
                const cFreshOut = c.tokens.inputTokens + c.tokens.outputTokens;
                const cSharePct = formatTokenSharePct(cTok, grandTokens);
                const primaryModel = c.models[0] ?? null;

                return (
                  <button
                    key={c.conversationId}
                    type="button"
                    className={`home-glance-row${c.lifecycleStatus === "deleted" ? " chat-row-deleted" : ""}`}
                    onClick={() => onSelectChat(c.conversationId)}
                  >
                    <span className="home-glance-main">
                      <span
                        className={`health-ring health-ring-${ring.tone}`}
                        title={ring.title}
                        aria-hidden="true"
                      />
                      <span className="home-glance-text">
                        <span className="home-glance-title-row">
                          <span className="home-glance-name truncate">
                            {c.title}
                          </span>
                          {isRemoteHost(c.hostId) && (
                            <span className="badge badge-host">
                              {renderHostDot(c.hostId)}
                              SSH · {c.hostId}
                            </span>
                          )}
                          <RunStatusBadge
                            runStatus={c.runStatus}
                            lifecycleStatus={c.lifecycleStatus}
                          />
                        </span>
                        <span className="home-glance-sub truncate">
                          {c.projectName}
                          {primaryModel ? ` · ${primaryModel}` : ""}
                        </span>
                      </span>
                    </span>

                    <span className="home-glance-mid tabular">
                      <span>
                        {c.tokens.hasTokenTelemetry ? fmtK(cTok) : "N/A (legacy)"}
                      </span>
                      <span className="home-glance-sub">
                        {c.tokens.hasTokenTelemetry
                          ? `${fmtPct(c.tokens.cacheHitRatio)} cache`
                          : fmtDuration(c.time.activeMs)}
                      </span>
                    </span>

                    <span className="home-glance-metric tabular">
                      {quotaMode ? (
                        c.tokens.hasTokenTelemetry && grandTokens > 0 ? (
                          <>
                            <strong>{cSharePct}</strong>
                            <span className="home-glance-sub">
                              {fmtK(cFreshOut)} fresh+out
                            </span>
                          </>
                        ) : (
                          <span className="insight-muted">—</span>
                        )
                      ) : (
                        <>
                          <CostCell
                            estimatedCostUsd={c.tokens.estimatedCostUsd}
                            unpricedModels={c.tokens.unpricedModels}
                          />
                          <span className="home-glance-sub">
                            {fmtDuration(c.time.activeMs)}
                          </span>
                        </>
                      )}
                    </span>

                    <span className="home-glance-chevron" aria-hidden="true">
                      ›
                    </span>
                  </button>
                );
              })
            )
          ) : displayedProjects.length === 0 ? (
            <div className="home-glance-empty">
              <span>
                {effectiveListMode === "projects" && projectLifecycleFilter !== "all"
                  ? `No ${projectLifecycleFilter} projects in this window.`
                  : timeRange !== "all"
                    ? `No projects active in ${rangeLabel.toLowerCase()}.`
                    : "No tracked projects recorded yet."}
              </span>
              {effectiveListMode === "projects" && projectLifecycleFilter !== "all" ? (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setProjectLifecycleFilter("all")}
                >
                  Show all
                </button>
              ) : (
                timeRange !== "all" &&
                onSelectTimeRange && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onSelectTimeRange("all")}
                  >
                    Show all time
                  </button>
                )
              )}
            </div>
          ) : (
            displayedProjects.map((p: ProjectSummary) => {
              const ring = projectHealthRing(p);
              const pTok =
                p.tokens.inputTokens +
                p.tokens.cacheReadTokens +
                p.tokens.outputTokens;
              const pFreshOut = p.tokens.inputTokens + p.tokens.outputTokens;
              const pSharePct = formatTokenSharePct(pTok, grandTokens);

              return (
                <button
                  key={makeProjectKey(p.projectPath, p.hostId)}
                  type="button"
                  className={`home-glance-row${p.lifecycleStatus === "deleted" ? " chat-row-deleted" : ""}`}
                  onClick={() => onSelectProject(p.projectPath, p.hostId)}
                >
                  <span className="home-glance-main">
                    <span
                      className={`health-ring health-ring-${ring.tone}`}
                      title={ring.title}
                      aria-hidden="true"
                    />
                    <span className="home-glance-text">
                      <span className="home-glance-title-row">
                        <span className="home-glance-name truncate">
                          {p.projectName}
                        </span>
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
                          <span className="badge badge-neutral">Standalone</span>
                        )}
                      </span>
                      <span className="home-glance-sub truncate">
                        {formatCountLabel(p.chatCount, "chat", "chats")}
                        {p.subagentCount > 0
                          ? ` · ${formatCountLabel(p.subagentCount, "subagent", "subagents")}`
                          : ""}{" "}
                        · {projectSubtitle(p.projectPath)}
                      </span>
                    </span>
                  </span>

                  <span className="home-glance-mid tabular">
                    <span>
                      {p.tokens.hasTokenTelemetry ? fmtK(pTok) : "N/A (legacy)"}
                    </span>
                    <span className="home-glance-sub">
                      {p.tokens.hasTokenTelemetry
                        ? `${fmtPct(p.tokens.cacheHitRatio)} cache`
                        : fmtDuration(p.time.activeMs)}
                    </span>
                  </span>

                  <span className="home-glance-metric tabular">
                    {quotaMode ? (
                      p.tokens.hasTokenTelemetry && grandTokens > 0 ? (
                        <>
                          <strong>{pSharePct}</strong>
                          <span className="home-glance-sub">
                            {fmtK(pFreshOut)} fresh+out
                          </span>
                        </>
                      ) : (
                        <span className="insight-muted">—</span>
                      )
                    ) : (
                      <>
                        <CostCell
                          estimatedCostUsd={p.tokens.estimatedCostUsd}
                          unpricedModels={p.tokens.unpricedModels}
                        />
                        <span className="home-glance-sub">
                          {fmtDuration(p.time.activeMs)}
                        </span>
                      </>
                    )}
                  </span>

                  <span className="home-glance-chevron" aria-hidden="true">
                    ›
                  </span>
                </button>
              );
            })
          )}
        </div>

        {(hasMoreProjects || hasMoreChats) && (
          <div className="home-glance-footer">
            <button
              type="button"
              className="overview-more-link"
              onClick={() =>
                onOpenTab(effectiveListMode === "chats" ? "chats" : "projects")
              }
            >
              {hasMoreProjects
                ? `View all ${realProjects.length} projects →`
                : `View all ${dashboard.recentChats.length} recent chats →`}
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
