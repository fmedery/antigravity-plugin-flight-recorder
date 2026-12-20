import React, { useEffect, useMemo, useState } from "react";
import { pathTailSegments } from "../../shared/paths";
import type { ErrorTriage } from "../../shared/errorTriage";
import type {
  PlannerStepRecord,
  ToolCallRecord,
  TroubleshootPromptOptions,
  TurnRecord
} from "../../shared/types";
import {
  buildGoogleSearchUrl,
  buildStepErrorPrompt,
  explainToolError,
  fmtBytes,
  fmtDuration,
  fmtK,
  summarizeToolError
} from "../format";
import { buildModelColorMap, getModelColor } from "../modelColors";

interface Props {
  turns: TurnRecord[];
  plannerSteps: PlannerStepRecord[];
  toolCalls: ToolCallRecord[];
  highlightStepIndex?: number | null;
  conversationTitle?: string;
  conversationId?: string;
  projectPath?: string;
  canSendMessage?: boolean;
  canStartConversation?: boolean;
  onTroubleshootPrompt?: (prompt: string, options?: TroubleshootPromptOptions) => void;
  onOpenExternalUrl?: (url: string) => void;
  onCopyText?: (text: string, notice: string) => void;
}

interface WaterfallItem {
  id: string;
  kind: "model" | "tool";
  stepIndex: number;
  turnIndex: number;
  name: string;
  badge: string;
  badgeVariant: "info" | "warning" | "danger" | "success" | "neutral";
  barColor: string;
  activeOffsetMs: number;
  durationMs: number;
  displayDurationMs?: number;
  outputLabel: string;
  directTokens: number;
  compoundedTokens: number;
  argsPreview: string;
  why: string;
  isError?: boolean;
  toolName?: string;
  targetPath?: string | null;
  errorText?: string;
  triage?: ErrorTriage | null;
  agentTake?: string | null;
  isParallelBatch?: boolean;
  parallelFactor?: number;
}

/** Short neutral badge labels for results that exited non-zero but are not failures. */
const EXPECTED_BADGE: Record<string, string> = {
  no_match: "No match",
  differences: "Differs",
  condition_false: "False",
  probe_not_found: "Not found",
  tests_failed: "Expected fail",
  command_failed: "Expected fail"
};

type TurnFilter = "attention" | "all";

interface ErrorOutcome {
  kind: "recovered" | "failed_again" | "moved_on" | "turn_ended";
  stepIndex?: number;
  itemId?: string;
}

interface TurnGroup {
  turn: TurnRecord;
  items: WaterfallItem[];
  turnTimelineMs: number;
  errorCount: number;
  cacheMissCount: number;
  hasSubagent: boolean;
  modelsUsed: string[];
}

