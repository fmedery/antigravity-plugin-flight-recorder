import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import type { ErrorTriage } from "../shared/errorTriage.js";
import {
  deriveHostIdFromSshTarget,
  formatHostLabel,
  LOCAL_HOST_ID,
  normalizeHostId
} from "../shared/hosts.js";
import { pathBaseName } from "../shared/paths.js";
import { isVirtualProjectPath, UNASSIGNED_PROJECT_PATH } from "../shared/projects.js";
import type {
  ChatLifecycleStatus,
  ChildConversationLink,
  ConversationTitleSource,
  DiagnosticFinding,
  FileTouchRecord,
  PlannerStepRecord,
  ProjectSource,
  RemoteSyncMode,
  RemoteSyncStatusKind,
  RemoteSyncStatusRecord,
  RemoteSyncTransport,
  RunStatus,
  SavedRemoteHostConfig,
  SurfaceType,
  SwarmRole,
  TelemetrySource,
  ToolCallRecord,
  ToolCategory,
  TurnRecord
} from "../shared/types.js";
import type { PersistConversationInput, TrackerDatabase } from "./db.js";
import { TrackerDatabase as TrackerDatabaseCtor } from "./db.js";
import { runScan, type BrainRootConfig } from "./scanner.js";

function loadDatabaseSync(): typeof DatabaseSyncType {
  const req = createRequire(import.meta.url);
  const origEmit = process.emitWarning;
  process.emitWarning = ((warning: string | Error, ...args: unknown[]) => {
    const msg = typeof warning === "string" ? warning : warning?.message ?? "";
    const typeArg =
      typeof args[0] === "string"
        ? args[0]
        : (args[0] as { type?: string } | undefined)?.type ??
          (warning as Error)?.name ??
          "";
    if (typeArg === "ExperimentalWarning" && /sqlite/i.test(msg)) {
      return;
    }
    return (origEmit as (...a: unknown[]) => void).call(process, warning, ...args);
  }) as typeof process.emitWarning;
  try {
    const mod = req("node:sqlite") as { DatabaseSync: typeof DatabaseSyncType };
    return mod.DatabaseSync;
  } finally {
    process.emitWarning = origEmit;
  }
}

const DatabaseSync = loadDatabaseSync();

export const REMOTES_DIR_NAME = "remotes";
export const SAVED_HOSTS_FILE_NAME = "remote-hosts.json";
export const SYNC_STATUS_FILE_NAME = "remote-sync-status.json";
export const SQLITE_MAGIC = Buffer.from("SQLite format 3\0", "utf8");
export const MAX_SNAPSHOT_FILE_BYTES = 256 * 1024 * 1024;
export const MAX_UPLOAD_DECODED_BYTES = 32 * 1024 * 1024;
export const STALE_REMOTE_RUNNING_MS = 10 * 60 * 1000;
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;
const VALID_SYNC_MODES = new Set<RemoteSyncMode>(["auto", "raw", "sqlite"]);
const VALID_SYNC_TRANSPORTS = new Set<RemoteSyncTransport>(["auto", "rsync", "tar"]);

const REQUIRED_TABLES = [
  "conversations",
  "turns",
  "planner_steps",
  "tool_calls"
] as const;

export interface RemoteSnapshotScanStats {
  snapshotsDiscovered: number;
  snapshotsImported: number;
  conversationsImported: number;
  hostsRemoved: number;
}

export function getRemotesDir(dataDir: string): string {
  return path.join(dataDir, REMOTES_DIR_NAME);
}

export function getSavedRemoteHostsPath(dataDir: string): string {
  return path.join(dataDir, SAVED_HOSTS_FILE_NAME);
}

export function getRemoteSyncStatusPath(dataDir: string): string {
  return path.join(dataDir, SYNC_STATUS_FILE_NAME);
}

const VALID_SYNC_STATUS_KINDS = new Set<RemoteSyncStatusKind>([
  "ok",
  "unreachable",
  "error"
]);

export function getRemoteSyncStatusMtimeMs(dataDir: string): number {
  const filePath = getRemoteSyncStatusPath(dataDir);
  try {
    const stat = fs.lstatSync(filePath);
    if (stat.isSymbolicLink() || !stat.isFile()) return 0;
    return stat.mtimeMs;
  } catch {
    return 0;
  }
}

export function loadRemoteSyncStatuses(
  dataDir: string
): Record<string, RemoteSyncStatusRecord> {
  const filePath = getRemoteSyncStatusPath(dataDir);
  try {
    const stat = fs.lstatSync(filePath);
    if (stat.isSymbolicLink() || !stat.isFile()) return {};
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as {
      hosts?: Record<string, unknown>;
    } | null;
    if (!parsed || typeof parsed !== "object" || !parsed.hosts || typeof parsed.hosts !== "object") {
      return {};
    }
    const result: Record<string, RemoteSyncStatusRecord> = {};
    for (const [rawId, rawEntry] of Object.entries(parsed.hosts)) {
      const hostId = normalizeHostId(rawId);
      if (!hostId || !rawEntry || typeof rawEntry !== "object") continue;
      const entry = rawEntry as Record<string, unknown>;
      if (!VALID_SYNC_STATUS_KINDS.has(entry.status as RemoteSyncStatusKind)) continue;
      result[hostId] = {
        status: entry.status as RemoteSyncStatusKind,
        code: typeof entry.code === "string" ? entry.code : null,
        message: typeof entry.message === "string" ? entry.message : null,
        checkedAtMs:
          typeof entry.checkedAtMs === "number" && Number.isFinite(entry.checkedAtMs)
            ? entry.checkedAtMs
            : 0,
        lastSuccessAtMs:
          typeof entry.lastSuccessAtMs === "number" && Number.isFinite(entry.lastSuccessAtMs)
            ? entry.lastSuccessAtMs
            : null
      };
    }
    return result;
  } catch {
    return {};
  }
}

