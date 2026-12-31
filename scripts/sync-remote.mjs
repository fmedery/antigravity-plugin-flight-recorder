#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const CANONICAL_DATA_DIR_NAME = "flight-recorder";
const REMOTES_DIR_NAME = "remotes";
const REMOTE_MIRRORS_DIR_NAME = "remote-mirrors";
const SAVED_HOSTS_FILE_NAME = "remote-hosts.json";
const SYNC_STATUS_FILE_NAME = "remote-sync-status.json";
const SQLITE_MAGIC = Buffer.from("SQLite format 3\0", "utf8");
const VALID_HOST_ID_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;
const MAX_SNAPSHOT_BYTES = 256 * 1024 * 1024;
const ALLOWED_SURFACES = ["antigravity", "antigravity-cli", "antigravity-ide"];
const VALID_MODES = new Set(["auto", "sqlite", "raw"]);
const VALID_TRANSPORTS = new Set(["auto", "rsync", "tar"]);
const VALID_AUTOMATION_ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
const DEFAULT_AUTOMATION_ID = "flight-recorder-remote-sync";
const DEFAULT_AUTOMATION_SCHEDULE = "*/5 * * * *";
const DEFAULT_AUTOMATION_DISPLAY_NAME = "Flight Recorder Remote Sync";

function loadDatabaseSync() {
  const req = createRequire(import.meta.url);
  const origEmit = process.emitWarning;
  process.emitWarning = (warning, ...args) => {
    const msg = typeof warning === "string" ? warning : warning?.message ?? "";
    const typeArg =
      typeof args[0] === "string"
        ? args[0]
        : args[0]?.type ?? warning?.name ?? "";
    if (typeArg === "ExperimentalWarning" && /sqlite/i.test(msg)) {
      return;
    }
    return origEmit.call(process, warning, ...args);
  };
  try {
    return req("node:sqlite").DatabaseSync;
  } finally {
    process.emitWarning = origEmit;
  }
}

export function normalizeHostId(raw) {
  if (typeof raw !== "string" || CONTROL_CHAR_RE.test(raw)) return null;
  let value = raw.trim();
  if (!value || value.includes("/") || value.includes("\\")) return null;
  value = value.replace(/^ssh:/i, "").replace(/\.(?:sqlite|db)$/i, "");
  value = value.trim().toLowerCase().replace(/\s+/g, "-");
  if (
    !value ||
    value.length > 64 ||
    value === "local" ||
    value === "all" ||
    value === "." ||
    value === ".." ||
    value.includes("..")
  ) {
    return null;
  }
  return VALID_HOST_ID_RE.test(value) ? value : null;
}

