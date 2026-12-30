import React, { useEffect, useMemo, useState } from "react";
import {
  ALL_HOSTS_FILTER,
  formatHostLabel,
  LOCAL_HOST_ID
} from "../../shared/hosts";
import type {
  ActivityBucket,
  ActivityGranularity,
  ActivitySeries
} from "../../shared/types";
import { fmtK } from "../format";
import {
  buildHostVisualMap,
  getHostVisual,
  type HostPatternId,
  type HostVisualStyle
} from "../hostColors";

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

export interface ComputedActivitySegment {
  hostId: string;
  label: string;
  color: string;
  pattern: HostPatternId;
  value: number;
  sharePct: number;
}

export interface ComputedActivityBar {
  bucket: ActivityBucket;
  value: number;
  heightPct: number;
  readout: string;
  segments: ComputedActivitySegment[];
}

function formatChatCount(count: number): string {
  return `${count} ${count === 1 ? "chat" : "chats"}`;
}

export function computeActivityRibbonBars(
  series: ActivitySeries,
  mode: ActivityChartMode,
  hostVisualMap?: Map<string, HostVisualStyle>
): ComputedActivityBar[] {
  const buckets = series.buckets ?? [];
  if (buckets.length === 0) return [];

  const hosts = series.hosts ?? [];
  const isMultiHost = hosts.length > 1;
  const visualMap = isMultiHost
    ? (hostVisualMap ?? buildHostVisualMap(hosts.map((h) => h.hostId)))
    : undefined;
  const runningByHost = new Map<string, number>();

  let running = 0;
  const rawTotals: number[] = [];
  const rawHostValues: Array<Map<string, number>> = [];

  for (const bucket of buckets) {
    const tokens = Math.max(0, Number(bucket.totalTokens) || 0);
    if (mode === "cumulative") {
      running += tokens;
      rawTotals.push(running);
    } else {
      rawTotals.push(tokens);
    }

    if (isMultiHost) {
      const hostVals = new Map<string, number>();
      for (const h of hosts) {
        const bVal = Math.max(
          0,
          Number(bucket.byHost?.[h.hostId]?.totalTokens) || 0
        );
        if (mode === "cumulative") {
          const next = (runningByHost.get(h.hostId) ?? 0) + bVal;
          runningByHost.set(h.hostId, next);
          hostVals.set(h.hostId, next);
        } else {
          hostVals.set(h.hostId, bVal);
        }
      }
      rawHostValues.push(hostVals);
    }
  }

  const maxVal = rawTotals.reduce((m, v) => (v > m ? v : m), 0);

  return buckets.map((bucket, idx) => {
    const value = rawTotals[idx];
    const heightPct =
      maxVal <= 0 || value <= 0
        ? 0
        : Math.max(4, Math.min(100, Math.round((value / maxVal) * 1000) / 10));

    const segments: ComputedActivitySegment[] = [];
    if (isMultiHost && visualMap) {
      const hostVals = rawHostValues[idx];
      for (const h of hosts) {
        const segValue = hostVals.get(h.hostId) ?? 0;
        if (segValue <= 0) continue;
        const visual = getHostVisual(h.hostId, visualMap);
        segments.push({
          hostId: h.hostId,
          label: h.label,
          color: visual.color,
          pattern: visual.pattern,
          value: segValue,
          sharePct:
            value > 0 ? Math.round((segValue / value) * 1000) / 10 : 0
        });
      }
    }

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

    if (isMultiHost && segments.length > 0) {
      readout += ` — ${segments.map((s) => `${s.label} ${fmtK(s.value)}`).join(", ")}`;
    }

    return {
      bucket,
      value,
      heightPct,
      readout,
      segments
    };
  });
}

