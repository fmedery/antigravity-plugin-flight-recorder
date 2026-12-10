import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";

export const CANONICAL_DATA_DIR_NAME = "flight-recorder";

const UNEXPANDED_TEMPLATE_RE = /\$\{[A-Za-z0-9_.:-]+\}/;
const DEFAULT_LOCK_STALE_MS = 30_000;
const DEFAULT_LOCK_WAIT_TIMEOUT_MS = 3_000;
const LOCK_POLL_INTERVAL_MS = 50;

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

export function isValidExpandedPath(raw?: string | null): raw is string {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (UNEXPANDED_TEMPLATE_RE.test(trimmed)) return false;
  return true;
}

export interface OsUserDataDirOptions {
  platform?: NodeJS.Platform;
  homeDir?: string;
  env?: NodeJS.ProcessEnv;
}

export interface ResolvedDataDir {
  dataDir: string;
  source: "cli" | "env" | "os_default";
}

export interface ResolveDataDirOptions {
  argv?: string[];
  env?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
  pluginRoot?: string | null;
  homeDir?: string;
  /**
   * Retained for API compatibility; MCP server, sidecar, and hook spooler all
   * resolve to the same per-user OS data directory by default.
   */
  preferSharedPluginData?: boolean;
}

export interface DiscoverLegacyDataDirsOptions {
  env?: NodeJS.ProcessEnv;
  pluginRoot?: string | null;
  homeDir?: string;
  extraDirs?: string[];
  excludeDir?: string;
}

export interface MigrateLegacyDataDirOptions {
  env?: NodeJS.ProcessEnv;
  pluginRoot?: string | null;
  homeDir?: string;
  legacyCandidateDirs?: string[];
  lockStaleMs?: number;
  lockWaitTimeoutMs?: number;
}

export interface MigrationResult {
  migrated: boolean;
  sourceDir: string | null;
  copiedDb: boolean;
  copiedEvents: boolean;
  reason:
    | "migrated"
    | "already_exists"
    | "no_legacy_data"
    | "lock_timeout"
    | "error";
  errorMessage?: string;
}

function parseCliDataDir(argv: string[]): string | null {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--data-dir=")) {
      const val = arg.slice("--data-dir=".length).trim();
      if (isValidExpandedPath(val)) return val;
    } else if (arg === "--data-dir" && argv[i + 1]) {
      const val = argv[i + 1].trim();
      if (isValidExpandedPath(val)) return val;
    }
  }
  return null;
}

export function getOsUserDataDir(options: OsUserDataDirOptions = {}): string {
  const platform = options.platform ?? process.platform;
  const env = options.env ?? process.env;
  const homeDir = options.homeDir ?? os.homedir();

  if (platform === "darwin") {
    return path.posix.join(
      homeDir,
      "Library",
      "Application Support",
      CANONICAL_DATA_DIR_NAME
    );
  }

  if (platform === "win32") {
    const baseDir = isValidExpandedPath(env.LOCALAPPDATA)
      ? env.LOCALAPPDATA.trim()
      : path.win32.join(homeDir, "AppData", "Local");
    return path.win32.join(baseDir, CANONICAL_DATA_DIR_NAME);
  }

  const rawXdg = env.XDG_DATA_HOME;
  const baseDir =
    isValidExpandedPath(rawXdg) && path.posix.isAbsolute(rawXdg.trim())
      ? rawXdg.trim()
      : path.posix.join(homeDir, ".local", "share");
  return path.posix.join(baseDir, CANONICAL_DATA_DIR_NAME);
}

export function resolveDataDirWithMeta(
  options: ResolveDataDirOptions = {}
): ResolvedDataDir {
  const argv = options.argv ?? [];
  const env = options.env ?? process.env;

  const cliDir = parseCliDataDir(argv);
  if (cliDir) {
    return { dataDir: cliDir, source: "cli" };
  }

  if (isValidExpandedPath(env.FLIGHT_RECORDER_DATA_DIR)) {
    return {
      dataDir: env.FLIGHT_RECORDER_DATA_DIR.trim(),
      source: "env"
    };
  }

  return {
    dataDir: getOsUserDataDir({
      platform: options.platform,
      homeDir: options.homeDir,
      env
    }),
    source: "os_default"
  };
}

export function resolveDataDir(options: ResolveDataDirOptions = {}): string {
  return resolveDataDirWithMeta(options).dataDir;
}

