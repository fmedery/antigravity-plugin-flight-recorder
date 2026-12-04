import React from "react";
import {
  PCT_SCALE_BANDS,
  TOOL_ERROR_SCALE_BANDS,
  classifyPctStatus,
  classifyToolErrorStatus,
  type PctScaleKind
} from "../format";
import { KpiPopover, PctScaleLegend } from "./KpiPopover";

export interface KpiStatusPillProps {
  kind: PctScaleKind;
  ratio: number;
  pillLabel: string;
  title: string;
  detail: string;
}

export const KpiStatusPill: React.FC<KpiStatusPillProps> = ({
  kind,
  ratio,
  pillLabel,
  title,
  detail
}) => {
  const status = classifyPctStatus(kind, ratio);
  const bands = PCT_SCALE_BANDS[kind];

  return (
    <KpiPopover
      idPrefix={`kpi-status-${kind}`}
      triggerClassName={`badge badge-${status.tone} kpi-status-pill`}
      triggerAriaLabel={`${pillLabel} — ${status.label} (${status.colorLabel}). Show color scale`}
      triggerContent={
        <>
          <span className="kpi-status-glyph" aria-hidden="true">
            {status.glyph}
          </span>
          <span>{pillLabel}</span>
        </>
      }
    >
      <div className="kpi-help-title kpi-status-pop-head">
        <span>{title}</span>
        <span className={`badge badge-${status.tone} kpi-status-pop-badge`}>
          <span className="kpi-status-glyph" aria-hidden="true">
            {status.glyph}
          </span>
          <span>
            {status.label} ({status.pct}%)
          </span>
        </span>
      </div>
      <div className="kpi-help-row">{detail}</div>
      <PctScaleLegend
        title="Color scale"
        bands={bands}
        activeTone={status.tone}
      />
    </KpiPopover>
  );
};

export interface KpiToolErrorPillProps {
  errorCount: number;
  totalToolCalls: number;
  sessionCount: number;
  chatCount: number;
  subagentCount: number;
  swarmCount?: number;
}

export const KpiToolErrorPill: React.FC<KpiToolErrorPillProps> = ({
  errorCount,
  totalToolCalls,
  sessionCount,
  chatCount,
  subagentCount,
  swarmCount = 0
}) => {
  const status = classifyToolErrorStatus(errorCount, totalToolCalls, sessionCount);
  const pillLabel =
    errorCount > 0
      ? `${errorCount} tool error${errorCount === 1 ? "" : "s"}`
      : "No tool errors";
  const badgeText =
    errorCount > 0
      ? status.errorRatePct !== null
        ? `${status.label} (${status.errorRatePct}%)`
        : `${status.label} (${errorCount})`
      : status.label;

  const avgPerSession =
    errorCount > 0
      ? ` (~${status.errorsPerSession.toFixed(1)}/session across ${chatCount} root chat${chatCount === 1 ? "" : "s"}${subagentCount > 0 ? ` + ${subagentCount} sub` : ""}${swarmCount > 0 ? `, ${swarmCount} swarm${swarmCount === 1 ? "" : "s"}` : ""})`
      : "";
  const detail =
    errorCount > 0
      ? `${errorCount} failed tool, CLI, MCP, or skill-file call${errorCount === 1 ? "" : "s"}${
          totalToolCalls > 0 && status.errorRatePct !== null
            ? ` out of ${totalToolCalls} tool calls (${status.errorRatePct}% error rate)`
            : ""
        }${avgPerSession}.`
      : `0 tool, CLI, MCP, or skill-file errors across ${totalToolCalls} recorded tool call${totalToolCalls === 1 ? "" : "s"} (${chatCount} root chat${chatCount === 1 ? "" : "s"}${subagentCount > 0 ? ` + ${subagentCount} sub` : ""}).`;

  const impact =
    errorCount > 0
      ? "High counts often reflect recurring CLI/MCP errors, broken skill paths, or repeated test failures — open Usage -> Plugins & Skills or Tools to inspect error previews."
      : "All recorded tool, CLI, MCP, and skill-file calls completed without error.";

  return (
    <KpiPopover
      idPrefix="kpi-status-toolErrors"
      triggerClassName={`badge badge-${status.tone} kpi-status-pill`}
      triggerAriaLabel={`${pillLabel} — ${status.label} (${status.colorLabel}). Show color scale`}
      triggerContent={
        <>
          <span className="kpi-status-glyph" aria-hidden="true">
            {status.glyph}
          </span>
          <span>{pillLabel}</span>
        </>
      }
    >
      <div className="kpi-help-title kpi-status-pop-head">
        <span>Tool Errors</span>
        <span className={`badge badge-${status.tone} kpi-status-pop-badge`}>
          <span className="kpi-status-glyph" aria-hidden="true">
            {status.glyph}
          </span>
          <span>{badgeText}</span>
        </span>
      </div>
      <div className="kpi-help-row">{detail}</div>
      <PctScaleLegend
        title="Color scale"
        bands={TOOL_ERROR_SCALE_BANDS}
        activeTone={status.tone}
      />
      <div className="kpi-help-row kpi-help-impact">{impact}</div>
    </KpiPopover>
  );
};
