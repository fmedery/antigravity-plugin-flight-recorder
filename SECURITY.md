# Security & Privacy Policy

This document describes exactly what **Flight Recorder** (`flight-recorder`) reads, writes, and executes on your machine so you can verify every claim directly against the source code.

---

## 1. Zero Background Network & Zero Telemetry by Default

- **Zero background network & zero telemetry by default:** Neither the MCP server (`dist/server/index.js`), the passive lifecycle hook (`scripts/record-event.mjs`), nor the interactive UI (`dist/ui/index.html`) sends telemetry, analytics, crash reports, or automatic/startup external network requests by default.
- **Manual update check by default (optional daily opt-in):** By default, the only outbound internet request Flight Recorder makes is when you open **Updates** and click **Check Now**, which issues a server-side `GET https://api.github.com/repos/fmedery/antigravity-plugin-flight-recorder/releases/latest` (falling back to `GET https://raw.githubusercontent.com/fmedery/antigravity-plugin-flight-recorder/main/plugin.json` if no GitHub Release exists yet or the API is rate-limited), using a generic `User-Agent: flight-recorder` header and no OS, machine, or usage identifiers, strictly to compare your installed `version`. If you explicitly opt in by enabling **Check for updates automatically (daily)** inside **Updates** (off by default, saved locally in `tracker.sqlite`), the local dashboard server (`dist/server/sidecar.js` via `sidecars/dashboard/run.mjs`) performs that same check at most once every 24 hours on dashboard open (cached in `tracker.sqlite` with a 1-hour backoff after failures).
- **Loopback-only sidebar title sync:** During scans/rescans, if Antigravity provides `ANTIGRAVITY_LS_ADDRESS` and `ANTIGRAVITY_CSRF_TOKEN` in the process environment, Flight Recorder validates that `ANTIGRAVITY_LS_ADDRESS` resolves strictly to loopback (`127.0.0.1`, `localhost`, or `[::1]`) and sends a local `POST` to `/product.v1.ConversationService/ListConversations` solely to synchronize left-sidebar conversation titles (`annotations.title` / `state.summary`). `ANTIGRAVITY_CSRF_TOKEN` is kept strictly in memory and is never logged or written to disk.
- **Loopback-only, token-authenticated dashboard:** The bundled UI (`dist/ui/index.html`) loads zero external scripts, stylesheets, fonts, or analytics beacons. The local dashboard server binds strictly to `127.0.0.1`, verifies Antigravity's per-session `X-Sidecar-Token` using constant-time comparison, restricts `Origin` headers to loopback/`plugin://`, and caps JSON API bodies at 1 MiB.
- **No install-time lifecycle scripts:** `package.json` defines zero `preinstall`, `install`, or `postinstall` hooks, and end users installing the plugin do not need to run `npm install`.

---

## 2. Processes Executed on Your Machine

| Process | When It Runs | Purpose & Safety Guarantees |
| :--- | :--- | :--- |
| `node ${PLUGIN_ROOT}/dist/server/index.js` | Started by Antigravity over `stdio` while the `flight-recorder` plugin is enabled | Serves the 6 read-only analytics MCP tools for chat and CLI, indexing local transcripts incrementally into `tracker.sqlite` inside the per-user `flight-recorder` OS data directory. |
| `node sidecars/dashboard/run.mjs` (`dist/server/sidecar.js`) | Started by Antigravity on localhost (`127.0.0.1`) while the `flight-recorder` plugin is enabled | Serves the self-contained single-file dashboard UI (`dist/ui/index.html`) and token-authenticated local `/api/*` endpoints sharing the same WAL-mode `tracker.sqlite` index, scoped to external `sandbox.read_write_paths` declared in `sidecars/dashboard/sidecar.json`. Clicking **Open in Finder** / **Open Folder** inside **Remotes** launches the OS file manager (`open` / `explorer.exe` / `xdg-open`, without a shell) strictly on Flight Recorder's own `remotes/` snapshots directory (no user-supplied path arguments). |
| `node ./scripts/record-event.mjs` | Triggered passively on `SessionStart`, `PreInvocation`, `PostToolUse`, `PostInvocation`, and `Stop` (`timeout: 5s`) | Appends compact lifecycle timing/workspace metadata to `events.jsonl` in the same per-user `flight-recorder` OS data directory and exits `0` printing `{}`. **Never registers `PreToolUse`**, so tool permission prompts and execution policies are never intercepted or modified. |

