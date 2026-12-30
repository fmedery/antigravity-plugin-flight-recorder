import { ALL_HOSTS_FILTER, LOCAL_HOST_ID } from "../shared/hosts";

export type HostPatternId =
  | "solid"
  | "hatch-up"
  | "hatch-down"
  | "dots"
  | "strata"
  | "cross"
  | "vertical";

export interface HostVisualStyle {
  color: string;
  pattern: HostPatternId;
}

export const LOCAL_HOST_COLOR = "var(--host-local)";

export const LOCAL_HOST_VISUAL: HostVisualStyle = {
  color: LOCAL_HOST_COLOR,
  pattern: "solid"
};

export const REMOTE_HOST_VISUALS: readonly HostVisualStyle[] = [
  { color: "var(--host-remote-1)", pattern: "hatch-up" },
  { color: "var(--host-remote-2)", pattern: "hatch-down" },
  { color: "var(--host-remote-3)", pattern: "dots" },
  { color: "var(--host-remote-4)", pattern: "strata" },
  { color: "var(--host-remote-5)", pattern: "cross" },
  { color: "var(--host-remote-6)", pattern: "vertical" },
  { color: "var(--host-remote-7)", pattern: "hatch-up" },
  { color: "var(--host-remote-8)", pattern: "hatch-down" }
] as const;

function normalizeHostKey(hostId: string | null | undefined): string {
  const trimmed = typeof hostId === "string" ? hostId.trim() : "";
  if (!trimmed || trimmed === ALL_HOSTS_FILTER) {
    return LOCAL_HOST_ID;
  }
  return trimmed;
}

/**
 * Builds a deterministic, order-independent visual style map (color + pattern)
 * for all known hosts. Local always uses solid `--host-local`; remote host IDs
 * are sorted lexicographically so colors and patterns stay identical across
 * All Hosts view, single-server view, and sync-order changes.
 */
export function buildHostVisualMap(
  hostIds: string[]
): Map<string, HostVisualStyle> {
  const map = new Map<string, HostVisualStyle>();
  const remoteIds = new Set<string>();

  for (const raw of hostIds) {
    const trimmed = typeof raw === "string" ? raw.trim() : "";
    if (trimmed === ALL_HOSTS_FILTER) continue;
    const id = normalizeHostKey(trimmed);
    if (id === LOCAL_HOST_ID) {
      map.set(LOCAL_HOST_ID, LOCAL_HOST_VISUAL);
    } else {
      remoteIds.add(id);
    }
  }

  const sortedRemotes = Array.from(remoteIds).sort((a, b) => a.localeCompare(b));
  for (let i = 0; i < sortedRemotes.length; i++) {
    map.set(
      sortedRemotes[i],
      REMOTE_HOST_VISUALS[i % REMOTE_HOST_VISUALS.length]
    );
  }

  return map;
}

/**
 * Returns the visual style (color + pattern) assigned to a host, falling back
 * to `LOCAL_HOST_VISUAL` for local or a deterministic FNV-1a pick for an
 * unmapped remote host.
 */
export function getHostVisual(
  hostId: string | null | undefined,
  visualMap?: Map<string, HostVisualStyle>
): HostVisualStyle {
  const id = normalizeHostKey(hostId);
  if (visualMap?.has(id)) {
    return visualMap.get(id)!;
  }
  if (id === LOCAL_HOST_ID) {
    return LOCAL_HOST_VISUAL;
  }
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return REMOTE_HOST_VISUALS[(hash >>> 0) % REMOTE_HOST_VISUALS.length];
}

/**
 * Builds a deterministic host -> CSS color map (convenience wrapper over `buildHostVisualMap`).
 */
export function buildHostColorMap(hostIds: string[]): Map<string, string> {
  const visualMap = buildHostVisualMap(hostIds);
  const colorMap = new Map<string, string>();
  for (const [id, vis] of visualMap.entries()) {
    colorMap.set(id, vis.color);
  }
  return colorMap;
}

/**
 * Returns the CSS color assigned to a host.
 */
export function getHostColor(
  hostId: string,
  colorMap?: Map<string, string>
): string {
  const id = normalizeHostKey(hostId);
  if (colorMap?.has(id)) {
    return colorMap.get(id)!;
  }
  return getHostVisual(id).color;
}
