import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import { isUnsafeRemotePath, unwrapFileUri } from "../shared/paths.js";
import type { SurfaceType } from "../shared/types.js";
import { normalizeModelSelectionLabel } from "./transcriptParser.js";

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

const READ_TIMEOUT_MS = 250;
const MAX_PROTO_STRING_BYTES = 300;
const MAX_PROTO_DEPTH = 6;
const DEFAULT_AUTO_COMPACT_WINDOW = 1_048_576;
const UTF8_DECODER = new TextDecoder("utf-8", { fatal: true });
// Reject C0 (including \t, \n, \r so protobuf tag 1 key 0x0a is never misread as newline), DEL, and C1 controls
const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F-\u009F]/;

export interface ProtoField {
  tag: number;
  type: "varint" | "string" | "message";
  val: number | bigint | string | ProtoField[];
}

export interface AntigravitySummaryRecord {
  conversationId: string;
  title: string;
  preview: string;
  stepCount: number;
  lastModifiedMs: number;
  workspacePaths: string[];
  projectId: string;
  parentConversationId: string | null;
  nestingDepth: number;
  agentName: string | null;
  subagentRole: string | null;
  runStatus: "running" | "killed" | "idle";
}

export interface GenMetadataStep {
  idx: number;
  modelSlug: string | null;
  modelLabel: string | null;
  resolvedModel: string | null;
  nonCachedTokens: number;
  cachedTokens: number;
  outputTokens: number;
  thinkingTokens: number | null;
  responseTokens: number | null;
  liveContextTokens: number | null;
  contextLimitTokens: number | null;
  modelDurationMs: number;
}

export interface TrajectoryMetadataFallback {
  workspacePaths: string[];
  startedAtMs: number | null;
}

export interface CompanionDbSignature {
  dbPath: string;
  exists: boolean;
  dbMtimeMs: number;
  walSize: number;
  walMtimeMs: number;
}

function readVarint(
  buf: Uint8Array,
  offset: number
): { value: bigint; nextOffset: number } | null {
  let result = 0n;
  let shift = 0n;
  let pos = offset;
  while (pos < buf.length) {
    const byte = buf[pos++];
    result |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) {
      return { value: result, nextOffset: pos };
    }
    shift += 7n;
    if (shift > 63n) {
      return null;
    }
  }
  return null;
}

/**
 * Zero-dependency wire-format protobuf decoder for Antigravity telemetry blobs.
 * Fails open by stopping cleanly on tag 0, truncated/out-of-bounds lengths, or unknown wire types.
 */
export function parseProto(buf: Uint8Array, depth = 0): ProtoField[] {
  if (depth > MAX_PROTO_DEPTH || buf.length === 0) {
    return [];
  }

  const fields: ProtoField[] = [];
  let offset = 0;

  while (offset < buf.length) {
    const keyRes = readVarint(buf, offset);
    if (!keyRes) break;

    const wireType = Number(keyRes.value & 7n);
    const tagBig = keyRes.value >> 3n;
    if (tagBig <= 0n || tagBig > 536_870_911n) break;
    const tag = Number(tagBig);
    offset = keyRes.nextOffset;

    if (wireType === 0) {
      const valRes = readVarint(buf, offset);
      if (!valRes) break;
      offset = valRes.nextOffset;
      const val =
        valRes.value <= BigInt(Number.MAX_SAFE_INTEGER)
          ? Number(valRes.value)
          : valRes.value;
      fields.push({ tag, type: "varint", val });
    } else if (wireType === 1) {
      if (offset + 8 > buf.length) break;
      offset += 8;
    } else if (wireType === 2) {
      const lenRes = readVarint(buf, offset);
      if (!lenRes) break;
      if (lenRes.value > BigInt(buf.length - lenRes.nextOffset)) break;
      const len = Number(lenRes.value);
      const start = lenRes.nextOffset;
      const slice = buf.subarray(start, start + len);
      offset = start + len;

      let decodedString: string | null = null;
      if (slice.length > 0 && slice.length < MAX_PROTO_STRING_BYTES) {
        try {
          const text = UTF8_DECODER.decode(slice);
          if (!CONTROL_CHAR_RE.test(text)) {
            decodedString = text;
          }
        } catch {
          // Invalid UTF-8; fall through to nested message decoding
        }
      }

      if (decodedString !== null) {
        fields.push({ tag, type: "string", val: decodedString });
      } else if (depth < MAX_PROTO_DEPTH) {
        fields.push({ tag, type: "message", val: parseProto(slice, depth + 1) });
      }
    } else if (wireType === 5) {
      if (offset + 4 > buf.length) break;
      offset += 4;
    } else {
      break;
    }
  }

  return fields;
}