export function deleteRemoteSyncStatus(
  dataDir: string,
  rawHostId: string
): boolean {
  const hostId = normalizeHostId(rawHostId);
  if (!hostId) return false;
  const statuses = loadRemoteSyncStatuses(dataDir);
  if (!(hostId in statuses)) return false;
  delete statuses[hostId];
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const filePath = getRemoteSyncStatusPath(dataDir);
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  try {
    fs.writeFileSync(tmpPath, `${JSON.stringify({ hosts: statuses }, null, 2)}\n`, {
      mode: 0o600
    });
    fs.renameSync(tmpPath, filePath);
    if (process.platform !== "win32") {
      try {
        fs.chmodSync(filePath, 0o600);
      } catch {
        // Best-effort permission tightening
      }
    }
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // Ignore cleanup errors
    }
    throw err;
  }
  return true;
}

function writeSavedRemoteHostsAtomic(
  dataDir: string,
  hosts: SavedRemoteHostConfig[]
): void {
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const filePath = getSavedRemoteHostsPath(dataDir);
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  try {
    fs.writeFileSync(tmpPath, `${JSON.stringify(hosts, null, 2)}\n`, {
      mode: 0o600
    });
    fs.renameSync(tmpPath, filePath);
    if (process.platform !== "win32") {
      try {
        fs.chmodSync(filePath, 0o600);
      } catch {
        // Best-effort permission tightening
      }
    }
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // Ignore temp cleanup errors
    }
    throw err;
  }
}

export function loadSavedRemoteHostConfigs(
  dataDir: string
): SavedRemoteHostConfig[] {
  const filePath = getSavedRemoteHostsPath(dataDir);
  try {
    const stat = fs.lstatSync(filePath);
    if (stat.isSymbolicLink() || !stat.isFile()) return [];
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const hosts: SavedRemoteHostConfig[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      const hostId = normalizeHostId(String(obj.hostId ?? ""));
      const sshTarget =
        typeof obj.sshTarget === "string" ? obj.sshTarget.trim() : "";
      if (
        !hostId ||
        seen.has(hostId) ||
        !sshTarget ||
        sshTarget.startsWith("-") ||
        CONTROL_CHAR_RE.test(sshTarget) ||
        /\s/.test(sshTarget)
      ) {
        continue;
      }
      seen.add(hostId);
      const mode: RemoteSyncMode = VALID_SYNC_MODES.has(obj.mode as RemoteSyncMode)
        ? (obj.mode as RemoteSyncMode)
        : "auto";
      const transport: RemoteSyncTransport = VALID_SYNC_TRANSPORTS.has(
        obj.transport as RemoteSyncTransport
      )
        ? (obj.transport as RemoteSyncTransport)
        : "auto";
      const remotePath =
        typeof obj.remotePath === "string" &&
        obj.remotePath.trim() &&
        !CONTROL_CHAR_RE.test(obj.remotePath)
          ? obj.remotePath.trim()
          : null;
      const remoteHome =
        typeof obj.remoteHome === "string" &&
        obj.remoteHome.trim() &&
        !CONTROL_CHAR_RE.test(obj.remoteHome)
          ? obj.remoteHome.trim()
          : null;
      hosts.push({
        hostId,
        sshTarget,
        mode,
        transport,
        remotePath,
        remoteHome
      });
    }
    hosts.sort((a, b) => a.hostId.localeCompare(b.hostId));
    return hosts;
  } catch {
    return [];
  }
}