export const TimelineWaterfall: React.FC<Props> = ({
  turns,
  plannerSteps,
  toolCalls,
  highlightStepIndex,
  conversationTitle,
  conversationId,
  projectPath,
  canSendMessage = false,
  canStartConversation = false,
  onTroubleshootPrompt,
  onOpenExternalUrl,
  onCopyText
}) => {
  const { turnGroups, allItems, modelColors } = useMemo(() => {
    const flatItems: WaterfallItem[] = [];
    const groups: TurnGroup[] = [];

    const globalIdxByStep = new Map<PlannerStepRecord, number>();
    const switchFromByStep = new Map<PlannerStepRecord, string>();
    const modelSet = new Set<string>();

    for (let i = 0; i < plannerSteps.length; i++) {
      const ps = plannerSteps[i];
      globalIdxByStep.set(ps, i);
      const curModel = (ps.model || "").trim() || "unknown";
      modelSet.add(curModel);
      if (i > 0) {
        const prevModel = (plannerSteps[i - 1].model || "").trim() || "unknown";
        if (prevModel !== curModel) {
          switchFromByStep.set(ps, prevModel);
        }
      }
    }

    const modelList = Array.from(modelSet);
    const hasMultiModel = modelList.length > 1;
    const colorMap = buildModelColorMap(modelList);

    const orderedTurns =
      turns.length > 0
        ? turns
        : [
            {
              turnIndex: 0,
              promptPreview: "Conversation activity",
              slashCommand: null,
              startedAtMs: 0,
              endedAtMs: 0,
              activeMs: 0,
              modelMs: 0,
              toolWallMs: 0,
              userIdleBeforeMs: 0,
              inputTokens: 0,
              cacheReadTokens: 0,
              outputTokens: 0,
              cacheHitRatio: 0
            }
          ];

    for (const turn of orderedTurns) {
      let turnCursorMs = 0;
      let errorCount = 0;
      let cacheMissCount = 0;
      let hasSubagent = false;
      const turnModels = new Set<string>();
      const turnItems: WaterfallItem[] = [];
      const steps = plannerSteps.filter((s) => s.turnIndex === turn.turnIndex);

      for (const ps of steps) {
        const psGlobalIdx = globalIdxByStep.get(ps) ?? 0;
        const switchedFrom = switchFromByStep.get(ps);
        const isModelSwitch = Boolean(switchedFrom);
        const cleanModel = (ps.model || "").trim() || "unknown";
        turnModels.add(cleanModel);
        if (ps.isCacheMiss) cacheMissCount += 1;

        let badge = "Model";
        let badgeVariant: WaterfallItem["badgeVariant"] = "info";
        if (isModelSwitch && ps.isCacheMiss) {
          badge = "Switch + Miss";
          badgeVariant = "warning";
        } else if (isModelSwitch) {
          badge = "Model Switch";
          badgeVariant = "info";
        } else if (ps.isCacheMiss) {
          badge = "Cache Miss";
          badgeVariant = "warning";
        }

        const modelDur = Math.max(150, ps.modelDurationMs);
        const modelItem: WaterfallItem = {
          id: `ps-${ps.stepIndex}-${psGlobalIdx}`,
          kind: "model",
          stepIndex: ps.stepIndex,
          turnIndex: turn.turnIndex,
          name: `Planner #${ps.stepIndex} (${ps.model})`,
          badge,
          badgeVariant,
          barColor: hasMultiModel
            ? (colorMap.get(cleanModel) ?? getModelColor(ps.model))
            : "var(--chart-model)",
          activeOffsetMs: turnCursorMs,
          durationMs: modelDur,
          outputLabel: `${fmtK(ps.outputTokens)} out`,
          directTokens: ps.inputTokens,
          compoundedTokens: 0,
          argsPreview: `Context: ${fmtK(ps.totalContextTokens)} | Cache Read: ${fmtK(ps.cacheReadTokens)}`,
          why:
            ps.isCacheMiss && ps.cacheMissCause
              ? ps.cacheMissCause
              : isModelSwitch
                ? `Model switched (${switchedFrom} → ${ps.model}) · ${ps.attributedSummary || "Model planning & response generation"}`
                : ps.attributedSummary || "Model planning & response generation"
        };
        turnCursorMs += modelDur;
        turnItems.push(modelItem);
        flatItems.push(modelItem);

        const batchTools = toolCalls.filter(
          (tc) => tc.plannerStepIndex === ps.stepIndex
        );
        if (batchTools.length > 0) {
          const batchMinStart = Math.min(
            ...batchTools
              .map((t) => t.startedAtMs ?? 0)
              .filter((x) => x > 0),
            Number.POSITIVE_INFINITY
          );
          const batchMaxEnd = Math.max(
            ...batchTools.map(
              (t) => t.completedAtMs ?? (t.startedAtMs ?? 0) + t.durationMs
            ),
            0
          );
          const sumDur = batchTools.reduce((s, t) => s + t.durationMs, 0);
          const batchWall =
            Number.isFinite(batchMinStart) && batchMaxEnd > batchMinStart
              ? batchMaxEnd - batchMinStart
              : Math.max(...batchTools.map((t) => t.durationMs), 200);
          const parallelRatio =
            batchWall > 0 && batchTools.length > 1
              ? Number((sumDur / batchWall).toFixed(1))
              : 1;

          batchTools.forEach((tc, idx) => {
            if (tc.isError) errorCount += 1;
            if (tc.category === "subagent") hasSubagent = true;

            const relStart =
              Number.isFinite(batchMinStart) &&
              tc.startedAtMs &&
              tc.startedAtMs >= batchMinStart
                ? tc.startedAtMs - batchMinStart
                : 0;
            const isSwarmWait = tc.toolName === "swarm_wait";
            const isSwarmBoard =
              tc.toolName === "read_board" ||
              tc.toolName === "post_board" ||
              tc.toolName === "swarm_post";
            const rawDur = Math.max(120, tc.durationMs);
            const dur = isSwarmWait ? Math.min(rawDur, 10_000) : rawDur;

            let tBadge = "Tool";
            let tBadgeVariant: WaterfallItem["badgeVariant"] = "neutral";
            let barColor = "var(--chart-cache)";

            if (tc.isError) {
              tBadge = "Error";
              tBadgeVariant = "danger";
              barColor = "var(--chart-error)";
            } else if (tc.errorTriage?.verdict === "expected") {
              tBadge = EXPECTED_BADGE[tc.errorTriage.kind] ?? "Expected";
              tBadgeVariant = "neutral";
            } else if (tc.category === "skill") {
              tBadge = "Skill";
              tBadgeVariant = "warning";
              barColor = "var(--chart-skill)";
            } else if (tc.toolName === "swarm" && tc.category === "subagent") {
              tBadge = "Swarm Spawn";
              tBadgeVariant = "info";
              barColor = "var(--chart-subagent)";
            } else if (tc.toolName === "swarm") {
              tBadge = "Swarm";
              tBadgeVariant = "info";
              barColor = "var(--chart-subagent)";
            } else if (isSwarmWait) {
              tBadge = "Swarm Wait";
              tBadgeVariant = "neutral";
              barColor = "var(--bdr-primary)";
            } else if (isSwarmBoard) {
              tBadge = "Board";
              tBadgeVariant = "info";
              barColor = "var(--chart-subagent)";
            } else if (tc.category === "subagent") {
              tBadge = "Subagent";
              tBadgeVariant = "info";
              barColor = "var(--chart-subagent)";
            } else if (tc.category === "mcp") {
              tBadge = tc.mcpServer ? `MCP:${tc.mcpServer}` : "MCP";
              tBadgeVariant = "info";
              barColor = "var(--chart-output)";
            } else if (
              idx === batchTools.length - 1 &&
              parallelRatio >= 1.3
            ) {
              tBadge = `${parallelRatio}x parallel`;
              tBadgeVariant = "success";
            }

            let toolLabel = tc.skillName
              ? `${tc.toolName}: ${tc.skillName}`
              : tc.targetPath
                ? `${tc.toolName}: ${pathTailSegments(tc.targetPath, 2)}`
                : tc.toolName;
            if (tc.toolName === "swarm") {
              const roleMatch = tc.argsPreview.match(/Role:\s*([^|]+)/i);
              const actionMatch = tc.argsPreview.match(/Action:\s*([^|]+)/i);
              if (tc.category === "subagent") {
                toolLabel = roleMatch
                  ? `swarm add: ${roleMatch[1].trim()}`
                  : "swarm add";
              } else if (actionMatch) {
                toolLabel = `swarm: ${actionMatch[1].trim()}`;
              }
            }

            const toolItem: WaterfallItem = {
              id: `tc-${tc.id}-${tc.stepIndex}`,
              kind: "tool",
              stepIndex: tc.stepIndex,
              turnIndex: turn.turnIndex,
              name: toolLabel,
              badge: tBadge,
              badgeVariant: tBadgeVariant,
              barColor,
              activeOffsetMs: turnCursorMs + relStart,
              durationMs: dur,
              ...(isSwarmWait ? { displayDurationMs: tc.durationMs } : {}),
              outputLabel: fmtBytes(tc.resultBytes),
              directTokens: tc.attributedInputTokens,
              compoundedTokens: tc.compoundedCacheTokens,
              argsPreview: tc.argsPreview,
              why: tc.isError
                ? tc.errorPreview || "Tool returned an error"
                : isSwarmWait
                  ? "Parked waiting on swarm board (excluded from active time)"
                  : tc.attributedInputTokens > 0
                    ? `Attributed +${fmtK(tc.attributedInputTokens)} new tokens (+${fmtK(tc.compoundedCacheTokens)} cache carry)`
                    : tc.argsPreview || "Executed tool step",
              isError: tc.isError,
              toolName: tc.toolName,
              targetPath: tc.targetPath,
              errorText: tc.errorPreview ?? undefined,
              triage: tc.errorTriage ?? null,
              agentTake: tc.agentTake ?? null,
              isParallelBatch: batchTools.length > 1,
              parallelFactor: parallelRatio
            };
            turnItems.push(toolItem);
            flatItems.push(toolItem);
          });

          turnCursorMs += Math.max(150, batchWall);
        }
      }

      groups.push({
        turn,
        items: turnItems,
        turnTimelineMs: Math.max(turnCursorMs, 1),
        errorCount,
        cacheMissCount,
        hasSubagent,
        modelsUsed: Array.from(turnModels)
      });
    }

    return {
      turnGroups: groups,
      allItems: flatItems,
      modelColors: colorMap
    };
  }, [turns, plannerSteps, toolCalls]);

  const [expandedTurns, setExpandedTurns] = useState<Set<number>>(() => {
    const initial = new Set<number>();
    if (highlightStepIndex !== undefined && highlightStepIndex !== null) {
      const target = allItems.find((it) => it.stepIndex === highlightStepIndex);
      if (target) initial.add(target.turnIndex);
    } else if (turnGroups.length === 1) {
      initial.add(turnGroups[0].turn.turnIndex);
    }
    return initial;
  });

  const [selectedId, setSelectedId] = useState<string | null>(() => {
    if (highlightStepIndex !== undefined && highlightStepIndex !== null) {
      const target = allItems.find((it) => it.stepIndex === highlightStepIndex);
      if (target) return target.id;
    }
    return null;
  });

  // For each failed tool step, work out what the agent did next in the same
  // turn: retried the same call (and whether it then worked), moved on, or
  // stopped. This is what answers "did this error matter?".
  const errorOutcomes = useMemo(() => {
    const map = new Map<string, ErrorOutcome>();
    for (const group of turnGroups) {
      const tools = group.items.filter((it) => it.kind === "tool");
      tools.forEach((it, idx) => {
        if (!it.isError) return;
        const later = tools.slice(idx + 1);
        const retry = later.find(
          (n) =>
            n.toolName === it.toolName &&
            (it.targetPath && n.targetPath
              ? n.targetPath === it.targetPath
              : n.argsPreview === it.argsPreview)
        );
        if (retry) {
          map.set(it.id, {
            kind: retry.isError ? "failed_again" : "recovered",
            stepIndex: retry.stepIndex,
            itemId: retry.id
          });
        } else if (later.length > 0) {
          map.set(it.id, { kind: "moved_on" });
        } else {
          map.set(it.id, { kind: "turn_ended" });
        }
      });
    }
    return map;
  }, [turnGroups]);

  const isRecovered = (it: WaterfallItem) =>
    errorOutcomes.get(it.id)?.kind === "recovered";

  const [globalErrorsOnly, setGlobalErrorsOnly] = useState(false);
  // Per-turn step filter: only steps needing attention, or all errors.
  const [turnErrorsOnly, setTurnErrorsOnly] = useState<Map<number, TurnFilter>>(
    () => new Map()
  );

  useEffect(() => {
    if (highlightStepIndex === undefined || highlightStepIndex === null) return;
    const target = allItems.find((it) => it.stepIndex === highlightStepIndex);
    if (!target) return;
    if (!target.isError) {
      setGlobalErrorsOnly(false);
      setTurnErrorsOnly((prev) => {
        if (!prev.has(target.turnIndex)) return prev;
        const next = new Map(prev);
        next.delete(target.turnIndex);
        return next;
      });
    }
    setExpandedTurns((prev) => {
      if (prev.has(target.turnIndex)) return prev;
      const next = new Set(prev);
      next.add(target.turnIndex);
      return next;
    });
    setSelectedId(target.id);
  }, [highlightStepIndex, allItems]);

  if (allItems.length === 0) {
    return (
      <div className="panel" style={{ padding: 16, color: "var(--txt-tertiary)" }}>
        No steps recorded in this conversation yet.
      </div>
    );
  }

  const totalErrorCount = turnGroups.reduce((s, g) => s + g.errorCount, 0);
  const visibleTurnGroups = globalErrorsOnly
    ? turnGroups.filter((g) => g.errorCount > 0)
    : turnGroups;

  const allTurnsExpanded =
    turnGroups.length > 0 &&
    turnGroups.every((g) => expandedTurns.has(g.turn.turnIndex));

  const toggleTurn = (turnIndex: number) => {
    setExpandedTurns((prev) => {
      const next = new Set(prev);
      if (next.has(turnIndex)) next.delete(turnIndex);
      else next.add(turnIndex);
      return next;
    });
  };

  const toggleAllTurns = () => {
    if (allTurnsExpanded) {
      setExpandedTurns(new Set());
    } else {
      setExpandedTurns(new Set(turnGroups.map((g) => g.turn.turnIndex)));
    }
  };

  const toggleGlobalErrorsOnly = () => {
    setGlobalErrorsOnly((prev) => {
      const next = !prev;
      if (next) {
        setExpandedTurns((prevExp) => {
          const expanded = new Set(prevExp);
          for (const g of turnGroups) {
            if (g.errorCount > 0) expanded.add(g.turn.turnIndex);
          }
          return expanded;
        });
      }
      return next;
    });
  };

  const jumpToItem = (itemId: string) => {
    const target = allItems.find((it) => it.id === itemId);
    if (!target) return;
    if (!target.isError) {
      setGlobalErrorsOnly(false);
      setTurnErrorsOnly((prev) => {
        if (!prev.has(target.turnIndex)) return prev;
        const next = new Map(prev);
        next.delete(target.turnIndex);
        return next;
      });
    }
    setSelectedId(itemId);
  };

  const toggleTurnFilter = (
    turnIndex: number,
    mode: TurnFilter,
    attentionItems: WaterfallItem[]
  ) => {
    const turningOn = turnErrorsOnly.get(turnIndex) !== mode;
    setTurnErrorsOnly((prev) => {
      const next = new Map(prev);
      if (turningOn) next.set(turnIndex, mode);
      else next.delete(turnIndex);
      return next;
    });
    // With a single step needing attention, open it straight away.
    if (turningOn && mode === "attention" && attentionItems.length === 1) {
      setSelectedId(attentionItems[0].id);
    }
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-title">Conversation Timeline</span>
          <span
            style={{
              marginLeft: 8,
              fontSize: 12,
              color: "var(--txt-tertiary)",
              fontWeight: 400
            }}
          >
            Each row is a user turn. Click a turn to inspect its model and tool steps.
          </span>
        </div>
        {(totalErrorCount > 0 || turnGroups.length > 1) && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            {totalErrorCount > 0 && (
              <button
                type="button"
                className={`btn btn-sm wf-error-filter-btn ${globalErrorsOnly ? "active" : ""}`}
                aria-pressed={globalErrorsOnly}
                onClick={toggleGlobalErrorsOnly}
              >
                {globalErrorsOnly
                  ? `Showing errors (${totalErrorCount})`
                  : `Errors only (${totalErrorCount})`}
              </button>
            )}
            {turnGroups.length > 1 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={toggleAllTurns}
              >
                {allTurnsExpanded ? "Collapse all" : `Expand all (${turnGroups.length})`}
              </button>
            )}
          </div>
        )}
      </div>

      <div>
        {visibleTurnGroups.map(
          ({
            turn,
            items,
            turnTimelineMs,
            errorCount,
            cacheMissCount,
            hasSubagent,
            modelsUsed
          }) => {
            const isTurnOpen = expandedTurns.has(turn.turnIndex);
            const activeSub = `${fmtDuration(turn.modelMs)} model · ${fmtDuration(turn.toolWallMs)} tools`;
            const turnFilter: TurnFilter | null = globalErrorsOnly
              ? "all"
              : (turnErrorsOnly.get(turn.turnIndex) ?? null);
            const errorItems = items.filter((it) => it.isError);
            const attentionItems = errorItems.filter((it) => !isRecovered(it));
            const recoveredCount = errorItems.length - attentionItems.length;
            const visibleItems =
              turnFilter === "attention"
                ? attentionItems
                : turnFilter === "all"
                  ? errorItems
                  : items;
            const stepList = (list: WaterfallItem[]) =>
              list.map((it) => `Step ${it.stepIndex} (${it.toolName || it.name})`).join(", ");

            return (
              <React.Fragment key={turn.turnIndex}>
                {turn.userIdleBeforeMs > 2000 && (
                  <div className="wf-idle-divider">
                    Paused {fmtDuration(turn.userIdleBeforeMs)} before next prompt
                  </div>
                )}

                <button
                  type="button"
                  className={`wf-turn-row ${errorCount > 0 ? "has-errors" : ""}`}
                  aria-expanded={isTurnOpen}
                  onClick={() => toggleTurn(turn.turnIndex)}
                >
                  <span className="wf-turn-main">
                    <span className="diag-chevron" aria-hidden="true">
                      {isTurnOpen ? "▾" : "▸"}
                    </span>
                    <strong style={{ flexShrink: 0 }}>
                      Turn {turn.turnIndex + 1}
                    </strong>
                    {turn.slashCommand && (
                      <span className="badge badge-info">{turn.slashCommand}</span>
                    )}
                    <span className="truncate wf-turn-prompt" title={turn.promptPreview}>
                      {turn.promptPreview}
                    </span>
                  </span>

                  <span className="wf-turn-meta tabular">
                    {attentionItems.length > 0 && (
                      <span
                        className="badge badge-danger"
                        title={`Not followed by a successful retry: ${stepList(attentionItems)}`}
                      >
                        {attentionItems.length === 1
                          ? `Step ${attentionItems[0].stepIndex} needs attention`
                          : `${attentionItems.length} need attention`}
                      </span>
                    )}
                    {recoveredCount > 0 && (
                      <span
                        className="badge badge-neutral"
                        title={`Retried successfully: ${stepList(errorItems.filter(isRecovered))}`}
                      >
                        {recoveredCount} recovered
                      </span>
                    )}
                    {cacheMissCount > 0 && (
                      <span className="badge badge-warning">Cache miss</span>
                    )}
                    <span style={{ color: "var(--txt-tertiary)" }}>
                      {items.length} step{items.length === 1 ? "" : "s"}
                    </span>
                    {turn.inputTokens > 0 && (
                      <span style={{ color: "var(--txt-secondary)" }}>
                        +{fmtK(turn.inputTokens)} new
                      </span>
                    )}
                    <strong title={activeSub}>{fmtDuration(turn.activeMs)}</strong>
                  </span>
                </button>

                {isTurnOpen && (
                  <div className="wf-turn-body">
                    <div className="wf-turn-legend">
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                        {modelsUsed.length > 1 ? (
                          modelsUsed.slice(0, 4).map((m) => (
                            <span
                              key={m}
                              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                            >
                              <span
                                style={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: 2,
                                  background: modelColors.get(m) ?? getModelColor(m)
                                }}
                              />
                              {m}
                            </span>
                          ))
                        ) : (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <span
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: 2,
                                background: "var(--chart-model)"
                              }}
                            />
                            Model
                          </span>
                        )}
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <span
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: 2,
                              background: "var(--chart-skill)"
                            }}
                          />
                          Skill
                        </span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <span
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: 2,
                              background: "var(--chart-cache)"
                            }}
                          />
                          Tool
                        </span>
                        {hasSubagent && (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <span
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: 2,
                                background: "var(--chart-subagent)"
                              }}
                            />
                            Subagent
                          </span>
                        )}
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <span
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: 2,
                              background: "var(--chart-error)"
                            }}
                          />
                          Error
                        </span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        {attentionItems.length > 0 && !globalErrorsOnly && (
                          <button
                            type="button"
                            className={`wf-turn-error-filter ${turnFilter === "attention" ? "active" : ""}`}
                            aria-pressed={turnFilter === "attention"}
                            onClick={() =>
                              toggleTurnFilter(turn.turnIndex, "attention", attentionItems)
                            }
                          >
                            Needs attention ({attentionItems.length})
                            {turnFilter === "attention" ? " ✓" : ""}
                          </button>
                        )}
                        {errorCount > 0 && !globalErrorsOnly && recoveredCount > 0 && (
                          <button
                            type="button"
                            className={`wf-turn-error-filter is-secondary ${turnFilter === "all" ? "active" : ""}`}
                            aria-pressed={turnFilter === "all"}
                            onClick={() => toggleTurnFilter(turn.turnIndex, "all", attentionItems)}
                          >
                            All errors ({errorCount}){turnFilter === "all" ? " ✓" : ""}
                          </button>
                        )}
                        <span className="tabular" style={{ color: "var(--txt-tertiary)" }}>
                          0s → {fmtDuration(turnTimelineMs)}
                        </span>
                      </div>
                    </div>

                    {visibleItems.length === 0 ? (
                      <div
                        style={{
                          padding: "10px 12px",
                          fontSize: 12,
                          color: "var(--txt-tertiary)"
                        }}
                      >
                        No step telemetry recorded for this turn.
                      </div>
                    ) : (
                      visibleItems.map((item) => {
                        const leftPct = Math.max(
                          0,
                          Math.min(97, (item.activeOffsetMs / turnTimelineMs) * 100)
                        );
                        const widthPct = Math.max(
                          item.isError ? 2.5 : 1.5,
                          Math.min(
                            100 - leftPct,
                            (item.durationMs / turnTimelineMs) * 100
                          )
                        );
                        const isSelected = selectedId === item.id;
                        const recovered = item.isError && isRecovered(item);

                        return (
                          <React.Fragment key={item.id}>
                            <button
                              type="button"
                              aria-expanded={isSelected}
                              onClick={() =>
                                setSelectedId((prev) =>
                                  prev === item.id ? null : item.id
                                )
                              }
                              className={`wf-row ${isSelected ? "selected" : ""} ${item.isError ? "is-error" : ""} ${recovered ? "is-recovered" : ""}`}
                            >
                              <div className="wf-label">
                                <span
                                  className={`truncate ${item.isError && !recovered ? "wf-label-name-error" : ""}`}
                                  style={{
                                    fontWeight: isSelected || (item.isError && !recovered) ? 600 : 400
                                  }}
                                  title={item.name}
                                >
                                  {item.name}
                                </span>
                                {item.isError ? (
                                  <span
                                    className={`badge ${recovered ? "badge-neutral" : "badge-danger wf-badge-attention"}`}
                                    title={
                                      recovered
                                        ? "Failed, then the agent retried successfully"
                                        : "Failed and was not followed by a successful retry"
                                    }
                                  >
                                    {recovered ? "Recovered" : "Needs attention"}
                                  </span>
                                ) : (
                                  <span className={`badge badge-${item.badgeVariant}`}>
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              <div className="wf-track">
                                <div
                                  className={`wf-bar ${item.isError ? "is-error" : ""}`}
                                  style={{
                                    left: `${leftPct.toFixed(2)}%`,
                                    width: `${widthPct.toFixed(2)}%`,
                                    background: item.barColor
                                  }}
                                />
                              </div>
                              <div
                                className="tabular text-right"
                                style={{ width: 58, flexShrink: 0, fontWeight: 500 }}
                              >
                                {fmtDuration(item.displayDurationMs ?? item.durationMs)}
                              </div>
                            </button>

                            {isSelected && (() => {
                              const metrics = (
                                <div className="wf-step-detail-metrics tabular">
                                  <span>
                                    Duration: <strong>{fmtDuration(item.displayDurationMs ?? item.durationMs)}</strong>
                                  </span>
                                  <span>
                                    Size: <strong>{item.outputLabel}</strong>
                                  </span>
                                  <span>
                                    Direct: <strong>+{fmtK(item.directTokens)}</strong>
                                  </span>
                                  {item.compoundedTokens > 0 && (
                                    <span style={{ color: "var(--txt-info)" }}>
                                      Cache Carry:{" "}
                                      <strong>+{fmtK(item.compoundedTokens)}</strong>
                                    </span>
                                  )}
                                </div>
                              );

                              if (!item.isError) {
                                const expectedTriage =
                                  item.triage?.verdict === "expected" ? item.triage : null;
                                return (
                                  <div className="wf-step-detail">
                                    <div className="wf-step-detail-main">
                                      <div>
                                        <span
                                          className={`badge badge-${item.badgeVariant}`}
                                          style={{ marginRight: 6 }}
                                        >
                                          Step {item.stepIndex}
                                        </span>
                                        <span style={{ color: "var(--txt-secondary)" }}>
                                          {expectedTriage ? expectedTriage.headline : item.why}
                                        </span>
                                      </div>
                                      {item.argsPreview && (
                                        <div
                                          className="truncate"
                                          style={{
                                            marginTop: 3,
                                            color: "var(--txt-tertiary)",
                                            fontSize: 11,
                                            fontFamily: "monospace"
                                          }}
                                          title={item.argsPreview}
                                        >
                                          {item.argsPreview}
                                        </div>
                                      )}
                                      {expectedTriage && (
                                        <dl className="wf-err-facts" style={{ marginTop: 6 }}>
                                          {expectedTriage.explanation && (
                                            <>
                                              <dt>Why</dt>
                                              <dd>{expectedTriage.explanation}</dd>
                                            </>
                                          )}
                                          {item.agentTake && (
                                            <>
                                              <dt>Agent</dt>
                                              <dd className="wf-err-take">“{item.agentTake}”</dd>
                                            </>
                                          )}
                                        </dl>
                                      )}
                                    </div>
                                    {metrics}
                                  </div>
                                );
                              }

                              const rawError = item.errorText || item.why;
                              const triage = item.triage ?? null;
                              const summary = triage
                                ? { headline: triage.headline, detail: triage.detail }
                                : summarizeToolError(rawError);
                              const fallbackExplanation = triage
                                ? null
                                : explainToolError(rawError, item.toolName);
                              const whyText = triage?.explanation ?? fallbackExplanation?.explanation ?? null;
                              const whyTitle = triage ? null : (fallbackExplanation?.title ?? null);
                              const outcome = errorOutcomes.get(item.id);
                              // Only offer web search when the error has a real,
                              // searchable signature (error code / exception class).
                              const searchQuery = triage?.searchQuery ?? null;
                              const showSearch = Boolean(onOpenExternalUrl && searchQuery);

                              return (
                                <div className="wf-step-detail is-error">
                                  <div className="wf-step-detail-main">
                                    <dl className="wf-err-facts">
                                      <dt>Tried</dt>
                                      <dd>
                                        <span className="badge badge-danger" style={{ marginRight: 6 }}>
                                          Step {item.stepIndex}
                                        </span>
                                        <code className="wf-err-attempt" title={item.argsPreview || item.name}>
                                          {item.toolName || item.name}
                                          {item.argsPreview ? ` · ${item.argsPreview}` : ""}
                                        </code>
                                      </dd>

                                      <dt>Failed</dt>
                                      <dd>
                                        <div className="wf-err-headline">{summary.headline}</div>
                                        {summary.detail && (
                                          <div className="wf-err-detail">{summary.detail}</div>
                                        )}
                                      </dd>

                                      {whyText && (
                                        <>
                                          <dt>Why</dt>
                                          <dd className="wf-err-why">
                                            {whyTitle && <strong>{whyTitle}. </strong>}
                                            {whyText}
                                          </dd>
                                        </>
                                      )}

                                      {item.agentTake && (
                                        <>
                                          <dt>Agent</dt>
                                          <dd className="wf-err-take" title="The agent's next message after this result">
                                            “{item.agentTake}”
                                          </dd>
                                        </>
                                      )}

                                      {outcome && (
                                        <>
                                          <dt>Next</dt>
                                          <dd>
                                            {outcome.kind === "recovered" && (
                                              <span className="wf-err-outcome is-ok">
                                                ✓ Recovered — retried at{" "}
                                                <button
                                                  type="button"
                                                  className="wf-link-btn"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    jumpToItem(outcome.itemId!);
                                                  }}
                                                >
                                                  Step {outcome.stepIndex}
                                                </button>{" "}
                                                and it succeeded. Likely harmless.
                                              </span>
                                            )}
                                            {outcome.kind === "failed_again" && (
                                              <span className="wf-err-outcome is-bad">
                                                ✗ Failed again at{" "}
                                                <button
                                                  type="button"
                                                  className="wf-link-btn"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    jumpToItem(outcome.itemId!);
                                                  }}
                                                >
                                                  Step {outcome.stepIndex}
                                                </button>
                                                . Worth investigating.
                                              </span>
                                            )}
                                            {outcome.kind === "moved_on" && (
                                              <span className="wf-err-outcome">
                                                Not retried — the agent continued with other steps.
                                              </span>
                                            )}
                                            {outcome.kind === "turn_ended" && (
                                              <span className="wf-err-outcome is-bad">
                                                The turn ended right after this error.
                                              </span>
                                            )}
                                          </dd>
                                        </>
                                      )}
                                    </dl>

                                    <details className="wf-err-raw">
                                      <summary>Full error output</summary>
                                      <pre>{rawError}</pre>
                                    </details>

                                    {(onTroubleshootPrompt || showSearch || onCopyText) && (
                                      <div className="wf-error-actions">
                                        {onTroubleshootPrompt && (
                                          <button
                                            type="button"
                                            className="wf-link-btn"
                                            title={
                                              canStartConversation
                                                ? "Create a new conversation with this question and open it"
                                                : undefined
                                            }
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              const toolLabel = item.toolName || item.name;
                                              onTroubleshootPrompt(
                                                buildStepErrorPrompt({
                                                  stepIndex: item.stepIndex,
                                                  toolName: toolLabel,
                                                  errorText: rawError,
                                                  argsPreview: item.argsPreview || undefined,
                                                  conversationTitle,
                                                  conversationId
                                                }),
                                                {
                                                  title: `Explain Step ${item.stepIndex} error (${toolLabel})`,
                                                  sourceConversationId: conversationId,
                                                  projectPath
                                                }
                                              );
                                            }}
                                          >
                                            {canStartConversation
                                              ? "Ask agent in new chat"
                                              : canSendMessage
                                                ? "Ask agent about this"
                                                : "Copy question for agent"}
                                          </button>
                                        )}
                                        {showSearch && searchQuery && (
                                          <button
                                            type="button"
                                            className="wf-link-btn"
                                            title={`Search Google for: ${searchQuery}`}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              onOpenExternalUrl!(buildGoogleSearchUrl(searchQuery));
                                            }}
                                          >
                                            Search the web for “{searchQuery}”
                                          </button>
                                        )}
                                        {onCopyText && (
                                          <button
                                            type="button"
                                            className="wf-link-btn"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              onCopyText(rawError, "Copied error text to clipboard.");
                                            }}
                                          >
                                            Copy error
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                  {metrics}
                                </div>
                              );
                            })()}
                          </React.Fragment>
                        );
                      })
                    )}
                  </div>
                )}
              </React.Fragment>
            );
          }
        )}
      </div>
    </div>
  );
};
