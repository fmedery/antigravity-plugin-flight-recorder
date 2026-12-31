import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { LOCAL_HOST_ID } from "../shared/hosts.js";
import {
  isAbsoluteLocalPath,
  isUnsafeRemotePath,
  isWindowsPath,
  pathBaseName,
  pathDirName,
  pathExtName,
  pathJoin,
  unwrapFileUri
} from "../shared/paths.js";
import {
  CONVERSATIONS_PROJECT_PATH,
  isDefaultCliProjectId,
  isOutsideOfProjectId,
  isStandaloneProjectId,
  isVirtualProjectPath,
  UNASSIGNED_PROJECT_PATH
} from "../shared/projects.js";
import { sanitizePreviewText } from "../shared/redact.js";
import type {
  ChatLifecycleStatus,
  ChildConversationLink,
  ProjectSource,
  SurfaceType,
  SwarmRole
} from "../shared/types.js";
import {
  analyzeConversation,
  analyzeDbOnlyConversation,
  projectDisplayName
} from "./analytics.js";
import {
  getCompanionDbSignature,
  readConversationAnnotations,
  readConversationGenMetadata,
  readConversationSummariesWithStatus,
  readTrajectoryMetadataBlob,
  type AntigravitySummaryRecord,
  type CompanionDbSignature
} from "./antigravityDb.js";
import {
  fetchSidebarConversationTitles,
  type SidebarConversationTitle
} from "./conversationTitles.js";
import {
  ENRICHMENT_SCHEMA_VERSION,
  type HookEventRow,
  type StoredConversationRow,
  type TrackerDatabase
} from "./db.js";
import { ingestHookEvents } from "./hookIngestor.js";
import { ingestRemoteSnapshots } from "./remoteSnapshots.js";
import { parseTranscriptFile, type ParsedTranscript } from "./transcriptParser.js";

export interface BrainRootConfig {
  surface: SurfaceType;
  dir: string;
}

export interface ScannerOptions {
  db: TrackerDatabase;
  dataDir: string;
  brainRoots?: BrainRootConfig[];
  eventsPath?: string;
  fetchSidebarTitles?: () => Promise<Map<string, SidebarConversationTitle>>;
  isRemoteMirror?: boolean;
  remoteHomeDir?: string | null;
  skipRemoteSnapshotIngest?: boolean;
}

export interface ScanStats {
  hookEventsIngested: number;
  transcriptsDiscovered: number;
  transcriptsIndexed: number;
  transcriptsSkipped: number;
  titlesUpdated?: number;
  projectsUpdated?: number;
  runStatusUpdated?: number;
  lifecycleStatusUpdated?: number;
  remoteSnapshotsImported?: number;
  remoteConversationsImported?: number;
  remoteHostsRemoved?: number;
}

interface DiscoveredTranscript {
  conversationId: string;
  transcriptPath: string;
  convDir: string | null;
  surface: SurfaceType;
  size: number;
  mtimeMs: number;
  swarmMetaMtimeMs: number;
}

interface SwarmDirMetadata {
  hasPlan: boolean;
  planTitle: string | null;
  tasks: Record<string, string>;
  rosterLinks: ChildConversationLink[];
  latestMtimeMs: number;
}

interface AntigravityRootState {
  surface: SurfaceType;
  rootDir: string;
  brainDirExists: boolean;
  summaries: Map<string, AntigravitySummaryRecord>;
  summariesDbExists: boolean;
  summariesReadable: boolean;
  archivedById: Map<string, boolean>;
}

interface DiscoveredDbOnly {
  conversationId: string;
  dbPath: string;
  surface: SurfaceType;
  companionSig: CompanionDbSignature;
}

const EMPTY_COMPANION_DB_SIG: CompanionDbSignature = {
  dbPath: "",
  exists: false,
  dbMtimeMs: 0,
  walSize: 0,
  walMtimeMs: 0
};

const IGNORED_PATH_PREFIXES = [
  "/tmp/",
  "/private/tmp/",
  "/var/",
  "/usr/",
  "/bin/",
  "/sbin/",
  "/opt/",
  "/System/",
  "/Library/",
  "/dev/",
  "/etc/"
];

const PROJECT_MARKERS = [
  ".git",
  "package.json",
  "pyproject.toml",
  "Cargo.toml",
  "go.mod",
  "pom.xml"
];

export function defaultBrainRoots(): BrainRootConfig[] {
  const home = os.homedir();
  return [
    { surface: "antigravity", dir: path.join(home, ".gemini", "antigravity", "brain") },
    { surface: "cli", dir: path.join(home, ".gemini", "antigravity-cli", "brain") },
    { surface: "ide", dir: path.join(home, ".gemini", "antigravity-ide", "brain") }
  ];
}

function inferSurfaceFromPath(filePath: string): SurfaceType {
  const norm = filePath.replace(/\\/g, "/");
  if (norm.includes("/antigravity-cli/")) return "cli";
  if (norm.includes("/antigravity-ide/")) return "ide";
  if (norm.includes("/antigravity/")) return "antigravity";
  return "unknown";
}

function isIgnoredSystemPath(p: string, homeOverride?: string): boolean {
  if (!p || isUnsafeRemotePath(p)) return true;
  const norm = p.replace(/\\/g, "/");
  const lower = norm.toLowerCase();
  const home = (homeOverride || os.homedir()).replace(/\\/g, "/").replace(/\/+$/, "");
  const homeLower = home.toLowerCase();
  const geminiLower = `${homeLower}/.gemini`;
  if (lower === geminiLower || lower.startsWith(`${geminiLower}/`)) return true;
  if (norm === "/tmp" || lower === homeLower) return true;

  const tmpDirNorm = os.tmpdir().replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
  if (tmpDirNorm && (lower === tmpDirNorm || lower.startsWith(`${tmpDirNorm}/`))) {
    return true;
  }

  // Windows system & temp locations
  if (
    /^[a-z]:\/(?:windows|program files|program files \(x86\)|programdata|perflogs|\$recycle\.bin)(?:\/|$)/i.test(
      norm
    ) ||
    lower.includes("/appdata/local/temp/") ||
    lower.endsWith("/appdata/local/temp")
  ) {
    return true;
  }

  return IGNORED_PATH_PREFIXES.some((prefix) => norm.startsWith(prefix));
}

export interface FindProjectRootOptions {
  existsFn?: (p: string) => boolean;
  isFileFn?: (p: string) => boolean;
  readFileFn?: (p: string) => string | null;
  homeDir?: string;
}