function normalizeComparisonPath(p: string): string {
  const resolved = path.resolve(p);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function deriveAppDataRootFromSidecarDir(sidecarDataDir: string): string | null {
  const norm = sidecarDataDir.replace(/\\/g, "/");
  const idx = norm.lastIndexOf("/sidecar_data/");
  if (idx <= 0) return null;
  return sidecarDataDir.slice(0, idx);
}

export function discoverLegacyDataDirs(
  options: DiscoverLegacyDataDirsOptions = {}
): string[] {
  const env = options.env ?? process.env;
  const homeDir = options.homeDir ?? os.homedir();
  const pluginNames = [
    CANONICAL_DATA_DIR_NAME,
    "antigravity-plugin-flight-recorder",
    "antigravity-plugin-tracker"
  ];
  if (options.pluginRoot) {
    const base = path.basename(options.pluginRoot).trim();
    if (base && !pluginNames.includes(base)) {
      pluginNames.push(base);
    }
  }

  const rawCandidates: string[] = [];

  if (isValidExpandedPath(env.PLUGIN_DATA)) {
    rawCandidates.push(env.PLUGIN_DATA.trim());
  }

  if (isValidExpandedPath(env.ANTIGRAVITY_EXECUTABLE_DATA_DIR)) {
    const sidecarExecDir = env.ANTIGRAVITY_EXECUTABLE_DATA_DIR.trim();
    rawCandidates.push(sidecarExecDir);
    const appDataRoot = deriveAppDataRootFromSidecarDir(sidecarExecDir);
    if (appDataRoot) {
      for (const name of pluginNames) {
        rawCandidates.push(path.join(appDataRoot, "plugin_data", name));
      }
    }
  }

  for (const name of pluginNames) {
    rawCandidates.push(
      path.join(homeDir, ".gemini", "antigravity", "plugin_data", name)
    );
  }
  for (const name of pluginNames) {
    rawCandidates.push(
      path.join(
        homeDir,
        ".gemini",
        "antigravity",
        "sidecar_data",
        name,
        "dashboard",
        "data"
      )
    );
  }

  rawCandidates.push(path.join(homeDir, ".gemini", "flight-recorder-data"));

  if (options.extraDirs) {
    for (const extra of options.extraDirs) {
      if (isValidExpandedPath(extra)) {
        rawCandidates.push(extra.trim());
      }
    }
  }

  const excludedNorm = options.excludeDir
    ? normalizeComparisonPath(options.excludeDir)
    : null;
  const seen = new Set<string>();
  const result: string[] = [];

  for (const candidate of rawCandidates) {
    const resolved = path.resolve(candidate);
    const key = normalizeComparisonPath(resolved);
    if (excludedNorm && key === excludedNorm) continue;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(resolved);
  }

  return result;
}

function getFileMtimeMs(filePath: string): number {
  try {
    if (!fs.existsSync(filePath)) return 0;
    const st = fs.statSync(filePath);
    return st.isFile() ? st.mtimeMs : 0;
  } catch {
    return 0;
  }
}

function selectBestLegacySource(candidates: string[]): {
  dir: string;
  hasDb: boolean;
  hasEvents: boolean;
} | null {
  let bestDbDir: string | null = null;
  let bestDbMtime = 0;

  let bestEventsDir: string | null = null;
  let bestEventsMtime = 0;

  for (const dir of candidates) {
    const dbPath = path.join(dir, "tracker.sqlite");
    const walPath = `${dbPath}-wal`;
    const dbMtime = getFileMtimeMs(dbPath);
    if (dbMtime > 0) {
      const effectiveDbMtime = Math.max(dbMtime, getFileMtimeMs(walPath));
      if (effectiveDbMtime > bestDbMtime) {
        bestDbMtime = effectiveDbMtime;
        bestDbDir = dir;
      }
    }

    const eventsMtime = getFileMtimeMs(path.join(dir, "events.jsonl"));
    if (eventsMtime > 0 && eventsMtime > bestEventsMtime) {
      bestEventsMtime = eventsMtime;
      bestEventsDir = dir;
    }
  }

  if (bestDbDir) {
    return {
      dir: bestDbDir,
      hasDb: true,
      hasEvents: getFileMtimeMs(path.join(bestDbDir, "events.jsonl")) > 0
    };
  }

  if (bestEventsDir) {
    return {
      dir: bestEventsDir,
      hasDb: false,
      hasEvents: true
    };
  }

  return null;
}

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function tryAcquireMigrationLock(
  lockPath: string,
  lockStaleMs: number,
  lockWaitTimeoutMs: number
): boolean {
  const deadline = Date.now() + lockWaitTimeoutMs;
  while (true) {
    try {
      const fd = fs.openSync(lockPath, "wx", 0o600);
      try {
        fs.writeFileSync(fd, `${process.pid}\n`, "utf8");
      } finally {
        fs.closeSync(fd);
      }
      return true;
    } catch (err) {
      const code =
        err && typeof err === "object" ? (err as { code?: string }).code : undefined;
      if (code !== "EEXIST") {
        throw err;
      }

      try {
        const st = fs.statSync(lockPath);
        if (Date.now() - st.mtimeMs > lockStaleMs) {
          fs.rmSync(lockPath, { force: true });
          continue;
        }
      } catch {
        // Lock disappeared concurrently; retry immediately.
        continue;
      }

      if (Date.now() >= deadline) {
        return false;
      }
      sleepSync(LOCK_POLL_INTERVAL_MS);
    }
  }
}

function tightenPosixMode(targetPath: string, mode: number): void {
  if (process.platform === "win32") return;
  try {
    if (fs.existsSync(targetPath)) {
      fs.chmodSync(targetPath, mode);
    }
  } catch {
    // Best-effort permission tightening
  }
}

function atomicReplaceFile(srcPath: string, destPath: string): void {
  try {
    fs.renameSync(srcPath, destPath);
  } catch (err) {
    const code =
      err && typeof err === "object" ? (err as { code?: string }).code : undefined;
    if (code === "EXDEV") {
      fs.copyFileSync(srcPath, destPath);
      fs.rmSync(srcPath, { force: true });
      return;
    }
    throw err;
  }
}

export function migrateLegacyDataDirIfNeeded(
  targetDataDir: string,
  options: MigrateLegacyDataDirOptions = {}
): MigrationResult {
  const resolvedTarget = path.resolve(targetDataDir);
  const targetDbPath = path.join(resolvedTarget, "tracker.sqlite");
  const targetEventsPath = path.join(resolvedTarget, "events.jsonl");

  try {
    fs.mkdirSync(resolvedTarget, { recursive: true, mode: 0o700 });
    tightenPosixMode(resolvedTarget, 0o700);

    if (fs.existsSync(targetDbPath)) {
      return {
        migrated: false,
        sourceDir: null,
        copiedDb: false,
        copiedEvents: false,
        reason: "already_exists"
      };
    }

    const lockPath = path.join(resolvedTarget, ".migration.lock");
    const lockStaleMs = options.lockStaleMs ?? DEFAULT_LOCK_STALE_MS;
    const lockWaitTimeoutMs =
      options.lockWaitTimeoutMs ?? DEFAULT_LOCK_WAIT_TIMEOUT_MS;

    if (!tryAcquireMigrationLock(lockPath, lockStaleMs, lockWaitTimeoutMs)) {
      return {
        migrated: false,
        sourceDir: null,
        copiedDb: false,
        copiedEvents: false,
        reason: "lock_timeout"
      };
    }

    const stageDir = path.join(
      resolvedTarget,
      `.migration-stage-${process.pid}-${Date.now()}`
    );
    let sourceDir: string | null = null;

    try {
      if (fs.existsSync(targetDbPath)) {
        return {
          migrated: false,
          sourceDir: null,
          copiedDb: false,
          copiedEvents: false,
          reason: "already_exists"
        };
      }

      const excludedNorm = normalizeComparisonPath(resolvedTarget);
      const candidates = options.legacyCandidateDirs
        ? Array.from(
            new Set(
              options.legacyCandidateDirs
                .filter((d) => isValidExpandedPath(d))
                .map((d) => path.resolve(d.trim()))
                .filter((d) => normalizeComparisonPath(d) !== excludedNorm)
            )
          )
        : discoverLegacyDataDirs({
            env: options.env,
            pluginRoot: options.pluginRoot,
            homeDir: options.homeDir,
            excludeDir: resolvedTarget
          });

      const best = selectBestLegacySource(candidates);
      if (!best) {
        return {
          migrated: false,
          sourceDir: null,
          copiedDb: false,
          copiedEvents: false,
          reason: "no_legacy_data"
        };
      }

      sourceDir = best.dir;
      const legacyDbPath = path.join(sourceDir, "tracker.sqlite");
      const legacyEventsPath = path.join(sourceDir, "events.jsonl");

      fs.mkdirSync(stageDir, { recursive: true, mode: 0o700 });
      const stagedDbPath = path.join(stageDir, "tracker.sqlite");
      let copiedDb = false;

      if (best.hasDb) {
        fs.copyFileSync(legacyDbPath, stagedDbPath);
        for (const suffix of ["-wal", "-shm"] as const) {
          const sidecarSrc = `${legacyDbPath}${suffix}`;
          if (fs.existsSync(sidecarSrc)) {
            fs.copyFileSync(sidecarSrc, `${stagedDbPath}${suffix}`);
          }
        }

        const DatabaseSync = loadDatabaseSync();
        const stagedDb = new DatabaseSync(stagedDbPath);
        try {
          stagedDb.exec("PRAGMA busy_timeout = 5000;");
          const qcRow = stagedDb
            .prepare("PRAGMA quick_check;")
            .get() as Record<string, unknown> | undefined;
          const qcVal = qcRow ? Object.values(qcRow)[0] : null;
          if (qcVal !== "ok") {
            throw new Error(
              `Legacy SQLite integrity check returned ${String(qcVal ?? "unknown")}`
            );
          }

          if (best.hasEvents) {
            const hasIndexedFiles = Boolean(
              stagedDb
                .prepare(
                  "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'indexed_files'"
                )
                .get()
            );
            if (hasIndexedFiles) {
              const legacyRow = stagedDb
                .prepare("SELECT path FROM indexed_files WHERE path = ?")
                .get(legacyEventsPath) as { path: string } | undefined;
              if (legacyRow) {
                stagedDb.exec("BEGIN");
                try {
                  stagedDb
                    .prepare("DELETE FROM indexed_files WHERE path = ?")
                    .run(targetEventsPath);
                  stagedDb
                    .prepare("UPDATE indexed_files SET path = ? WHERE path = ?")
                    .run(targetEventsPath, legacyEventsPath);
                  stagedDb.exec("COMMIT");
                } catch (err) {
                  stagedDb.exec("ROLLBACK");
                  throw err;
                }
              }
            }
          }

          stagedDb.exec("PRAGMA wal_checkpoint(TRUNCATE);");
          stagedDb.exec("PRAGMA journal_mode = DELETE;");
        } finally {
          try {
            stagedDb.close();
          } catch {
            // Ignore close errors during error unwind
          }
        }

        tightenPosixMode(stagedDbPath, 0o600);
        copiedDb = true;
      }

      let copiedEvents = false;
      const stagedEventsPath = path.join(stageDir, "events.jsonl");
      if (best.hasEvents) {
        const legacyBuf = fs.readFileSync(legacyEventsPath);
        if (fs.existsSync(targetEventsPath)) {
          const existingTargetBuf = fs.readFileSync(targetEventsPath);
          const needsNewline =
            legacyBuf.length > 0 &&
            existingTargetBuf.length > 0 &&
            legacyBuf[legacyBuf.length - 1] !== 0x0a;
          const mergedBuf = needsNewline
            ? Buffer.concat([legacyBuf, Buffer.from("\n", "utf8"), existingTargetBuf])
            : Buffer.concat([legacyBuf, existingTargetBuf]);
          fs.writeFileSync(stagedEventsPath, mergedBuf, { mode: 0o600 });
        } else {
          fs.writeFileSync(stagedEventsPath, legacyBuf, { mode: 0o600 });
        }
        tightenPosixMode(stagedEventsPath, 0o600);
        copiedEvents = true;
      }

      if (copiedDb) {
        atomicReplaceFile(stagedDbPath, targetDbPath);
        tightenPosixMode(targetDbPath, 0o600);
      }
      if (copiedEvents) {
        atomicReplaceFile(stagedEventsPath, targetEventsPath);
        tightenPosixMode(targetEventsPath, 0o600);
      }

      return {
        migrated: copiedDb || copiedEvents,
        sourceDir,
        copiedDb,
        copiedEvents,
        reason: copiedDb || copiedEvents ? "migrated" : "no_legacy_data"
      };
    } catch (err) {
      return {
        migrated: false,
        sourceDir,
        copiedDb: false,
        copiedEvents: false,
        reason: "error",
        errorMessage: err instanceof Error ? err.message : String(err)
      };
    } finally {
      try {
        fs.rmSync(stageDir, { recursive: true, force: true });
      } catch {
        // Best-effort staging cleanup
      }
      try {
        fs.rmSync(lockPath, { force: true });
      } catch {
        // Best-effort lock cleanup
      }
    }
  } catch (err) {
    return {
      migrated: false,
      sourceDir: null,
      copiedDb: false,
      copiedEvents: false,
      reason: "error",
      errorMessage: err instanceof Error ? err.message : String(err)
    };
  }
}

export function resolveAndPrepareDataDir(
  options: ResolveDataDirOptions & { logPrefix?: string } = {}
): string {
  const { dataDir, source } = resolveDataDirWithMeta(options);
  if (source === "os_default") {
    const prefix = options.logPrefix ?? "[flight-recorder]";
    const migration = migrateLegacyDataDirIfNeeded(dataDir, {
      env: options.env,
      pluginRoot: options.pluginRoot,
      homeDir: options.homeDir
    });
    if (migration.migrated) {
      process.stderr.write(
        `${prefix} migrated legacy data from ${migration.sourceDir} to ${dataDir}\n`
      );
    } else if (migration.reason === "error") {
      process.stderr.write(
        `${prefix} legacy data migration warning: ${migration.errorMessage ?? "unknown error"}\n`
      );
    }
  }
  return dataDir;
}
