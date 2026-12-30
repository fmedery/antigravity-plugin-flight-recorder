import { LOCAL_HOST_ID } from "../shared/hosts";

export const LOCAL_HOST_COLOR = "var(--chart-output)";

const REMOTE_HOST_PALETTE = [
  "var(--chart-model)",
  "var(--chart-cache)",
  "var(--chart-skill)",
  "#ec4899",
  "#f97316",
  "#06b6d4",
  "#84cc16",
  "#eab308"
] as const;

function normalizeHostKey(hostId: string | null | undefined): string {
  const trimmed = typeof hostId === "string" ? hostId.trim() : "";
  return trimmed || LOCAL_HOST_ID;
}

/**
 * Builds a deterministic, collision-free (up to 8 remotes) color map for hosts.
 * Local always uses `--chart-output` (purple). Remote host IDs are sorted
 * lexicographically before assignment so colors never shift when sync order changes.
 */
export function buildHostColorMap(hostIds: string[]): Map<string, string> {
  const map = new Map<string, string>();
  const remoteIds = new Set<string>();

  for (const raw of hostIds) {
    const id = normalizeHostKey(raw);
    if (id === LOCAL_HOST_ID) {
      map.set(LOCAL_HOST_ID, LOCAL_HOST_COLOR);
    } else {
      remoteIds.add(id);
    }
  }

  const sortedRemotes = Array.from(remoteIds).sort((a, b) => a.localeCompare(b));
  for (let i = 0; i < sortedRemotes.length; i++) {
    map.set(
      sortedRemotes[i],
      REMOTE_HOST_PALETTE[i % REMOTE_HOST_PALETTE.length]
    );
  }

  return map;
}

/**
 * Returns the color assigned to a host, falling back to `LOCAL_HOST_COLOR` for
 * local or a deterministic FNV-1a palette pick for an unmapped remote host.
 */
export function getHostColor(
  hostId: string,
  colorMap?: Map<string, string>
): string {
  const id = normalizeHostKey(hostId);
  if (colorMap?.has(id)) {
    return colorMap.get(id)!;
  }
  if (id === LOCAL_HOST_ID) {
    return LOCAL_HOST_COLOR;
  }
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return REMOTE_HOST_PALETTE[(hash >>> 0) % REMOTE_HOST_PALETTE.length];
}