const UUID_EXACT_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function resolveWorktreeMainRoot(
  repoDir: string,
  options: FindProjectRootOptions = {}
): string {
  if (!repoDir || isUnsafeRemotePath(repoDir)) return repoDir;
  const canReadDisk =
    Boolean(options.readFileFn) || (!options.existsFn && !options.isFileFn);
  if (!canReadDisk) return repoDir;

  const isFileFn =
    options.isFileFn ??
    ((p: string) => {
      try {
        return fs.existsSync(p) && fs.statSync(p).isFile();
      } catch {
        return false;
      }
    });
  const readFileFn =
    options.readFileFn ??
    ((p: string) => {
      try {
        return fs.existsSync(p) && fs.statSync(p).isFile()
          ? fs.readFileSync(p, "utf8")
          : null;
      } catch {
        return null;
      }
    });

  const dotGit = pathJoin(repoDir, ".git");
  if (!isFileFn(dotGit)) return repoDir;

  const pointer = readFileFn(dotGit);
  if (!pointer) return repoDir;
  const gitDirMatch = pointer.match(/^gitdir:\s*(.+)$/im);
  if (!gitDirMatch || !gitDirMatch[1].trim()) return repoDir;

  const rawTarget = gitDirMatch[1].trim();
  if (isUnsafeRemotePath(rawTarget)) return repoDir;
  const resolveLocal = (baseDir: string, relTarget: string): string => {
    if (isAbsoluteLocalPath(relTarget)) return relTarget;
    return isWindowsPath(baseDir)
      ? path.win32.resolve(baseDir, relTarget)
      : path.posix.resolve(baseDir, relTarget);
  };

  const resolvedGitDir = resolveLocal(repoDir, rawTarget);
  if (isUnsafeRemotePath(resolvedGitDir)) return repoDir;

  const commonDirText = readFileFn(pathJoin(resolvedGitDir, "commondir"));
  if (commonDirText && commonDirText.trim()) {
    const commonRaw = commonDirText.trim();
    if (isUnsafeRemotePath(commonRaw)) return repoDir;
    const commonDir = resolveLocal(resolvedGitDir, commonRaw);
    if (isUnsafeRemotePath(commonDir)) return repoDir;
    const cleanedCommon = commonDir.replace(/[\\/]+$/, "");
    if (pathBaseName(cleanedCommon).toLowerCase() === ".git") {
      const parent = pathDirName(cleanedCommon);
      if (parent && parent !== "." && !isUnsafeRemotePath(parent)) return parent;
    }
  }

  const wtMatch = resolvedGitDir
    .replace(/[\\/]+$/, "")
    .match(/^(.+)[\\/]\.git[\\/]worktrees[\\/][^\\/]+$/i);
  if (wtMatch && wtMatch[1] && !isUnsafeRemotePath(wtMatch[1])) {
    return wtMatch[1];
  }

  return repoDir;
}

export function findProjectRootForPath(
  rawCandidatePath: string,
  options: FindProjectRootOptions = {}
): string | null {
  if (!rawCandidatePath || isUnsafeRemotePath(rawCandidatePath)) return null;
  const candidatePath = unwrapFileUri(rawCandidatePath);
  if (
    !candidatePath ||
    isUnsafeRemotePath(candidatePath) ||
    !isAbsoluteLocalPath(candidatePath)
  ) {
    return null;
  }
  const home = options.homeDir ?? os.homedir();
  if (isIgnoredSystemPath(candidatePath, home)) return null;

  const existsFn = options.existsFn ?? ((p: string) => fs.existsSync(p));
  const isFileFn =
    options.isFileFn ??
    ((p: string) => {
      try {
        return fs.existsSync(p) && fs.statSync(p).isFile();
      } catch {
        return false;
      }
    });

  const winMode = isWindowsPath(candidatePath);
  const samePath = (a: string, b: string) => {
    const na = a.replace(/[\\/]+$/, "");
    const nb = b.replace(/[\\/]+$/, "");
    return winMode ? na.toLowerCase() === nb.toLowerCase() : na === nb;
  };

  let dir = candidatePath;
  try {
    if (isFileFn(candidatePath)) {
      dir = pathDirName(candidatePath);
    } else if (!existsFn(candidatePath) && pathExtName(candidatePath)) {
      dir = pathDirName(candidatePath);
    }
  } catch {
    dir = pathDirName(candidatePath);
  }

  let fallbackCandidate: string | null = null;
  for (let depth = 0; depth < 12; depth++) {
    if (
      !dir ||
      dir === "/" ||
      /^[a-zA-Z]:[\\/]?$/.test(dir) ||
      samePath(dir, home)
    ) {
      break;
    }

    for (const marker of PROJECT_MARKERS) {
      try {
        if (existsFn(pathJoin(dir, marker))) {
          if (marker === ".git") return resolveWorktreeMainRoot(dir, options);
          if (!fallbackCandidate) fallbackCandidate = dir;
        }
      } catch {
        // Ignore stat permission errors
      }
    }

    const parent = pathDirName(dir);
    if (parent === dir || parent === ".") break;
    dir = parent;
  }

  if (fallbackCandidate) return fallbackCandidate;

  // Fallback for non-repo folders directly under ~/git/<project> or ~/Projects/<project>
  const normHome = home.replace(/\\/g, "/").replace(/\/+$/, "");
  const normCand = candidatePath.replace(/\\/g, "/");
  const startsWithHome = winMode
    ? normCand.toLowerCase().startsWith(`${normHome.toLowerCase()}/`)
    : normCand.startsWith(`${normHome}/`);
  if (startsWithHome) {
    const rel = normCand.slice(normHome.length + 1);
    const segs = rel.split("/").filter(Boolean);
    if (
      segs.length >= 2 &&
      ["git", "projects", "Projects", "src", "workspace", "workspaces", "code", "dev", "repos"].includes(
        segs[0]
      )
    ) {
      return pathJoin(pathJoin(home, segs[0]), segs[1]);
    }
  }

  return null;
}

function detectRemoteHomeDir(
  candidatePaths: string[],
  explicitHome?: string | null
): string {
  const trimmed = explicitHome?.trim();
  if (trimmed) return trimmed.replace(/[\\/]+$/, "");
  for (const p of candidatePaths) {
    const norm = (p || "").replace(/\\/g, "/");
    const m = /^(\/(?:home|Users)\/[^/]+)(?:\/|$)/.exec(norm);
    if (m) return m[1];
  }
  return "/home/user";
}

export function inferProjectFromPaths(
  candidatePaths: string[],
  options?: { isRemoteMirror?: boolean; remoteHomeDir?: string | null }
): string | null {
  const isRemoteMirror = Boolean(options?.isRemoteMirror);
  const remoteHome = isRemoteMirror
    ? detectRemoteHomeDir(candidatePaths, options?.remoteHomeDir)
    : undefined;
  const votes = new Map<string, number>();
  for (const p of candidatePaths) {
    if (!p || isUnsafeRemotePath(p)) continue;
    const root = isRemoteMirror
      ? findProjectRootForPath(p, {
          existsFn: () => false,
          isFileFn: () => false,
          readFileFn: () => null,
          homeDir: remoteHome
        })
      : findProjectRootForPath(p);
    if (!root || isUnsafeRemotePath(root)) continue;
    const hasGit = isRemoteMirror ? false : fs.existsSync(path.join(root, ".git"));
    votes.set(root, (votes.get(root) ?? 0) + (hasGit ? 3 : 1));
  }
  if (votes.size === 0) return null;

  let bestRoot: string | null = null;
  let bestScore = -1;
  for (const [root, score] of votes.entries()) {
    if (score > bestScore) {
      bestScore = score;
      bestRoot = root;
    }
  }
  return bestRoot;
}

