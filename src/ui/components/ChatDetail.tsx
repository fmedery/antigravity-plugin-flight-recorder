import React, { useEffect, useId, useMemo, useState } from "react";
import type {
  BillingPlanId,
  ConversationDetail,
  ModelAvailabilitySignal,
  ModelPricingRule,
  TroubleshootPromptOptions
} from "../../shared/types";
import { isRemoteHost } from "../../shared/hosts";
import {
  getBillingPlanOption,
  getCostKpiLabel,
  isQuotaBillingPlan
} from "../../shared/pricing";
import { isStandaloneConversationsProject } from "../../shared/projects";
import { fmtDateSpan, fmtDuration, fmtK, fmtPct, fmtUsdCompact } from "../format";
import { BadgeInfoTip } from "./BadgeInfoTip";
import { KpiHelpTip } from "./KpiHelpTip";
import { KpiInfoTip, type KpiInfoFact } from "./KpiInfoTip";
import { KpiStatusPill } from "./KpiStatusPill";
import { ModelBreakdownPanel, ModelInlinePill } from "./ModelBreakdown";
import { OpenChatIcon } from "./OpenChatIcon";
import { PluginSkillLeaderboard } from "./PluginSkillLeaderboard";
import { RunStatusBadge } from "./RunStatusBadge";
import { SkillToolMatrix } from "./SkillToolMatrix";
import { TabStrip, type TabItem } from "./TabStrip";
import { TimelineWaterfall } from "./TimelineWaterfall";
import { TokenBreakdownChart } from "./TokenBreakdownChart";

interface Props {
  detail: ConversationDetail;
  pricingRules?: ModelPricingRule[];
  billingPlan?: BillingPlanId;
  modelSignals?: Record<string, ModelAvailabilitySignal>;
  latestGlobalActivityMs?: number;
  knownProjects: string[];
  canSendMessage: boolean;
  canStartConversation?: boolean;
  initialHighlightStep?: number | null;
  onAssignProject: (conversationId: string, projectPath: string) => Promise<void>;
  onSelectChat: (conversationId: string, stepIndex?: number) => void;
  onOpenConversation?: (conversationId: string) => void;
  onOpenSettings: () => void;
  onTroubleshootPrompt?: (prompt: string, options?: TroubleshootPromptOptions) => void;
  onOpenExternalUrl?: (url: string) => void;
  onCopyText?: (text: string, notice: string) => void;
}

type ChatTab = "timeline" | "tokens" | "plugins";
type PluginsToolsSubtab = "plugins" | "tools";
type ModelScope = "combined" | "parent" | "subagents";