function findFirstMessage(fields: ProtoField[], tag: number): ProtoField[] | null {
  for (const field of fields) {
    if (field.tag === tag && field.type === "message" && Array.isArray(field.val)) {
      return field.val;
    }
  }
  return null;
}

function findFirstString(fields: ProtoField[], tag: number): string | null {
  for (const field of fields) {
    if (field.tag === tag && field.type === "string" && typeof field.val === "string") {
      const trimmed = field.val.trim();
      if (trimmed) return trimmed;
    }
  }
  return null;
}

function findFirstVarintNumber(fields: ProtoField[], tag: number): number | null {
  for (const field of fields) {
    if (field.tag === tag && field.type === "varint") {
      if (typeof field.val === "number" && Number.isFinite(field.val)) {
        return field.val;
      }
      if (typeof field.val === "bigint" && field.val <= BigInt(Number.MAX_SAFE_INTEGER)) {
        return Number(field.val);
      }
    }
  }
  return null;
}

/**
 * Decodes subagent role from `conversation_summaries.raw_summary` (`Tag 17 -> Tag 8 -> Tag 2`).
 */
export function extractSubagentRoleFromRawSummary(
  raw: Uint8Array | Buffer | null
): string | null {
  if (!raw || raw.length === 0) return null;
  const root = parseProto(raw);
  for (const f17 of root) {
    if (f17.tag !== 17 || f17.type !== "message" || !Array.isArray(f17.val)) continue;
    for (const f8 of f17.val) {
      if (f8.tag !== 8 || f8.type !== "message" || !Array.isArray(f8.val)) continue;
      const role = findFirstString(f8.val, 2);
      if (role) return role;
    }
  }
  return null;
}

function withReadOnlyDb<T>(
  dbPath: string,
  fallback: T,
  fn: (db: DatabaseSyncType) => T
): T {
  if (!dbPath || !fs.existsSync(dbPath)) {
    return fallback;
  }
  let db: DatabaseSyncType | null = null;
  try {
    db = new DatabaseSync(dbPath, { readOnly: true, timeout: READ_TIMEOUT_MS });
    return fn(db);
  } catch {
    return fallback;
  } finally {
    if (db) {
      try {
        db.close();
      } catch {
        // Ignore close errors on fail-open read path
      }
    }
  }
}

function getTableColumns(db: DatabaseSyncType, tableName: string): Set<string> {
  const rows = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{
    name?: unknown;
  }>;
  const cols = new Set<string>();
  for (const row of rows) {
    if (typeof row.name === "string" && row.name) {
      cols.add(row.name);
    }
  }
  return cols;
}

function parseTimestampMs(raw: unknown): number {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    return raw < 1e12 ? Math.round(raw * 1000) : Math.round(raw);
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return 0;
    if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
      const n = Number(trimmed);
      if (!Number.isFinite(n) || n <= 0) return 0;
      return n < 1e12 ? Math.round(n * 1000) : Math.round(n);
    }
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }
  return 0;
}

function normalizeWorkspaceUris(
  candidates: string[],
  normalizeWorkspacePath?: (p: string) => string
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const candidate of candidates) {
    if (!candidate || isUnsafeRemotePath(candidate)) continue;
    const unwrapped = unwrapFileUri(candidate).trim();
    if (!unwrapped || isUnsafeRemotePath(unwrapped)) continue;
    const normalized = (
      normalizeWorkspacePath ? normalizeWorkspacePath(unwrapped) : unwrapped
    ).trim();
    if (!normalized || isUnsafeRemotePath(normalized) || seen.has(normalized)) continue;
    seen.add(normalized);
    out.push(normalized);
  }
  return out;
}

function parseWorkspaceUrisColumn(
  raw: unknown,
  normalizeWorkspacePath?: (p: string) => string
): string[] {
  if (typeof raw !== "string") return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];

  let candidates: string[] = [];
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (Array.isArray(parsed)) {
      candidates = parsed.filter((v): v is string => typeof v === "string");
    } else if (typeof parsed === "string") {
      candidates = [parsed];
    }
  } catch {
    candidates = [trimmed];
  }

  return normalizeWorkspaceUris(candidates, normalizeWorkspacePath);
}

function optionalTrimmedString(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed || null;
}

