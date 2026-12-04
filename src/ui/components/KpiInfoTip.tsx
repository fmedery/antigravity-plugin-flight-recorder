import React from "react";
import { KpiPopover } from "./KpiPopover";

export interface KpiInfoFact {
  label: string;
  value: string;
}

export interface KpiInfoTipProps {
  idPrefix: string;
  label: React.ReactNode;
  ariaLabel: string;
  title: string;
  summary: string;
  facts?: readonly KpiInfoFact[];
  note?: string;
  variant?: "sub" | "unit";
}

/**
 * Lightweight hover/focus/click popover trigger for KPI units, sub-labels, and insight labels.
 */
export const KpiInfoTip: React.FC<KpiInfoTipProps> = ({
  idPrefix,
  label,
  ariaLabel,
  title,
  summary,
  facts,
  note,
  variant = "sub"
}) => (
  <KpiPopover
    idPrefix={idPrefix}
    wrapClassName={variant === "sub" ? "kpi-help-wrap-flexible" : undefined}
    triggerClassName={variant === "unit" ? "kpi-unit kpi-unit-tip" : "kpi-sub-tip"}
    triggerAriaLabel={ariaLabel}
    triggerContent={label}
  >
    <div className="kpi-help-title">{title}</div>
    <div className="kpi-help-row">{summary}</div>
    {facts && facts.length > 0 && (
      <dl className="kpi-info-facts">
        {facts.map((fact) => (
          <React.Fragment key={fact.label}>
            <dt>{fact.label}</dt>
            <dd className="tabular">{fact.value}</dd>
          </React.Fragment>
        ))}
      </dl>
    )}
    {note && <div className="kpi-help-row kpi-help-impact">{note}</div>}
  </KpiPopover>
);