export function deriveHostIdFromSshTarget(target) {
  if (typeof target !== "string" || CONTROL_CHAR_RE.test(target)) return null;
  let value = target.trim();
  if (!value) return null;
  value = value.replace(/^ssh:\/\//i, "");
  const slashIdx = value.indexOf("/");
  if (slashIdx >= 0) value = value.slice(0, slashIdx);
  const atIdx = value.lastIndexOf("@");
  if (atIdx >= 0) value = value.slice(atIdx + 1);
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

export function resolveLocalDataDir(options = {}) {
  const explicit = options.dataDir;
  if (typeof explicit === "string" && explicit.trim()) {
    return explicit.trim();
  }
  const env = options.env ?? process.env;
  if (
    typeof env.FLIGHT_RECORDER_DATA_DIR === "string" &&
    env.FLIGHT_RECORDER_DATA_DIR.trim()
  ) {
    return env.FLIGHT_RECORDER_DATA_DIR.trim();
  }
  const platform = options.platform ?? process.platform;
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
    const baseDir =
      typeof env.LOCALAPPDATA === "string" && env.LOCALAPPDATA.trim()
        ? env.LOCALAPPDATA.trim()
        : path.win32.join(homeDir, "AppData", "Local");
    return path.win32.join(baseDir, CANONICAL_DATA_DIR_NAME);
  }
  const rawXdg = env.XDG_DATA_HOME;
  const baseDir =
    typeof rawXdg === "string" &&
    rawXdg.trim() &&
    path.posix.isAbsolute(rawXdg.trim())
      ? rawXdg.trim()
      : path.posix.join(homeDir, ".local", "share");
  return path.posix.join(baseDir, CANONICAL_DATA_DIR_NAME);
}

function parseTargetSpec(rawSpec) {
  if (typeof rawSpec !== "string" || CONTROL_CHAR_RE.test(rawSpec)) {
    throw new Error(`Invalid SSH target: ${rawSpec}`);
  }
  const trimmed = rawSpec.trim();
  if (!trimmed) {
    throw new Error("Empty SSH target.");
  }

  let explicitAlias = null;
  let sshTarget = trimmed;
  const eqIdx = trimmed.indexOf("=");
  if (eqIdx > 0) {
    explicitAlias = trimmed.slice(0, eqIdx).trim();
    sshTarget = trimmed.slice(eqIdx + 1).trim();
    if (!explicitAlias || !sshTarget) {
      throw new Error(`Invalid alias=target specification: ${rawSpec}`);
    }
  }

  if (sshTarget.startsWith("-") || CONTROL_CHAR_RE.test(sshTarget)) {
    throw new Error(`Invalid SSH target: ${sshTarget}`);
  }

  const hostId = explicitAlias
    ? normalizeHostId(explicitAlias)
    : deriveHostIdFromSshTarget(sshTarget);
  if (!hostId) {
    throw new Error(
      `Could not derive a valid host ID from "${explicitAlias ?? sshTarget}". Pass --name <host-id> or alias=<ssh-target>.`
    );
  }

  return { hostId, sshTarget };
}

export function parseSyncArgs(argv) {
  const result = {
    help: false,
    targets: [],
    sshTarget: null,
    hostId: null,
    name: null,
    remotePath: null,
    remoteHome: null,
    mode: "auto",
    transport: "auto",
    dataDir: null,
    sshBin: process.env.ANTIGRAVITY_SSH_BIN || "ssh",
    dryRun: false,
    save: false,
    all: false,
    installAutomation: false,
    schedule: DEFAULT_AUTOMATION_SCHEDULE,
    timezone: null,
    automationId: DEFAULT_AUTOMATION_ID,
    configDir: null
  };

  const rawTargets = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      result.help = true;
    } else if (arg === "--dry-run") {
      result.dryRun = true;
    } else if (arg === "--save") {
      result.save = true;
    } else if (arg === "--all") {
      result.all = true;
    } else if (arg === "--install-automation") {
      result.installAutomation = true;
    } else if (arg === "--schedule" && argv[i + 1]) {
      result.schedule = argv[++i];
    } else if (arg.startsWith("--schedule=")) {
      result.schedule = arg.slice("--schedule=".length);
    } else if (arg === "--timezone" && argv[i + 1]) {
      result.timezone = argv[++i];
    } else if (arg.startsWith("--timezone=")) {
      result.timezone = arg.slice("--timezone=".length);
    } else if (arg === "--automation-id" && argv[i + 1]) {
      result.automationId = argv[++i];
    } else if (arg.startsWith("--automation-id=")) {
      result.automationId = arg.slice("--automation-id=".length);
    } else if (arg === "--config-dir" && argv[i + 1]) {
      result.configDir = argv[++i];
    } else if (arg.startsWith("--config-dir=")) {
      result.configDir = arg.slice("--config-dir=".length);
    } else if (arg === "--name" && argv[i + 1]) {
      result.name = argv[++i];
    } else if (arg.startsWith("--name=")) {
      result.name = arg.slice("--name=".length);
    } else if (arg === "--remote-path" && argv[i + 1]) {
      result.remotePath = argv[++i];
    } else if (arg.startsWith("--remote-path=")) {
      result.remotePath = arg.slice("--remote-path=".length);
    } else if (arg === "--remote-home" && argv[i + 1]) {
      result.remoteHome = argv[++i];
    } else if (arg.startsWith("--remote-home=")) {
      result.remoteHome = arg.slice("--remote-home=".length);
    } else if (arg === "--mode" && argv[i + 1]) {
      result.mode = argv[++i].trim().toLowerCase();
    } else if (arg.startsWith("--mode=")) {
      result.mode = arg.slice("--mode=".length).trim().toLowerCase();
    } else if (arg === "--transport" && argv[i + 1]) {
      result.transport = argv[++i].trim().toLowerCase();
    } else if (arg.startsWith("--transport=")) {
      result.transport = arg.slice("--transport=".length).trim().toLowerCase();
    } else if (arg === "--data-dir" && argv[i + 1]) {
      result.dataDir = argv[++i];
    } else if (arg.startsWith("--data-dir=")) {
      result.dataDir = arg.slice("--data-dir=".length);
    } else if (arg === "--ssh-bin" && argv[i + 1]) {
      result.sshBin = argv[++i];
    } else if (arg.startsWith("--ssh-bin=")) {
      result.sshBin = arg.slice("--ssh-bin=".length);
    } else if (arg.startsWith("-")) {
      throw new Error(`Unknown flag: ${arg}`);
    } else {
      rawTargets.push(arg);
    }
  }

  if (result.help) return result;

  if (!VALID_MODES.has(result.mode)) {
    throw new Error(
      `Invalid --mode "${result.mode}". Expected auto, sqlite, or raw.`
    );
  }
  if (!VALID_TRANSPORTS.has(result.transport)) {
    throw new Error(
      `Invalid --transport "${result.transport}". Expected auto, rsync, or tar.`
    );
  }
  if (result.remotePath && CONTROL_CHAR_RE.test(result.remotePath)) {
    throw new Error("Invalid --remote-path value.");
  }
  if (result.remoteHome && CONTROL_CHAR_RE.test(result.remoteHome)) {
    throw new Error("Invalid --remote-home value.");
  }
  if (!VALID_AUTOMATION_ID_RE.test(result.automationId)) {
    throw new Error(
      `Invalid --automation-id "${result.automationId}". Use lowercase kebab-case (a-z, 0-9, hyphens).`
    );
  }
  result.schedule = String(result.schedule || "").trim();
  if (!result.schedule || CONTROL_CHAR_RE.test(result.schedule)) {
    throw new Error("Invalid --schedule value.");
  }
  const hasTzPrefix = /^(?:CRON_TZ|TZ)=\S+\s+/.test(result.schedule);
  const cronPart = hasTzPrefix
    ? result.schedule.replace(/^(?:CRON_TZ|TZ)=\S+\s+/, "")
    : result.schedule;
  if (cronPart.split(/\s+/).length !== 5) {
    throw new Error(
      `Invalid --schedule "${result.schedule}". Expected a 5-field cron expression (e.g. "*/5 * * * *").`
    );
  }
  if (result.timezone !== null) {
    result.timezone = result.timezone.trim();
    if (!result.timezone || CONTROL_CHAR_RE.test(result.timezone) || /\s/.test(result.timezone)) {
      throw new Error(`Invalid --timezone "${result.timezone}". Expected an IANA timezone like America/Toronto.`);
    }
  }
  if (result.configDir && CONTROL_CHAR_RE.test(result.configDir)) {
    throw new Error("Invalid --config-dir value.");
  }

  if (result.all) {
    if (rawTargets.length > 0) {
      throw new Error("Cannot combine --all with positional SSH targets.");
    }
    if (result.name) {
      throw new Error("Cannot combine --name with --all.");
    }
    return result;
  }

  if (rawTargets.length === 0) {
    if (result.installAutomation) {
      return result;
    }
    throw new Error("Missing required <ssh-target> argument (or pass --all / --install-automation).");
  }
  if (result.name && rawTargets.length > 1) {
    throw new Error(
      "Cannot use --name with multiple targets. Use alias=<ssh-target> instead."
    );
  }

  for (const rawSpec of rawTargets) {
    const parsed = parseTargetSpec(rawSpec);
    if (result.name) {
      const overrideId = normalizeHostId(result.name);
      if (!overrideId) {
        throw new Error(
          `Could not derive a valid host ID from "${result.name}". Pass a valid --name <host-id>.`
        );
      }
      parsed.hostId = overrideId;
    }
    result.targets.push(parsed);
  }

  // Backward-compatible single-target convenience fields
  result.sshTarget = result.targets[0].sshTarget;
  result.hostId = result.targets[0].hostId;
  return result;
}

