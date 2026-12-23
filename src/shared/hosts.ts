export const LOCAL_HOST_ID = "local";
export const ALL_HOSTS_FILTER = "all";
export const MAX_HOST_ID_LENGTH = 64;

const VALID_HOST_ID_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;

/**
 * Normalizes a remote host identifier for storage, filtering, and `<hostId>.sqlite` filenames.
 * Rejects reserved names ("local", "all"), traversal segments, separators, and invalid characters.
 */
export function normalizeHostId(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  if (CONTROL_CHAR_RE.test(raw)) return null;

  let value = raw.trim();
  if (!value) return null;
  if (value.includes("/") || value.includes("\\")) return null;

  // Strip optional leading ssh: prefix
  value = value.replace(/^ssh:/i, "");
  // Strip optional trailing .sqlite / .db extension
  value = value.replace(/\.(?:sqlite|db)$/i, "");
  value = value.trim().toLowerCase().replace(/\s+/g, "-");

  if (
    !value ||
    value.length > MAX_HOST_ID_LENGTH ||
    value === LOCAL_HOST_ID ||
    value === ALL_HOSTS_FILTER ||
    value === "." ||
    value === ".." ||
    value.includes("..")
  ) {
    return null;
  }

  return VALID_HOST_ID_RE.test(value) ? value : null;
}

/**
 * Derives a safe host ID from an SSH target like `user@devbox.internal:2222` or `ssh://devbox`.
 */
export function deriveHostIdFromSshTarget(
  target: string | null | undefined
): string | null {
  if (typeof target !== "string") return null;
  if (CONTROL_CHAR_RE.test(target)) return null;

  let value = target.trim();
  if (!value) return null;

  value = value.replace(/^ssh:\/\//i, "");
  const slashIdx = value.indexOf("/");
  if (slashIdx >= 0) {
    value = value.slice(0, slashIdx);
  }
  const atIdx = value.lastIndexOf("@");
  if (atIdx >= 0) {
    value = value.slice(atIdx + 1);
  }
  // Strip IPv6 brackets if present, otherwise trailing :port
  if (value.startsWith("[")) {
    const closeIdx = value.indexOf("]");
    if (closeIdx > 1) {
      value = value.slice(1, closeIdx).replace(/[^a-zA-Z0-9._-]/g, "-");
    }
  } else {
    value = value.replace(/:\d+$/, "");
  }

  return normalizeHostId(value);
}

export function isRemoteHost(hostId?: string | null): boolean {
  return Boolean(hostId && hostId !== LOCAL_HOST_ID);
}

export function formatHostLabel(
  hostId?: string | null,
  displayName?: string | null
): string {
  if (!hostId || hostId === LOCAL_HOST_ID) {
    return "Local";
  }
  const custom = typeof displayName === "string" ? displayName.trim() : "";
  return custom || hostId;
}

export function makeProjectKey(
  projectPath: string,
  hostId?: string | null
): string {
  if (isRemoteHost(hostId)) {
    return `${hostId}::${projectPath}`;
  }
  return projectPath;
}