function getSwarmMetaMtimeMs(convDir: string): number {
  const swarmDir = path.join(convDir, ".system_generated", "swarm");
  try {
    if (!fs.existsSync(swarmDir) || !fs.statSync(swarmDir).isDirectory()) return 0;
    let maxMtime = 0;
    for (const entry of fs.readdirSync(swarmDir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      if (!/\.(?:json|jsonl)$/i.test(entry.name)) continue;
      const st = fs.statSync(path.join(swarmDir, entry.name));
      if (st.mtimeMs > maxMtime) maxMtime = st.mtimeMs;
    }
    return maxMtime;
  } catch {
    return 0;
  }
}

function collectRosterLinksFromObject(
  node: unknown,
  selfConversationId: string,
  out: Map<string, ChildConversationLink>,
  depth = 0
): void {
  if (!node || typeof node !== "object" || depth > 6) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectRosterLinksFromObject(item, selfConversationId, out, depth + 1);
    }
    return;
  }

  const obj = node as Record<string, unknown>;
  const idCand =
    obj.conversationId ??
    obj.conversation_id ??
    obj.convId ??
    obj.conv_id ??
    obj.id;
  if (
    typeof idCand === "string" &&
    UUID_EXACT_RE.test(idCand.trim()) &&
    idCand.trim() !== selfConversationId
  ) {
    const cid = idCand.trim();
    const roleCand =
      typeof obj.name === "string" && obj.name.trim()
        ? obj.name.trim()
        : typeof obj.role === "string" && obj.role.trim()
          ? obj.role.trim()
          : typeof obj.worker === "string" && obj.worker.trim()
            ? obj.worker.trim()
            : typeof obj.roster_name === "string" && obj.roster_name.trim()
              ? obj.roster_name.trim()
              : null;
    if (!out.has(cid) || (roleCand && !out.get(cid)!.role)) {
      out.set(cid, {
        conversationId: cid,
        role: roleCand ? sanitizePreviewText(roleCand, 40) : null,
        typeName: "swarm"
      });
    }
  }

  for (const val of Object.values(obj)) {
    if (val && typeof val === "object") {
      collectRosterLinksFromObject(val, selfConversationId, out, depth + 1);
    }
  }
}

function readSwarmDirMetadata(
  convDir: string | null,
  selfConversationId: string
): SwarmDirMetadata | null {
  if (!convDir) return null;
  const swarmDir = path.join(convDir, ".system_generated", "swarm");
  try {
    if (!fs.existsSync(swarmDir) || !fs.statSync(swarmDir).isDirectory()) {
      return null;
    }
  } catch {
    return null;
  }

  let hasPlan = false;
  let planTitle: string | null = null;
  const tasks: Record<string, string> = {};
  const rosterMap = new Map<string, ChildConversationLink>();
  let latestMtimeMs = 0;

  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(swarmDir, { withFileTypes: true });
  } catch {
    return null;
  }

  const MAX_META_BYTES = 1024 * 1024;
  let extraFilesScanned = 0;

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const fullPath = path.join(swarmDir, entry.name);
    let st: fs.Stats;
    try {
      st = fs.statSync(fullPath);
    } catch {
      continue;
    }
    if (st.mtimeMs > latestMtimeMs) latestMtimeMs = st.mtimeMs;
    if (st.size === 0 || st.size > MAX_META_BYTES) continue;

    if (entry.name.toLowerCase() === "plan.json") {
      try {
        const parsed = JSON.parse(fs.readFileSync(fullPath, "utf8")) as {
          goal?: { title?: unknown };
          tasks?: Record<string, unknown>;
        };
        hasPlan = true;
        if (typeof parsed?.goal?.title === "string" && parsed.goal.title.trim()) {
          planTitle = sanitizePreviewText(parsed.goal.title.trim(), 80);
        }
        if (parsed?.tasks && typeof parsed.tasks === "object" && !Array.isArray(parsed.tasks)) {
          for (const [workerKey, desc] of Object.entries(parsed.tasks)) {
            if (typeof desc === "string" && desc.trim()) {
              tasks[workerKey] = sanitizePreviewText(desc.trim(), 120);
            }
          }
        }
      } catch {
        // Ignore malformed plan.json
      }
      continue;
    }

    if (!/\.(?:json|jsonl)$/i.test(entry.name) || extraFilesScanned >= 8) {
      continue;
    }
    extraFilesScanned += 1;
    try {
      const text = fs.readFileSync(fullPath, "utf8");
      if (entry.name.toLowerCase().endsWith(".jsonl")) {
        for (const line of text.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            collectRosterLinksFromObject(
              JSON.parse(trimmed),
              selfConversationId,
              rosterMap
            );
          } catch {
            // Skip bad line
          }
        }
      } else {
        collectRosterLinksFromObject(
          JSON.parse(text),
          selfConversationId,
          rosterMap
        );
      }
    } catch {
      // Ignore malformed swarm state file
    }
  }

  return {
    hasPlan,
    planTitle,
    tasks,
    rosterLinks: Array.from(rosterMap.values()),
    latestMtimeMs
  };
}

function inferConvDirFromTranscriptPath(transcriptPath: string): string | null {
  const norm = transcriptPath.replace(/\\/g, "/");
  const idx = norm.lastIndexOf("/.system_generated/logs/");
  if (idx > 0) {
    return transcriptPath.slice(0, idx);
  }
  return path.dirname(transcriptPath);
}

function discoverTranscripts(
  roots: BrainRootConfig[],
  db: TrackerDatabase
): DiscoveredTranscript[] {
  const byConv = new Map<string, DiscoveredTranscript>();

  for (const root of roots) {
    if (!fs.existsSync(root.dir)) continue;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(root.dir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const convId = entry.name;
      const convDir = path.join(root.dir, convId);
      const candidates = [
        path.join(convDir, ".system_generated", "logs", "transcript_full.jsonl"),
        path.join(convDir, ".system_generated", "logs", "transcript.jsonl"),
        path.join(convDir, "transcript_full.jsonl"),
        path.join(convDir, "transcript.jsonl")
      ];

      for (const candidate of candidates) {
        try {
          if (!fs.existsSync(candidate)) continue;
          const st = fs.statSync(candidate);
          if (!st.isFile() || st.size === 0) continue;
          if (!byConv.has(convId)) {
            byConv.set(convId, {
              conversationId: convId,
              transcriptPath: candidate,
              convDir,
              surface: root.surface,
              size: st.size,
              mtimeMs: st.mtimeMs,
              swarmMetaMtimeMs: getSwarmMetaMtimeMs(convDir)
            });
          }
          break;
        } catch {
          // Skip unreadable files
        }
      }
    }
  }

  // Also include any transcript paths surfaced via hooks outside default brain roots.
  for (const hk of db.getHookTranscriptPaths()) {
    if (byConv.has(hk.conversationId)) continue;
    if (!hk.transcriptPath || isUnsafeRemotePath(hk.transcriptPath)) continue;
    let candidate = hk.transcriptPath;
    if (/[\\/]transcript\.jsonl$/i.test(candidate)) {
      const sep = candidate.endsWith("\\transcript.jsonl") ? "\\" : "/";
      const fullVariant =
        candidate.slice(0, -"transcript.jsonl".length) + "transcript_full.jsonl";
      if (sep && fs.existsSync(fullVariant)) {
        candidate = fullVariant;
      }
    }
    try {
      if (!fs.existsSync(candidate)) continue;
      const st = fs.statSync(candidate);
      if (!st.isFile() || st.size === 0) continue;
      const convDir = inferConvDirFromTranscriptPath(candidate);
      byConv.set(hk.conversationId, {
        conversationId: hk.conversationId,
        transcriptPath: candidate,
        convDir,
        surface: inferSurfaceFromPath(candidate),
        size: st.size,
        mtimeMs: st.mtimeMs,
        swarmMetaMtimeMs: convDir ? getSwarmMetaMtimeMs(convDir) : 0
      });
    } catch {
      // Skip unreadable path
    }
  }

  return Array.from(byConv.values());
}

/**
 * Derives unique Antigravity root directories (`<root>/brain` -> `<root>`) from configured `brainRoots`
 * and loads `conversation_summaries.db` once per root.
 */