export function buildRemoteVacuumScript(remotePath = null) {
  const explicitJson = JSON.stringify(remotePath || null);
  return [
    'const fs = require("node:fs");',
    'const os = require("node:os");',
    'const path = require("node:path");',
    'const { DatabaseSync } = require("node:sqlite");',
    `const explicit = ${explicitJson};`,
    "const home = os.homedir();",
    "const xdg = process.env.XDG_DATA_HOME;",
    "const linuxBase = xdg && path.isAbsolute(xdg) ? xdg : path.join(home, '.local', 'share');",
    "const candidates = explicit ? [explicit] : [",
    "  process.env.FLIGHT_RECORDER_DATA_DIR ? path.join(process.env.FLIGHT_RECORDER_DATA_DIR, 'tracker.sqlite') : null,",
    "  path.join(linuxBase, 'flight-recorder', 'tracker.sqlite'),",
    "  path.join(home, 'Library', 'Application Support', 'flight-recorder', 'tracker.sqlite')",
    "].filter(Boolean);",
    "const srcPath = candidates.find((p) => { try { return fs.existsSync(p) && fs.statSync(p).isFile(); } catch { return false; } });",
    "if (!srcPath) {",
    "  process.stderr.write('Could not find tracker.sqlite on remote host. Checked: ' + candidates.join(', ') + '\\n');",
    "  process.exit(2);",
    "}",
    "const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fr-sync-'));",
    "const tmpPath = path.join(tmpDir, 'snapshot.sqlite');",
    "let db = null;",
    "(async () => {",
    "  try {",
    "    db = new DatabaseSync(srcPath, { readOnly: true, timeout: 5000 });",
    "    const escaped = tmpPath.replace(/'/g, \"''\");",
    "    db.exec(\"VACUUM INTO '\" + escaped + \"'\");",
    "    db.close();",
    "    db = null;",
    "    try { fs.chmodSync(tmpPath, 0o600); } catch {}",
    "    await new Promise((resolve, reject) => {",
    "      const rs = fs.createReadStream(tmpPath);",
    "      rs.on('error', reject);",
    "      process.stdout.on('error', reject);",
    "      rs.on('end', () => process.stdout.write('', () => resolve()));",
    "      rs.pipe(process.stdout, { end: false });",
    "    });",
    "  } catch (err) {",
    "    process.stderr.write('Remote snapshot error: ' + (err && err.message ? err.message : String(err)) + '\\n');",
    "    process.exitCode = 1;",
    "  } finally {",
    "    if (db) { try { db.close(); } catch {} }",
    "    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}",
    "  }",
    "})();"
  ].join("\n");
}

