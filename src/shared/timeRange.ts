import { formatHostLabel, LOCAL_HOST_ID } from "./hosts.js";
import type {
  ActivityBucket,
  ActivityBucketHostBreakdown,
  ActivityGranularity,
  ActivityHostSummary,
  ActivitySeries,
  TimeRangePreset
} from "./types.js";

export interface TimeRangePresetOption {
  key: TimeRangePreset;
  label: string;
  longLabel: string;
}

export const FIVE_HOURS_MS = 5 * 60 * 60 * 1000;

export const TIME_RANGE_PRESETS: readonly TimeRangePresetOption[] = [
  { key: "5h", label: "5h", longLabel: "Last 5 hours" },
  { key: "today", label: "Today", longLabel: "Today" },
  { key: "7d", label: "7d", longLabel: "Last 7 days" },
  { key: "30d", label: "30d", longLabel: "Last 30 days" },
  { key: "all", label: "All time", longLabel: "All time" }
];

export interface TimeRangeQuery {
  preset?: TimeRangePreset;
  sinceMs?: number | null;
  untilMs?: number;
}

/**
 * Computes the local-calendar start timestamp (00:00:00.000) for a time-range
 * preset, returning `nowMs - 5h` for `"5h"` and `null` for `"all"`.
 */
export function computeLocalPresetSinceMs(
  preset: TimeRangePreset,
  nowMs = Date.now()
): number | null {
  if (preset === "all") return null;
  if (preset === "5h") return nowMs - FIVE_HOURS_MS;
  const d = new Date(nowMs);
  if (preset === "today") {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }
  const daysBack = preset === "7d" ? 6 : 29;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysBack).getTime();
}

/**
 * Resolves inclusive time-range bounds, honoring explicit client `sinceMs` when
 * supplied so client local midnight applies cleanly.
 */
export function resolveTimeRangeBounds(
  query?: TimeRangeQuery,
  nowMs = Date.now()
): {
  preset: TimeRangePreset;
  sinceMs: number | null;
  untilMs: number;
} {
  const preset = query?.preset ?? "all";
  const untilMs =
    typeof query?.untilMs === "number" &&
    Number.isFinite(query.untilMs) &&
    query.untilMs > 0
      ? query.untilMs
      : nowMs;

  if (preset === "all") {
    return { preset: "all", sinceMs: null, untilMs };
  }

  const explicitSince = query?.sinceMs;
  const sinceMs =
    typeof explicitSince === "number" &&
    Number.isFinite(explicitSince) &&
    explicitSince > 0
      ? explicitSince
      : computeLocalPresetSinceMs(preset, untilMs);

  return { preset, sinceMs, untilMs };
}

/**
 * Builds MCP tool arguments for a user-selected preset using the browser's
 * local calendar boundaries.
 */
export function buildClientTimeRangeArgs(
  preset: TimeRangePreset,
  nowMs = Date.now()
): { timeRange: TimeRangePreset; sinceMs?: number } {
  const sinceMs = computeLocalPresetSinceMs(preset, nowMs);
  return sinceMs !== null ? { timeRange: preset, sinceMs } : { timeRange: preset };
}

export interface PriorTimeRangeBounds {
  priorSinceMs: number;
  priorUntilMs: number;
  label: string;
}

/**
 * Computes the preceding comparison window `[priorSinceMs, priorUntilMs)`
 * matching the current preset's calendar span, or `null` for `"all"`.
 */
export function computePriorTimeRangeBounds(bounds: {
  preset: TimeRangePreset;
  sinceMs: number | null;
  untilMs: number;
}): PriorTimeRangeBounds | null {
  if (bounds.preset === "all" || bounds.sinceMs === null) {
    return null;
  }

  if (bounds.preset === "5h") {
    return {
      priorSinceMs: bounds.sinceMs - FIVE_HOURS_MS,
      priorUntilMs: bounds.sinceMs,
      label: "vs prior 5h"
    };
  }

  let days: number;
  let label: string;
  if (bounds.preset === "today") {
    days = 1;
    label = "vs yesterday";
  } else if (bounds.preset === "7d") {
    days = 7;
    label = "vs prior 7d";
  } else {
    days = 30;
    label = "vs prior 30d";
  }

  const d = new Date(bounds.sinceMs);
  const priorSinceMs = new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() - days
  ).getTime();

  return {
    priorSinceMs,
    priorUntilMs: bounds.sinceMs,
    label
  };
}