function deriveAntigravityRoots(
  brainRoots: BrainRootConfig[],
  options?: { isRemoteMirror?: boolean }
): AntigravityRootState[] {
  const roots: AntigravityRootState[] = [];
  const seenKeys = new Set<string>();
  const normalizeWorkspacePath = options?.isRemoteMirror
    ? (p: string) => p
    : (p: string) => resolveWorktreeMainRoot(p);

  for (const root of brainRoots) {
    const cleanDir = root.dir.replace(/[\\/]+$/, "");
    if (path.basename(cleanDir) !== "brain") continue;
    const rootDir = path.dirname(cleanDir);
    const dedupKey = path.resolve(rootDir);
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);
    const res = readConversationSummariesWithStatus(rootDir, normalizeWorkspacePath);
    const annRes = readConversationAnnotations(rootDir);
    roots.push({
      surface: root.surface,
      rootDir,
      brainDirExists: fs.existsSync(cleanDir),
      summaries: res.summaries,
      summariesDbExists: res.dbExists,
      summariesReadable: res.dbReadable,
      archivedById: annRes.archivedById
    });
  }

  return roots;
}

function findInRoots<T>(
  roots: AntigravityRootState[],
  preferredSurface: SurfaceType | undefined,
  lookup: (root: AntigravityRootState) => T | null
): T | null {
  if (preferredSurface && preferredSurface !== "unknown") {
    for (const root of roots) {
      if (root.surface !== preferredSurface) continue;
      const hit = lookup(root);
      if (hit !== null) return hit;
    }
  }
  for (const root of roots) {
    const hit = lookup(root);
    if (hit !== null) return hit;
  }
  return null;
}

function findSummaryRecord(
  roots: AntigravityRootState[],
  conversationId: string,
  preferredSurface?: SurfaceType
): AntigravitySummaryRecord | null {
  return findInRoots(
    roots,
    preferredSurface,
    (root) => root.summaries.get(conversationId) ?? null
  );
}

function getCompanionDbSigForConversation(
  roots: AntigravityRootState[],
  conversationId: string,
  preferredSurface?: SurfaceType
): CompanionDbSignature {
  return (
    findInRoots(roots, preferredSurface, (root) => {
      const candidate = path.join(root.rootDir, "conversations", `${conversationId}.db`);
      return fs.existsSync(candidate) ? getCompanionDbSignature(candidate) : null;
    }) ?? EMPTY_COMPANION_DB_SIG
  );
}

function isCompanionDbUnchanged(
  sig: CompanionDbSignature,
  existingConv: StoredConversationRow | null
): boolean {
  if (!sig.exists) return true;
  if (!existingConv) return false;
  return (
    Math.abs(existingConv.dbMtimeMs - sig.dbMtimeMs) < 1 &&
    existingConv.dbWalSize === sig.walSize
  );
}

/**
 * Checks whether companion DB, hook events, project overrides, and schema version are unchanged
 * for an already-indexed conversation so incremental scans can skip re-parsing.
 */
function canSkipByCommonSignals(
  db: TrackerDatabase,
  conversationId: string,
  existingConv: StoredConversationRow | null,
  companionSig: CompanionDbSignature,
  touchedByHooks: Set<string>,
  needsEnrichmentBackfill: boolean
): existingConv is StoredConversationRow {
  if (!existingConv || needsEnrichmentBackfill) return false;
  if (!isCompanionDbUnchanged(companionSig, existingConv)) return false;

  const latestHookTs = db.getLatestHookTsForConversation(conversationId);
  const hookUnchanged =
    !touchedByHooks.has(conversationId) && latestHookTs <= existingConv.indexedAtMs;
  if (!hookUnchanged) return false;

  const override = db.getProjectOverride(conversationId);
  return !override || override.updatedAtMs <= existingConv.indexedAtMs;
}

function isSurfaceSummaryAuthoritative(
  roots: AntigravityRootState[],
  surface: SurfaceType
): boolean {
  if (surface !== "unknown") {
    const matching = roots.filter((r) => r.surface === surface);
    return matching.length > 0 && matching.every((r) => r.summariesReadable);
  }
  return (
    roots.some((r) => r.summariesReadable) &&
    roots.every((r) => !r.summariesDbExists || r.summariesReadable)
  );
}

function isSurfaceDeletionAuthoritative(
  roots: AntigravityRootState[],
  surface: SurfaceType
): boolean {
  if (surface !== "unknown") {
    const matching = roots.filter((r) => r.surface === surface);
    return (
      matching.length > 0 &&
      matching.every((r) => r.summariesReadable && r.brainDirExists)
    );
  }
  return (
    roots.some((r) => r.summariesReadable && r.brainDirExists) &&
    roots.every(
      (r) => !r.summariesDbExists || (r.summariesReadable && r.brainDirExists)
    )
  );
}

function resolveArchivedFlag(
  conversationId: string,
  preferredSurface: SurfaceType | undefined,
  roots: AntigravityRootState[],
  sidebarTitles: Map<string, SidebarConversationTitle>
): boolean {
  const sidebar = sidebarTitles.get(conversationId);
  if (sidebar && typeof sidebar.archived === "boolean") {
    return sidebar.archived;
  }
  return (
    findInRoots(roots, preferredSurface, (root) =>
      root.archivedById.has(conversationId)
        ? root.archivedById.get(conversationId)!
        : null
    ) ?? false
  );
}

function reconcileLocalLifecycleStatuses(
  db: TrackerDatabase,
  roots: AntigravityRootState[],
  sidebarTitles: Map<string, SidebarConversationTitle>,
  discoveredOnDiskIds: Set<string>
): number {
  let updated = 0;
  for (const row of db.getLocalLifecycleSnapshot()) {
    const present =
      discoveredOnDiskIds.has(row.conversationId) ||
      findSummaryRecord(roots, row.conversationId, row.surface) !== null ||
      sidebarTitles.has(row.conversationId);

    if (present) {
      const target: ChatLifecycleStatus = resolveArchivedFlag(
        row.conversationId,
        row.surface,
        roots,
        sidebarTitles
      )
        ? "archived"
        : "active";
      if (target !== row.lifecycleStatus) {
        db.updateConversationLifecycleStatus(row.conversationId, target);
        updated += 1;
      }
    } else if (isSurfaceDeletionAuthoritative(roots, row.surface)) {
      if (row.lifecycleStatus !== "deleted") {
        db.updateConversationLifecycleStatus(row.conversationId, "deleted");
        updated += 1;
      }
    }
  }
  return updated;
}

function maybeSyncSkippedRunStatus(
  db: TrackerDatabase,
  conversationId: string,
  existingConv: StoredConversationRow,
  summaryRecord: AntigravitySummaryRecord | null,
  roots: AntigravityRootState[]
): boolean {
  if (existingConv.hostId !== LOCAL_HOST_ID) {
    return false;
  }
  if (summaryRecord) {
    if (existingConv.runStatus !== summaryRecord.runStatus) {
      db.updateConversationRunStatus(conversationId, summaryRecord.runStatus);
      return true;
    }
    return false;
  }
  if (
    existingConv.runStatus === "running" &&
    isSurfaceSummaryAuthoritative(roots, existingConv.surface)
  ) {
    db.updateConversationRunStatus(conversationId, "idle");
    return true;
  }
  return false;
}

function reconcileStaleRunningConversations(
  db: TrackerDatabase,
  roots: AntigravityRootState[]
): number {
  let updated = 0;
  for (const row of db.getLocalRunningConversations()) {
    const summaryRecord = findSummaryRecord(roots, row.conversationId, row.surface);
    if (summaryRecord) {
      if (summaryRecord.runStatus !== "running") {
        db.updateConversationRunStatus(row.conversationId, summaryRecord.runStatus);
        updated += 1;
      }
    } else if (isSurfaceSummaryAuthoritative(roots, row.surface)) {
      db.updateConversationRunStatus(row.conversationId, "idle");
      updated += 1;
    }
  }
  return updated;
}