export const TokenActivityRibbon: React.FC<{
  series: ActivitySeries;
  rangeLabel: string;
  quotaMode?: boolean;
  knownHosts?: Array<{ hostId: string; label: string }>;
  activeHostId?: string;
}> = ({
  series,
  rangeLabel,
  quotaMode = false,
  knownHosts,
  activeHostId
}) => {
  const [mode, setMode] = useState<ActivityChartMode>("daily");
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [hoveredHostId, setHoveredHostId] = useState<string | null>(null);
  const [pinnedHostId, setPinnedHostId] = useState<string | null>(null);

  const hosts = series.hosts ?? [];
  const isAllHostsView = !activeHostId || activeHostId === ALL_HOSTS_FILTER;
  const isMultiHost = isAllHostsView && hosts.length > 1;
  const seriesHostIdsKey = hosts.map((h) => h.hostId).join("|");

  const allKnownHosts = useMemo(() => {
    const byId = new Map<string, string>();
    for (const kh of knownHosts ?? []) {
      const id = kh.hostId?.trim();
      if (!id || id === ALL_HOSTS_FILTER) continue;
      if (!byId.has(id)) {
        byId.set(id, kh.label?.trim() || formatHostLabel(id));
      }
    }
    for (const sh of hosts) {
      const id = sh.hostId?.trim();
      if (!id || id === ALL_HOSTS_FILTER) continue;
      if (!byId.has(id)) {
        byId.set(id, sh.label?.trim() || formatHostLabel(id));
      }
    }
    if (activeHostId && activeHostId !== ALL_HOSTS_FILTER && !byId.has(activeHostId)) {
      byId.set(activeHostId, formatHostLabel(activeHostId));
    }
    if (byId.size === 0) {
      byId.set(LOCAL_HOST_ID, "Local");
    }
    return Array.from(byId.entries()).map(([hostId, label]) => ({
      hostId,
      label
    }));
  }, [knownHosts, seriesHostIdsKey, activeHostId]);

  const allKnownHostIdsKey = allKnownHosts.map((h) => h.hostId).join("|");

  useEffect(() => {
    setActiveIdx(null);
  }, [rangeLabel, series.granularity, series.buckets.length]);

  useEffect(() => {
    setHoveredHostId(null);
    setPinnedHostId((prev) =>
      prev && hosts.some((h) => h.hostId === prev) ? prev : null
    );
  }, [seriesHostIdsKey, activeHostId]);

  const hostVisualMap = useMemo(
    () => buildHostVisualMap(allKnownHosts.map((h) => h.hostId)),
    [allKnownHostIdsKey]
  );

  const singleHostId = !isMultiHost
    ? activeHostId && activeHostId !== ALL_HOSTS_FILTER
      ? activeHostId
      : (hosts[0]?.hostId ?? LOCAL_HOST_ID)
    : null;
  const singleHostVisual = getHostVisual(singleHostId, hostVisualMap);
  const singleHostLabel = singleHostId
    ? (allKnownHosts.find((h) => h.hostId === singleHostId)?.label ??
      formatHostLabel(singleHostId))
    : null;
  const showSingleHostTag =
    !isMultiHost &&
    allKnownHosts.length > 1 &&
    Boolean(activeHostId && activeHostId !== ALL_HOSTS_FILTER && singleHostLabel);

  const bars = useMemo(
    () => computeActivityRibbonBars(series, mode, hostVisualMap),
    [series, mode, hostVisualMap]
  );

  const hasAnyTokens = useMemo(
    () => bars.some((b) => b.value > 0),
    [bars]
  );

  const windowTotalTokens = useMemo(
    () =>
      isMultiHost
        ? hosts.reduce((sum, h) => sum + Math.max(0, Number(h.totalTokens) || 0), 0)
        : 0,
    [isMultiHost, hosts]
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

  const focusedHostId = isMultiHost ? (hoveredHostId ?? pinnedHostId) : null;
  const focusedHost = focusedHostId
    ? hosts.find((h) => h.hostId === focusedHostId) ?? null
    : null;
  const pinnedHost = pinnedHostId
    ? hosts.find((h) => h.hostId === pinnedHostId) ?? null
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

  const renderReadout = () => {
    if (activeBar && isMultiHost && activeBar.segments.length > 0) {
      const sortedSegs = [...activeBar.segments].sort((a, b) => b.value - a.value);
      const visibleSegs = sortedSegs.slice(0, 4);
      const hiddenCount = sortedSegs.length - visibleSegs.length;
      const summaryText =
        mode === "cumulative"
          ? `Through ${activeBar.bucket.label} · ${fmtK(activeBar.value)} cumulative`
          : `${activeBar.bucket.label} · ${fmtK(activeBar.value)} · ${formatChatCount(activeBar.bucket.chatCount)}`;

      return (
        <>
          <span className="activity-readout-summary">{summaryText}</span>
          <span className="activity-readout-hosts">
            {visibleSegs.map((seg) => (
              <span
                key={seg.hostId}
                className={`activity-readout-host${focusedHostId && seg.hostId !== focusedHostId ? " is-dimmed" : ""}`}
              >
                <span
                  className={`activity-host-swatch host-pattern-${seg.pattern}`}
                  style={{ backgroundColor: seg.color }}
                  aria-hidden="true"
                />
                <span>
                  {seg.label} {fmtK(seg.value)}
                </span>
              </span>
            ))}
            {hiddenCount > 0 && (
              <span className="activity-readout-host">+{hiddenCount} more</span>
            )}
          </span>
        </>
      );
    }

    if (activeBar) {
      return activeBar.readout;
    }

    if (isMultiHost && focusedHost) {
      const focusedVisual = getHostVisual(focusedHost.hostId, hostVisualMap);
      const shareText =
        windowTotalTokens > 0
          ? ` (${Math.round((focusedHost.totalTokens / windowTotalTokens) * 100)}%)`
          : "";
      return (
        <span className="activity-readout-host activity-readout-summary">
          <span
            className={`activity-host-swatch host-pattern-${focusedVisual.pattern}`}
            style={{ backgroundColor: focusedVisual.color }}
            aria-hidden="true"
          />
          <span>
            {focusedHost.label} · {fmtK(focusedHost.totalTokens)}
            {shareText} · {formatChatCount(focusedHost.chatCount)}
          </span>
        </span>
      );
    }

    return idleReadout;
  };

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
          {showSingleHostTag && (
            <span
              className="activity-single-host-tag"
              data-host-id={singleHostId ?? undefined}
              title={`Showing token activity for ${singleHostLabel}`}
            >
              <span
                className={`activity-host-swatch host-pattern-${singleHostVisual.pattern}`}
                style={{ backgroundColor: singleHostVisual.color }}
                aria-hidden="true"
              />
              <span>{singleHostLabel}</span>
            </span>
          )}
          <span className="activity-ribbon-readout" aria-live="polite">
            {renderReadout()}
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
              {isMultiHost && bar.segments.length > 0 ? (
                <span
                  className={`activity-bar-fill activity-bar-stack${
                    bar.heightPct >= 10 && bar.segments.length > 1
                      ? " has-min-seg"
                      : ""
                  }`}
                  style={{ height: `${bar.heightPct}%` }}
                  aria-hidden="true"
                >
                  {bar.segments.map((seg) => (
                    <span
                      key={seg.hostId}
                      className={`activity-bar-segment host-pattern-${seg.pattern}${
                        focusedHostId && seg.hostId !== focusedHostId
                          ? " is-dimmed"
                          : ""
                      }`}
                      style={{
                        flexGrow: seg.value,
                        backgroundColor: seg.color
                      }}
                      data-host-id={seg.hostId}
                    />
                  ))}
                </span>
              ) : (
                <span
                  className={`activity-bar-fill host-pattern-${singleHostVisual.pattern}`}
                  style={{
                    height: `${bar.heightPct}%`,
                    backgroundColor: singleHostVisual.color
                  }}
                  data-host-id={singleHostId ?? LOCAL_HOST_ID}
                  aria-hidden="true"
                />
              )}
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

      {isMultiHost && (
        <div className="activity-host-legend">
          <div
            className="activity-host-legend-items"
            role="group"
            aria-label="Highlight server in chart"
          >
            {hosts.map((host) => {
              const total = Math.max(0, Number(host.totalTokens) || 0);
              const isZero = total <= 0;
              const isPinned = pinnedHostId === host.hostId;
              const isDimmed = Boolean(
                focusedHostId && focusedHostId !== host.hostId
              );
              const sharePct =
                windowTotalTokens > 0
                  ? Math.round((total / windowTotalTokens) * 100)
                  : 0;
              const hostVisual = getHostVisual(host.hostId, hostVisualMap);
              const cls = [
                "activity-host-legend-item",
                isPinned ? "is-pinned" : "",
                isDimmed ? "is-dimmed" : "",
                isZero ? "is-zero" : ""
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <button
                  key={host.hostId}
                  type="button"
                  className={cls}
                  aria-pressed={isPinned}
                  title={
                    isPinned
                      ? `Pinned ${host.label} (${fmtK(total)}, ${sharePct}%) — click to clear`
                      : isZero
                        ? `${host.label}: 0 tokens in this window`
                        : `Hover to highlight ${host.label} · Click to pin`
                  }
                  onMouseEnter={() => setHoveredHostId(host.hostId)}
                  onMouseLeave={() =>
                    setHoveredHostId((prev) =>
                      prev === host.hostId ? null : prev
                    )
                  }
                  onFocus={() => setHoveredHostId(host.hostId)}
                  onBlur={() =>
                    setHoveredHostId((prev) =>
                      prev === host.hostId ? null : prev
                    )
                  }
                  onClick={() =>
                    setPinnedHostId((prev) =>
                      prev === host.hostId ? null : host.hostId
                    )
                  }
                >
                  <span
                    className={`activity-host-swatch host-pattern-${hostVisual.pattern}`}
                    style={{
                      backgroundColor: hostVisual.color
                    }}
                    aria-hidden="true"
                  />
                  <span className="activity-host-legend-label">{host.label}</span>
                  <span className="activity-host-legend-meta tabular">
                    {isZero ? "0" : `${fmtK(total)} · ${sharePct}%`}
                  </span>
                </button>
              );
            })}
          </div>
          <span className="activity-host-legend-hint">
            {pinnedHost
              ? `Pinned: ${pinnedHost.label} (click to clear)`
              : "Hover to highlight · Click to pin"}
          </span>
        </div>
      )}
    </section>
  );
};