export function saveRemoteHostConfig(
  dataDir: string,
  input: {
    sshTarget: string;
    hostId?: string | null;
    mode?: RemoteSyncMode;
    transport?: RemoteSyncTransport;
    remotePath?: string | null;
    remoteHome?: string | null;
  }
): { saved: SavedRemoteHostConfig; hosts: SavedRemoteHostConfig[] } {
  const rawSshTarget = String(input.sshTarget ?? "");
  if (CONTROL_CHAR_RE.test(rawSshTarget)) {
    throw new Error("Invalid SSH target: control characters are not allowed.");
  }
  const sshTarget = rawSshTarget.trim();
  if (!sshTarget) {
    throw new Error("SSH target is required (e.g. ubuntu@10.0.0.5 or devbox).");
  }
  if (sshTarget.startsWith("-") || /\s/.test(sshTarget)) {
    throw new Error(
      `Invalid SSH target "${sshTarget}". Enter a single host alias or user@host without spaces or leading "-".`
    );
  }

  const rawHostId =
    typeof input.hostId === "string" ? input.hostId.trim() : "";
  const hostId = rawHostId
    ? normalizeHostId(rawHostId)
    : deriveHostIdFromSshTarget(sshTarget);
  if (!hostId) {
    throw new Error(
      rawHostId
        ? `Invalid host label "${rawHostId}". Use letters, numbers, dots, underscores, or hyphens (not "local" or "all").`
        : `Could not derive a valid host label from "${sshTarget}". Enter a custom host label.`
    );
  }

  const mode: RemoteSyncMode = VALID_SYNC_MODES.has(input.mode as RemoteSyncMode)
    ? (input.mode as RemoteSyncMode)
    : "raw";
  const transport: RemoteSyncTransport = VALID_SYNC_TRANSPORTS.has(
    input.transport as RemoteSyncTransport
  )
    ? (input.transport as RemoteSyncTransport)
    : "auto";

  const rawRemotePath =
    typeof input.remotePath === "string" ? input.remotePath : "";
  if (CONTROL_CHAR_RE.test(rawRemotePath)) {
    throw new Error("Invalid remotePath value.");
  }
  const remotePath = rawRemotePath.trim() || null;

  const rawRemoteHome =
    typeof input.remoteHome === "string" ? input.remoteHome : "";
  if (CONTROL_CHAR_RE.test(rawRemoteHome)) {
    throw new Error("Invalid remoteHome value.");
  }
  const remoteHome = rawRemoteHome.trim() || null;

  const saved: SavedRemoteHostConfig = {
    hostId,
    sshTarget,
    mode,
    transport,
    remotePath,
    remoteHome
  };

  const hosts = loadSavedRemoteHostConfigs(dataDir).filter(
    (h) => h.hostId !== hostId
  );
  hosts.push(saved);
  hosts.sort((a, b) => a.hostId.localeCompare(b.hostId));
  writeSavedRemoteHostsAtomic(dataDir, hosts);
  return { saved, hosts };
}

export function deleteRemoteHostConfig(
  dataDir: string,
  rawHostId: string
): { removed: boolean; hosts: SavedRemoteHostConfig[] } {
  const hostId = normalizeHostId(rawHostId);
  if (!hostId) {
    throw new Error(`Invalid remote host ID "${rawHostId}".`);
  }
  const existing = loadSavedRemoteHostConfigs(dataDir);
  const next = existing.filter((h) => h.hostId !== hostId);
  const removed = next.length !== existing.length;
  if (removed) {
    writeSavedRemoteHostsAtomic(dataDir, next);
  }
  return { removed, hosts: next };
}

export function isValidSqliteHeader(buf: Uint8Array): boolean {
  if (buf.length < SQLITE_MAGIC.length) return false;
  return Buffer.from(buf.subarray(0, SQLITE_MAGIC.length)).equals(SQLITE_MAGIC);
}

function hasValidSqliteFileHeader(filePath: string): boolean {
  let fd: number | null = null;
  try {
    fd = fs.openSync(filePath, "r");
    const header = Buffer.alloc(SQLITE_MAGIC.length);
    const bytesRead = fs.readSync(fd, header, 0, SQLITE_MAGIC.length, 0);
    return bytesRead === SQLITE_MAGIC.length && isValidSqliteHeader(header);
  } catch {
    return false;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // Ignore close errors
      }
    }
  }
}

function resolveSnapshotPath(remotesDir: string, hostId: string): string {
  const safeHostId = normalizeHostId(hostId);
  if (!safeHostId) {
    throw new Error(`Invalid remote host ID: ${hostId}`);
  }
  const baseDir = path.resolve(remotesDir);
  const candidate = path.resolve(baseDir, `${safeHostId}.sqlite`);
  const rel = path.relative(baseDir, candidate);
  if (rel.startsWith("..") || path.isAbsolute(rel) || path.dirname(rel) !== ".") {
    throw new Error(`Invalid snapshot path for host: ${hostId}`);
  }
  return candidate;
}

export function writeRemoteSnapshotFile(
  dataDir: string,
  hostId: string,
  bytes: Buffer,
  maxBytes: number = MAX_UPLOAD_DECODED_BYTES
): { hostId: string; filePath: string; fileSize: number; mtimeMs: number } {
  const safeHostId = normalizeHostId(hostId);
  if (!safeHostId) {
    throw new Error(
      `Invalid host ID "${hostId}". Use letters, numbers, dots, underscores, or hyphens (not "local" or "all").`
    );
  }
  if (!bytes || bytes.length === 0) {
    throw new Error("Snapshot file is empty.");
  }
  if (bytes.length > maxBytes) {
    throw new Error(
      `Snapshot exceeds the ${Math.round(maxBytes / (1024 * 1024))} MiB limit. Use scripts/sync-remote.mjs or scp instead.`
    );
  }
  if (!isValidSqliteHeader(bytes)) {
    throw new Error("File is not a valid SQLite database (missing SQLite format 3 header).");
  }

  const remotesDir = getRemotesDir(dataDir);
  fs.mkdirSync(remotesDir, { recursive: true, mode: 0o700 });
  const filePath = resolveSnapshotPath(remotesDir, safeHostId);
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;

  try {
    fs.writeFileSync(tmpPath, bytes, { mode: 0o600 });
    fs.renameSync(tmpPath, filePath);
    if (process.platform !== "win32") {
      try {
        fs.chmodSync(remotesDir, 0o700);
        fs.chmodSync(filePath, 0o600);
      } catch {
        // Best-effort permission tightening
      }
    }
    // Remove any stale sidecar WAL/SHM files left beside an overwritten snapshot
    for (const suffix of ["-wal", "-shm"]) {
      try {
        if (fs.existsSync(`${filePath}${suffix}`)) {
          fs.unlinkSync(`${filePath}${suffix}`);
        }
      } catch {
        // Ignore cleanup errors
      }
    }
    const stat = fs.statSync(filePath);
    return {
      hostId: safeHostId,
      filePath,
      fileSize: stat.size,
      mtimeMs: stat.mtimeMs
    };
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // Ignore temp cleanup errors
    }
    throw err;
  }
}