function mergeSummarySubagentLinks(
  roots: AntigravityRootState[],
  subagentLinks: Map<
    string,
    { parentConversationId: string; role: string | null; typeName: string | null }
  >
): void {
  for (const root of roots) {
    for (const summary of root.summaries.values()) {
      if (
        !summary.parentConversationId ||
        summary.parentConversationId === summary.conversationId
      ) {
        continue;
      }

      const existing = subagentLinks.get(summary.conversationId);
      const summaryRole = summary.subagentRole || summary.agentName || null;
      const summaryType =
        summary.agentName && summary.agentName !== summaryRole
          ? summary.agentName
          : null;

      if (!existing) {
        subagentLinks.set(summary.conversationId, {
          parentConversationId: summary.parentConversationId,
          role: summaryRole,
          typeName: summaryType
        });
      } else {
        const nextRole = existing.role || summaryRole;
        const nextType =
          existing.typeName === "swarm"
            ? "swarm"
            : existing.typeName ||
              (summary.agentName && summary.agentName !== nextRole
                ? summary.agentName
                : null);
        subagentLinks.set(summary.conversationId, {
          parentConversationId: existing.parentConversationId || summary.parentConversationId,
          role: nextRole,
          typeName: nextType
        });
      }
    }
  }
}

function updateProjectIdSiblingMap(
  projectIdToPath: Map<string, string>,
  conversationId: string,
  projectPath: string,
  projectSource: ProjectSource,
  sidebarTitles: Map<string, SidebarConversationTitle>
): void {
  const itemSidebarProjectId =
    sidebarTitles.get(conversationId)?.projectId?.trim() ?? "";
  if (
    itemSidebarProjectId &&
    !isStandaloneProjectId(itemSidebarProjectId) &&
    !isVirtualProjectPath(projectPath) &&
    (projectSource === "hook" ||
      projectSource === "manual" ||
      projectSource === "summary_db" ||
      !projectIdToPath.has(itemSidebarProjectId))
  ) {
    projectIdToPath.set(itemSidebarProjectId, projectPath);
  }
}

function resolveConversationTitles(
  conversationId: string,
  isSubagent: boolean,
  sidebarTitles: Map<string, SidebarConversationTitle>,
  summaryRecord: AntigravitySummaryRecord | null
): {
  customTitle: string | null;
  summaryTitle: string | null;
  subagentSummaryRole: string | null;
  nonCustomSidebarTitle: string | null;
} {
  const sidebarEntry = sidebarTitles.get(conversationId);
  const customTitle =
    sidebarEntry?.isCustomTitle && sidebarEntry.title.trim()
      ? sidebarEntry.title.trim()
      : null;
  const summaryTitle = summaryRecord?.title?.trim()
    ? sanitizePreviewText(summaryRecord.title.trim(), 120)
    : null;
  const subagentSummaryRole =
    isSubagent && !summaryTitle && summaryRecord?.subagentRole?.trim()
      ? sanitizePreviewText(summaryRecord.subagentRole.trim(), 120)
      : null;
  const nonCustomSidebarTitle =
    !isSubagent && !sidebarEntry?.isCustomTitle && sidebarEntry?.title.trim()
      ? sidebarEntry.title.trim()
      : null;

  return {
    customTitle,
    summaryTitle,
    subagentSummaryRole,
    nonCustomSidebarTitle
  };
}

function buildEffectiveSyncTitles(
  sidebarTitles: Map<string, SidebarConversationTitle>,
  roots: AntigravityRootState[],
  subagentLinks: Map<
    string,
    { parentConversationId: string; role: string | null; typeName: string | null }
  >
): Map<string, SidebarConversationTitle> {
  const merged = new Map<string, SidebarConversationTitle>();

  for (const [convId, entry] of sidebarTitles.entries()) {
    if (entry.isCustomTitle && entry.title.trim()) {
      merged.set(convId, entry);
      continue;
    }
    const summaryTitle = findSummaryRecord(roots, convId)?.title?.trim();
    if (summaryTitle) {
      merged.set(convId, {
        ...entry,
        title: sanitizePreviewText(summaryTitle, 120)
      });
    } else {
      merged.set(convId, entry);
    }
  }

  for (const root of roots) {
    for (const summary of root.summaries.values()) {
      if (summary.parentConversationId || subagentLinks.has(summary.conversationId)) {
        continue;
      }
      const cleanSummaryTitle = summary.title.trim();
      if (!cleanSummaryTitle || merged.has(summary.conversationId)) {
        continue;
      }
      merged.set(summary.conversationId, {
        title: sanitizePreviewText(cleanSummaryTitle, 120),
        isCustomTitle: false
      });
    }
  }

  return merged;
}

function resolveProject(
  conversationId: string,
  parsed: ParsedTranscript | null,
  hookEvents: HookEventRow[],
  db: TrackerDatabase,
  subagentLinks: Map<
    string,
    { parentConversationId: string; role: string | null; typeName: string | null }
  >,
  sidebarTitles: Map<string, SidebarConversationTitle>,
  projectIdToPath: Map<string, string>,
  summaryWorkspacePaths: string[] = [],
  options?: { isRemoteMirror?: boolean; remoteHomeDir?: string | null }
): {
  projectPath: string;
  projectSource: ProjectSource;
  parentConversationId: string | null;
  subagentRole: string | null;
  subagentType: string | null;
} {
  const isRemoteMirror = Boolean(options?.isRemoteMirror);
  const remoteHomeOverride = isRemoteMirror
    ? detectRemoteHomeDir(summaryWorkspacePaths, options?.remoteHomeDir)
    : undefined;
  const normalizePath = (p: string) =>
    isRemoteMirror ? p : resolveWorktreeMainRoot(p);
  const isIgnored = (p: string) =>
    isIgnoredSystemPath(p, remoteHomeOverride);
  const link = subagentLinks.get(conversationId) ?? null;
  const parentConversationId = link?.parentConversationId ?? null;
  const subagentRole = link?.role ?? null;
  const subagentType = link?.typeName ?? null;

  // 1. Manual override
  const manual = db.getProjectOverride(conversationId);
  if (manual) {
    return {
      projectPath: manual.projectPath,
      projectSource: "manual",
      parentConversationId,
      subagentRole,
      subagentType
    };
  }

  // 2. Parent conversation's resolved project (keeps isolated share/branch workers in parent's project)
  if (parentConversationId) {
    const parentOverride = db.getProjectOverride(parentConversationId);
    if (parentOverride) {
      return {
        projectPath: parentOverride.projectPath,
        projectSource: "parent",
        parentConversationId,
        subagentRole,
        subagentType
      };
    }
    const parentRow = db.getConversationRecord(parentConversationId);
    if (
      parentRow &&
      parentRow.projectPath &&
      parentRow.projectPath !== UNASSIGNED_PROJECT_PATH
    ) {
      return {
        projectPath: parentRow.projectPath,
        projectSource: "parent",
        parentConversationId,
        subagentRole,
        subagentType
      };
    }
  }

  // 3. Authoritative hook workspacePaths / cwd (normalizing git worktrees to main repo root)
  for (const ev of hookEvents) {
    for (const wp of ev.workspacePaths) {
      if (wp && !isUnsafeRemotePath(wp)) {
        const normalizedWp = normalizePath(wp);
        if (!isIgnored(normalizedWp)) {
          return {
            projectPath: normalizedWp,
            projectSource: "hook",
            parentConversationId,
            subagentRole,
            subagentType
          };
        }
      }
    }
    if (ev.cwd && !isUnsafeRemotePath(ev.cwd)) {
      const normalizedCwd = normalizePath(ev.cwd);
      if (!isIgnored(normalizedCwd)) {
        return {
          projectPath: normalizedCwd,
          projectSource: "hook",
          parentConversationId,
          subagentRole,
          subagentType
        };
      }
    }
  }

  // 4. Authoritative Antigravity SQLite workspace_uris (conversation_summaries.db or trajectory_metadata_blob)
  for (const wp of summaryWorkspacePaths) {
    if (wp && !isUnsafeRemotePath(wp)) {
      const normalizedWp = normalizePath(wp);
      if (!isIgnored(normalizedWp)) {
        return {
          projectPath: normalizedWp,
          projectSource: "summary_db",
          parentConversationId,
          subagentRole,
          subagentType
        };
      }
    }
  }

  // 5. Sidebar ConversationService metadata.projectId
  const sidebarProjectId = sidebarTitles.get(conversationId)?.projectId?.trim() ?? "";
  if (isOutsideOfProjectId(sidebarProjectId)) {
    return {
      projectPath: CONVERSATIONS_PROJECT_PATH,
      projectSource: "standalone",
      parentConversationId,
      subagentRole,
      subagentType
    };
  }
  if (sidebarProjectId && !isStandaloneProjectId(sidebarProjectId)) {
    const siblingPath = projectIdToPath.get(sidebarProjectId);
    if (siblingPath) {
      return {
        projectPath: siblingPath,
        projectSource: "sidebar",
        parentConversationId,
        subagentRole,
        subagentType
      };
    }
  }

  // 6. Heuristic inference from file & command paths referenced in transcript
  if (parsed) {
    const inferred = inferProjectFromPaths(parsed.candidatePaths, options);
    if (inferred) {
      return {
        projectPath: inferred,
        projectSource: "inferred",
        parentConversationId,
        subagentRole,
        subagentType
      };
    }
  }

  // 7. CLI standalone conversation without an active workspace/repo
  if (isDefaultCliProjectId(sidebarProjectId)) {
    return {
      projectPath: CONVERSATIONS_PROJECT_PATH,
      projectSource: "standalone",
      parentConversationId,
      subagentRole,
      subagentType
    };
  }

  return {
    projectPath: UNASSIGNED_PROJECT_PATH,
    projectSource: "unassigned",
    parentConversationId,
    subagentRole,
    subagentType
  };
}