export interface StepTokenActivitySample {
  conversationId: string;
  hostId?: string;
  createdAtMs: number;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
}

export interface ConversationActivitySample {
  conversationId: string;
  hostId?: string;
  title: string;
  startedAtMs: number;
  endedAtMs: number;
  activeMs: number;
  hasTokenTelemetry: boolean;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  isSubagent?: boolean;
}

export interface BuildActivitySeriesOptions {
  includeHostBreakdown?: boolean;
  knownHosts?: Array<{ hostId: string; label: string }>;
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec"
] as const;

function localMidnightMs(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function localDayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatMonthDay(ms: number): string {
  const d = new Date(ms);
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`;
}

function formatMonthYear(ms: number): string {
  const d = new Date(ms);
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function formatClockHm(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function makeEmptyBucket(
  startMs: number,
  endMs: number,
  label: string,
  axisLabel: string
): ActivityBucket {
  return {
    startMs,
    endMs,
    label,
    axisLabel,
    totalTokens: 0,
    freshOutputTokens: 0,
    inputTokens: 0,
    cacheReadTokens: 0,
    outputTokens: 0,
    chatCount: 0
  };
}

function applySparseAxisLabels(
  buckets: ActivityBucket[],
  tickFormatter: (b: ActivityBucket) => string,
  strideOverride?: number
): void {
  const n = buckets.length;
  if (n === 0) return;
  if (n <= 7) {
    for (const b of buckets) {
      b.axisLabel = tickFormatter(b);
    }
    return;
  }
  const stride = strideOverride ?? Math.max(2, Math.ceil((n - 1) / 4));
  for (let i = 0; i < n; i++) {
    const isEdge = i === 0 || i === n - 1;
    const isTick = i % stride === 0 && n - 1 - i >= Math.max(2, Math.floor(stride / 2));
    buckets[i].axisLabel = isEdge || isTick ? tickFormatter(buckets[i]) : "";
  }
}

function buildBucketShells(
  steps: StepTokenActivitySample[],
  conversations: ConversationActivitySample[],
  bounds: { preset: TimeRangePreset; sinceMs: number | null; untilMs: number }
): {
  granularity: ActivityGranularity;
  peakBucketLabel: string;
  buckets: ActivityBucket[];
} {
  const untilMs =
    Number.isFinite(bounds.untilMs) && bounds.untilMs > 0 ? bounds.untilMs : Date.now();

  if (bounds.preset === "5h") {
    const rawStart = bounds.sinceMs ?? untilMs - FIVE_HOURS_MS;
    const windowStart = rawStart < untilMs ? rawStart : untilMs - FIVE_HOURS_MS;
    const span = Math.max(1, (untilMs - windowStart) / 10);
    const buckets: ActivityBucket[] = [];
    for (let i = 0; i < 10; i++) {
      const startMs = Math.round(windowStart + i * span);
      const endMs = i === 9 ? untilMs : Math.round(windowStart + (i + 1) * span);
      const label = `${formatClockHm(startMs)}–${formatClockHm(endMs)}`;
      const axisLabel =
        i === 0 || i === 3 || i === 6 || i === 9 ? formatClockHm(startMs) : "";
      buckets.push(makeEmptyBucket(startMs, endMs, label, axisLabel));
    }
    return { granularity: "30m", peakBucketLabel: "Peak 30m", buckets };
  }

  if (bounds.preset === "today") {
    const dayStart = bounds.sinceMs ?? localMidnightMs(untilMs);
    const startDate = new Date(dayStart);
    const nextMidnightMs = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate() + 1
    ).getTime();
    const observedSpanHours = Math.ceil(
      Math.max(0, Math.max(nextMidnightMs, untilMs) - dayStart) / HOUR_MS
    );
    const maxHours = Math.max(24, Math.min(25, observedSpanHours));
    const currentHour = Math.floor(Math.max(0, untilMs - dayStart) / HOUR_MS);
    const count = Math.min(maxHours, Math.max(6, currentHour + 1));
    const buckets: ActivityBucket[] = [];
    for (let i = 0; i < count; i++) {
      const startMs = dayStart + i * HOUR_MS;
      const endMs = dayStart + (i + 1) * HOUR_MS;
      const label = `${formatClockHm(startMs)}–${formatClockHm(endMs)}`;
      buckets.push(makeEmptyBucket(startMs, endMs, label, ""));
    }
    const stride = count <= 8 ? 2 : count <= 14 ? 3 : 4;
    applySparseAxisLabels(buckets, (b) => formatClockHm(b.startMs), stride);
    return { granularity: "hour", peakBucketLabel: "Peak hour", buckets };
  }

  if (bounds.preset === "7d") {
    const startBase = new Date(
      bounds.sinceMs ?? computeLocalPresetSinceMs("7d", untilMs) ?? localMidnightMs(untilMs)
    );
    const y = startBase.getFullYear();
    const m = startBase.getMonth();
    const d = startBase.getDate();
    const buckets: ActivityBucket[] = [];
    for (let i = 0; i < 7; i++) {
      const startMs = new Date(y, m, d + i).getTime();
      const endMs = new Date(y, m, d + i + 1).getTime();
      const label = formatMonthDay(startMs);
      buckets.push(makeEmptyBucket(startMs, endMs, label, label));
    }
    return { granularity: "day", peakBucketLabel: "Peak day", buckets };
  }

  if (bounds.preset === "30d") {
    const startBase = new Date(
      bounds.sinceMs ?? computeLocalPresetSinceMs("30d", untilMs) ?? localMidnightMs(untilMs)
    );
    const y = startBase.getFullYear();
    const m = startBase.getMonth();
    const d = startBase.getDate();
    const buckets: ActivityBucket[] = [];
    for (let i = 0; i < 30; i++) {
      const startMs = new Date(y, m, d + i).getTime();
      const endMs = new Date(y, m, d + i + 1).getTime();
      const label = formatMonthDay(startMs);
      const axisLabel =
        i === 0 || i === 7 || i === 14 || i === 21 || i === 29 ? label : "";
      buckets.push(makeEmptyBucket(startMs, endMs, label, axisLabel));
    }
    return { granularity: "day", peakBucketLabel: "Peak day", buckets };
  }

  // "all" preset: adaptive buckets capped at <= 30 bars
  let earliestMs = Number.POSITIVE_INFINITY;
  for (const s of steps) {
    if (s.createdAtMs > 0 && s.createdAtMs <= untilMs && s.createdAtMs < earliestMs) {
      earliestMs = s.createdAtMs;
    }
  }
  for (const c of conversations) {
    const candidate = c.startedAtMs > 0 ? c.startedAtMs : c.endedAtMs;
    if (candidate > 0 && candidate <= untilMs && candidate < earliestMs) {
      earliestMs = candidate;
    }
  }

  const u = new Date(untilMs);
  if (!Number.isFinite(earliestMs)) {
    const buckets: ActivityBucket[] = [];
    for (let i = 0; i < 7; i++) {
      const startMs = new Date(u.getFullYear(), u.getMonth(), u.getDate() - (6 - i)).getTime();
      const endMs = new Date(u.getFullYear(), u.getMonth(), u.getDate() - (5 - i)).getTime();
      const label = formatMonthDay(startMs);
      buckets.push(makeEmptyBucket(startMs, endMs, label, label));
    }
    return { granularity: "day", peakBucketLabel: "Peak day", buckets };
  }

  const endMid = localMidnightMs(untilMs);
  const startMid = localMidnightMs(earliestMs);
  const daySpan = Math.max(1, Math.round((endMid - startMid) / DAY_MS) + 1);

  if (daySpan <= 30) {
    const count = Math.min(30, Math.max(7, daySpan));
    const buckets: ActivityBucket[] = [];
    for (let i = 0; i < count; i++) {
      const offset = count - 1 - i;
      const startMs = new Date(u.getFullYear(), u.getMonth(), u.getDate() - offset).getTime();
      const endMs = new Date(u.getFullYear(), u.getMonth(), u.getDate() - offset + 1).getTime();
      const label = formatMonthDay(startMs);
      buckets.push(makeEmptyBucket(startMs, endMs, label, ""));
    }
    applySparseAxisLabels(buckets, (b) => b.label, count >= 24 ? 7 : undefined);
    return { granularity: "day", peakBucketLabel: "Peak day", buckets };
  }

  if (daySpan <= 180) {
    const startDate = new Date(startMid);
    const dowMondayZero = (startDate.getDay() + 6) % 7;
    const baseY = startDate.getFullYear();
    const baseM = startDate.getMonth();
    const baseD = startDate.getDate() - dowMondayZero;
    const rawBuckets: ActivityBucket[] = [];
    for (let w = 0; w < 60; w++) {
      const startMs = new Date(baseY, baseM, baseD + w * 7).getTime();
      if (startMs > endMid) break;
      const endMs = new Date(baseY, baseM, baseD + (w + 1) * 7).getTime();
      const label = `${formatMonthDay(startMs)}–${formatMonthDay(endMs - 1)}`;
      rawBuckets.push(makeEmptyBucket(startMs, endMs, label, ""));
    }
    const buckets = rawBuckets.length > 30 ? rawBuckets.slice(-30) : rawBuckets;
    applySparseAxisLabels(buckets, (b) => formatMonthDay(b.startMs));
    return { granularity: "week", peakBucketLabel: "Peak week", buckets };
  }

  const startDate = new Date(startMid);
  const totalMonths =
    (u.getFullYear() - startDate.getFullYear()) * 12 +
    (u.getMonth() - startDate.getMonth()) +
    1;
  const count = Math.min(30, Math.max(1, totalMonths));
  const buckets: ActivityBucket[] = [];
  for (let i = 0; i < count; i++) {
    const mOffset = count - 1 - i;
    const startMs = new Date(u.getFullYear(), u.getMonth() - mOffset, 1).getTime();
    const endMs = new Date(u.getFullYear(), u.getMonth() - mOffset + 1, 1).getTime();
    const label = formatMonthYear(startMs);
    buckets.push(makeEmptyBucket(startMs, endMs, label, ""));
  }
  applySparseAxisLabels(buckets, (b) => formatMonthYear(b.startMs));
  return { granularity: "month", peakBucketLabel: "Peak month", buckets };
}

function findBucketIndex(buckets: ActivityBucket[], ts: number): number {
  if (buckets.length === 0 || !Number.isFinite(ts) || ts <= 0) return -1;
  if (ts < buckets[0].startMs) return -1;
  const lastIdx = buckets.length - 1;
  for (let i = 0; i < lastIdx; i++) {
    if (ts >= buckets[i].startMs && ts < buckets[i].endMs) return i;
  }
  if (ts >= buckets[lastIdx].startMs && ts <= buckets[lastIdx].endMs) {
    return lastIdx;
  }
  return -1;
}

/**
 * Buckets real timestamped planner steps (with fallback to stepless/db-only
 * conversations) into a deterministic `ActivitySeries` for the Overview ribbon.
 */
export function buildActivitySeries(
  steps: StepTokenActivitySample[],
  conversations: ConversationActivitySample[],
  bounds: { preset: TimeRangePreset; sinceMs: number | null; untilMs: number },
  options?: BuildActivitySeriesOptions
): ActivitySeries {
  const { granularity, peakBucketLabel, buckets } = buildBucketShells(
    steps,
    conversations,
    bounds
  );
  const includeHostBreakdown = Boolean(options?.includeHostBreakdown);
  const normalizeHost = (id?: string): string =>
    (typeof id === "string" && id.trim()) || LOCAL_HOST_ID;

  const bucketChatSets = buckets.map(() => new Set<string>());
  const bucketHostMaps: Array<Map<string, ActivityBucketHostBreakdown>> =
    includeHostBreakdown ? buckets.map(() => new Map()) : [];
  const bucketHostChatSets: Array<Map<string, Set<string>>> =
    includeHostBreakdown ? buckets.map(() => new Map()) : [];
  const windowHostTotals = new Map<
    string,
    { totalTokens: number; freshOutputTokens: number }
  >();
  const windowHostChatSets = new Map<string, Set<string>>();

  const recordHostTokens = (
    idx: number,
    hostId: string,
    input: number,
    cacheRead: number,
    output: number
  ) => {
    if (!includeHostBreakdown) return;
    const total = input + cacheRead + output;
    const freshOut = input + output;
    let entry = bucketHostMaps[idx].get(hostId);
    if (!entry) {
      entry = {
        hostId,
        totalTokens: 0,
        freshOutputTokens: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        chatCount: 0
      };
      bucketHostMaps[idx].set(hostId, entry);
    }
    entry.inputTokens += input;
    entry.cacheReadTokens += cacheRead;
    entry.outputTokens += output;
    entry.freshOutputTokens += freshOut;
    entry.totalTokens += total;

    let win = windowHostTotals.get(hostId);
    if (!win) {
      win = { totalTokens: 0, freshOutputTokens: 0 };
      windowHostTotals.set(hostId, win);
    }
    win.totalTokens += total;
    win.freshOutputTokens += freshOut;
  };

  const recordHostChat = (
    idx: number,
    hostId: string,
    conversationId: string
  ) => {
    if (!includeHostBreakdown || !conversationId) return;
    let bucketChats = bucketHostChatSets[idx].get(hostId);
    if (!bucketChats) {
      bucketChats = new Set<string>();
      bucketHostChatSets[idx].set(hostId, bucketChats);
    }
    bucketChats.add(conversationId);

    let winChats = windowHostChatSets.get(hostId);
    if (!winChats) {
      winChats = new Set<string>();
      windowHostChatSets.set(hostId, winChats);
    }
    winChats.add(conversationId);
  };

  const activeDayKeys = new Set<string>();
  const convIdsWithAnyStep = new Set<string>();
  const convIdsWithWindowStep = new Set<string>();

  for (const s of steps) {
    const hasValidTs = Number.isFinite(s.createdAtMs) && s.createdAtMs > 0;
    if (s.conversationId && hasValidTs) {
      convIdsWithAnyStep.add(s.conversationId);
    }
    const idx = findBucketIndex(buckets, s.createdAtMs);
    if (idx < 0) continue;
    const bucket = buckets[idx];
    const input = Math.max(0, Number(s.inputTokens) || 0);
    const cacheRead = Math.max(0, Number(s.cacheReadTokens) || 0);
    const output = Math.max(0, Number(s.outputTokens) || 0);
    bucket.inputTokens += input;
    bucket.cacheReadTokens += cacheRead;
    bucket.outputTokens += output;
    bucket.freshOutputTokens += input + output;
    bucket.totalTokens += input + cacheRead + output;

    const hostId = includeHostBreakdown ? normalizeHost(s.hostId) : LOCAL_HOST_ID;
    recordHostTokens(idx, hostId, input, cacheRead, output);
    if (s.conversationId) {
      bucketChatSets[idx].add(s.conversationId);
      convIdsWithWindowStep.add(s.conversationId);
      recordHostChat(idx, hostId, s.conversationId);
    }
    activeDayKeys.add(localDayKey(s.createdAtMs));
  }

  for (const conv of conversations) {
    if (convIdsWithWindowStep.has(conv.conversationId)) continue;
    const ts = conv.endedAtMs > 0 ? conv.endedAtMs : conv.startedAtMs;
    const idx = findBucketIndex(buckets, ts);
    if (idx < 0) continue;
    const hostId = includeHostBreakdown ? normalizeHost(conv.hostId) : LOCAL_HOST_ID;
    bucketChatSets[idx].add(conv.conversationId);
    recordHostChat(idx, hostId, conv.conversationId);
    activeDayKeys.add(localDayKey(ts));

    // Only fall back to conversation totals if the conversation has zero timestamped steps
    // (e.g. db_only or legacy summaries) so resumed multi-day chats never leak old tokens.
    if (conv.hasTokenTelemetry && !convIdsWithAnyStep.has(conv.conversationId)) {
      const bucket = buckets[idx];
      const input = Math.max(0, Number(conv.inputTokens) || 0);
      const cacheRead = Math.max(0, Number(conv.cacheReadTokens) || 0);
      const output = Math.max(0, Number(conv.outputTokens) || 0);
      bucket.inputTokens += input;
      bucket.cacheReadTokens += cacheRead;
      bucket.outputTokens += output;
      bucket.freshOutputTokens += input + output;
      bucket.totalTokens += input + cacheRead + output;
      recordHostTokens(idx, hostId, input, cacheRead, output);
    }
  }

  let peakBucketTokens = 0;
  let peakBucketDate: string | null = null;
  for (let i = 0; i < buckets.length; i++) {
    buckets[i].chatCount = bucketChatSets[i].size;
    if (includeHostBreakdown) {
      const hostMap = bucketHostMaps[i];
      const chatMap = bucketHostChatSets[i];
      const hostIds = new Set<string>([...hostMap.keys(), ...chatMap.keys()]);
      if (hostIds.size > 0) {
        const byHost: Record<string, ActivityBucketHostBreakdown> = {};
        for (const hid of hostIds) {
          const stats = hostMap.get(hid) ?? {
            hostId: hid,
            totalTokens: 0,
            freshOutputTokens: 0,
            inputTokens: 0,
            cacheReadTokens: 0,
            outputTokens: 0,
            chatCount: 0
          };
          const chatCount = chatMap.get(hid)?.size ?? 0;
          if (stats.totalTokens > 0 || chatCount > 0) {
            byHost[hid] = { ...stats, chatCount };
          }
        }
        if (Object.keys(byHost).length > 0) {
          buckets[i].byHost = byHost;
        }
      }
    }
    if (buckets[i].totalTokens > peakBucketTokens) {
      peakBucketTokens = buckets[i].totalTokens;
      peakBucketDate = buckets[i].label;
    }
  }

  let hosts: ActivityHostSummary[] | undefined;
  if (includeHostBreakdown) {
    const labelById = new Map<string, string>();
    const knownOrdered: string[] = [];
    const seen = new Set<string>();

    for (const kh of options?.knownHosts ?? []) {
      const id = normalizeHost(kh.hostId);
      if (!labelById.has(id)) {
        labelById.set(id, kh.label?.trim() || formatHostLabel(id));
      }
      if (!seen.has(id)) {
        seen.add(id);
        knownOrdered.push(id);
      }
    }

    const observedIds = new Set<string>([
      ...windowHostTotals.keys(),
      ...windowHostChatSets.keys()
    ]);
    const extraObserved = Array.from(observedIds)
      .filter((id) => !seen.has(id))
      .sort((a, b) => a.localeCompare(b));

    const allOrdered = [...knownOrdered, ...extraObserved];
    const hasLocal = allOrdered.includes(LOCAL_HOST_ID);
    const finalOrder = hasLocal
      ? [LOCAL_HOST_ID, ...allOrdered.filter((id) => id !== LOCAL_HOST_ID)]
      : allOrdered;

    hosts = finalOrder.map((hostId) => {
      const totals = windowHostTotals.get(hostId);
      return {
        hostId,
        label: labelById.get(hostId) ?? formatHostLabel(hostId),
        totalTokens: totals?.totalTokens ?? 0,
        freshOutputTokens: totals?.freshOutputTokens ?? 0,
        chatCount: windowHostChatSets.get(hostId)?.size ?? 0
      };
    });
  }

  const rootCandidates = conversations.filter((c) => !c.isSubagent);
  const longestPool = rootCandidates.length > 0 ? rootCandidates : conversations;
  let longestChatActiveMs = 0;
  let longestChatTitle: string | null = null;
  let longestChatId: string | null = null;
  for (const c of longestPool) {
    const activeMs = Math.max(0, Number(c.activeMs) || 0);
    if (activeMs > longestChatActiveMs) {
      longestChatActiveMs = activeMs;
      longestChatId = c.conversationId;
      longestChatTitle = c.title?.trim() || c.conversationId.slice(0, 8);
    }
  }

  return {
    granularity,
    peakBucketLabel,
    peakBucketTokens,
    peakBucketDate,
    longestChatActiveMs,
    longestChatTitle,
    longestChatId,
    activeDays: activeDayKeys.size,
    buckets,
    ...(hosts ? { hosts } : {})
  };
}