const SUMMARY_COLUMNS = [
  "conversation_id",
  "title",
  "preview",
  "step_count",
  "last_modified_time",
  "workspace_uris",
  "project_id",
  "parent_conversation_id",
  "nesting_depth",
  "agent_name",
  "raw_summary",
  "status",
  "not_fully_idle",
  "killed"
] as const;

export interface ConversationSummariesReadResult {
  summaries: Map<string, AntigravitySummaryRecord>;
  dbExists: boolean;
  dbReadable: boolean;
}

export interface ConversationAnnotationsReadResult {
  archivedById: Map<string, boolean>;
  dirExists: boolean;
}

const MAX_ANNOTATION_BYTES = 65_536;
const ARCHIVED_PBTXT_RE = /\barchived\s*:\s*(true|false)\b/;

/**
 * Reads offline `<antigravityRootDir>/annotations/*.pbtxt` files to detect archived chats.
 * Strips double-quoted literals before matching so titles containing `"archived:true"` cannot spoof the flag.
 */
export function readConversationAnnotations(
  antigravityRootDir: string
): ConversationAnnotationsReadResult {
  const annotationsDir = path.join(antigravityRootDir, "annotations");
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(annotationsDir, { withFileTypes: true });
  } catch {
    return { archivedById: new Map(), dirExists: false };
  }

  const archivedById = new Map<string, boolean>();
  for (const entry of entries) {
    if (entry.name.startsWith(".") || !entry.name.toLowerCase().endsWith(".pbtxt")) {
      continue;
    }
    const convId = entry.name.slice(0, -".pbtxt".length).trim();
    if (!convId) continue;
    const fullPath = path.join(annotationsDir, entry.name);
    try {
      const stat = fs.statSync(fullPath);
      if (!stat.isFile() || stat.size > MAX_ANNOTATION_BYTES) continue;
      const text = fs.readFileSync(fullPath, "utf8");
      const unquoted = text.replace(/"(?:\\.|[^"\\])*"/g, '""');
      const match = ARCHIVED_PBTXT_RE.exec(unquoted);
      if (match) {
        archivedById.set(convId, match[1] === "true");
      }
    } catch {
      // Fail open on individual unreadable annotation files
    }
  }

  return { archivedById, dirExists: true };
}

/**
 * Reads `conversation_summaries.db` under an Antigravity root directory along with
 * existence and readability metadata so callers can distinguish an empty authoritative
 * DB from a missing, locked, or corrupt DB.
 */
export function readConversationSummariesWithStatus(
  antigravityRootDir: string,
  normalizeWorkspacePath?: (p: string) => string
): ConversationSummariesReadResult {
  const dbPath = path.join(antigravityRootDir, "conversation_summaries.db");
  const dbExists = Boolean(dbPath) && fs.existsSync(dbPath);
  if (!dbExists) {
    return { summaries: new Map(), dbExists: false, dbReadable: false };
  }

  const summaries = withReadOnlyDb<Map<string, AntigravitySummaryRecord> | null>(
    dbPath,
    null,
    (db) => {
      const existingCols = getTableColumns(db, "conversation_summaries");
      if (!existingCols.has("conversation_id")) {
        return null;
      }

      const selectCols = SUMMARY_COLUMNS.filter((col) => existingCols.has(col));
      const rows = db
        .prepare(`SELECT ${selectCols.join(", ")} FROM conversation_summaries`)
        .all() as Array<Record<string, unknown>>;

      const result = new Map<string, AntigravitySummaryRecord>();
      for (const row of rows) {
        const conversationId = optionalTrimmedString(row.conversation_id);
        if (!conversationId) continue;

        const isKilled = Number(row.killed) === 1;
        const isRunning =
          row.status === "CASCADE_RUN_STATUS_RUNNING" ||
          Number(row.not_fully_idle) === 1;
        const runStatus: "running" | "killed" | "idle" = isKilled
          ? "killed"
          : isRunning
            ? "running"
            : "idle";

        const rawSummary =
          row.raw_summary instanceof Uint8Array ? row.raw_summary : null;

        result.set(conversationId, {
          conversationId,
          title: typeof row.title === "string" ? row.title : "",
          preview: typeof row.preview === "string" ? row.preview : "",
          stepCount:
            typeof row.step_count === "number" && Number.isFinite(row.step_count)
              ? row.step_count
              : 0,
          lastModifiedMs: parseTimestampMs(row.last_modified_time),
          workspacePaths: parseWorkspaceUrisColumn(
            row.workspace_uris,
            normalizeWorkspacePath
          ),
          projectId: typeof row.project_id === "string" ? row.project_id : "",
          parentConversationId: optionalTrimmedString(row.parent_conversation_id),
          nestingDepth:
            typeof row.nesting_depth === "number" &&
            Number.isFinite(row.nesting_depth)
              ? row.nesting_depth
              : 0,
          agentName: optionalTrimmedString(row.agent_name),
          subagentRole: extractSubagentRoleFromRawSummary(rawSummary),
          runStatus
        });
      }

      return result;
    }
  );

  if (summaries === null) {
    return { summaries: new Map(), dbExists: true, dbReadable: false };
  }
  return { summaries, dbExists: true, dbReadable: true };
}