const inFlightScans = new Map<string, Promise<ScanStats>>();

export function runScan(options: ScannerOptions): Promise<ScanStats> {
  const key = options.db.dbPath;
  const existing = inFlightScans.get(key);
  if (existing) return existing;

  const promise = runScanInternal(options).finally(() => {
    inFlightScans.delete(key);
  });
  inFlightScans.set(key, promise);
  return promise;
}

async function runScanInternal(options: ScannerOptions): Promise<ScanStats> {
  const { db, dataDir } = options;
  const isRemoteMirror = Boolean(options.isRemoteMirror);
  const eventsPath = options.eventsPath ?? path.join(dataDir, "events.jsonl");
  const brainRoots = options.brainRoots ?? defaultBrainRoots();

  const fetchTitles =
    options.fetchSidebarTitles ??
    (isRemoteMirror || process.env.NODE_ENV === "test"
      ? async () => new Map<string, SidebarConversationTitle>()
      : () => fetchSidebarConversationTitles());
  const sidebarTitles = await fetchTitles().catch(
    () => new Map<string, SidebarConversationTitle>()
  );

  const antigravityRoots = deriveAntigravityRoots(brainRoots, { isRemoteMirror });
  const needsEnrichmentBackfill =
    db.getAppMeta("enrichment_version") !== ENRICHMENT_SCHEMA_VERSION;

  const hookResult = ingestHookEvents(db, eventsPath);
  const touchedByHooks = new Set(hookResult.touchedConversationIds);

  const discovered = discoverTranscripts(brainRoots, db);
  const toProcess: DiscoveredTranscript[] = [];
  const companionSigByConvId = new Map<string, CompanionDbSignature>();
  let skipped = 0;
  let runStatusUpdated = 0;

  for (const item of discovered) {
    const indexed = db.getIndexedFile(item.transcriptPath);
    const existingConv = db.getConversationRecord(item.conversationId);
    const companionSig = getCompanionDbSigForConversation(
      antigravityRoots,
      item.conversationId,
      item.surface
    );
    companionSigByConvId.set(item.conversationId, companionSig);

    const fileUnchanged =
      indexed !== null &&
      indexed.fileSize === item.size &&
      Math.abs(indexed.mtimeMs - item.mtimeMs) < 1 &&
      (!existingConv || item.swarmMetaMtimeMs <= existingConv.indexedAtMs);

    if (
      fileUnchanged &&
      canSkipByCommonSignals(
        db,
        item.conversationId,
        existingConv,
        companionSig,
        touchedByHooks,
        needsEnrichmentBackfill
      )
    ) {
      if (
        maybeSyncSkippedRunStatus(
          db,
          item.conversationId,
          existingConv,
          findSummaryRecord(antigravityRoots, item.conversationId, item.surface),
          antigravityRoots
        )
      ) {
        runStatusUpdated += 1;
      }
      skipped += 1;
      continue;
    }
    toProcess.push(item);
  }

  // Discover .db-only conversations under <rootDir>/conversations/*.db with no matching transcript.
  const transcriptConvIds = new Set(discovered.map((d) => d.conversationId));
  const discoveredOnDiskIds = new Set<string>(transcriptConvIds);
  const seenDbOnlyIds = new Set<string>();
  const dbOnlyToProcess: DiscoveredDbOnly[] = [];
  let dbOnlyDiscoveredCount = 0;

  for (const root of antigravityRoots) {
    const convDbDir = path.join(root.rootDir, "conversations");
    if (!fs.existsSync(convDbDir)) continue;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(convDbDir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (!entry.isFile() || entry.name.startsWith(".")) continue;
      if (!entry.name.toLowerCase().endsWith(".db")) continue;
      const convId = entry.name.slice(0, -3);
      if (!convId || transcriptConvIds.has(convId) || seenDbOnlyIds.has(convId)) {
        continue;
      }
      seenDbOnlyIds.add(convId);

      const dbPath = path.join(convDbDir, entry.name);
      const companionSig = getCompanionDbSignature(dbPath);
      if (!companionSig.exists) continue;
      discoveredOnDiskIds.add(convId);

      const existingConv = db.getConversationRecord(convId);
      if (
        canSkipByCommonSignals(
          db,
          convId,
          existingConv,
          companionSig,
          touchedByHooks,
          needsEnrichmentBackfill
        )
      ) {
        if (
          maybeSyncSkippedRunStatus(
            db,
            convId,
            existingConv,
            findSummaryRecord(antigravityRoots, convId, root.surface),
            antigravityRoots
          )
        ) {
          runStatusUpdated += 1;
        }
        dbOnlyDiscoveredCount += 1;
        skipped += 1;
        continue;
      }

      dbOnlyToProcess.push({
        conversationId: convId,
        dbPath,
        surface: root.surface,
        companionSig
      });
    }
  }

  // Read .system_generated/swarm metadata for discovered transcripts when present.
  const swarmMetaMap = new Map<string, SwarmDirMetadata>();
  for (const item of discovered) {
    if (item.swarmMetaMtimeMs > 0 || item.convDir) {
      const meta = readSwarmDirMetadata(item.convDir, item.conversationId);
      if (meta) {
        swarmMetaMap.set(item.conversationId, meta);
      }
    }
  }

  // Pass 1: Parse modified transcripts.
  const parsedMap = new Map<string, ParsedTranscript>();
  for (const item of toProcess) {
    try {
      const parsed = await parseTranscriptFile(
        item.transcriptPath,
        item.conversationId
      );
      parsedMap.set(item.conversationId, parsed);
    } catch {
      // Skip transient parse errors gracefully.
    }
  }

  // Merge newly discovered subagent, swarm, and conversation_summaries.db links with stored DB links.
  const subagentLinks = db.getSubagentLinkMap();
  for (const [convId, parsed] of parsedMap.entries()) {
    for (const tc of parsed.toolCalls) {
      const links =
        tc.childLinks && tc.childLinks.length > 0
          ? tc.childLinks
          : tc.childConversationId
            ? [{ conversationId: tc.childConversationId, role: null, typeName: null }]
            : [];
      if (links.length === 0) continue;

      const roleMatch = tc.argsPreview.match(/Role:\s*([^|]+)/i);
      const typeMatch = tc.argsPreview.match(/Type:\s*([^|]+)/i);
      const fallbackRole = roleMatch ? roleMatch[1].trim() : null;
      const fallbackType = typeMatch ? typeMatch[1].trim() : null;

      for (const link of links) {
        subagentLinks.set(link.conversationId, {
          parentConversationId: convId,
          role: link.role ?? fallbackRole,
          typeName: link.typeName ?? fallbackType
        });
      }
    }
  }

  for (const [convId, swarmMeta] of swarmMetaMap.entries()) {
    for (const link of swarmMeta.rosterLinks) {
      const existing = subagentLinks.get(link.conversationId);
      if (!existing) {
        subagentLinks.set(link.conversationId, {
          parentConversationId: convId,
          role: link.role,
          typeName: "swarm"
        });
      } else if (!existing.role && link.role) {
        subagentLinks.set(link.conversationId, {
          ...existing,
          role: link.role,
          typeName: existing.typeName ?? "swarm"
        });
      }
    }
  }

  mergeSummarySubagentLinks(antigravityRoots, subagentLinks);

  const swarmParentsSet = new Set<string>();
  for (const link of subagentLinks.values()) {
    if (link.typeName === "swarm") {
      swarmParentsSet.add(link.parentConversationId);
    }
  }

  const sortByParentFirst = <T extends { conversationId: string; surface: SurfaceType }>(
    items: T[]
  ) => {
    items.sort((a, b) => {
      const aSummary = findSummaryRecord(antigravityRoots, a.conversationId, a.surface);
      const bSummary = findSummaryRecord(antigravityRoots, b.conversationId, b.surface);
      const aDepth =
        aSummary && aSummary.nestingDepth > 0
          ? aSummary.nestingDepth
          : subagentLinks.has(a.conversationId)
            ? 1
            : 0;
      const bDepth =
        bSummary && bSummary.nestingDepth > 0
          ? bSummary.nestingDepth
          : subagentLinks.has(b.conversationId)
            ? 1
            : 0;
      return aDepth - bDepth;
    });
  };

  sortByParentFirst(toProcess);
  sortByParentFirst(dbOnlyToProcess);

  const projectIdToPath = db.buildProjectIdPathMap(sidebarTitles);

  let indexedCount = 0;
  for (const item of toProcess) {
    const parsed = parsedMap.get(item.conversationId);
    if (!parsed) continue;
    try {
      const summaryRecord = findSummaryRecord(
        antigravityRoots,
        item.conversationId,
        item.surface
      );
      const companionSig =
        companionSigByConvId.get(item.conversationId) ?? EMPTY_COMPANION_DB_SIG;
      const genMetadata = companionSig.exists
        ? readConversationGenMetadata(companionSig.dbPath)
        : undefined;

      const hookEvents = db.getHookEventsForConversation(item.conversationId);
      const meta = resolveProject(
        item.conversationId,
        parsed,
        hookEvents,
        db,
        subagentLinks,
        sidebarTitles,
        projectIdToPath,
        summaryRecord?.workspacePaths ?? [],
        { isRemoteMirror, remoteHomeDir: options.remoteHomeDir }
      );
      updateProjectIdSiblingMap(
        projectIdToPath,
        item.conversationId,
        meta.projectPath,
        meta.projectSource,
        sidebarTitles
      );

      const swarmMeta = swarmMetaMap.get(item.conversationId);
      const isSwarmChild = meta.subagentType === "swarm";
      const swarmRole: SwarmRole | null = isSwarmChild
        ? "worker"
        : parsed.detectedSwarmRole === "worker"
          ? "worker"
          : swarmMeta?.hasPlan ||
              swarmParentsSet.has(item.conversationId) ||
              parsed.detectedSwarmRole === "coordinator"
            ? "coordinator"
            : null;
      const swarmTitle = parsed.swarmTitle || swarmMeta?.planTitle || null;
      const swarmTasks =
        swarmMeta?.tasks && Object.keys(swarmMeta.tasks).length > 0
          ? swarmMeta.tasks
          : undefined;

      const isSubagent = Boolean(meta.parentConversationId);
      const titleChoice = resolveConversationTitles(
        item.conversationId,
        isSubagent,
        sidebarTitles,
        summaryRecord
      );
      const sidebarTitleForAnalyze = !isSubagent
        ? (titleChoice.customTitle ??
          titleChoice.summaryTitle ??
          titleChoice.nonCustomSidebarTitle ??
          null)
        : null;

      const analyzed = analyzeConversation(parsed, hookEvents, {
        surface: item.surface,
        ...meta,
        sidebarTitle: sidebarTitleForAnalyze,
        swarmRole,
        swarmTitle,
        swarmTasks,
        genMetadata,
        telemetrySource: "transcript",
        runStatus: summaryRecord?.runStatus ?? "idle",
        lifecycleStatus: resolveArchivedFlag(
          item.conversationId,
          item.surface,
          antigravityRoots,
          sidebarTitles
        )
          ? "archived"
          : "active",
        dbMtimeMs: companionSig.dbMtimeMs,
        dbWalSize: companionSig.walSize,
        autoCompactOverride: process.env.AGY_CLI_AUTO_COMPACT_OVERRIDE
      });

      if (isSubagent) {
        const subagentTitleOverride =
          titleChoice.customTitle ??
          titleChoice.summaryTitle ??
          titleChoice.subagentSummaryRole;
        if (subagentTitleOverride) {
          analyzed.title = subagentTitleOverride;
          if (titleChoice.customTitle || titleChoice.summaryTitle) {
            analyzed.titleSource = "sidebar";
          }
        }
      }

      analyzed.hostId = LOCAL_HOST_ID;
      analyzed.remoteProjectName = isVirtualProjectPath(analyzed.projectPath)
        ? null
        : projectDisplayName(
            analyzed.projectPath,
            isRemoteMirror ? { isRemote: true } : undefined
          );
      db.upsertConversation(analyzed);
      db.upsertIndexedFile({
        path: item.transcriptPath,
        fileSize: item.size,
        mtimeMs: item.mtimeMs,
        lastOffset: item.size,
        updatedAtMs: Date.now()
      });
      indexedCount += 1;
    } catch (err) {
      process.stderr.write(
        `[flight-recorder] skip conversation ${item.conversationId}: ${err instanceof Error ? err.message : String(err)}\n`
      );
    }
  }

  for (const item of dbOnlyToProcess) {
    try {
      const genMetadata = readConversationGenMetadata(item.dbPath);
      if (genMetadata.length === 0) {
        continue;
      }
      dbOnlyDiscoveredCount += 1;

      const summaryRecord = findSummaryRecord(
        antigravityRoots,
        item.conversationId,
        item.surface
      );
      const trajectoryMeta = readTrajectoryMetadataBlob(item.dbPath);
      const hookEvents = db.getHookEventsForConversation(item.conversationId);

      const summaryWorkspaceCandidates =
        summaryRecord && summaryRecord.workspacePaths.length > 0
          ? [...summaryRecord.workspacePaths, ...(trajectoryMeta?.workspacePaths ?? [])]
          : (trajectoryMeta?.workspacePaths ?? []);

      const meta = resolveProject(
        item.conversationId,
        null,
        hookEvents,
        db,
        subagentLinks,
        sidebarTitles,
        projectIdToPath,
        summaryWorkspaceCandidates,
        { isRemoteMirror, remoteHomeDir: options.remoteHomeDir }
      );
      updateProjectIdSiblingMap(
        projectIdToPath,
        item.conversationId,
        meta.projectPath,
        meta.projectSource,
        sidebarTitles
      );

      const isSubagent = Boolean(meta.parentConversationId);
      const titleChoice = resolveConversationTitles(
        item.conversationId,
        isSubagent,
        sidebarTitles,
        summaryRecord
      );
      const resolvedTitle =
        titleChoice.customTitle ??
        titleChoice.summaryTitle ??
        titleChoice.subagentSummaryRole ??
        (isSubagent && meta.subagentRole ? sanitizePreviewText(meta.subagentRole, 120) : null) ??
        titleChoice.nonCustomSidebarTitle ??
        "";

      const startedAtMs = trajectoryMeta?.startedAtMs ?? 0;
      const endedAtMs = Math.max(
        summaryRecord?.lastModifiedMs ?? 0,
        item.companionSig.walMtimeMs,
        item.companionSig.dbMtimeMs
      );

      const analyzed = analyzeDbOnlyConversation({
        conversationId: item.conversationId,
        surface: item.surface,
        projectPath: meta.projectPath,
        projectSource: meta.projectSource,
        title: resolvedTitle,
        parentConversationId: meta.parentConversationId,
        subagentRole: meta.subagentRole,
        subagentType: meta.subagentType,
        runStatus: summaryRecord?.runStatus ?? "idle",
        lifecycleStatus: resolveArchivedFlag(
          item.conversationId,
          item.surface,
          antigravityRoots,
          sidebarTitles
        )
          ? "archived"
          : "active",
        startedAtMs,
        endedAtMs,
        dbPath: item.dbPath,
        dbMtimeMs: item.companionSig.dbMtimeMs,
        dbWalSize: item.companionSig.walSize,
        genMetadata,
        autoCompactOverride: process.env.AGY_CLI_AUTO_COMPACT_OVERRIDE
      });
      analyzed.hostId = LOCAL_HOST_ID;
      analyzed.remoteProjectName = isVirtualProjectPath(analyzed.projectPath)
        ? null
        : projectDisplayName(
            analyzed.projectPath,
            isRemoteMirror ? { isRemote: true } : undefined
          );
      db.upsertConversation(analyzed);
      indexedCount += 1;
    } catch (err) {
      process.stderr.write(
        `[flight-recorder] skip db-only conversation ${item.conversationId}: ${err instanceof Error ? err.message : String(err)}\n`
      );
    }
  }

  // Pass 2: If any existing child subagent/worker in DB now has a newly discovered parent link
  // or its parent gained a project path, propagate parent linkage cleanly.
  for (const [childId, link] of subagentLinks.entries()) {
    const childRow = db.getConversationRecord(childId);
    const parentRow = db.getConversationRecord(link.parentConversationId);
    if (
      !childRow ||
      !parentRow ||
      childRow.hostId !== LOCAL_HOST_ID ||
      parentRow.hostId !== LOCAL_HOST_ID
    ) {
      continue;
    }

    const needsLinkUpdate =
      childRow.parentConversationId !== link.parentConversationId ||
      (link.role !== null && childRow.subagentRole !== link.role) ||
      (link.typeName !== null && childRow.subagentType !== link.typeName);

    const needsProjectInherit =
      childRow.projectSource !== "manual" &&
      parentRow.projectPath !== "Unassigned" &&
      childRow.projectPath !== parentRow.projectPath;

    const needsTitleUpdate =
      (childRow.title === childId.slice(0, 8) || !childRow.title) &&
      Boolean(link.role || link.typeName);

    const needsSwarmWorkerRole =
      link.typeName === "swarm" && childRow.swarmRole !== "worker";

    if (needsLinkUpdate || needsProjectInherit || needsTitleUpdate || needsSwarmWorkerRole) {
      db.db
        .prepare(`
          UPDATE conversations
          SET parent_conversation_id = ?,
              subagent_role = COALESCE(?, subagent_role),
              subagent_type = COALESCE(?, subagent_type),
              swarm_role = CASE WHEN ? = 'swarm' THEN 'worker' ELSE swarm_role END,
              title = CASE WHEN title = ? OR title = '' THEN COALESCE(?, ?, title) ELSE title END,
              project_path = CASE WHEN project_source != 'manual' AND ? != 'Unassigned' THEN ? ELSE project_path END,
              project_source = CASE WHEN project_source != 'manual' AND ? != 'Unassigned' THEN 'parent' ELSE project_source END
          WHERE conversation_id = ?
        `)
        .run(
          link.parentConversationId,
          link.role,
          link.typeName,
          link.typeName ?? "",
          childId.slice(0, 8),
          link.role,
          link.typeName,
          parentRow.projectPath,
          parentRow.projectPath,
          parentRow.projectPath,
          childId
        );
    }

    if (link.typeName === "swarm" && !parentRow.swarmRole) {
      db.db
        .prepare("UPDATE conversations SET swarm_role = 'coordinator' WHERE conversation_id = ?")
        .run(parentRow.conversationId);
    }
  }

  runStatusUpdated += reconcileStaleRunningConversations(db, antigravityRoots);
  const lifecycleStatusUpdated = reconcileLocalLifecycleStatuses(
    db,
    antigravityRoots,
    sidebarTitles,
    discoveredOnDiskIds
  );

  const effectiveTitlesForSync = buildEffectiveSyncTitles(
    sidebarTitles,
    antigravityRoots,
    subagentLinks
  );
  const titlesUpdated =
    effectiveTitlesForSync.size > 0 ? db.syncSidebarTitles(effectiveTitlesForSync) : 0;
  const projectsUpdated =
    sidebarTitles.size > 0 ? db.syncSidebarProjects(sidebarTitles) : 0;

  if (needsEnrichmentBackfill) {
    db.setAppMeta("enrichment_version", ENRICHMENT_SCHEMA_VERSION);
  }

  const remoteStats = options.skipRemoteSnapshotIngest
    ? {
        snapshotsDiscovered: 0,
        snapshotsImported: 0,
        conversationsImported: 0,
        hostsRemoved: 0
      }
    : ingestRemoteSnapshots(db, dataDir);

  return {
    hookEventsIngested: hookResult.ingestedCount,
    transcriptsDiscovered: discovered.length + dbOnlyDiscoveredCount,
    transcriptsIndexed: indexedCount,
    transcriptsSkipped: skipped,
    titlesUpdated,
    projectsUpdated,
    runStatusUpdated,
    lifecycleStatusUpdated,
    remoteSnapshotsImported: remoteStats.snapshotsImported,
    remoteConversationsImported: remoteStats.conversationsImported,
    remoteHostsRemoved: remoteStats.hostsRemoved
  };
}