export function removeRemoteSnapshotFile(dataDir: string, hostId: string): boolean {
  const safeHostId = normalizeHostId(hostId);
  if (!safeHostId) {
    throw new Error(`Invalid remote host ID: ${hostId}`);
  }
  const remotesDir = getRemotesDir(dataDir);
  const filePath = resolveSnapshotPath(remotesDir, safeHostId);
  let removed = false;
  for (const suffix of ["", "-wal", "-shm"]) {
    const target = `${filePath}${suffix}`;
    try {
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
        if (suffix === "") removed = true;
      }
    } catch {
      // Ignore unlink errors
    }
  }
  return removed;
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string" || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function parseErrorTriageSafe(raw: unknown): ErrorTriage | null {
  const parsed = safeJsonParse<unknown>(raw, null);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }
  const obj = parsed as Record<string, unknown>;
  if (
    (obj.verdict !== "error" && obj.verdict !== "expected") ||
    typeof obj.headline !== "string"
  ) {
    return null;
  }
  return parsed as ErrorTriage;
}

function getTableNames(db: DatabaseSyncType): Set<string> {
  const rows = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    .all() as Array<{ name?: unknown }>;
  const names = new Set<string>();
  for (const r of rows) {
    if (typeof r.name === "string" && r.name) {
      names.add(r.name);
    }
  }
  return names;
}

function getTableColumns(db: DatabaseSyncType, tableName: string): Set<string> {
  const rows = db
    .prepare(`PRAGMA table_info(${tableName})`)
    .all() as Array<{ name?: unknown }>;
  const cols = new Set<string>();
  for (const r of rows) {
    if (typeof r.name === "string" && r.name) {
      cols.add(r.name);
    }
  }
  return cols;
}

function parseSurface(val: unknown): SurfaceType {
  if (val === "antigravity" || val === "cli" || val === "ide") return val;
  return "unknown";
}

function parseProjectSource(val: unknown): ProjectSource {
  switch (val) {
    case "manual":
    case "hook":
    case "summary_db":
    case "parent":
    case "sidebar":
    case "standalone":
    case "inferred":
    case "unassigned":
      return val;
    default:
      return "unassigned";
  }
}

function parseRunStatus(val: unknown, isStaleSnapshot: boolean): RunStatus {
  if (val === "killed") return "killed";
  if (val === "running") return isStaleSnapshot ? "idle" : "running";
  return "idle";
}

function parseLifecycleStatus(val: unknown): ChatLifecycleStatus {
  if (val === "archived" || val === "deleted") return val;
  return "active";
}

function parseSwarmRole(val: unknown): SwarmRole | null {
  return val === "coordinator" || val === "worker" ? val : null;
}

function parseTelemetrySource(val: unknown): TelemetrySource {
  return val === "db_only" ? "db_only" : "transcript";
}

function parseTitleSource(val: unknown): ConversationTitleSource {
  return val === "sidebar" ? "sidebar" : "prompt";
}