export const ChatDetailView: React.FC<Props> = ({
  detail,
  pricingRules = [],
  billingPlan = "payg",
  modelSignals,
  latestGlobalActivityMs = 0,
  knownProjects,
  canSendMessage,
  canStartConversation = false,
  initialHighlightStep = null,
  onAssignProject,
  onSelectChat,
  onOpenConversation,
  onOpenSettings,
  onTroubleshootPrompt,
  onOpenExternalUrl,
  onCopyText
}) => {
  const [tab, setTab] = useState<ChatTab>("timeline");
  const [pluginsSubtab, setPluginsSubtab] =
    useState<PluginsToolsSubtab>("plugins");
  const [modelScope, setModelScope] = useState<ModelScope>("combined");
  const [highlightStep, setHighlightStep] = useState<number | null>(
    initialHighlightStep
  );
  const [editingProj, setEditingProj] = useState(false);
  const [projInput, setProjInput] = useState(detail.summary.projectPath);
  const [showSubagents, setShowSubagents] = useState(false);

  const s = detail.summary;
  const isRemoteChat = isRemoteHost(s.hostId);
  const isSwarmCoordinator = s.swarmRole === "coordinator";
  const isSwarmWorker = s.swarmRole === "worker" || s.subagentType === "swarm";
  const hasSwarmChildren = detail.subagents.some(
    (sub) => sub.swarmRole === "worker" || sub.subagentType === "swarm"
  );
  const isSwarmScope = isSwarmCoordinator || hasSwarmChildren;
  const isSwarmWithWorkers = isSwarmScope && detail.subagents.length > 0;
  const [kpiScope, setKpiScope] = useState<"combined" | "parent">(() =>
    isSwarmWithWorkers ? "combined" : "parent"
  );

  const rawTabId = useId();
  const tabIdPrefix = `chat-tab-${rawTabId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  useEffect(() => {
    setModelScope("combined");
    setKpiScope(isSwarmWithWorkers ? "combined" : "parent");
  }, [detail.summary.conversationId, isSwarmWithWorkers]);

  useEffect(() => {
    if (initialHighlightStep !== undefined && initialHighlightStep !== null) {
      setHighlightStep(initialHighlightStep);
      setTab("timeline");
    }
  }, [initialHighlightStep]);

  const subagentTotals = useMemo(() => {
    const subs = detail.subagents;
    let totalActiveMs = 0;
    let totalTokens = 0;
    let hasTokenTelemetry = false;

    for (const sub of subs) {
      totalTokens +=
        sub.tokens.inputTokens +
        sub.tokens.cacheReadTokens +
        sub.tokens.outputTokens;
      totalActiveMs += sub.time.activeMs;
      if (sub.tokens.hasTokenTelemetry) hasTokenTelemetry = true;
    }

    return {
      count: subs.length,
      totalTokens,
      hasTokenTelemetry,
      totalActiveMs
    };
  }, [detail.subagents]);

  const parentTotalTokens =
    s.tokens.inputTokens + s.tokens.cacheReadTokens + s.tokens.outputTokens;
  const usingCombinedKpis = isSwarmWithWorkers && kpiScope === "combined";
  const kpiTokens =
    usingCombinedKpis && detail.combinedTokens ? detail.combinedTokens : s.tokens;
  const kpiTotalTokens =
    kpiTokens.inputTokens + kpiTokens.cacheReadTokens + kpiTokens.outputTokens;
  const kpiFreshOutput = kpiTokens.inputTokens + kpiTokens.outputTokens;
  const kpiActiveMs = usingCombinedKpis
    ? (detail.scopeActiveMs ?? s.time.activeMs)
    : s.time.activeMs;
  const quotaMode = isQuotaBillingPlan(billingPlan);
  const activePlan = getBillingPlanOption(billingPlan);
  const thinkingSuffix =
    kpiTokens.hasThinkingTelemetry && kpiTokens.outputTokens > 0
      ? ` (${Math.round(((kpiTokens.thinkingTokens ?? 0) / kpiTokens.outputTokens) * 100)}% thinking)`
      : "";
  const dbOnlyNotice =
    s.telemetrySource === "db_only" ? (
      <div className="panel db-only-notice" role="status">
        Token &amp; context telemetry only — no transcript log available for step-level tool/plugin attribution.
      </div>
    ) : null;

  const handleSaveProject = async () => {
    await onAssignProject(s.conversationId, projInput);
    setEditingProj(false);
  };

  const chatTabs: Array<TabItem<ChatTab>> = [
    { key: "timeline", label: "Timeline" },
    { key: "tokens", label: "Tokens & Models" },
    { key: "plugins", label: "Plugins & Tools" }
  ];

  const jumpToTimelineStep = (stepIdx: number) => {
    setHighlightStep(stepIdx);
    setTab("timeline");
  };

  const firstPrompt =
    s.titleSource === "sidebar"
      ? s.firstPromptPreview ||
        detail.turns.find(
          (t) =>
            t.promptPreview &&
            t.promptPreview !== "(implicit start)" &&
            t.promptPreview !== "(empty prompt)"
        )?.promptPreview ||
        null
      : null;

  return (
    <div>
      <div
        style={{
          marginTop: 10,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 10
        }}
      >
        <div style={{ minWidth: 0, flex: "1 1 320px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <h2 style={{ margin: 0, fontSize: 16 }}>{s.title}</h2>
            {isRemoteChat && (
              <span className="badge badge-host">SSH · {s.hostId}</span>
            )}
            <RunStatusBadge
              runStatus={s.runStatus}
              lifecycleStatus={s.lifecycleStatus}
            />
            {isSwarmCoordinator && (
              <BadgeInfoTip
                idPrefix="chat-hdr-swarm-coord"
                badgeVariant="swarm"
                label="Swarm Coordinator"
                title={
                  s.swarmTitle
                    ? `Swarm Coordinator · ${s.swarmTitle}`
                    : "Swarm Coordinator"
                }
                meaning="Orchestrates parallel Swarm workers via the shared message board."
                impactLead="Isolates worker context"
                impactTone="positive"
                impact="— heavy coding and research run in separate worker windows instead of bloating this chat."
              />
            )}
            {isSwarmWorker && (
              <BadgeInfoTip
                idPrefix="chat-hdr-swarm-worker"
                badgeVariant="swarm"
                label={`Swarm Worker${s.subagentRole ? ` · ${s.subagentRole}` : ""}`}
                title="Swarm Worker Session"
                meaning="Child agent executing a scoped brief posted by a Swarm coordinator."
                impactLead="Dedicated context window"
                impactTone="positive"
                impact="— keeps exploratory file reads and edits isolated from the coordinator and sibling workers."
              />
            )}
            {isSwarmWorker && s.parentConversationId && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onSelectChat(s.parentConversationId!)}
              >
                ← Parent coordinator
              </button>
            )}
            {s.slashCommands.map((cmd) => (
              <span key={cmd} className="badge badge-info">
                {cmd}
              </span>
            ))}
            {s.hasLiveHooks && (
              <BadgeInfoTip
                idPrefix="chat-hdr-live-hooks"
                badgeVariant="success"
                label="Live Hooks"
                title="Live Lifecycle Hooks"
                meaning="Captured real-time tool start/finish timestamps and status events from Antigravity lifecycle hooks."
                impactLead="Higher timing precision"
                impactTone="positive"
                impact="— improves parallel tool overlap detection and active wall-time accuracy."
              />
            )}
            {detail.subagents.length > 0 && (
              <button
                type="button"
                className={`subagent-toggle-btn ${isSwarmScope ? "is-swarm" : ""}`}
                aria-expanded={showSubagents}
                onClick={() => setShowSubagents((v) => !v)}
              >
                +{detail.subagents.length}{" "}
                {isSwarmScope ? "worker" : "subagent"}
                {detail.subagents.length === 1 ? "" : "s"}{" "}
                <span aria-hidden="true">{showSubagents ? "▾" : "▸"}</span>
              </button>
            )}
          </div>
          {firstPrompt &&
            firstPrompt.trim() &&
            firstPrompt.trim() !== s.title.trim() && (
              <div className="chat-first-prompt truncate" title={firstPrompt}>
                First prompt: {firstPrompt}
              </div>
            )}
          {s.swarmTitle && s.swarmTitle !== s.title && (
            <div
              style={{
                marginTop: 2,
                fontSize: 12,
                color: "var(--txt-secondary)"
              }}
            >
              Swarm goal: <strong>{s.swarmTitle}</strong>
            </div>
          )}

          <div
            style={{
              marginTop: 4,
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 6,
              fontSize: 12,
              color: "var(--txt-secondary)"
            }}
          >
            <span>
              {isStandaloneConversationsProject(s.projectPath) ? (
                <>
                  Scope: <strong>{s.projectName}</strong> ({s.projectSource})
                </>
              ) : (
                <>
                  Project: <strong>{s.projectName}</strong> ({s.projectSource})
                </>
              )}
            </span>
            {!editingProj ? (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setProjInput(s.projectPath);
                  setEditingProj(true);
                }}
              >
                Reassign
              </button>
            ) : (
              <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                <input
                  type="text"
                  list="tracker-projects-list"
                  className="input-field input-field-sm"
                  style={{ width: 220 }}
                  value={projInput}
                  onChange={(e) => setProjInput(e.target.value)}
                />
                <datalist id="tracker-projects-list">
                  {knownProjects.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={handleSaveProject}
                >
                  Save
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setEditingProj(false)}
                >
                  Cancel
                </button>
              </span>
            )}
            <span style={{ color: "var(--txt-tertiary)" }}>
              ID: {s.conversationId.slice(0, 8)}…
            </span>
            {(s.startedAtMs > 0 || s.endedAtMs > 0) && (
              <span className="tabular" style={{ color: "var(--txt-tertiary)" }}>
                · {fmtDateSpan(s.startedAtMs, s.endedAtMs)}
              </span>
            )}
          </div>
        </div>
        {onOpenConversation && !isRemoteChat && (
          s.lifecycleStatus === "deleted" ? (
            <button
              type="button"
              className="btn btn-sm chat-open-btn"
              disabled
              aria-disabled="true"
              title="This conversation was deleted in Antigravity and can no longer be opened"
            >
              <OpenChatIcon />
              <span>Open chat</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-sm chat-open-btn"
              title="Jump to this conversation in Antigravity"
              onClick={() => onOpenConversation(s.conversationId)}
            >
              <OpenChatIcon />
              <span>Open chat</span>
            </button>
          )
        )}
      </div>

      {s.lifecycleStatus === "deleted" && (
        <div className="panel db-only-notice" style={{ marginTop: 10 }}>
          This conversation was deleted in Antigravity. Recorded telemetry is preserved here as read-only history.
        </div>
      )}

      {showSubagents && detail.subagents.length > 0 && (
        <div className="panel" style={{ padding: "8px 12px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              marginBottom: 6,
              fontSize: 12
            }}
          >
            <strong>
              {isSwarmScope ? "Swarm Workers" : "Spawned Subagents"} (
              {subagentTotals.count} ·{" "}
              {fmtDuration(subagentTotals.totalActiveMs)}
              {subagentTotals.hasTokenTelemetry
                ? ` · ${fmtK(subagentTotals.totalTokens)} tok`
                : ""}
              )
            </strong>
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 6,
              maxHeight: 180,
              overflowY: "auto"
            }}
          >
            {detail.subagents.map((sub) => {
              const subTok =
                sub.tokens.inputTokens +
                sub.tokens.cacheReadTokens +
                sub.tokens.outputTokens;
              const subName =
                sub.subagentRole ||
                (sub.subagentType === "swarm" ? "worker" : sub.subagentType) ||
                "Subagent";
              const taskDesc = sub.subagentRole
                ? detail.swarmTasks?.[sub.subagentRole]
                : undefined;
              const subModelsLabel =
                sub.models.length > 0 ? sub.models.join(", ") : "unknown";
              const isSwarmChild =
                sub.swarmRole === "worker" || sub.subagentType === "swarm";
              return (
                <button
                  key={sub.conversationId}
                  type="button"
                  className="btn btn-sm subagent-chip-btn"
                  title={`${subName} · Models: ${subModelsLabel}${taskDesc ? ` · Task: ${taskDesc}` : ""}`}
                  onClick={() => onSelectChat(sub.conversationId)}
                >
                  {isSwarmChild && !isSwarmScope && (
                    <span className="badge badge-swarm">Swarm</span>
                  )}
                  <span>{subName}</span>
                  <RunStatusBadge
                    runStatus={sub.runStatus}
                    lifecycleStatus={sub.lifecycleStatus}
                  />
                  {taskDesc && (
                    <span
                      className="truncate"
                      style={{
                        maxWidth: 160,
                        color: "var(--txt-tertiary)",
                        fontSize: 11
                      }}
                    >
                      ({taskDesc})
                    </span>
                  )}
                  <ModelInlinePill
                    models={sub.models}
                    breakdown={sub.modelBreakdown}
                    pricingRules={pricingRules}
                    modelSignals={modelSignals}
                    latestGlobalActivityMs={latestGlobalActivityMs}
                    maxWidth={180}
                  />
                  <span>
                    · {fmtDuration(sub.time.activeMs)} ·{" "}
                    {sub.tokens.hasTokenTelemetry
                      ? `${fmtK(subTok)} tok`
                      : "N/A (legacy)"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {isSwarmWithWorkers && (
        <div
          className="subtab-bar"
          role="group"
          aria-label="Swarm KPI scope"
          style={{ marginTop: 10 }}
        >
          <button
            type="button"
            className={`basis-btn ${kpiScope === "combined" ? "active" : ""}`}
            aria-pressed={kpiScope === "combined"}
            onClick={() => setKpiScope("combined")}
          >
            Combined Swarm (Coordinator + {detail.subagents.length} worker
            {detail.subagents.length === 1 ? "" : "s"})
          </button>
          <button
            type="button"
            className={`basis-btn ${kpiScope === "parent" ? "active" : ""}`}
            aria-pressed={kpiScope === "parent"}
            onClick={() => setKpiScope("parent")}
          >
            Coordinator only
          </button>
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">
            <KpiHelpTip helpKey="activeAgentTime" label="Active Time" />
          </div>
          <div className="kpi-value">{fmtDuration(kpiActiveMs)}</div>
          <div className="kpi-sub">
            <KpiInfoTip
              idPrefix="kpi-chat-active-sub"
              label={
                usingCombinedKpis
                  ? `Merged wall time · Coord ${fmtDuration(s.time.activeMs)} · ${detail.subagents.length} worker${detail.subagents.length === 1 ? "" : "s"}`
                  : `${fmtDuration(s.time.modelMs)} model · ${fmtDuration(s.time.toolWallMs)} tools`
              }
              ariaLabel={
                usingCombinedKpis
                  ? `Merged wall time ${fmtDuration(kpiActiveMs)}, coordinator ${fmtDuration(s.time.activeMs)}, ${detail.subagents.length} workers`
                  : `${fmtDuration(s.time.modelMs)} model reasoning and ${fmtDuration(s.time.toolWallMs)} tool wall time`
              }
              title={
                usingCombinedKpis
                  ? "Combined Swarm Active Time"
                  : "Model vs. Tool Execution Time"
              }
              summary={
                usingCombinedKpis
                  ? "Merges overlapping coordinator and worker intervals into true wall-clock duration."
                  : "Splits active agent wall time into model inference and tool/command execution."
              }
              facts={
                usingCombinedKpis
                  ? [
                      { label: "Merged wall time", value: fmtDuration(kpiActiveMs) },
                      { label: "Coordinator active", value: fmtDuration(s.time.activeMs) },
                      {
                        label: "Workers sum",
                        value: fmtDuration(subagentTotals.totalActiveMs)
                      },
                      { label: "Workers count", value: String(detail.subagents.length) },
                      { label: "User idle (excl.)", value: fmtDuration(s.time.userIdleMs) }
                    ]
                  : [
                      { label: "Model reasoning", value: fmtDuration(s.time.modelMs) },
                      { label: "Tool wall time", value: fmtDuration(s.time.toolWallMs) },
                      { label: "Merged active", value: fmtDuration(s.time.activeMs) },
                      { label: "User idle (excl.)", value: fmtDuration(s.time.userIdleMs) }
                    ]
              }
              note={
                usingCombinedKpis
                  ? "Concurrent workers overlap in wall time, so Coordinator + Workers sums higher than Merged wall time."
                  : "Overlapping parallel tool calls are merged into active wall time."
              }
            />
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <KpiHelpTip helpKey="userWaitIdle" label="Turns & Wait" />
          </div>
          <div className="kpi-value">{s.turnCount} turns</div>
          <div className="kpi-sub">
            <KpiInfoTip
              idPrefix="kpi-chat-wait-sub"
              label={`${fmtDuration(s.time.userIdleMs)} idle`}
              ariaLabel={`${fmtDuration(s.time.userIdleMs)} user wait and idle time across ${s.turnCount} turns`}
              title="User Wait & Idle Time"
              summary="Elapsed time spent waiting between turns or during manual approval prompts when no step or tool was running."
              facts={[
                { label: "User idle / wait", value: fmtDuration(s.time.userIdleMs) },
                { label: "Active agent time", value: fmtDuration(s.time.activeMs) },
                { label: "Total wall clock", value: fmtDuration(s.time.wallClockMs) },
                { label: "User turns", value: String(s.turnCount) }
              ]}
              note="Idle gaps longer than ~4–5 minutes can expire the prompt cache TTL before the next message."
            />
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <KpiHelpTip helpKey="tokensAndCache" label="Tokens & Cache" />
          </div>
          <div className="kpi-value">
            {kpiTokens.hasTokenTelemetry ? fmtK(kpiTotalTokens) : "N/A (legacy)"}
          </div>
          <div className="kpi-sub">
            {kpiTokens.hasTokenTelemetry &&
            kpiTokens.inputTokens + kpiTokens.cacheReadTokens > 0 ? (
              <>
                <KpiStatusPill
                  kind="cacheHit"
                  ratio={kpiTokens.cacheHitRatio}
                  pillLabel={`${fmtPct(kpiTokens.cacheHitRatio)} cache`}
                  title="Prompt Cache Hit"
                  detail={`${fmtPct(kpiTokens.cacheHitRatio)} of input context (${fmtK(kpiTokens.cacheReadTokens)} cached ÷ ${fmtK(kpiTokens.cacheReadTokens + kpiTokens.inputTokens)} total input; output excluded) was served from prompt cache.`}
                />
                <KpiInfoTip
                  idPrefix="kpi-chat-tokens-sub"
                  label={`${
                    usingCombinedKpis
                      ? `Coord ${fmtK(parentTotalTokens)} · Workers ${fmtK(subagentTotals.totalTokens)}`
                      : `Peak ${fmtK(kpiTokens.peakContextTokens)}`
                  }${thinkingSuffix}`}
                  ariaLabel={`${
                    usingCombinedKpis
                      ? `Coordinator ${fmtK(parentTotalTokens)} and workers ${fmtK(subagentTotals.totalTokens)}`
                      : `Peak context ${fmtK(kpiTokens.peakContextTokens)}`
                  }${thinkingSuffix}`}
                  title={
                    usingCombinedKpis
                      ? "Coordinator vs. Worker Token Split"
                      : "Peak Single-Step Context"
                  }
                  summary={
                    usingCombinedKpis
                      ? "Breaks down total billed tokens between the coordinator chat and spawned Swarm workers."
                      : "Largest prompt context size reached on any step in this chat."
                  }
                  facts={(() => {
                    const facts: KpiInfoFact[] = [];
                    if (usingCombinedKpis) {
                      facts.push(
                        { label: "Coordinator", value: fmtK(parentTotalTokens) },
                        { label: "Workers", value: fmtK(subagentTotals.totalTokens) },
                        { label: "Combined total", value: fmtK(kpiTotalTokens) }
                      );
                    }
                    facts.push({
                      label: "Peak context",
                      value: fmtK(kpiTokens.peakContextTokens)
                    });
                    if (
                      kpiTokens.contextLimitTokens &&
                      kpiTokens.peakFillRatio !== undefined
                    ) {
                      facts.push({
                        label: "Ceiling fill",
                        value: `${fmtPct(kpiTokens.peakFillRatio)} of ${fmtK(kpiTokens.contextLimitTokens)}`
                      });
                    }
                    if (
                      kpiTokens.hasThinkingTelemetry &&
                      kpiTokens.outputTokens > 0
                    ) {
                      const thinkTok = kpiTokens.thinkingTokens ?? 0;
                      const replyTok =
                        kpiTokens.responseTokens ??
                        Math.max(0, kpiTokens.outputTokens - thinkTok);
                      facts.push(
                        { label: "Thinking tokens", value: fmtK(thinkTok) },
                        { label: "Reply tokens", value: fmtK(replyTok) }
                      );
                    }
                    return facts;
                  })()}
                  note={
                    kpiTokens.peakFillRatio !== undefined &&
                    kpiTokens.peakFillRatio >= 0.8
                      ? "Crossing 80% of the calibrated context ceiling risks recall degradation or context compaction."
                      : "Keeping peak context below 80% preserves recall and avoids forced context compaction."
                  }
                />
              </>
            ) : kpiTokens.hasTokenTelemetry ? (
              <KpiInfoTip
                idPrefix="kpi-chat-tokens-zero"
                label={`${
                  usingCombinedKpis
                    ? `Coord ${fmtK(parentTotalTokens)} · Workers ${fmtK(subagentTotals.totalTokens)}`
                    : "No input tokens"
                }${thinkingSuffix}`}
                ariaLabel="Zero input tokens recorded in this chat"
                title={
                  usingCombinedKpis
                    ? "Coordinator vs. Worker Token Split"
                    : "Zero Input Tokens"
                }
                summary={
                  usingCombinedKpis
                    ? "Token distribution across the coordinator and spawned workers (no input context tokens recorded)."
                    : "This chat recorded output tokens without billed input or cache-read tokens, so cache hit ratio is not applicable."
                }
              />
            ) : (
              <KpiInfoTip
                idPrefix="kpi-chat-tokens-legacy"
                label="Legacy transcript without token counters"
                ariaLabel="Legacy transcript without token counters"
                title="Token Telemetry Unavailable"
                summary="This older transcript or DB-only entry does not contain per-step input, cache-read, or output token counts."
              />
            )}
          </div>
        </div>
        {quotaMode ? (
          <div className="kpi-card">
            <div className="kpi-label">
              <KpiHelpTip
                helpKey="freshOutput"
                label={getCostKpiLabel(billingPlan)}
              />
            </div>
            <div className="kpi-value">
              {kpiTokens.hasTokenTelemetry ? fmtK(kpiFreshOutput) : "N/A (legacy)"}
            </div>
            <div className="kpi-sub">
              {kpiTokens.hasTokenTelemetry ? (
                <KpiInfoTip
                  idPrefix="kpi-chat-fresh-sub"
                  label={`${fmtK(kpiTokens.inputTokens)} in · ${fmtK(kpiTokens.outputTokens)} out`}
                  ariaLabel={`${fmtK(kpiTokens.inputTokens)} uncached input and ${fmtK(kpiTokens.outputTokens)} output under ${activePlan.label}`}
                  title="Uncached Input & Output Breakdown"
                  summary="Exact non-cached workload recorded for this chat (excluding prompt cache reads)."
                  facts={[
                    { label: "Uncached input", value: fmtK(kpiTokens.inputTokens) },
                    { label: "Generated output", value: fmtK(kpiTokens.outputTokens) },
                    { label: "Fresh + Output", value: fmtK(kpiFreshOutput) },
                    {
                      label: "Cache reads (excl.)",
                      value: fmtK(kpiTokens.cacheReadTokens)
                    },
                    { label: "Active plan", value: activePlan.label }
                  ]}
                  note="Matches the non-cached token workload counted against individual plan quotas or enterprise credits."
                />
              ) : (
                <KpiInfoTip
                  idPrefix="kpi-chat-fresh-legacy"
                  label="Legacy transcript without token counters"
                  ariaLabel="Legacy transcript without token counters"
                  title="Missing Token Counters"
                  summary="This legacy transcript lacks per-step input and output token telemetry."
                />
              )}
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
              {kpiTokens.estimatedCostUsd === null &&
              kpiTokens.unpricedModels.length === 0
                ? "—"
                : fmtUsdCompact(kpiTokens.estimatedCostUsd)}
            </div>
            <div className="kpi-sub">
              {kpiTokens.unpricedModels.length > 0 ? (
                <button
                  type="button"
                  className="kpi-warning-btn"
                  title={`Open Pricing settings to set rates for: ${kpiTokens.unpricedModels.join(", ")}`}
                  onClick={onOpenSettings}
                >
                  Add model rate
                </button>
              ) : kpiTokens.cacheSavingsUsd !== null ? (
                <KpiInfoTip
                  idPrefix="kpi-chat-cost-savings"
                  label={`Saved ~${fmtUsdCompact(kpiTokens.cacheSavingsUsd)}`}
                  ariaLabel={`Estimated cache savings of ${fmtUsdCompact(kpiTokens.cacheSavingsUsd)}`}
                  title="Estimated Prompt Cache Savings"
                  summary="Estimated discount saved by reading prior context from prompt cache instead of paying full uncached input rates."
                  facts={[
                    {
                      label: "Est. cache savings",
                      value: fmtUsdCompact(kpiTokens.cacheSavingsUsd)
                    },
                    {
                      label: "Cached reads",
                      value: fmtK(kpiTokens.cacheReadTokens)
                    },
                    {
                      label: "Uncached input",
                      value: fmtK(kpiTokens.inputTokens)
                    },
                    {
                      label: "Cache hit rate",
                      value: fmtPct(kpiTokens.cacheHitRatio)
                    }
                  ]}
                  note="Estimated using active per-1M model pricing rules (input rate minus cache-read rate)."
                />
              ) : (
                <KpiInfoTip
                  idPrefix="kpi-chat-cost-unrateable"
                  label="No rateable model"
                  ariaLabel="No rateable model recorded in this chat"
                  title="No Rateable Model"
                  summary="This chat did not record a priced model with token counts (for example, legacy metadata or unattributed steps)."
                />
              )}
            </div>
          </div>
        )}
      </div>

      <TabStrip
        tabs={chatTabs}
        activeKey={tab}
        ariaLabel="Chat analysis sections"
        idPrefix={tabIdPrefix}
        onSelect={setTab}
      />

      <div role="tabpanel" aria-labelledby={`${tabIdPrefix}-${tab}`}>
        {tab === "timeline" && (
          <>
            {dbOnlyNotice}
            <TimelineWaterfall
              turns={detail.turns}
              plannerSteps={detail.plannerSteps}
              toolCalls={detail.toolCalls}
              highlightStepIndex={highlightStep}
              conversationTitle={s.title}
              conversationId={s.conversationId}
              projectPath={s.projectPath}
              canSendMessage={canSendMessage}
              canStartConversation={canStartConversation}
              onTroubleshootPrompt={onTroubleshootPrompt}
              onOpenExternalUrl={onOpenExternalUrl}
              onCopyText={onCopyText}
            />
          </>
        )}

        {tab === "tokens" && (() => {
          const hasSubagentModels =
            detail.subagents.length > 0 &&
            (detail.subagentModelBreakdown?.length ?? 0) > 0;
          const activeScope: ModelScope = hasSubagentModels ? modelScope : "parent";
          const subUnpriced = Array.from(
            new Set(detail.subagents.flatMap((sub) => sub.tokens.unpricedModels))
          );
          const combinedUnpriced = Array.from(
            new Set([...s.tokens.unpricedModels, ...subUnpriced])
          );
          const subCount = detail.subagents.length;
          const subPlural = subCount === 1 ? "" : "s";
          const childNoun = isSwarmScope ? "worker" : "subagent";
          const parentNoun = isSwarmScope ? "Coordinator" : "Orchestrator";

          const panelProps =
            activeScope === "combined"
              ? {
                  title: "Model Mix & Switches",
                  subtitle: `${parentNoun} + ${subCount} ${childNoun}${subPlural}`,
                  breakdown: detail.combinedModelBreakdown ?? s.modelBreakdown,
                  unpricedModels: combinedUnpriced,
                  showChatsColumn: true,
                  switches: detail.modelSwitches,
                  switchesTitle: `${parentNoun} Model Switches`
                }
              : activeScope === "subagents"
                ? {
                    title: isSwarmScope
                      ? "Swarm Worker Model Mix"
                      : "Subagent Model Mix",
                    subtitle: `${subCount} ${childNoun}${subPlural}`,
                    breakdown: detail.subagentModelBreakdown ?? [],
                    unpricedModels: subUnpriced,
                    showChatsColumn: true,
                    switches: undefined,
                    switchesTitle: undefined
                  }
                : {
                    title: "Model Mix & Switches",
                    subtitle: hasSubagentModels ? `${parentNoun} only` : undefined,
                    breakdown: s.modelBreakdown,
                    unpricedModels: s.tokens.unpricedModels,
                    showChatsColumn: false,
                    switches: detail.modelSwitches,
                    switchesTitle: "Model Switches"
                  };

          return (
            <div>
              <TokenBreakdownChart
                plannerSteps={detail.plannerSteps}
                billingPlan={billingPlan}
                contextLimitTokens={s.tokens.contextLimitTokens}
                onJumpToStep={jumpToTimelineStep}
              />
              {hasSubagentModels && (
                <div
                  className="subtab-bar"
                  role="group"
                  aria-label="Model breakdown scope"
                >
                  <button
                    type="button"
                    className={`basis-btn ${activeScope === "combined" ? "active" : ""}`}
                    aria-pressed={activeScope === "combined"}
                    onClick={() => setModelScope("combined")}
                  >
                    Combined ({isSwarmScope ? "Coordinator" : "Parent"} +{" "}
                    {subCount} {isSwarmScope ? `worker${subPlural}` : "sub"})
                  </button>
                  <button
                    type="button"
                    className={`basis-btn ${activeScope === "parent" ? "active" : ""}`}
                    aria-pressed={activeScope === "parent"}
                    onClick={() => setModelScope("parent")}
                  >
                    {parentNoun} only
                  </button>
                  <button
                    type="button"
                    className={`basis-btn ${activeScope === "subagents" ? "active" : ""}`}
                    aria-pressed={activeScope === "subagents"}
                    onClick={() => setModelScope("subagents")}
                  >
                    {isSwarmScope ? "Workers" : "Subagents"} only ({subCount})
                  </button>
                </div>
              )}
              <ModelBreakdownPanel
                title={panelProps.title}
                subtitle={panelProps.subtitle}
                breakdown={panelProps.breakdown}
                pricingRules={pricingRules}
                billingPlan={billingPlan}
                modelSignals={modelSignals}
                latestGlobalActivityMs={latestGlobalActivityMs}
                switches={panelProps.switches}
                switchesTitle={panelProps.switchesTitle}
                unpricedModels={panelProps.unpricedModels}
                showChatsColumn={panelProps.showChatsColumn}
                onOpenSettings={onOpenSettings}
                onJumpToStep={jumpToTimelineStep}
              />
            </div>
          );
        })()}

        {tab === "plugins" && (
          <div>
            {dbOnlyNotice}
            <div className="subtab-bar" role="group" aria-label="Plugins and tools views">
              <button
                type="button"
                className={`basis-btn ${pluginsSubtab === "plugins" ? "active" : ""}`}
                onClick={() => setPluginsSubtab("plugins")}
              >
                Plugins &amp; Skills ({detail.pluginSkillMetrics.length})
              </button>
              <button
                type="button"
                className={`basis-btn ${pluginsSubtab === "tools" ? "active" : ""}`}
                onClick={() => setPluginsSubtab("tools")}
              >
                All Tools ({detail.skillToolMetrics.length})
              </button>
            </div>

            {pluginsSubtab === "plugins" ? (
              <PluginSkillLeaderboard
                title="Plugins & Skills Impact"
                subtitle={
                  detail.subagents.length > 0
                    ? `Includes ${detail.subagents.length} ${
                        isSwarmScope ? "worker" : "subagent"
                      }${detail.subagents.length === 1 ? "" : "s"}`
                    : undefined
                }
                metrics={detail.pluginSkillMetrics}
                billingPlan={billingPlan}
                scopeLabel={`conversation "${s.title}" (${s.conversationId.slice(0, 8)})`}
                currentConversationId={s.conversationId}
                projectPath={s.projectPath}
                canSendMessage={canSendMessage}
                canStartConversation={canStartConversation}
                onSelectChat={onSelectChat}
                onJumpToStep={jumpToTimelineStep}
                onTroubleshootPrompt={onTroubleshootPrompt}
                onOpenExternalUrl={onOpenExternalUrl}
                onCopyText={onCopyText}
              />
            ) : (
              <SkillToolMatrix
                metrics={detail.skillToolMetrics}
                billingPlan={billingPlan}
                scopeLabel={`conversation "${s.title}" (${s.conversationId.slice(0, 8)})`}
                currentConversationId={s.conversationId}
                projectPath={s.projectPath}
                canSendMessage={canSendMessage}
                canStartConversation={canStartConversation}
                onSelectChat={onSelectChat}
                onJumpToStep={jumpToTimelineStep}
                onTroubleshootPrompt={onTroubleshootPrompt}
                onOpenExternalUrl={onOpenExternalUrl}
                onCopyText={onCopyText}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
};
