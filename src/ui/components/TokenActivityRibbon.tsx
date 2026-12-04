import React, { useEffect, useMemo, useState } from "react";
import type {
  ActivityBucket,
  ActivityGranularity,
  ActivitySeries
} from "../../shared/types";
import { fmtK } from "../format";

export type ActivityChartMode = "daily" | "cumulative";

const GRANULARITY_MODE_META: Record<
  ActivityGranularity,
  { label: string; tooltip: string }
> = {
  "30m": {
    label: "30m",
    tooltip: "Show tokens per 30-minute interval"
  },
  hour: {
    label: "Hourly",
    tooltip: "Show tokens per hour"
  },
  day: {
    label: "Daily",
    tooltip: "Show tokens per day"
  },
  week: {
    label: "Weekly",
    tooltip: "Show tokens per week"
  },
  month: {
    label: "Monthly",
    tooltip: "Show tokens per month"
  }
};

/** Returns the per-interval toggle label matching the active bucket granularity. */
export function formatGranularityModeLabel(
  granularity: ActivityGranularity
): string {
  return GRANULARITY_MODE_META[granularity]?.label ?? "Daily";
}

function formatGranularityModeTooltip(
  granularity: ActivityGranularity
): string {
  return (
    GRANULARITY_MODE_META[granularity]?.tooltip ?? "Show tokens per interval"
  );
}

export interface ComputedActivityBar {
  bucket: ActivityBucket;
  value: number;
  heightPct: number;
  readout: string;
}

function formatChatCount(count: number): string {
  return `${count} ${count === 1 ? "chat" : "chats"}`;
}

export function computeActivityRibbonBars(
  series: ActivitySeries,
  mode: ActivityChartMode
): ComputedActivityBar[] {
  const buckets = series.buckets ?? [];
  if (buckets.length === 0) return [];

  let running = 0;
  const rawValues = buckets.map((bucket) => {
    const tokens = Math.max(0, Number(bucket.totalTokens) || 0);
    if (mode === "cumulative") {
      running += tokens;
      return running;
    }
    return tokens;
  });

  const maxVal = rawValues.reduce((m, v) => (v > m ? v : m), 0);

  return buckets.map((bucket, idx) => {
    const value = rawValues[idx];
    const heightPct =
      maxVal <= 0 || value <= 0
        ? 0
        : Math.max(4, Math.min(100, Math.round((value / maxVal) * 1000) / 10));

    let readout: string;
    if (mode === "cumulative") {
      readout =
        value <= 0
          ? `Through ${bucket.label} · 0 tokens`
          : `Through ${bucket.label} · ${fmtK(value)} cumulative`;
    } else if (value <= 0 && bucket.chatCount <= 0) {
      readout = `${bucket.label} · No activity`;
    } else if (value <= 0) {
      readout = `${bucket.label} · ${formatChatCount(bucket.chatCount)} (no token telemetry)`;
    } else {
      readout = `${bucket.label} · ${fmtK(value)} tokens (${fmtK(bucket.freshOutputTokens)} fresh+out) · ${formatChatCount(bucket.chatCount)}`;
    }

    return {
      bucket,
      value,
      heightPct,
      readout
    };
  });
}

export const TokenActivityRibbon: React.FC<{
  series: ActivitySeries;
  rangeLabel: string;
  quotaMode?: boolean;
}> = ({ series, rangeLabel, quotaMode = false }) => {
  const [mode, setMode] = useState<ActivityChartMode>("daily");
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  useEffect(() => {
    setActiveIdx(null);
  }, [rangeLabel, series.granularity, series.buckets.length]);

  const bars = useMemo(
    () => computeActivityRibbonBars(series, mode),
    [series, mode]
  );

  const hasAnyTokens = useMemo(
    () => bars.some((b) => b.value > 0),
    [bars]
  );

  const peakValue = useMemo(
    () =>
      mode === "daily"
        ? bars.reduce((m, b) => (b.value > m ? b.value : m), 0)
        : 0,
    [bars, mode]
  );

  const activeBar =
    activeIdx !== null && activeIdx >= 0 && activeIdx < bars.length
      ? bars[activeIdx]
      : null;

  const idleReadout = hasAnyTokens
    ? series.peakBucketTokens > 0 && series.peakBucketDate
      ? `${series.peakBucketLabel}: ${fmtK(series.peakBucketTokens)} on ${series.peakBucketDate}`
      : quotaMode
        ? "Hover or focus a bar to inspect token activity"
        : "Hover or focus a bar to inspect usage"
    : "No token activity in this window";

  const intervalLabel = formatGranularityModeLabel(series.granularity);
  const intervalTooltip = formatGranularityModeTooltip(series.granularity);

  const colStyle = useMemo(
    () =>
      ({
        gridTemplateColumns: `repeat(${Math.max(1, bars.length)}, minmax(0, 1fr))`
      }) as React.CSSProperties,
    [bars.length]
  );

  return (
    <section
      className="activity-ribbon"
      aria-label={`Token activity (${rangeLabel})`}
    >
      <div className="activity-ribbon-header">
        <div className="activity-ribbon-title-group">
          <h2 className="activity-ribbon-title">
            Token activity{" "}
            <span className="activity-ribbon-range">({rangeLabel})</span>
          </h2>
          <span className="activity-ribbon-readout" aria-live="polite">
            {activeBar ? activeBar.readout : idleReadout}
          </span>
        </div>
        <div
          className="activity-mode-toggle"
          role="group"
          aria-label="Token activity scale"
        >
          <button
            type="button"
            className={`activity-mode-btn${mode === "daily" ? " active" : ""}`}
            aria-pressed={mode === "daily"}
            title={intervalTooltip}
            onClick={() => setMode("daily")}
          >
            {intervalLabel}
          </button>
          <button
            type="button"
            className={`activity-mode-btn${mode === "cumulative" ? " active" : ""}`}
            aria-pressed={mode === "cumulative"}
            title="Show running total of tokens across the selected window"
            onClick={() => setMode("cumulative")}
          >
            Cumulative
          </button>
        </div>
      </div>

      <div
        className="activity-ribbon-bars"
        style={colStyle}
        role="group"
        aria-label="Token activity bars"
      >
        {bars.map((bar, idx) => {
          const isActive = activeIdx === idx;
          const isPeak =
            mode === "daily" && peakValue > 0 && bar.value === peakValue;
          const cls = [
            "activity-bar-track",
            bar.value === 0 ? "is-empty" : "",
            isPeak ? "is-peak" : "",
            isActive ? "is-active" : ""
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <button
              key={`${series.granularity}-${idx}`}
              type="button"
              className={cls}
              aria-label={bar.readout}
              title={bar.readout}
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() =>
                setActiveIdx((prev) => (prev === idx ? null : prev))
              }
              onFocus={() => setActiveIdx(idx)}
              onBlur={() =>
                setActiveIdx((prev) => (prev === idx ? null : prev))
              }
            >
              <span
                className="activity-bar-fill"
                style={{ height: `${bar.heightPct}%` }}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>

      <div className="activity-axis-row" style={colStyle} aria-hidden="true">
        {bars.map((bar, idx) => (
          <span
            key={`axis-${series.granularity}-${idx}`}
            className="activity-axis-tick"
          >
            {bar.bucket.axisLabel}
          </span>
        ))}
      </div>
    </section>
  );
};