function toFiniteNumber(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function toNullableNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function toNullableString(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed ? trimmed : null;
}

function importSingleSnapshot(
  localDb: TrackerDatabase,
  hostId: string,
  displayName: string,
  fileName: string,
  filePath: string,
  stat: fs.Stats
): { importedConversations: number } {
  if (!hasValidSqliteFileHeader(filePath)) {
    throw new Error("Invalid SQLite header (expected SQLite format 3).");
  }

  let src: DatabaseSyncType | null = null;
  try {
    src = new DatabaseSync(filePath, { readOnly: true, timeout: 500 });
    const tables = getTableNames(src);
    const missingTables = REQUIRED_TABLES.filter((t) => !tables.has(t));
    if (missingTables.length > 0) {
      throw new Error(
        `Missing required Flight Recorder table(s): ${missingTables.join(", ")}`
      );
    }

    const convCols = getTableColumns(src, "conversations");
    const stepCols = getTableColumns(src, "planner_steps");
    const hasModelErrTable = tables.has("model_error_signals");

    if (!convCols.has("conversation_id") || !convCols.has("project_path")) {
      throw new Error("Invalid conversations table schema.");
    }

    // Only import rows owned locally by the remote host to prevent re-import loops.
    const convQuery = convCols.has("host_id")
      ? "SELECT * FROM conversations WHERE host_id = 'local' OR host_id IS NULL OR host_id = ''"
      : "SELECT * FROM conversations";
    const convRows = src.prepare(convQuery).all() as Array<Record<string, unknown>>;

    const localOwnedIds = new Set(localDb.getConversationIdsForHost(LOCAL_HOST_ID));
    const existingHostIds = new Set(localDb.getConversationIdsForHost(hostId));
    const importedIds = new Set<string>();
    const isStaleSnapshot = Date.now() - stat.mtimeMs > STALE_REMOTE_RUNNING_MS;

    const turnsStmt = src.prepare(
      "SELECT * FROM turns WHERE conversation_id = ? ORDER BY turn_index ASC"
    );
    const stepsOrderBy = stepCols.has("seq_index")
      ? "seq_index ASC"
      : "step_index ASC";
    const stepsStmt = src.prepare(
      `SELECT * FROM planner_steps WHERE conversation_id = ? ORDER BY ${stepsOrderBy}`
    );
    const toolsStmt = src.prepare(
      "SELECT * FROM tool_calls WHERE conversation_id = ? ORDER BY step_index ASC"
    );
    const modelErrStmt = hasModelErrTable
      ? src.prepare(
          "SELECT model, error_ts_ms, reason FROM model_error_signals WHERE conversation_id = ?"
        )
      : null;

    for (const r of convRows) {
      const convId = toNullableString(r.conversation_id);
      if (!convId) continue;
      // Never overwrite a local conversation if a user accidentally copied their own DB.
      if (localOwnedIds.has(convId)) continue;

      const rawProjectPath =
        toNullableString(r.project_path) ?? UNASSIGNED_PROJECT_PATH;
      const localOverride = localDb.getProjectOverride(convId);
      const projectPath = localOverride?.projectPath ?? rawProjectPath;
      const projectSource: ProjectSource = localOverride
        ? "manual"
        : parseProjectSource(r.project_source);

      const sourceProjectName = toNullableString(r.project_name);
      const remoteProjectName =
        localOverride && isVirtualProjectPath(localOverride.projectPath)
          ? null
          : localOverride
            ? pathBaseName(localOverride.projectPath) || localOverride.projectPath
            : sourceProjectName ??
              (isVirtualProjectPath(rawProjectPath)
                ? null
                : pathBaseName(rawProjectPath) || rawProjectPath);

      const turnRows = turnsStmt.all(convId) as Array<Record<string, unknown>>;
      const turns: TurnRecord[] = turnRows.map((t) => {
        const inputTokens = toFiniteNumber(t.input_tokens);
        const cacheReadTokens = toFiniteNumber(t.cache_read_tokens);
        const denom = inputTokens + cacheReadTokens;
        return {
          turnIndex: toFiniteNumber(t.turn_index),
          promptPreview: String(t.prompt_preview ?? ""),
          slashCommand: toNullableString(t.slash_command),
          startedAtMs: toFiniteNumber(t.started_at_ms),
          endedAtMs: toFiniteNumber(t.ended_at_ms),
          activeMs: toFiniteNumber(t.active_ms),
          modelMs: toFiniteNumber(t.model_ms),
          toolWallMs: toFiniteNumber(t.tool_wall_ms),
          userIdleBeforeMs: toFiniteNumber(t.user_idle_before_ms),
          inputTokens,
          cacheReadTokens,
          outputTokens: toFiniteNumber(t.output_tokens),
          cacheHitRatio: denom > 0 ? cacheReadTokens / denom : 0
        };
      });

      const stepRows = stepsStmt.all(convId) as Array<Record<string, unknown>>;
      const plannerSteps: Array<Omit<PlannerStepRecord, "estimatedCostUsd">> =
        stepRows.map((s) => {
          const inputTokens = toFiniteNumber(s.input_tokens);
          const cacheReadTokens = toFiniteNumber(s.cache_read_tokens);
          const denom = inputTokens + cacheReadTokens;
          return {
            stepIndex: toFiniteNumber(s.step_index),
            turnIndex: toFiniteNumber(s.turn_index),
            model: String(s.model ?? "unknown"),
            createdAtMs: toFiniteNumber(s.created_at_ms),
            completedAtMs: toNullableNumber(s.completed_at_ms),
            modelDurationMs: toFiniteNumber(s.model_duration_ms),
            inputTokens,
            cacheReadTokens,
            outputTokens: toFiniteNumber(s.output_tokens),
            totalContextTokens: toFiniteNumber(s.total_context_tokens),
            cacheHitRatio: denom > 0 ? cacheReadTokens / denom : 0,
            isCacheMiss: Number(s.is_cache_miss ?? 0) === 1,
            cacheMissCause: toNullableString(s.cache_miss_cause),
            thinkingChars: toFiniteNumber(s.thinking_chars),
            contentChars: toFiniteNumber(s.content_chars),
            toolCallCount: toFiniteNumber(s.tool_call_count),
            status: String(s.status ?? ""),
            attributedSummary: String(s.attributed_summary ?? ""),
            liveContextTokens: toNullableNumber(s.live_context_tokens),
            contextLimitTokens: toNullableNumber(s.context_limit_tokens),
            thinkingTokens: toNullableNumber(s.thinking_tokens),
            responseTokens: toNullableNumber(s.response_tokens),
            isCompaction: Number(s.is_compaction ?? 0) === 1,
            compactedTokens: toFiniteNumber(s.compacted_tokens)
          };
        });

      const toolRows = toolsStmt.all(convId) as Array<Record<string, unknown>>;
      const toolCalls: Array<Omit<ToolCallRecord, "id">> = toolRows.map((tc) => {
        const childConversationId = toNullableString(tc.child_conversation_id);
        const parsedLinks = safeJsonParse<ChildConversationLink[]>(
          tc.child_conversation_ids_json,
          []
        ).filter(
          (l) => l && typeof l.conversationId === "string" && l.conversationId.length > 0
        );
        const childLinks: ChildConversationLink[] =
          parsedLinks.length > 0
            ? parsedLinks
            : childConversationId
              ? [{ conversationId: childConversationId, role: null, typeName: null }]
              : [];
        const childConversationIds = childLinks.map((l) => l.conversationId);

        return {
          stepIndex: toFiniteNumber(tc.step_index),
          plannerStepIndex: toFiniteNumber(tc.planner_step_index),
          turnIndex: toFiniteNumber(tc.turn_index),
          toolCallId: toNullableString(tc.tool_call_id),
          toolName: String(tc.tool_name ?? "unknown"),
          category: String(tc.category ?? "other") as ToolCategory,
          mcpServer: toNullableString(tc.mcp_server),
          skillName: toNullableString(tc.skill_name),
          skillPlugin: toNullableString(tc.skill_plugin),
          targetPath: toNullableString(tc.target_path),
          childConversationId,
          ...(childConversationIds.length > 0 ? { childConversationIds } : {}),
          ...(childLinks.length > 0 ? { childLinks } : {}),
          startedAtMs: toNullableNumber(tc.started_at_ms),
          completedAtMs: toNullableNumber(tc.completed_at_ms),
          durationMs: toFiniteNumber(tc.duration_ms),
          argsPreview: String(tc.args_preview ?? ""),
          resultBytes: toFiniteNumber(tc.result_bytes),
          estResultTokens: toFiniteNumber(tc.est_result_tokens),
          attributedInputTokens: toFiniteNumber(tc.attributed_input_tokens),
          compoundedCacheTokens: toFiniteNumber(tc.compounded_cache_tokens),
          isError: Number(tc.is_error ?? 0) === 1,
          errorPreview: toNullableString(tc.error_preview),
          exitCode: toNullableNumber(tc.exit_code),
          errorTriage: parseErrorTriageSafe(tc.error_triage_json),
          agentTake: toNullableString(tc.agent_take)
        };
      });

      const modelUnavailableErrors = modelErrStmt
        ? (modelErrStmt.all(convId) as Array<Record<string, unknown>>)
            .map((e) => ({
              model: String(e.model ?? "").trim(),
              tsMs: toFiniteNumber(e.error_ts_ms),
              reason: String(e.reason ?? "")
            }))
            .filter((e) => e.model.length > 0)
        : [];

      const persistInput: PersistConversationInput = {
        conversationId: convId,
        hostId,
        remoteProjectName,
        title: String(r.title ?? convId.slice(0, 8)),
        titleSource: parseTitleSource(r.title_source),
        firstPromptPreview: toNullableString(r.first_prompt_preview),
        surface: parseSurface(r.surface),
        transcriptPath: String(r.transcript_path ?? ""),
        projectPath,
        projectSource,
        parentConversationId: toNullableString(r.parent_conversation_id),
        subagentRole: toNullableString(r.subagent_role),
        subagentType: toNullableString(r.subagent_type),
        swarmRole: parseSwarmRole(r.swarm_role),
        swarmTitle: toNullableString(r.swarm_title),
        swarmTasks: safeJsonParse<Record<string, string>>(r.swarm_tasks_json, {}),
        startedAtMs: toFiniteNumber(r.started_at_ms),
        endedAtMs: toFiniteNumber(r.ended_at_ms),
        terminationReason: toNullableString(r.termination_reason),
        models: safeJsonParse<string[]>(r.models_json, []),
        slashCommands: safeJsonParse<string[]>(r.slash_commands_json, []),
        skillsUsed: safeJsonParse<string[]>(r.skills_used_json, []),
        hasLiveHooks: Number(r.has_live_hooks ?? 0) === 1,
        hasTokenTelemetry:
          r.has_token_telemetry === undefined || r.has_token_telemetry === null
            ? true
            : Number(r.has_token_telemetry) === 1,
        inputTokens: toFiniteNumber(r.input_tokens),
        cacheReadTokens: toFiniteNumber(r.cache_read_tokens),
        outputTokens: toFiniteNumber(r.output_tokens),
        peakContextTokens: toFiniteNumber(r.peak_context_tokens),
        telemetrySource: parseTelemetrySource(r.telemetry_source),
        contextLimitTokens: toNullableNumber(r.context_limit_tokens),
        peakLiveContextTokens: toFiniteNumber(r.peak_live_context_tokens),
        peakFillRatio: toFiniteNumber(r.peak_fill_ratio),
        thinkingTokens: toNullableNumber(r.thinking_tokens),
        responseTokens: toNullableNumber(r.response_tokens),
        compactionCount: toFiniteNumber(r.compaction_count),
        runStatus: parseRunStatus(r.run_status, isStaleSnapshot),
        lifecycleStatus: parseLifecycleStatus(r.lifecycle_status),
        dbMtimeMs: toFiniteNumber(r.db_mtime_ms),
        dbWalSize: toFiniteNumber(r.db_wal_size),
        activeMs: toFiniteNumber(r.active_ms),
        modelMs: toFiniteNumber(r.model_ms),
        toolWallMs: toFiniteNumber(r.tool_wall_ms),
        toolSumMs: toFiniteNumber(r.tool_sum_ms),
        userIdleMs: toFiniteNumber(r.user_idle_ms),
        wallClockMs: toFiniteNumber(r.wall_clock_ms),
        errorCount: toFiniteNumber(r.error_count),
        turns,
        plannerSteps,
        toolCalls,
        diagnostics: safeJsonParse<DiagnosticFinding[]>(r.diagnostics_json, []),
        filesTouched: safeJsonParse<FileTouchRecord[]>(r.files_touched_json, []),
        modelUnavailableErrors,
        indexedAtMs: toFiniteNumber(r.indexed_at_ms, Date.now())
      };

      localDb.upsertConversation(persistInput);
      importedIds.add(convId);
    }

    const toPrune = Array.from(existingHostIds).filter((id) => !importedIds.has(id));
    if (toPrune.length > 0) {
      localDb.deleteConversationsByIds(toPrune);
    }

    localDb.upsertRemoteHost({
      hostId,
      displayName,
      sourceFile: fileName,
      fileSize: stat.size,
      fileMtimeMs: stat.mtimeMs,
      lastSyncedAtMs: Date.now(),
      conversationCount: importedIds.size,
      lastError: null
    });

    return { importedConversations: importedIds.size };
  } finally {
    if (src) {
      try {
        src.close();
      } catch {
        // Ignore close errors
      }
    }
  }
}

export function ingestRemoteSnapshots(
  db: TrackerDatabase,
  dataDir: string,
  options: {
    forceHostId?: string;
    displayNameOverrides?: Map<string, string>;
  } = {}
): RemoteSnapshotScanStats {
  const stats: RemoteSnapshotScanStats = {
    snapshotsDiscovered: 0,
    snapshotsImported: 0,
    conversationsImported: 0,
    hostsRemoved: 0
  };

  const remotesDir = getRemotesDir(dataDir);
  const existingHosts = db.getRemoteHosts();

  if (!fs.existsSync(remotesDir)) {
    for (const h of existingHosts) {
      db.deleteRemoteHost(h.hostId);
      stats.hostsRemoved += 1;
    }
    return stats;
  }

  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(remotesDir, { withFileTypes: true });
  } catch {
    return stats;
  }

  const seenHostIds = new Set<string>();

  for (const entry of entries) {
    const fileName = entry.name;
    if (fileName.startsWith(".")) continue;
    if (!fileName.toLowerCase().endsWith(".sqlite")) continue;

    const fullPath = path.join(remotesDir, fileName);
    let lstat: fs.Stats;
    try {
      lstat = fs.lstatSync(fullPath);
    } catch {
      continue;
    }
    // Skip symlinks and non-regular files strictly.
    if (lstat.isSymbolicLink() || !lstat.isFile()) {
      continue;
    }

    const hostId = normalizeHostId(fileName);
    if (!hostId) {
      process.stderr.write(
        `[flight-recorder] skipping remote snapshot with invalid filename: ${fileName}\n`
      );
      continue;
    }
    if (seenHostIds.has(hostId)) continue;
    seenHostIds.add(hostId);
    stats.snapshotsDiscovered += 1;

    const prevMeta = db.getRemoteHostMeta(hostId);
    const displayName =
      options.displayNameOverrides?.get(hostId)?.trim() ||
      prevMeta?.displayName ||
      formatHostLabel(hostId);

    if (lstat.size < SQLITE_MAGIC.length || lstat.size > MAX_SNAPSHOT_FILE_BYTES) {
      const msg =
        lstat.size > MAX_SNAPSHOT_FILE_BYTES
          ? `Snapshot exceeds ${Math.round(MAX_SNAPSHOT_FILE_BYTES / (1024 * 1024))} MiB limit.`
          : "Snapshot file is too small to be a valid SQLite database.";
      db.upsertRemoteHost({
        hostId,
        displayName,
        sourceFile: fileName,
        fileSize: lstat.size,
        fileMtimeMs: lstat.mtimeMs,
        lastSyncedAtMs: prevMeta?.lastSyncedAtMs ?? Date.now(),
        conversationCount: prevMeta?.conversationCount ?? 0,
        lastError: msg
      });
      continue;
    }

    const unchanged =
      prevMeta !== null &&
      prevMeta.lastError === null &&
      prevMeta.fileSize === lstat.size &&
      Math.abs(prevMeta.fileMtimeMs - lstat.mtimeMs) < 1 &&
      options.forceHostId !== hostId;

    if (unchanged) {
      continue;
    }

    try {
      const res = importSingleSnapshot(
        db,
        hostId,
        displayName,
        fileName,
        fullPath,
        lstat
      );
      stats.snapshotsImported += 1;
      stats.conversationsImported += res.importedConversations;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      process.stderr.write(
        `[flight-recorder] failed to import remote snapshot ${fileName}: ${errMsg}\n`
      );
      db.upsertRemoteHost({
        hostId,
        displayName,
        sourceFile: fileName,
        fileSize: lstat.size,
        fileMtimeMs: lstat.mtimeMs,
        lastSyncedAtMs: prevMeta?.lastSyncedAtMs ?? Date.now(),
        conversationCount: prevMeta?.conversationCount ?? 0,
        lastError: errMsg
      });
    }
  }

  // Prune any DB remote hosts whose .sqlite file was removed from disk.
  for (const h of existingHosts) {
    if (!seenHostIds.has(h.hostId)) {
      db.deleteRemoteHost(h.hostId);
      stats.hostsRemoved += 1;
    }
  }

  return stats;
}