---

## 3. Files Read (Read-Only)

Flight Recorder reads only local Antigravity metadata on your machine:

1. **Conversation transcripts (`read-only`):**
   - `~/.gemini/antigravity/brain/<conversation-id>/.system_generated/logs/transcript_full.jsonl` (and `transcript.jsonl`)
   - `~/.gemini/antigravity-cli/brain/...`
   - Any transcript path explicitly provided by Antigravity's passive lifecycle hook payload
2. **Installed plugin metadata (`read-only`):**
   - `~/.gemini/config/plugins/*` and `~/.gemini/antigravity/builtin/plugins/*` (`plugin.json`, `mcp_config.json`, `skills/*/SKILL.md`, and `bin/`/`scripts/` filenames) to roll up sub-skills, MCP tools, and CLIs under their parent plugin name.
3. **Project display name manifests (`read-only`):**
   - Top-level `plugin.json`, `package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, or `.git/config` `[remote "origin"]` (parsed directly as text—`git` is never spawned) to display human-friendly project names.
4. **Antigravity theme preferences (`read-only`):**
   - `~/.gemini/config/config.json` and Antigravity's OS-standard `app_storage.json` (read-only) solely to match your active light/dark mode and theme palette on first paint.
5. **Local Antigravity conversation metadata (`read-only`, loopback-only):**
   - `http://$ANTIGRAVITY_LS_ADDRESS/product.v1.ConversationService/ListConversations` (strictly validated loopback `127.0.0.1`/`localhost`/`[::1]`, authenticated with in-memory `ANTIGRAVITY_CSRF_TOKEN` that is never persisted) solely to read left-sidebar conversation titles (`annotations.title` and `state.summary`).

---

## 4. Files Written & File Permissions

Flight Recorder writes **only** inside its OS-standard per-user data directory (`~/Library/Application Support/flight-recorder` on macOS, `~/.local/share/flight-recorder` or `$XDG_DATA_HOME/flight-recorder` on Linux, `%LOCALAPPDATA%\flight-recorder` on Windows), overridable via `FLIGHT_RECORDER_DATA_DIR` or `--data-dir` (and declared in `sidecars/dashboard/sidecar.json` `sandbox.read_write_paths`). Legacy `${PLUGIN_DATA}` and `~/.gemini/flight-recorder-data` directories are inspected strictly read-only for one-time migration when the OS data directory has no database yet:

| File | Contents | Permissions |
| :--- | :--- | :--- |
| `tracker.sqlite` (`-wal`, `-shm`) | Indexed conversation summaries, step token/timing metrics, redacted previews, custom model pricing rules, and `app_meta` update-check cache, automatic-check preference, and dismissed version | `0700` directory / `0600` files on macOS & Linux; private `%LOCALAPPDATA%` ACLs on Windows |
| `remotes/<host-id>.sqlite` | Optional pre-indexed remote host snapshots synced over SSH or imported by the user / `scripts/sync-remote.mjs` (read strictly read-only, never synced over the network by the server) | `0700` directory / `0600` files on macOS & Linux; private `%LOCALAPPDATA%` ACLs on Windows |
| `remote-mirrors/<host-id>/` | Optional local cache of lightweight remote `~/.gemini/antigravity*` transcripts and SQLite DBs created **only** by user-invoked `scripts/sync-remote.mjs` in zero-remote-install `raw` mode (plus its incremental `index/` DB); never read or spawned directly by the sidecar or MCP server | `0700` directory / `0600` files on macOS & Linux; private `%LOCALAPPDATA%` ACLs on Windows |
| `remote-hosts.json` | Optional saved list of remote host SSH targets written when saving a host via the dashboard **Remotes** modal or running `scripts/sync-remote.mjs --save` | `0600` on macOS & Linux; private `%LOCALAPPDATA%` ACLs on Windows |
| `remote-sync-status.json` | Per-host reachability and sync status written by `scripts/sync-remote.mjs` (read-only by the dashboard server to surface online/offline indicators) | `0600` on macOS & Linux; private `%LOCALAPPDATA%` ACLs on Windows |
| `events.jsonl` | Compact passive hook events (`tsMs`, `conversationId`, `workspacePaths`, step timing, redacted arg summaries) | `0600` on macOS & Linux; private `%LOCALAPPDATA%` ACLs on Windows |

