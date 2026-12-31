import React from "react";
import { KpiPopover } from "./KpiPopover";

export type BadgeInfoVariant =
  | "info"
  | "warning"
  | "danger"
  | "success"
  | "neutral"
  | "swarm";

export type BadgeImpactTone = "positive" | "negative" | "warning" | "neutral";

export interface BadgeInfoTipProps {
  idPrefix: string;
  label: React.ReactNode;
  ariaLabel?: string;
  title: string;
  meaning: string;
  impactLead?: string;
  impact?: string;
  impactTone?: BadgeImpactTone;
  badgeVariant?: BadgeInfoVariant;
  triggerVariant?: "badge" | "metric";
  extraTriggerClassName?: string;
  wrapClassName?: string;
}

/**
 * Compact 2-part hover/focus/click explanation bubble for inline badges and step metrics:
 * 1) What it means (above hairline divider)
 * 2) Impact — positive, warning, negative, or neutral (below hairline divider)
 */
export const BadgeInfoTip: React.FC<BadgeInfoTipProps> = ({
  idPrefix,
  label,
  ariaLabel,
  title,
  meaning,
  impactLead,
  impact,
  impactTone = "neutral",
  badgeVariant = "neutral",
  triggerVariant = "badge",
  extraTriggerClassName,
  wrapClassName
}) => {
  const triggerClassName =
    triggerVariant === "metric"
      ? `wf-metric-tip${extraTriggerClassName ? ` ${extraTriggerClassName}` : ""}`
      : `badge badge-${badgeVariant} badge-info-tip${
          extraTriggerClassName ? ` ${extraTriggerClassName}` : ""
        }`;

  const resolvedAriaLabel =
    ariaLabel ?? (typeof label === "string" ? `${label} — ${title}` : title);

  return (
    <KpiPopover
      idPrefix={idPrefix}
      wrapClassName={wrapClassName}
      triggerClassName={triggerClassName}
      triggerAriaLabel={resolvedAriaLabel}
      triggerContent={label}
    >
      <div className="kpi-help-title">{title}</div>
      <div className="kpi-help-row">{meaning}</div>
      {(impactLead || impact) && (
        <div className="kpi-help-row kpi-help-impact">
          {impactLead && (
            <strong className={`badge-tip-lead is-${impactTone}`}>
              {impactLead}
              {impact ? " " : ""}
            </strong>
          )}
          {impact}
        </div>
      )}
    </KpiPopover>
  );
};