export interface IndexRemoteMirrorOptions {
  mirrorGeminiDir: string;
  mirrorIndexDir: string;
  dataDir: string;
  hostId: string;
  remoteHomeDir?: string | null;
}

export interface IndexRemoteMirrorResult {
  hostId: string;
  snapshotPath: string;
  fileSize: number;
  conversationCount: number;
  transcriptsIndexed: number;
  transcriptsSkipped: number;
}

/**
 * Indexes a mirrored remote `~/.gemini/` telemetry directory into a persistent per-host SQLite DB
 * and exports a compacted, WAL-merged snapshot to `<dataDir>/remotes/<hostId>.sqlite`.
 */
export async function indexRemoteMirrorToSnapshot(
  options: IndexRemoteMirrorOptions
): Promise<IndexRemoteMirrorResult> {
  const safeHostId = normalizeHostId(options.hostId);
  if (!safeHostId) {
    throw new Error(
      `Invalid host ID "${options.hostId}". Use letters, numbers, dots, underscores, or hyphens (not "local" or "all").`
    );
  }

  const mirrorGeminiDir = path.resolve(options.mirrorGeminiDir);
  const mirrorIndexDir = path.resolve(options.mirrorIndexDir);
  fs.mkdirSync(mirrorIndexDir, { recursive: true, mode: 0o700 });

  const brainRoots: BrainRootConfig[] = [
    { surface: "antigravity", dir: path.join(mirrorGeminiDir, "antigravity", "brain") },
    { surface: "cli", dir: path.join(mirrorGeminiDir, "antigravity-cli", "brain") },
    { surface: "ide", dir: path.join(mirrorGeminiDir, "antigravity-ide", "brain") }
  ];

  const mirrorDb = new TrackerDatabaseCtor(mirrorIndexDir);
  const tmpSnapshotPath = path.join(
    mirrorIndexDir,
    `.export-${safeHostId}-${process.pid}-${Date.now()}.sqlite`
  );

  try {
    const scanStats = await runScan({
      db: mirrorDb,
      dataDir: mirrorIndexDir,
      brainRoots,
      eventsPath: path.join(mirrorIndexDir, "__no_events__.jsonl"),
      fetchSidebarTitles: async () => new Map(),
      isRemoteMirror: true,
      remoteHomeDir: options.remoteHomeDir ?? null,
      skipRemoteSnapshotIngest: true
    });

    const escapedTmp = tmpSnapshotPath.replace(/'/g, "''");
    mirrorDb.db.exec(`VACUUM INTO '${escapedTmp}'`);
    if (process.platform !== "win32") {
      try {
        fs.chmodSync(tmpSnapshotPath, 0o600);
      } catch {
        // Best-effort permission tightening
      }
    }

    const bytes = fs.readFileSync(tmpSnapshotPath);
    if (!isValidSqliteHeader(bytes)) {
      throw new Error("Exported mirror snapshot is missing SQLite format 3 header.");
    }

    const written = writeRemoteSnapshotFile(
      options.dataDir,
      safeHostId,
      bytes,
      MAX_SNAPSHOT_FILE_BYTES
    );

    const countRow = mirrorDb.db
      .prepare("SELECT COUNT(*) AS cnt FROM conversations")
      .get() as { cnt?: number } | undefined;

    return {
      hostId: safeHostId,
      snapshotPath: written.filePath,
      fileSize: written.fileSize,
      conversationCount: Number(countRow?.cnt ?? 0),
      transcriptsIndexed: scanStats.transcriptsIndexed,
      transcriptsSkipped: scanStats.transcriptsSkipped
    };
  } finally {
    try {
      mirrorDb.close();
    } catch {
      // Ignore close errors
    }
    try {
      if (fs.existsSync(tmpSnapshotPath)) fs.unlinkSync(tmpSnapshotPath);
    } catch {
      // Ignore temp cleanup errors
    }
  }
}