/**
 * Reads `conversation_summaries.db` under an Antigravity root directory.
 * Adapts dynamically to schema drift via `PRAGMA table_info` and fails open on missing/corrupt DBs.
 */
export function readConversationSummaries(
  antigravityRootDir: string,
  normalizeWorkspacePath?: (p: string) => string
): Map<string, AntigravitySummaryRecord> {
  return readConversationSummariesWithStatus(
    antigravityRootDir,
    normalizeWorkspacePath
  ).summaries;
}

/**
 * Reads per-step model, token, live-context, and duration telemetry from `conversations/<id>.db` `gen_metadata`.
 */
export function readConversationGenMetadata(dbPath: string): GenMetadataStep[] {
  return withReadOnlyDb(dbPath, [] as GenMetadataStep[], (db) => {
    const cols = getTableColumns(db, "gen_metadata");
    if (!cols.has("idx") || !cols.has("data")) {
      return [];
    }

    const rows = db
      .prepare("SELECT idx, data FROM gen_metadata ORDER BY idx ASC")
      .all() as Array<{ idx?: unknown; data?: unknown }>;

    const steps: GenMetadataStep[] = [];
    for (const row of rows) {
      const parsedIdx = Number(row.idx ?? 0);
      const idx = Number.isFinite(parsedIdx) ? parsedIdx : 0;
      const data = row.data instanceof Uint8Array ? row.data : null;
      const root = data ? parseProto(data) : [];
      const meta = findFirstMessage(root, 1) ?? root;

      const modelSlug = findFirstString(meta, 19);
      const modelLabel = findFirstString(meta, 21);
      const normalizedLabel = modelLabel
        ? normalizeModelSelectionLabel(modelLabel)
        : null;
      const resolvedModel = normalizedLabel ?? modelSlug;

      const usage = findFirstMessage(meta, 4);
      const nonCachedTokens = (usage ? findFirstVarintNumber(usage, 2) : null) ?? 0;
      const cachedTokens = (usage ? findFirstVarintNumber(usage, 5) : null) ?? 0;
      const outputTokens = (usage ? findFirstVarintNumber(usage, 3) : null) ?? 0;
      const thinkingTokens = usage ? findFirstVarintNumber(usage, 9) : null;
      const responseTokens = usage ? findFirstVarintNumber(usage, 10) : null;

      const tag9 = findFirstMessage(meta, 9);
      const ctxInfo = tag9 ? findFirstMessage(tag9, 10) : null;
      const liveContextTokens = ctxInfo ? findFirstVarintNumber(ctxInfo, 1) : null;
      const contextLimitTokens = ctxInfo ? findFirstVarintNumber(ctxInfo, 4) : null;

      const durationMsg = findFirstMessage(meta, 12);
      const durationSecs =
        (durationMsg ? findFirstVarintNumber(durationMsg, 1) : null) ?? 0;
      const durationNanos =
        (durationMsg ? findFirstVarintNumber(durationMsg, 2) : null) ?? 0;
      const modelDurationMs = Math.max(
        0,
        Math.round(durationSecs * 1000 + durationNanos / 1_000_000)
      );

      steps.push({
        idx,
        modelSlug,
        modelLabel,
        resolvedModel,
        nonCachedTokens,
        cachedTokens,
        outputTokens,
        thinkingTokens,
        responseTokens,
        liveContextTokens,
        contextLimitTokens,
        modelDurationMs
      });
    }

    return steps;
  });
}

/**
 * Reads fallback workspace paths and start timestamp from `trajectory_metadata_blob`.
 */