function shellSingleQuote(str) {
  return `'${String(str).replace(/'/g, `'\\''`)}'`;
}

export function isDirectEntryModule(argv1, moduleUrl = import.meta.url) {
  if (!argv1) return false;
  const resolvedArgv = path.resolve(argv1);
  if (pathToFileURL(resolvedArgv).href === moduleUrl) return true;
  try {
    return (
      fs.realpathSync(resolvedArgv) ===
      fs.realpathSync(fileURLToPath(moduleUrl))
    );
  } catch {
    return false;
  }
}

export function buildSshOptionArgs() {
  return ["-o", "BatchMode=yes", "-o", "ConnectTimeout=15"];
}

export function testPasswordlessSsh(
  sshTarget,
  sshBin = "ssh",
  sshArgs = buildSshOptionArgs()
) {
  const res = spawnSync(sshBin, [...sshArgs, sshTarget, "--", "true"], {
    stdio: ["ignore", "pipe", "pipe"]
  });

  if (res.error) {
    return {
      ok: false,
      code: "spawn_error",
      error: `Failed to run "${sshBin}": ${res.error.message}`
    };
  }
  if (res.status === 0) {
    return { ok: true };
  }

  const stderrText = (res.stderr ? res.stderr.toString("utf8") : "").trim();
  if (/host key verification failed/i.test(stderrText)) {
    return {
      ok: false,
      code: "host_key",
      stderr: stderrText,
      error: `SSH host key verification failed for "${sshTarget}" (interactive prompts are disabled). Connect once manually ("ssh ${sshTarget}") to trust the host key, ensure your SSH key is loaded in ssh-agent, and verify with "ssh -o BatchMode=yes ${sshTarget} true".`
    };
  }
  if (
    /permission denied|authentication failed|passphrase|no more authentication methods|publickey/i.test(
      stderrText
    )
  ) {
    return {
      ok: false,
      code: "auth_required",
      stderr: stderrText,
      error: `Passwordless SSH key login is not working for "${sshTarget}" (password prompts are disabled). Set up key-based auth with ssh-agent: run "ssh-copy-id ${sshTarget}", load your key in ssh-agent (on macOS: "ssh-add --apple-use-keychain ~/.ssh/id_ed25519" and AddKeysToAgent/UseKeychain in ~/.ssh/config), then verify with "ssh -o BatchMode=yes ${sshTarget} true".`
    };
  }
  const firstLine = stderrText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean);
  const isUnreachable =
    res.status === 255 ||
    /timed out|timeout|no route to host|host is down|network is unreachable|connection refused|could not resolve hostname|name or service not known|temporary failure in name resolution|connection closed|connection reset|kex_exchange_identification/i.test(
      stderrText
    );
  if (isUnreachable) {
    return {
      ok: false,
      code: "unreachable",
      stderr: stderrText,
      error: `Host "${sshTarget}" is unreachable or offline${firstLine ? ` (${firstLine})` : ""}. Skipping sync for now.`
    };
  }
  return {
    ok: false,
    code: "connection_failed",
    stderr: stderrText,
    error: `Could not connect to "${sshTarget}" via passwordless SSH (exit ${res.status ?? "unknown"})${firstLine ? `: ${firstLine}` : ""}. Verify the host is reachable and passwordless SSH succeeds with "ssh -o BatchMode=yes ${sshTarget} true".`
  };
}

function formatSshFailureMessage(baseMessage, stderrText, sshTarget) {
  if (
    /permission denied|host key verification failed|passphrase|authentication failed/i.test(
      stderrText || ""
    )
  ) {
    return (
      `${baseMessage} SSH authentication failed for "${sshTarget}". ` +
      `Unattended auto-sync requires key-based auth (no password prompts): ` +
      `run "ssh-copy-id ${sshTarget}" (and load your key in ssh-agent / Keychain), ` +
      `or sync manually in a terminal.`
    );
  }
  return baseMessage;
}

/**
 * Builds rsync arguments compatible with macOS openrsync (rsync 2.6.9) and GNU rsync.
 * Anchors all rules to allowed Antigravity telemetry files (no triple-star globs).
 */
export function buildRsyncArgs(options) {
  const {
    source,
    destDir,
    sshBin = null,
    sshArgs = [],
    deleteExtra = true
  } = options;

  const args = ["-rtz"];
  if (deleteExtra) args.push("--delete");
  if (sshBin) {
    if (Array.isArray(sshArgs) && sshArgs.length > 0) {
      const quotedBin = /\s/.test(sshBin) ? `"${sshBin}"` : sshBin;
      args.push("-e", [quotedBin, ...sshArgs].join(" "));
    } else {
      args.push("-e", sshBin);
    }
  }

  for (const s of ALLOWED_SURFACES) {
    args.push(
      `--include=/${s}/`,
      `--include=/${s}/conversation_summaries.db`,
      `--include=/${s}/conversation_summaries.db-wal`,
      `--include=/${s}/conversation_summaries.db-shm`,
      `--include=/${s}/annotations/`,
      `--include=/${s}/annotations/*.pbtxt`,
      `--include=/${s}/conversations/`,
      `--include=/${s}/conversations/*.db`,
      `--include=/${s}/conversations/*.db-wal`,
      `--include=/${s}/conversations/*.db-shm`,
      `--include=/${s}/brain/`,
      `--include=/${s}/brain/*/`,
      `--include=/${s}/brain/*/transcript.jsonl`,
      `--include=/${s}/brain/*/transcript_full.jsonl`,
      `--include=/${s}/brain/*/.system_generated/`,
      `--include=/${s}/brain/*/.system_generated/logs/`,
      `--include=/${s}/brain/*/.system_generated/logs/transcript.jsonl`,
      `--include=/${s}/brain/*/.system_generated/logs/transcript_full.jsonl`,
      `--include=/${s}/brain/*/.system_generated/swarm/`,
      `--include=/${s}/brain/*/.system_generated/swarm/*.json`,
      `--include=/${s}/brain/*/.system_generated/swarm/*.jsonl`
    );
  }

  args.push("--exclude=*");

  const src = source.endsWith("/") ? source : `${source}/`;
  const dst = destDir.endsWith("/") ? destDir : `${destDir}/`;
  args.push(src, dst);
  return args;
}

export function buildRemoteTarShellCommand(remoteHome = null) {
  const baseExpr = remoteHome
    ? `${shellSingleQuote(remoteHome.replace(/\/+$/, ""))}/.gemini`
    : '"$HOME/.gemini"';
  return [
    `cd ${baseExpr} 2>/dev/null || { echo "Missing .gemini directory on remote host" >&2; exit 3; }`,
    "{",
    `  for s in ${ALLOWED_SURFACES.join(" ")}; do`,
    '    [ -d "$s" ] || continue',
    '    for f in "$s"/conversation_summaries.db "$s"/conversation_summaries.db-wal "$s"/conversation_summaries.db-shm \\',
    '             "$s"/annotations/*.pbtxt \\',
    '             "$s"/conversations/*.db "$s"/conversations/*.db-wal "$s"/conversations/*.db-shm \\',
    '             "$s"/brain/*/transcript.jsonl "$s"/brain/*/transcript_full.jsonl \\',
    '             "$s"/brain/*/.system_generated/logs/transcript.jsonl "$s"/brain/*/.system_generated/logs/transcript_full.jsonl \\',
    '             "$s"/brain/*/.system_generated/swarm/*.json "$s"/brain/*/.system_generated/swarm/*.jsonl; do',
    '      [ -f "$f" ] && printf \'%s\\n\' "$f"',
    "    done",
    "  done",
    "} | tar -czf - -T -"
  ].join("\n");
}

export function validateTarEntries(entries) {
  const cleaned = [];
  for (const raw of entries) {
    const line = String(raw || "").replace(/\r$/, "");
    if (!line) continue;
    if (CONTROL_CHAR_RE.test(line) || line.includes("\\")) {
      throw new Error(`Rejected unsafe tar entry: ${line}`);
    }
    if (line.startsWith("/")) {
      throw new Error(`Rejected absolute tar entry: ${line}`);
    }
    const normalized = line.replace(/^\.\//, "");
    if (!normalized) continue;
    const segments = normalized.split("/");
    if (segments.some((seg) => seg === ".." || seg === "")) {
      // Allow single trailing slash on directory entries only if stripped cleanly
      const noTrail = normalized.replace(/\/+$/, "");
      if (
        !noTrail ||
        noTrail.split("/").some((seg) => seg === ".." || seg === "")
      ) {
        throw new Error(`Rejected traversal tar entry: ${line}`);
      }
      if (!ALLOWED_SURFACES.includes(noTrail.split("/")[0])) {
        throw new Error(`Rejected unexpected tar entry outside Antigravity dirs: ${line}`);
      }
      cleaned.push(noTrail);
      continue;
    }
    if (!ALLOWED_SURFACES.includes(segments[0])) {
      throw new Error(`Rejected unexpected tar entry outside Antigravity dirs: ${line}`);
    }
    cleaned.push(normalized);
  }
  return cleaned;
}

function getSavedHostsFilePath(dataDir) {
  return path.join(dataDir, SAVED_HOSTS_FILE_NAME);
}

function getSyncStatusFilePath(dataDir) {
  return path.join(dataDir, SYNC_STATUS_FILE_NAME);
}

const VALID_SYNC_STATUS_KINDS = new Set(["ok", "unreachable", "error"]);

export function loadRemoteSyncStatuses(dataDir) {
  const filePath = getSyncStatusFilePath(dataDir);
  try {
    const stat = fs.lstatSync(filePath);
    if (stat.isSymbolicLink() || !stat.isFile()) return {};
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    const hostsRaw =
      parsed && typeof parsed === "object" && parsed.hosts && typeof parsed.hosts === "object"
        ? parsed.hosts
        : null;
    if (!hostsRaw) return {};
    const result = {};
    for (const [rawId, entry] of Object.entries(hostsRaw)) {
      const hostId = normalizeHostId(rawId);
      if (!hostId || !entry || typeof entry !== "object") continue;
      if (!VALID_SYNC_STATUS_KINDS.has(entry.status)) continue;
      result[hostId] = {
        status: entry.status,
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

export function updateRemoteSyncStatus(dataDir, rawHostId, next) {
  const hostId = normalizeHostId(rawHostId);
  if (!hostId || !next || !VALID_SYNC_STATUS_KINDS.has(next.status)) return;
  const statuses = loadRemoteSyncStatuses(dataDir);
  const prev = statuses[hostId];
  const checkedAtMs =
    typeof next.checkedAtMs === "number" && Number.isFinite(next.checkedAtMs)
      ? next.checkedAtMs
      : Date.now();
  statuses[hostId] = {
    status: next.status,
    code: typeof next.code === "string" ? next.code : null,
    message: typeof next.message === "string" ? next.message : null,
    checkedAtMs,
    lastSuccessAtMs:
      next.status === "ok"
        ? checkedAtMs
        : typeof prev?.lastSuccessAtMs === "number"
          ? prev.lastSuccessAtMs
          : null
  };

  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const filePath = getSyncStatusFilePath(dataDir);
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
}

export function loadSavedSyncHosts(dataDir) {
  const filePath = getSavedHostsFilePath(dataDir);
  try {
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === "object")
      .map((item) => {
        const hostId = normalizeHostId(String(item.hostId || ""));
        const sshTarget =
          typeof item.sshTarget === "string" ? item.sshTarget.trim() : "";
        if (!hostId || !sshTarget || sshTarget.startsWith("-")) return null;
        return {
          hostId,
          sshTarget,
          mode: VALID_MODES.has(item.mode) ? item.mode : "auto",
          transport: VALID_TRANSPORTS.has(item.transport) ? item.transport : "auto",
          remotePath:
            typeof item.remotePath === "string" && item.remotePath.trim()
              ? item.remotePath.trim()
              : null,
          remoteHome:
            typeof item.remoteHome === "string" && item.remoteHome.trim()
              ? item.remoteHome.trim()
              : null
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

export function saveSyncHost(dataDir, entry) {
  const hostId = normalizeHostId(entry.hostId);
  if (!hostId) {
    throw new Error(`Invalid host ID: ${entry.hostId}`);
  }
  const existing = loadSavedSyncHosts(dataDir).filter(
    (h) => h.hostId !== hostId
  );
  existing.push({
    hostId,
    sshTarget: entry.sshTarget,
    mode: VALID_MODES.has(entry.mode) ? entry.mode : "auto",
    transport: VALID_TRANSPORTS.has(entry.transport) ? entry.transport : "auto",
    remotePath: entry.remotePath || null,
    remoteHome: entry.remoteHome || null
  });
  existing.sort((a, b) => a.hostId.localeCompare(b.hostId));

  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const filePath = getSavedHostsFilePath(dataDir);
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(existing, null, 2)}\n`, {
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
  return existing;
}

function hasLocalBinary(bin) {
  const res = spawnSync(bin, ["--version"], { stdio: "ignore" });
  return !res.error;
}

function countRemoteConversations(filePath) {
  const DatabaseSync = loadDatabaseSync();
  let db = null;
  try {
    db = new DatabaseSync(filePath, { readOnly: true, timeout: 1000 });
    const row = db
      .prepare("SELECT COUNT(*) AS cnt FROM conversations")
      .get();
    return Number(row?.cnt ?? 0);
  } finally {
    if (db) {
      try {
        db.close();
      } catch {
        // Ignore close errors
      }
    }
  }
}

function writeAtomicSnapshot(destPath, payload) {
  const remotesDir = path.dirname(destPath);
  fs.mkdirSync(remotesDir, { recursive: true, mode: 0o700 });
  const tmpPath = `${destPath}.tmp.${process.pid}.${Date.now()}`;
  try {
    fs.writeFileSync(tmpPath, payload, { mode: 0o600 });
    fs.renameSync(tmpPath, destPath);
    if (process.platform !== "win32") {
      try {
        fs.chmodSync(remotesDir, 0o700);
        fs.chmodSync(destPath, 0o600);
      } catch {
        // Best-effort permission tightening
      }
    }
    for (const suffix of ["-wal", "-shm"]) {
      const sidecarPath = `${destPath}${suffix}`;
      try {
        if (fs.existsSync(sidecarPath)) fs.unlinkSync(sidecarPath);
      } catch {
        // Ignore cleanup errors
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
}

function syncSqliteMode(entry, dataDir, sshBin) {
  const remotesDir = path.join(dataDir, REMOTES_DIR_NAME);
  const destPath = path.join(remotesDir, `${entry.hostId}.sqlite`);
  const script = buildRemoteVacuumScript(entry.remotePath);
  const remoteCmd = `node -e ${shellSingleQuote(script)}`;
  const sshArgs = buildSshOptionArgs();

  const res = spawnSync(sshBin, [...sshArgs, entry.sshTarget, "--", remoteCmd], {
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: MAX_SNAPSHOT_BYTES
  });

  const stderrText = res.stderr ? res.stderr.toString("utf8") : "";
  if (res.error) {
    return {
      ok: false,
      canFallback: false,
      error: `Failed to run "${sshBin}": ${res.error.message}`
    };
  }
  if (res.status !== 0) {
    const missingSqlite = res.status === 2;
    const missingNode = res.status === 127;
    const oldNode =
      /node:sqlite|ERR_UNKNOWN_BUILTIN_MODULE|Cannot find module ['"]node:sqlite['"]/i.test(
        stderrText
      );
    const canFallback = missingSqlite || missingNode || oldNode;
    if (!canFallback && stderrText) {
      process.stderr.write(stderrText);
    }
    const baseError = `Remote sqlite sync exited with status ${res.status ?? "unknown"}.`;
    return {
      ok: false,
      canFallback,
      reason: missingSqlite
        ? "no remote tracker.sqlite"
        : missingNode
          ? "node not found on remote host"
          : oldNode
            ? "remote Node < 22.15 (no node:sqlite)"
            : `remote exited with status ${res.status ?? "unknown"}`,
      error: canFallback
        ? baseError
        : formatSshFailureMessage(baseError, stderrText, entry.sshTarget)
    };
  }

  const payload = res.stdout;
  if (
    !payload ||
    payload.length < SQLITE_MAGIC.length ||
    !payload.subarray(0, SQLITE_MAGIC.length).equals(SQLITE_MAGIC)
  ) {
    return {
      ok: false,
      canFallback: false,
      error: `Received invalid SQLite data (${payload?.length ?? 0} bytes).`
    };
  }

  writeAtomicSnapshot(destPath, payload);
  let convCount = null;
  try {
    convCount = countRemoteConversations(destPath);
  } catch {
    // Verification count is best-effort
  }

  const sizeMb = (payload.length / (1024 * 1024)).toFixed(2);
  const countLabel = convCount !== null ? `, ${convCount} conversation(s)` : "";
  process.stdout.write(
    `Synced "${entry.hostId}" [sqlite] (${sizeMb} MB${countLabel}) -> ${destPath}\n`
  );
  return { ok: true, modeUsed: "sqlite" };
}

function mirrorViaRsync(entry, mirrorGeminiDir, sshBin) {
  if (!hasLocalBinary("rsync")) {
    return { ok: false, canFallback: true, reason: "local rsync not found" };
  }
  fs.mkdirSync(mirrorGeminiDir, { recursive: true, mode: 0o700 });
  const remoteBase = entry.remoteHome
    ? `${entry.remoteHome.replace(/\/+$/, "")}/.gemini`
    : ".gemini";
  const sshArgs = buildSshOptionArgs();
  const args = buildRsyncArgs({
    source: `${entry.sshTarget}:${remoteBase}`,
    destDir: mirrorGeminiDir,
    sshBin,
    sshArgs,
    deleteExtra: true
  });

  const res = spawnSync("rsync", args, {
    stdio: ["ignore", "pipe", "pipe"]
  });
  const stderrText = res.stderr ? res.stderr.toString("utf8") : "";
  if (res.error) {
    return {
      ok: false,
      canFallback: true,
      reason: `rsync failed to launch: ${res.error.message}`
    };
  }
  // Exit code 127 or 12 often indicates remote rsync is unavailable.
  if (res.status !== 0) {
    const missingRemoteRsync =
      res.status === 127 || /rsync:.*not found|command not found/i.test(stderrText);
    if (!missingRemoteRsync && stderrText) {
      process.stderr.write(stderrText);
    }
    const baseError = `rsync failed (status ${res.status ?? "unknown"}).`;
    return {
      ok: false,
      canFallback: missingRemoteRsync,
      reason: missingRemoteRsync
        ? "rsync not installed on remote host"
        : `rsync exited with status ${res.status ?? "unknown"}`,
      error: missingRemoteRsync
        ? baseError
        : formatSshFailureMessage(baseError, stderrText, entry.sshTarget)
    };
  }
  return { ok: true, transportUsed: "rsync" };
}

function mirrorViaTar(entry, mirrorGeminiDir, sshBin) {
  const remoteCmd = buildRemoteTarShellCommand(entry.remoteHome);
  const sshArgs = buildSshOptionArgs();
  const res = spawnSync(sshBin, [...sshArgs, entry.sshTarget, "--", remoteCmd], {
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: MAX_SNAPSHOT_BYTES
  });
  const stderrText = res.stderr ? res.stderr.toString("utf8") : "";
  if (res.error) {
    return { ok: false, error: `Failed to run "${sshBin}": ${res.error.message}` };
  }
  if (res.status !== 0) {
    if (stderrText) process.stderr.write(stderrText);
    return {
      ok: false,
      error: formatSshFailureMessage(
        `Remote tar stream failed (status ${res.status ?? "unknown"}).`,
        stderrText,
        entry.sshTarget
      )
    };
  }
  if (!res.stdout || res.stdout.length === 0) {
    return {
      ok: false,
      error: "Remote host returned an empty telemetry archive."
    };
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fr-tar-"));
  const tmpArchive = path.join(tmpDir, "telemetry.tgz");
  try {
    fs.writeFileSync(tmpArchive, res.stdout, { mode: 0o600 });
    const listRes = spawnSync("tar", ["-tzf", tmpArchive], {
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024
    });
    if (listRes.status !== 0) {
      return {
        ok: false,
        error: `Failed to inspect tar archive: ${listRes.stderr || listRes.status}`
      };
    }
    const entries = validateTarEntries((listRes.stdout || "").split(/\r?\n/));
    if (entries.length === 0) {
      return {
        ok: false,
        error: "No Antigravity transcripts or DB files found on remote host."
      };
    }

    // Replace mirrored gemini/ cleanly after validation passes.
    fs.rmSync(mirrorGeminiDir, { recursive: true, force: true });
    fs.mkdirSync(mirrorGeminiDir, { recursive: true, mode: 0o700 });
    const extractRes = spawnSync(
      "tar",
      ["-xzf", tmpArchive, "-C", mirrorGeminiDir],
      { encoding: "utf8" }
    );
    if (extractRes.status !== 0) {
      return {
        ok: false,
        error: `Failed to extract tar archive: ${extractRes.stderr || extractRes.status}`
      };
    }
    return { ok: true, transportUsed: "tar" };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err)
    };
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}

async function syncRawMode(entry, dataDir, sshBin) {
  const mirrorRoot = path.join(dataDir, REMOTE_MIRRORS_DIR_NAME, entry.hostId);
  const mirrorGeminiDir = path.join(mirrorRoot, "gemini");
  const mirrorIndexDir = path.join(mirrorRoot, "index");
  fs.mkdirSync(mirrorRoot, { recursive: true, mode: 0o700 });

  let transferRes;
  if (entry.transport === "tar") {
    transferRes = mirrorViaTar(entry, mirrorGeminiDir, sshBin);
  } else {
    transferRes = mirrorViaRsync(entry, mirrorGeminiDir, sshBin);
    if (!transferRes.ok && entry.transport === "auto" && transferRes.canFallback) {
      process.stderr.write(
        `[flight-recorder] ${transferRes.reason}; falling back to tar over SSH for "${entry.hostId}"...\n`
      );
      transferRes = mirrorViaTar(entry, mirrorGeminiDir, sshBin);
    }
  }

  if (!transferRes.ok) {
    return { ok: false, error: transferRes.error || transferRes.reason || "Mirror failed." };
  }

  const sidecarBundle = path.resolve(
    import.meta.dirname,
    "..",
    "dist",
    "server",
    "sidecar.js"
  );
  if (!fs.existsSync(sidecarBundle)) {
    return {
      ok: false,
      error: `Missing built bundle at ${sidecarBundle}. Run npm run build first.`
    };
  }

  const sidecarMod = await import(pathToFileURL(sidecarBundle).href);
  if (typeof sidecarMod.indexRemoteMirrorToSnapshot !== "function") {
    return {
      ok: false,
      error: "Built dist/server/sidecar.js does not export indexRemoteMirrorToSnapshot. Run npm run build."
    };
  }

  const indexed = await sidecarMod.indexRemoteMirrorToSnapshot({
    mirrorGeminiDir,
    mirrorIndexDir,
    dataDir,
    hostId: entry.hostId,
    remoteHomeDir: entry.remoteHome
  });

  const sizeMb = (indexed.fileSize / (1024 * 1024)).toFixed(2);
  process.stdout.write(
    `Synced "${entry.hostId}" [raw/${transferRes.transportUsed}] (${sizeMb} MB, ${indexed.conversationCount} conversation(s), ${indexed.transcriptsIndexed} indexed / ${indexed.transcriptsSkipped} skipped) -> ${indexed.snapshotPath}\n`
  );
  return { ok: true, modeUsed: `raw/${transferRes.transportUsed}` };
}

export function resolveStableNodeBin() {
  if (process.platform !== "win32") {
    try {
      const realExec = fs.realpathSync(process.execPath);
      for (const candidate of ["/opt/homebrew/bin/node", "/usr/local/bin/node"]) {
        try {
          if (fs.existsSync(candidate) && fs.realpathSync(candidate) === realExec) {
            return candidate;
          }
        } catch {
          // Try next candidate
        }
      }
    } catch {
      // Fallback to process.execPath
    }
  }
  return process.execPath;
}

export function formatCronWithTz(schedule, timezone) {
  const trimmed = String(schedule || DEFAULT_AUTOMATION_SCHEDULE).trim();
  if (/^(?:CRON_TZ|TZ)=\S+\s+/.test(trimmed)) {
    return trimmed;
  }
  const tz =
    (typeof timezone === "string" && timezone.trim()) ||
    Intl.DateTimeFormat().resolvedOptions().timeZone ||
    "UTC";
  return `CRON_TZ=${tz} ${trimmed}`;
}

export function resolveAutomationScriptPath(options = {}) {
  if (typeof options.scriptPath === "string" && options.scriptPath.trim()) {
    return path.resolve(options.scriptPath.trim());
  }
  const homeDir = options.homeDir ?? os.homedir();
  const installedPluginScript = path.join(
    homeDir,
    ".gemini",
    "config",
    "plugins",
    "flight-recorder",
    "scripts",
    "sync-remote.mjs"
  );
  return fs.existsSync(installedPluginScript)
    ? installedPluginScript
    : path.resolve(import.meta.dirname, "sync-remote.mjs");
}

export function buildAutomationSidecarConfig(options) {
  const {
    schedule = DEFAULT_AUTOMATION_SCHEDULE,
    timezone = null,
    nodeBin = resolveStableNodeBin(),
    scriptPath = resolveAutomationScriptPath(),
    dataDir = resolveLocalDataDir(),
    includeDataDirArg = false,
    displayName = DEFAULT_AUTOMATION_DISPLAY_NAME
  } = options || {};

  const fullSchedule = formatCronWithTz(schedule, timezone);
  const tzMatch = /^(?:CRON_TZ|TZ)=(\S+)\s+(.+)$/.exec(fullSchedule);
  const tzLabel = tzMatch ? tzMatch[1] : "local time";
  const cronLabel = tzMatch ? tzMatch[2] : fullSchedule;
  const args = [fullSchedule, nodeBin, path.resolve(scriptPath), "--all"];
  if (includeDataDirArg && dataDir) {
    args.push("--data-dir", path.resolve(dataDir));
  }

  return {
    builtin: "schedule",
    args,
    restart_policy: "always",
    display_name: displayName,
    description: `Runs on schedule (${cronLabel}, ${tzLabel}) to sync saved remote SSH Antigravity hosts into Flight Recorder (zero LLM tokens).`,
    sandbox: {
      read_write_paths: [path.resolve(dataDir)]
    }
  };
}

export function installNativeAutomation(options = {}) {
  const automationId = options.automationId || DEFAULT_AUTOMATION_ID;
  if (!VALID_AUTOMATION_ID_RE.test(automationId)) {
    throw new Error(`Invalid automation ID: ${automationId}`);
  }
  const configDir =
    (typeof options.configDir === "string" && options.configDir.trim()) ||
    path.join(os.homedir(), ".gemini", "config");
  const sidecarDir = path.join(configDir, "sidecars", automationId);
  const sidecarPath = path.join(sidecarDir, "sidecar.json");
  const config = buildAutomationSidecarConfig(options);

  fs.mkdirSync(sidecarDir, { recursive: true, mode: 0o700 });
  const tmpPath = `${sidecarPath}.tmp.${process.pid}.${Date.now()}`;
  try {
    fs.writeFileSync(tmpPath, `${JSON.stringify(config, null, 2)}\n`, {
      mode: 0o600
    });
    fs.renameSync(tmpPath, sidecarPath);
    if (process.platform !== "win32") {
      try {
        fs.chmodSync(sidecarDir, 0o700);
        fs.chmodSync(sidecarPath, 0o600);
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

  return { automationId, sidecarPath, config };
}

function printUsage() {
  process.stdout.write(
    [
      "Usage: node scripts/sync-remote.mjs <target> [<target>...] [options]",
      "       node scripts/sync-remote.mjs --all [options]",
      "       node scripts/sync-remote.mjs --install-automation [options]",
      "",
      "Syncs remote SSH Antigravity hosts into your local Flight Recorder remotes/ folder.",
      "Requires passwordless SSH key authentication (ssh-agent). Never prompts for passwords —",
      "tests passwordless login upfront and stops gracefully with an explanation if it fails.",
      "Works with zero installation on remote hosts (auto-falls back from tracker.sqlite",
      "to mirroring lightweight ~/.gemini/antigravity* telemetry and indexing locally).",
      "",
      "Targets:",
      "  <ssh-target>            SSH host alias or user@host[:port]",
      "  <alias>=<ssh-target>    Custom local host label paired with an SSH target",
      "",
      "Options:",
      "  --mode <auto|sqlite|raw>     Sync mode (default: auto)",
      "  --transport <auto|rsync|tar> Raw mirror transport (default: auto)",
      "  --name <host-id>             Custom host label (single target only)",
      "  --remote-path <path>         Explicit remote tracker.sqlite path (sqlite mode)",
      "  --remote-home <path>         Explicit remote $HOME path (raw mode)",
      "  --data-dir <dir>             Override local Flight Recorder data directory",
      "  --ssh-bin <bin>              SSH binary (default: ANTIGRAVITY_SSH_BIN or ssh)",
      "  --save                       Save synced host(s) to <data-dir>/remote-hosts.json",
      "  --all                        Sync all saved hosts from remote-hosts.json",
      "  --install-automation         Create a DISABLED Antigravity native scheduled automation",
      "  --schedule <expr>            Cron schedule for --install-automation (default: \"*/5 * * * *\")",
      "  --timezone <iana>            IANA timezone for --install-automation (default: host zone)",
      "  --automation-id <id>         Custom automation ID (default: flight-recorder-remote-sync)",
      "  --config-dir <dir>           Override ~/.gemini/config for --install-automation",
      "  --dry-run                    Print resolved targets/config without connecting or writing",
      "  -h, --help                   Show this help message",
      "",
      "Auto-sync via Antigravity native Automation (zero LLM tokens, starts DISABLED):",
      "  node ~/.gemini/config/plugins/flight-recorder/scripts/sync-remote.mjs --install-automation --schedule \"*/5 * * * *\"",
      ""
    ].join("\n")
  );
}

