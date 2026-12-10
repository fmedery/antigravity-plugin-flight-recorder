import os from "node:os";
import path from "node:path";

export const CANONICAL_DATA_DIR_NAME = "flight-recorder";

const UNEXPANDED_TEMPLATE_RE = /\$\{[A-Za-z0-9_.:-]+\}/;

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