export function readTrajectoryMetadataBlob(
  dbPath: string
): TrajectoryMetadataFallback | null {
  return withReadOnlyDb<TrajectoryMetadataFallback | null>(dbPath, null, (db) => {
    const cols = getTableColumns(db, "trajectory_metadata_blob");
    if (!cols.has("data")) {
      return null;
    }

    const row = db
      .prepare("SELECT data FROM trajectory_metadata_blob LIMIT 1")
      .get() as { data?: unknown } | undefined;
    if (!row || !(row.data instanceof Uint8Array) || row.data.length === 0) {
      return null;
    }

    const root = parseProto(row.data);
    const rawUris: string[] = [];

    for (const f1 of root) {
      if (f1.tag !== 1 || f1.type !== "message" || !Array.isArray(f1.val)) continue;
      for (const inner of f1.val) {
        if (inner.tag === 1 && inner.type === "string" && typeof inner.val === "string") {
          rawUris.push(inner.val);
        }
      }
    }

    if (rawUris.length === 0) {
      for (const f7 of root) {
        if (f7.tag !== 7) continue;
        if (f7.type === "string" && typeof f7.val === "string") {
          rawUris.push(f7.val);
        } else if (f7.type === "message" && Array.isArray(f7.val)) {
          for (const inner of f7.val) {
            if (inner.type === "string" && typeof inner.val === "string") {
              rawUris.push(inner.val);
            }
          }
        }
      }
    }

    const tag2 = findFirstMessage(root, 2);
    const startedSecs = tag2 ? findFirstVarintNumber(tag2, 1) : null;
    const startedAtMs =
      startedSecs !== null && startedSecs > 0 ? Math.round(startedSecs * 1000) : null;

    return {
      workspacePaths: normalizeWorkspaceUris(rawUris),
      startedAtMs
    };
  });
}

/**
 * Parses `AGY_CLI_AUTO_COMPACT_OVERRIDE` supporting integer, `K`/`M`, or `%` of `modelWindowSize`.
 */
export function parseAutoCompactOverride(
  rawVal: string | undefined,
  modelWindowSize = DEFAULT_AUTO_COMPACT_WINDOW
): number | null {
  if (!rawVal) return null;
  const trimmed = rawVal.trim();
  if (!trimmed) return null;

  const pctMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*%$/);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    if (!Number.isFinite(pct) || pct <= 0 || pct > 100) return null;
    const computed = Math.round((pct / 100) * modelWindowSize);
    return computed > 0 ? computed : null;
  }

  const unitMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*([kKmM])$/);
  if (unitMatch) {
    const num = Number(unitMatch[1]);
    if (!Number.isFinite(num) || num <= 0) return null;
    const mult = unitMatch[2].toLowerCase() === "k" ? 1_000 : 1_000_000;
    const computed = Math.round(num * mult);
    return computed > 0 ? computed : null;
  }

  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const num = Math.round(Number(trimmed));
    return Number.isFinite(num) && num > 0 ? num : null;
  }

  return null;
}

/**
 * Resolves calibrated per-step context ceiling:
 * 1. `dbLimit` (> 0) from `gen_metadata`
 * 2. `AGY_CLI_AUTO_COMPACT_OVERRIDE` when `surface === "cli"`
 * 3. `512_000` for Gemini 4 models, `256_000` otherwise.
 */
export function resolveStepContextLimit(
  model: string,
  dbLimit: number | null | undefined,
  surface: SurfaceType,
  overrideEnv?: string
): number {
  if (typeof dbLimit === "number" && Number.isFinite(dbLimit) && dbLimit > 0) {
    return Math.round(dbLimit);
  }

  if (surface === "cli") {
    const rawOverride =
      overrideEnv !== undefined ? overrideEnv : process.env.AGY_CLI_AUTO_COMPACT_OVERRIDE;
    const parsedOverride = parseAutoCompactOverride(rawOverride);
    if (parsedOverride !== null && parsedOverride > 0) {
      return parsedOverride;
    }
  }

  if (/gemini[- ]?4/i.test(model)) {
    return 512_000;
  }
  return 256_000;
}

/**
 * Returns mtime/size signature for a companion Antigravity `.db` and its `-wal` file.
 */
export function getCompanionDbSignature(dbPath: string): CompanionDbSignature {
  let dbStat: fs.Stats | null = null;
  try {
    dbStat = fs.statSync(dbPath);
  } catch {
    return {
      dbPath,
      exists: false,
      dbMtimeMs: 0,
      walSize: 0,
      walMtimeMs: 0
    };
  }

  let walSize = 0;
  let walMtimeMs = 0;
  try {
    const walStat = fs.statSync(`${dbPath}-wal`);
    walSize = walStat.size;
    walMtimeMs = walStat.mtimeMs;
  } catch {
    // No companion WAL file present
  }

  return {
    dbPath,
    exists: true,
    dbMtimeMs: dbStat.mtimeMs,
    walSize,
    walMtimeMs
  };
}