export async function runSyncCli(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseSyncArgs(argv);
  } catch (err) {
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n\n`);
    printUsage();
    return 1;
  }

  if (opts.help) {
    printUsage();
    return 0;
  }

  const dataDir = resolveLocalDataDir({ dataDir: opts.dataDir });
  const remotesDir = path.join(dataDir, REMOTES_DIR_NAME);
  const automationScriptPath = resolveAutomationScriptPath();
  const hasCustomDataDir = Boolean(
    opts.dataDir ||
      (process.env.FLIGHT_RECORDER_DATA_DIR &&
        process.env.FLIGHT_RECORDER_DATA_DIR.trim())
  );

  const entries = opts.all
    ? loadSavedSyncHosts(dataDir)
    : opts.targets.map((t) => ({
        hostId: t.hostId,
        sshTarget: t.sshTarget,
        mode: opts.mode,
        transport: opts.transport,
        remotePath: opts.remotePath,
        remoteHome: opts.remoteHome
      }));

  if (opts.all && entries.length === 0) {
    process.stdout.write(
      "[flight-recorder] No saved remote hosts configured — nothing to sync.\n"
    );
    return 0;
  }

  if (opts.dryRun) {
    for (const entry of entries) {
      const destPath = path.join(remotesDir, `${entry.hostId}.sqlite`);
      process.stdout.write(
        `[dry-run] Host ID:    ${entry.hostId}\n` +
          `[dry-run] SSH target: ${entry.sshTarget}\n` +
          `[dry-run] Mode:       ${entry.mode} (transport: ${entry.transport})\n` +
          `[dry-run] SSH binary: ${opts.sshBin}\n` +
          `[dry-run] Output:     ${destPath}\n`
      );
    }
    if (opts.installAutomation) {
      const cfgDir =
        opts.configDir || path.join(os.homedir(), ".gemini", "config");
      const previewCfg = buildAutomationSidecarConfig({
        schedule: opts.schedule,
        timezone: opts.timezone,
        scriptPath: automationScriptPath,
        dataDir,
        includeDataDirArg: hasCustomDataDir
      });
      process.stdout.write(
        `[dry-run] Automation: ${path.join(cfgDir, "sidecars", opts.automationId, "sidecar.json")}\n` +
          `${JSON.stringify(previewCfg, null, 2)}\n`
      );
    }
    return 0;
  }

  let succeeded = 0;
  let unreachable = 0;
  let failed = 0;
  for (const entry of entries) {
    process.stderr.write(
      `[flight-recorder] Syncing "${entry.hostId}" (${entry.sshTarget}, mode=${entry.mode})...\n`
    );

    const preflight = testPasswordlessSsh(entry.sshTarget, opts.sshBin);
    if (!preflight.ok) {
      if (preflight.code === "unreachable") {
        unreachable += 1;
        updateRemoteSyncStatus(dataDir, entry.hostId, {
          status: "unreachable",
          code: preflight.code,
          message: preflight.error,
          checkedAtMs: Date.now()
        });
        process.stderr.write(
          `[flight-recorder] Host "${entry.hostId}" (${entry.sshTarget}) is unreachable/offline — skipping. ${preflight.error}\n`
        );
      } else {
        failed += 1;
        updateRemoteSyncStatus(dataDir, entry.hostId, {
          status: "error",
          code: preflight.code ?? "error",
          message: preflight.error,
          checkedAtMs: Date.now()
        });
        process.stderr.write(
          `[flight-recorder] Skipping "${entry.hostId}": ${preflight.error}\n`
        );
      }
      continue;
    }

    let res;
    if (entry.mode === "raw") {
      res = await syncRawMode(entry, dataDir, opts.sshBin);
    } else if (entry.mode === "sqlite") {
      res = syncSqliteMode(entry, dataDir, opts.sshBin);
    } else {
      res = syncSqliteMode(entry, dataDir, opts.sshBin);
      if (!res.ok && res.canFallback) {
        process.stderr.write(
          `[flight-recorder] ${res.reason}; switching to zero-remote-install raw mode for "${entry.hostId}"...\n`
        );
        res = await syncRawMode(entry, dataDir, opts.sshBin);
      }
    }

    if (res.ok) {
      succeeded += 1;
      updateRemoteSyncStatus(dataDir, entry.hostId, {
        status: "ok",
        code: null,
        message: null,
        checkedAtMs: Date.now()
      });
      if (opts.save && !opts.all) {
        saveSyncHost(dataDir, entry);
      }
    } else {
      failed += 1;
      const errMsg = res.error || res.reason || "Unknown error";
      updateRemoteSyncStatus(dataDir, entry.hostId, {
        status: "error",
        code: "sync_failed",
        message: errMsg,
        checkedAtMs: Date.now()
      });
      process.stderr.write(
        `[flight-recorder] Failed to sync "${entry.hostId}": ${errMsg}\n`
      );
    }
  }

  if (opts.installAutomation) {
    const installed = installNativeAutomation({
      configDir: opts.configDir,
      automationId: opts.automationId,
      schedule: opts.schedule,
      timezone: opts.timezone,
      scriptPath: automationScriptPath,
      dataDir,
      includeDataDirArg: hasCustomDataDir
    });
    process.stdout.write(
      `Created Antigravity automation "${installed.config.display_name}" (${installed.automationId}) DISABLED at:\n` +
        `  ${installed.sidecarPath}\n` +
        "Open Antigravity's Automations dashboard to enable it and test with Run Now.\n"
    );
  }

  if (succeeded > 0 || unreachable > 0) {
    const parts = [`${succeeded} synced`];
    if (unreachable > 0) parts.push(`${unreachable} offline/unreachable`);
    if (failed > 0) parts.push(`${failed} failed`);
    process.stdout.write(
      `Done (${parts.join(", ")}). Click Rescan in Flight Recorder (or wait up to 30s) to view consolidated data.\n`
    );
  }
  return failed > 0 ? 1 : 0;
}

if (isDirectEntryModule(process.argv[1], import.meta.url)) {
  runSyncCli().then((code) => process.exit(code));
}