Flight Recorder never modifies your workspace source code, Antigravity `config.json`, or conversation transcripts.

- **Remote snapshot hardening:** Files placed under `remotes/` must be regular files (symlinks are skipped), end in `.sqlite`, match a strict host-ID filename pattern (rejecting `local`, `all`, separators, and `..`), carry the `SQLite format 3\0` magic header, and stay within size bounds (`32 MiB` UI upload cap / `256 MiB` disk cap). Snapshots are opened strictly read-only, only remote rows with `host_id = 'local'` (or missing `host_id` on older schemas) are imported to prevent re-import loops, and local conversation IDs are never overwritten.
- **Standalone SSH sync CLI (`scripts/sync-remote.mjs`):** Optional user-invoked terminal helper supporting both pre-indexed `tracker.sqlite` (`VACUUM INTO` in a `0700` temp dir) and zero-remote-install `raw` mode (anchored `rsync` include/exclude rules, falling back to `tar` over SSH with strict entry validation rejecting leading `/`, `..`, backslashes, control chars, or paths outside `antigravity*`). Tests passwordless SSH upfront (`-o BatchMode=yes -o ConnectTimeout=15`, `stdin: "ignore"`) without prompting for passwords and mirrors telemetry from any remote Linux host running Antigravity (`antigravity`, `antigravity-cli`, or `antigravity-ide`). Spawns `ssh`/`rsync`/`tar` directly without a local shell. Running `--install-automation` writes a **disabled** `"builtin": "schedule"` entry at `~/.gemini/config/sidecars/flight-recorder-remote-sync/sidecar.json` only when explicitly invoked by the user and never modifies `config.json` or enables background execution automatically. The MCP server and dashboard sidecar **never** invoke `ssh`, `rsync`, `tar`, or `scripts/sync-remote.mjs`.

---

## 5. Secret Redaction & Input Hardening

- **Credential redaction before storage:** Both `scripts/record-event.mjs` and `src/server/transcriptParser.ts` (`src/shared/redact.ts`) scrub sensitive values from prompt, command, and error previews before writing to `events.jsonl` or `tracker.sqlite`, including:
  - `Authorization: Bearer ...` and `Basic ...` headers
  - URL userinfo credentials (`https://user:pass@host` -> `https://[REDACTED]@host`)
  - API key, secret, password, cookie, and token assignments (`API_KEY=...`, `GITHUB_TOKEN=...`, `CLIENT_SECRET=...`, etc.) and sensitive JSON argument keys
  - Common token formats (`AIza...`, `ya29...`, `sk-...`, `ghp_...`, `github_pat_...`, `xoxb-...`, and 3-part JWTs)
- **Control & escape stripping:** ANSI CSI and OSC sequences (including OSC 52 clipboard-write escapes) and C0/C1 control characters are stripped from untrusted transcript and hook strings.
- **Resource & ReDoS bounds:** Model pricing wildcard patterns use a non-backtracking $O(N \cdot M)$ matcher with strict Zod schema bounds, and `events.jsonl` ingestion reads in bounded chunks (`16 MiB` default) to prevent unbounded memory allocation.

---

## 6. Reporting a Vulnerability

Please report security or privacy issues privately via [GitHub Security Advisories](https://github.com/fmedery/antigravity-plugin-flight-recorder/security/advisories/new) rather than opening a public issue. Include reproduction steps and affected OS / Antigravity version.
