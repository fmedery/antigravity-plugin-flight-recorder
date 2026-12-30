# <img src="assets/logo.svg" width="32" height="32" align="absmiddle" alt="" /> Flight Recorder

**See which plugins, skills, MCP servers, tools, and models drive your tokens, quota burn, prompt-cache carry, and wait time in Google Antigravity — and pinpoint bottlenecks across projects and chats.**

Flight Recorder gives you an interactive dashboard and chat tools across **Antigravity 2.x (Hub)** and **Antigravity CLI (`agy`)** on **macOS, Linux, and Windows** — monitoring both your main machine and any remote Linux hosts running Antigravity (via **Remote Control** / `agy` CLI or **Connect to SSH Host…**).

[What It Answers](#what-it-helps-you-answer) · [Install](#installation--setup) · [Updating](#updating) · [Uninstalling](#uninstalling) · [Remote Hosts](#remote-hosts--multi-host-monitoring) · [What You Can Do](#what-you-can-do) · [Asking in Chat](#asking-in-chat) · [Plans & Pricing](#plans--pricing) · [How It Works & Privacy](#how-it-works--privacy) · [Troubleshooting](#troubleshooting)

https://github.com/user-attachments/assets/bdc46ef5-2f12-4eb7-ab49-a9918fb2f1bb

---

## What It Helps You Answer

- **"How much quota and spend am I burning across my main machine and remote hosts?"** — Consolidate local and remote Linux sessions into one dashboard, slicing every KPI, leaderboard, and **Token activity** bar ribbon by host and time window (`5h`, `Today`, `7d`, `30d`, `All time`).
- **"Why did a single chat burn my 5-hour quota or compact so fast?"** — Inspect turn-by-turn waterfalls separating active agent time from user wait/idle, parallel tool batches, subagent / **Swarm** workers, **Cache Miss** triggers, and calibrated per-chat context ceilings & true compactions.
- **"Which plugins, `SKILL.md` files, or MCP servers are bloating prompt cache?"** — Roll up tokens and cache carry to parent plugins and standalone skills, and flag **Unused load** skills, duplicate **`N× read`** `SKILL.md` loads, and failing CLI/MCP calls with one-click **Troubleshoot With Agent** prompts.
- **"Do I need cloud infra or extra setup to try it?"** — No: everything runs locally inside Antigravity with built-in SQLite, automatically backfilling your existing project history on first open.

---

## Installation & Setup

### Prerequisites

- **Antigravity 2.x (Hub)** or **Antigravity CLI (`agy`)**
- **Node.js `>= 22.15`** on your `PATH` (check with `node -v`) — required for the built-in `node:sqlite` module

> **Ready to use right after cloning:** no extra packages to install or build steps to run — just clone and restart Antigravity.

### Install (Git Clone)

Antigravity auto-discovers plugins placed in your global plugins folder (`~/.gemini/config/plugins/flight-recorder` on macOS/Linux, `$HOME\.gemini\config\plugins\flight-recorder` on Windows).

**macOS / Linux:**
```bash
git clone https://github.com/fmedery/antigravity-plugin-flight-recorder ~/.gemini/config/plugins/flight-recorder
```

**Windows (PowerShell):**
```powershell
git clone https://github.com/fmedery/antigravity-plugin-flight-recorder "$HOME\.gemini\config\plugins\flight-recorder"
```

### Verify & Open

> **Important:** If Antigravity was already open when you cloned the plugin, **fully quit and reopen Antigravity** first. Without a full restart, Flight Recorder may show up in Customizations while the sidebar dashboard, chat `+` panel, or hooks don't work properly.

1. **Quit and reopen Antigravity 2.x (Hub)** (if it was already running).
2. **Check it's enabled:** open **Left Sidebar → Customizations** and confirm **Flight Recorder** is listed and toggled **On**.
3. **Open the dashboard:**
   - **Full-page:** click **Flight Recorder** in the **Left Sidebar**.
   - **Side pane (inside a chat):** click the **`+`** button in the chat's auxiliary pane (or **Overview → Plugins** / **⋮ → Extensions**) and select **Flight Recorder**.
   - **From chat:** ask *"Open Flight Recorder to inspect this project"*.
4. **Select your billing plan:** click **Pricing** in the top-right to choose **Google AI Plans**, **Business / Enterprise**, or **Pay-as-you-go**.

Existing chats are backfilled automatically on the first scan.

---

## Updating

> **Your data is safe across updates and reinstalls.** Indexed history, custom pricing rules, remote host snapshots, and project reassignments live outside both the plugin folder and `~/.gemini/`:
> - **macOS:** `~/Library/Application Support/flight-recorder`
> - **Linux:** `~/.local/share/flight-recorder` (or `$XDG_DATA_HOME/flight-recorder`)
> - **Windows:** `%LOCALAPPDATA%\flight-recorder`
>
> To use a different folder, set the `FLIGHT_RECORDER_DATA_DIR` environment variable before launching Antigravity (for example, in your shell profile). When running the standalone `sync-remote.mjs` script manually from a terminal, you can also pass `--data-dir <path>`.

No extra packages or setup steps are needed after pulling.

1. **Pull the latest changes:**

   **macOS / Linux:**
   ```bash
   git -C ~/.gemini/config/plugins/flight-recorder pull --ff-only
   ```

   **Windows (PowerShell):**
   ```powershell
   git -C "$HOME\.gemini\config\plugins\flight-recorder" pull --ff-only
   ```

   <details>
   <summary>If <code>git pull</code> fails due to local changes or line-ending conflicts</summary>

   Reset cleanly to `origin/main` (your SQLite index, snapshots, and pricing settings are stored elsewhere and won't be touched):

   **macOS / Linux:**
   ```bash
   git -C ~/.gemini/config/plugins/flight-recorder fetch origin && git -C ~/.gemini/config/plugins/flight-recorder reset --hard origin/main
   ```

   **Windows (PowerShell):**
   ```powershell
   git -C "$HOME\.gemini\config\plugins\flight-recorder" fetch origin; git -C "$HOME\.gemini\config\plugins\flight-recorder" reset --hard origin/main
   ```

   </details>

2. **Quit and reopen Antigravity** so it loads the updated dashboard, server, hooks, and skill.
3. **Verify:** open Flight Recorder and click **Updates** to confirm you are on the latest version.

---

## Uninstalling

- **Disable or uninstall the plugin:** open **Left Sidebar → Customizations → Flight Recorder**.
- **Optional cleanup:** delete your per-user Flight Recorder data directory (`~/Library/Application Support/flight-recorder`, `~/.local/share/flight-recorder`, or `%LOCALAPPDATA%\flight-recorder`, or your custom `FLIGHT_RECORDER_DATA_DIR`), and remove **Flight Recorder Remote Sync** from **Automations** if you enabled it.

---

## Remote Hosts & Multi-Host Monitoring

> **Platform note:** Remote host syncing over SSH has been tested on macOS/Linux only and has **not been tested on Windows** (Windows OpenSSH, `rsync`, and `tar` behavior is unverified).

Antigravity supports two distinct ways to work on a remote Linux machine:

- **[Remote Control](https://antigravity.google/docs/remote-control) / `agy` CLI remote machines** (requires `agy` installed and logged in on the remote machine, e.g. `agy remote-control start`) — their projects appear inline in your local sidebar with `· <host>` next to `· This computer`.
- **[Connect over SSH](https://antigravity.google/docs/ssh)** (**Connect to SSH Host…** in Antigravity App) — opens a dedicated `(SSH: <host>)` window directly over OpenSSH.

In **both** cases, Antigravity executes on the **remote machine**, so its transcripts and SQLite databases live on that remote Linux host (`~/.gemini/antigravity/` and/or `~/.gemini/antigravity-cli/`) instead of your main computer. **Passwordless SSH (`ssh-agent`) is not set up or handled by the Flight Recorder plugin** — you must configure passwordless SSH key access yourself beforehand; Flight Recorder's sync script simply uses your existing local OpenSSH setup (`BatchMode=yes`, never prompting for passwords) to pull that telemetry into one dashboard:

- Works with **any remote Linux host** you can reach via passwordless SSH — whether you drive it through **Remote Control** (`agy`), **Connect to SSH Host…**, or direct `agy` CLI sessions.
- **No Flight Recorder plugin installation required on remote hosts** — you do not need the Flight Recorder plugin or Node.js on the remote machine (Antigravity itself — e.g. `agy` installed and logged in for Remote Control, or Connect over SSH — is still required for remote access).
- View local and remote projects together in your main Flight Recorder dashboard, with a **Host** filter (`All Hosts`, `Local`, `<host>`) and **`SSH · <host>`** badges.

### Set Up Native Antigravity Automation (Recommended)

> **Prerequisite — Passwordless SSH keys (`ssh-agent`):** Remote sync and automation never prompt for passwords. Your main computer must be able to connect to each remote host without a password using an SSH key loaded in `ssh-agent`:
> 1. Install your key on the remote host: `ssh-copy-id <user@host>`
> 2. Load and persist your key in `ssh-agent` (see **macOS** and **Linux** instructions below)
> 3. Verify passwordless login: `ssh -o BatchMode=yes <target> true` (must exit `0` with no prompt)

<details>
<summary>How to load and persist your SSH key in <code>ssh-agent</code> (macOS &amp; Linux)</summary>

Replace `~/.ssh/id_ed25519` with your key path if different (if you don't have a key yet, generate one first with `ssh-keygen -t ed25519`).

**macOS (Keychain):**

1. Add the following to `~/.ssh/config` so macOS automatically loads the key and retrieves its passphrase from Keychain across reboots:
   ```sshconfig
   Host *
     AddKeysToAgent yes
     UseKeychain yes
     IdentityFile ~/.ssh/id_ed25519
   ```
2. Load the key into `ssh-agent` and store its passphrase in macOS Keychain:
   ```bash
   ssh-add --apple-use-keychain ~/.ssh/id_ed25519
   ```
   *(macOS starts `ssh-agent` automatically via `launchd`, so Antigravity Automations inherit it automatically.)*

**Linux (`ssh-agent`):**

1. Confirm an SSH agent is running in your login session:
   ```bash
   echo "$SSH_AUTH_SOCK"
   ```
   Most Linux desktop environments (GNOME Keyring, KWallet, etc.) start an agent and export `SSH_AUTH_SOCK` automatically at login. If it prints nothing (e.g. minimal or headless setups), start one in your session with `eval "$(ssh-agent -s)"` or configure a persistent user agent via your desktop keyring, `systemd` user service, or `keychain`.
2. Add the following to `~/.ssh/config` so `ssh` automatically loads the key into the running agent on first use:
   ```sshconfig
   Host *
     AddKeysToAgent yes
     IdentityFile ~/.ssh/id_ed25519
   ```
3. Load the key into `ssh-agent` and verify it is listed:
   ```bash
   ssh-add ~/.ssh/id_ed25519 && ssh-add -l
   ```
   *(For background Antigravity Automations to use the key without prompting, launch Antigravity from the same login session so it inherits `SSH_AUTH_SOCK`.)*

</details>

Keep everything inside Antigravity — no OS `cron` and no terminal commands needed.

**1. Add your remote host(s) inside Flight Recorder:**

- Open Flight Recorder → click **Remotes** in the top-right.
- Enter your SSH target (e.g. `ubuntu@10.0.0.5` or an alias from `~/.ssh/config`), choose an optional label, and click **Save Host**.
- Clicking **Save Host** only registers the host for auto-sync (it does not open an SSH connection immediately): the first sync runs on the next 5-minute Automation tick (or trigger it immediately via **Automations → Run Now** or manual CLI sync), and synced snapshots appear in Flight Recorder automatically within 30 seconds (including while the **Remotes** modal is open) or immediately via **Refresh** / **Rescan**.

**2. Create the Antigravity Automation from chat:**

- Click **Set Up Scheduled Sync** (under **Schedule Remote Data Sync**) in the **Remotes** modal — or ask Antigravity directly in any chat: *"Set up Flight Recorder remote SSH auto-sync automation"*.
- Antigravity dynamically detects your OS paths, Node binary, and timezone, creates **Flight Recorder Remote Sync** (disabled by default, zero LLM tokens, every 5 minutes), and displays an Automation card.
- Click **Enable** (and **Run Now** to trigger your first sync right away).
- *Note:* Antigravity's **Automations** dashboard always displays **"Last run: Never run"** / **"No runs yet"** for zero-LLM-token script automations because it only tracks LLM chat (`agentapi`) runs — check **Remotes** in Flight Recorder (`Synced ... ago`) or the automation's log files to verify syncs.

**3. Filter & inspect inside Flight Recorder:**

- Use the **Host** filter bar beside the time-range selector to switch between `All Hosts`, `Local`, and any synced remote host.
- Click **Remotes** in the top-right anytime to add/remove saved hosts (removing a host stops auto-sync while preserving its historical chat and token data), check sync status, set up scheduled sync, or copy the CLI sync command.

<details>
<summary>Manual CLI setup, custom schedules &amp; optional remote plugin install</summary>

- **Save host(s) from a terminal:** run `node ~/.gemini/config/plugins/flight-recorder/scripts/sync-remote.mjs <ssh-host> --mode raw --save` (or multiple hosts with `devbox=ubuntu@10.0.0.5 gpu=ubuntu@10.0.0.8 --mode raw --save`).
- **Create the automation from a terminal:** run `node ~/.gemini/config/plugins/flight-recorder/scripts/sync-remote.mjs --install-automation` (starts disabled; pass `--schedule "*/15 * * * *"` and optionally `--timezone America/Toronto` for a custom cadence/timezone).
- **Manual on-demand sync:** run `node ~/.gemini/config/plugins/flight-recorder/scripts/sync-remote.mjs --all` anytime (add `--data-dir <path>` if you use a custom data folder).
- **Optional remote plugin install:** installing Flight Recorder on a remote Linux host (with Node.js `>= 22.15`) is optional — helpful if you also open that host in a dedicated SSH window and want the side pane there, and sync automatically uses the faster pre-indexed remote `tracker.sqlite` path with full manifest display names.
- **Linux sandbox note:** on sandboxed Linux hosts, Antigravity's sidecar sandbox restricts `~/.ssh` and outbound SSH by default.

</details>

---

## What You Can Do

Navigate with the breadcrumb (**All Projects / *project* / *chat***), switch rolling **Time range** windows (`5h`, `Today`, `7d`, `30d`, `All time` with period-over-period delta pills), and slice by **Host** when remote hosts are synced. Hover any **`?`** icon or color-coded **Prompt Cache Hit** (`≥80%` `●` / `60–79%` `▲` / `<60%` `◆`) and **Context Health `% <80%`** pill for exact breakdowns.

| View | What you get |
|---|---|
| **All Projects** (`Overview` / `Projects`) | Unified **5-metric strip**, adaptive **Token activity** bar ribbon (`30m` / `Hourly` / `Daily` / `Weekly` / `Monthly` \| `Cumulative`), **Activity insights**, **Models used** split bar, **Top plugins & skills**, and workspace table (`Window Share` + `fresh+out` or `Est. Cost`) with **`SSH · <host>`** badges plus standalone **Outside of Projects** chats. |
| **Plugins & Skills Leaderboard** | **Parent-first** ranking rolling sub-skills, CLIs, and MCP tools up to top-level plugins (`All / Plugins / Skills`), flagging **Unused load**, **`N× read`** duplicate `SKILL.md` loads, and clickable red **`err`** drawers with recorded samples and **Troubleshoot With Agent**. |
| **Project View** | Per-workspace KPIs, **Model Mix**, grouped chats with live `Running` / `Killed` status, **Swarm** tags, **`SSH · <host>`** badges, and expandable subagent rows, plus **Usage** sub-tabs (**Plugins & Skills**, **Models**, **Tools**, **Files**). |
| **Chat View** (`Timeline` / `Tokens & Models` / `Plugins & Tools`) | Turn-by-turn **Timeline** waterfall separating active agent time (model + parallel-merged tools + subagents) from user wait/idle; **Tokens & Models** stacked step bars against calibrated context ceilings (`512k`/`256k`) & `80%` lines distinguishing true compactions (`-Xk`) from cache misses, `Think %` splits, and **orchestrator model-switch** detection. |

Top-right controls: **`Last scan`** (auto-refreshes every 30s while open), **Rescan** (re-indexes on demand), **Remotes** (manage/import synced remote hosts), **Pricing** (or **`Plan: Google AI`** / **`Plan: Business / Enterprise`**), and **Updates** (manual GitHub release check by default — marked `Manual` — with an optional in-UI toggle to enable automatic daily checks).

---

## Asking in Chat

You don't have to open the dashboard. Ask your agent directly — the bundled `flight-recorder` skill calls the right tool and cites exact step indices, token counts, and durations:

| Ask something like… | Tool used |
|---|---|
| *"Which projects are tracked across all hosts — or on `devbox`?"* | `list_projects` |
| *"Which plugins and skills drove spend and active time in this project?"* | `get_project_summary` |
| *"Break down this chat turn by turn. When did the model switch?"* | `get_chat_analysis` |
| *"Which plugin caused most of my spend? How can we optimize our skills?"* | `get_skill_optimization` |
| *"Why did this chat use so many tokens?"* / *"Why was this slow?"* | `explain_bottlenecks` |
| *"Open Flight Recorder on this chat."* | `open_flight_recorder` |

`explain_bottlenecks` returns ranked root causes, including **compounded cache carry**, **calibrated compaction ceilings** (`≥80%` / `≥95%` fill and true **`-Xk`** compactions), **thinking-heavy output steps**, **unused or high-overhead skills**, **duplicate `SKILL.md` reads**, **tool retry thrash**, **subagent delegation candidates**, **prompt cache misses** (TTL expiry, model switches, prefix/cache evictions, true compaction), and the slowest model/tool steps.

---

## Plans & Pricing

Click **Pricing** in the top-right to match Flight Recorder to how you use Antigravity (stored locally in SQLite; switch modes anytime without losing saved rates):

- **Individual / Google AI Plans** (`Free`, `Google AI Pro`, `Google AI Ultra` — 5-hour & weekly quotas) & **Business / Gemini Enterprise** (`Standard & Plus` pooled seat credits): turns the topbar button into **`Plan: Google AI`** or **`Plan: Business / Enterprise`**, hides dollar guesses and `Unpriced` noise across **both the dashboard and chat tools**, and replaces them with **exact transcript-derived Fresh + Output workload** and **Window / Project / Context Share %**.
- **Pay-as-you-go / API**: for consumption-based billing (API, Google Cloud / Gemini Enterprise Pay-as-you-go with `$0` seat fee, AI credit overages, or token-billed third-party partner models) using editable per-1M USD **Est. Cost** rates. Unlisted or internal model aliases stay **`Unpriced`** rather than being guessed.

<details>
<summary>Built-in Pay-as-you-go model rate reference (verified 2026-11-28)</summary>

In **Pay-as-you-go / API** mode, costs are **local API-equivalent USD estimates** calculated per 1M **uncached input / cached read / output** tokens — they are **never fetched live** and do **not** represent official Antigravity subscription, enterprise license, quota, or AI-credit billing.

On first run, automatically on upgrade (non-destructively, without touching user-edited or deleted rules), or via **Reset Defaults**, Flight Recorder loads verified static reference rules in [src/shared/pricing.ts](./src/shared/pricing.ts) from official provider API documentation (verified **2026-11-28**):

| Model Pattern | Status | Input / 1M | Cache Read / 1M | Output / 1M | Official Reference Source |
|---|---|---:|---:|---:|---|
| `gemini-4-carbon*` | Active | `$2.00` | `$0.10` | `$10.00` | [Google Gemini API Pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-4-carbon) (intro thru Nov 30, 2026; `$4/$0.20/$20` Dec 1) |
| `gemini-4-neon*` | Active | `$3.00` | `$0.15` | `$15.00` | [Google Gemini API Pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-4-neon) (1M flat standard paid) |
| `gemini-4-hydrogen*` | Active | `$1.50` | `$0.075` | `$7.50` | [Google Gemini API Pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-4-hydrogen) (1M flat standard paid) |
| `claude-opus-5-5*` | Active | `$4.00` | `$0.20` | `$20.00` | [Anthropic Claude API Pricing](https://platform.claude.com/docs/en/about-claude/pricing) (standard) |
| `claude-sonnet-5-5*` | Active | `$2.00` | `$0.10` | `$10.00` | [Anthropic Claude API Pricing](https://platform.claude.com/docs/en/about-claude/pricing) (standard) |
| `claude-haiku-5-5*` | Active | `$0.10` | `$0.01` | `$0.50` | [Anthropic Claude API Pricing](https://platform.claude.com/docs/en/about-claude/pricing) (≤100k; >100k: `$0.50/$0.05/$2.50`) |
| `claude-opus-5*` | Active | `$5.00` | `$0.50` | `$25.00` | [Anthropic Claude API Pricing](https://platform.claude.com/docs/en/about-claude/pricing) (standard) |
| `claude-sonnet-5*` | Active | `$2.00` | `$0.20` | `$10.00` | [Anthropic Claude API Pricing](https://platform.claude.com/docs/en/about-claude/pricing) (standard) |
| Legacy Gemini (`3.8/3.6/3.5/3.1/3/2.5/2.0` & `4-argon`) | Retired | `$0.10–$2.00` | `$0.01–$0.20` | `$0.40–$12.00` | [Google Gemini API Pricing](https://ai.google.dev/gemini-api/docs/pricing) (standard / intro tier) |
| Legacy Claude (`4.8/4.7/4.6/4.5/4`) | Retired | `$1.00–$15.00` | `$0.10–$1.50` | `$5.00–$75.00` | [Anthropic Claude API Pricing](https://platform.claude.com/docs/en/about-claude/pricing) (standard) |

Click **Pricing** (or any `Unpriced` badge) to inspect each rule's **Source** badge (`Gemini API`, `Anthropic API`, `Custom`, or `Custom (edited)`), edit built-in rates, or add custom rules.

</details>

---

## How It Works & Privacy

- **Zero background network & zero telemetry by default:** the MCP server, passive hooks, and dashboard make zero automatic external requests and collect zero telemetry by default (and never spawn `ssh`). Update checks are manual (**Updates → Check Now**) unless you opt in to **Check for updates automatically (daily)** inside **Updates** (once-per-24h GitHub release check cached locally in SQLite, 1h error backoff, generic `User-Agent: flight-recorder`, no identifiers).
- **Opt-in remote SSH sync:** remote consolidation runs strictly through the user-enabled **Flight Recorder Remote Sync** Antigravity Automation (or manual `sync-remote.mjs`). It pulls only lightweight transcripts and SQLite telemetry (`0700`/`0600`), excluding `~/.gemini/config`, OAuth credentials, and `browser_sandbox` media.
- **Passive-only hooks:** uses only `SessionStart`, `PreInvocation`, `PostToolUse`, `PostInvocation`, and `Stop` — never `PreToolUse` — and fails open (`{}`) on any error, so it can never block your agent.
- **Redacted & owner-private storage:** API keys, Bearer tokens, JWTs, URL credentials, and ANSI/OSC escape sequences are scrubbed from previews before indexing. Data files use `0700`/`0600` owner-only permissions on macOS/Linux and private `%USERPROFILE%` ACLs on Windows.

See [SECURITY.md](./SECURITY.md) for the full audit table.

<details>
<summary>Architecture diagram &amp; data sources</summary>

Every Antigravity chat leaves a transcript and local SQLite telemetry on disk. On your main machine, Flight Recorder indexes local sessions directly and optionally merges pre-indexed snapshots from remote hosts (synced over SSH by Antigravity's native Automation) into one unified SQLite database — tagging each row with its `host_id` so local and remote projects never collide.

```mermaid
flowchart LR
    subgraph Local["Main Machine"]
        LT["Local transcripts & SQLite DBs<br/>~/.gemini/antigravity*/"] --> S["Flight Recorder<br/>local server (Node)"]
        LH["Passive hooks<br/>(SessionStart, PostToolUse, Stop...)"] --> S
        RS["Remote snapshots<br/>remotes/&lt;host&gt;.sqlite"] --> S
        S --> DB[("Unified SQLite index")]
        DB --> UI["Interactive dashboard"]
        DB --> C["Chat tools<br/>(ask the agent)"]
    end

    subgraph Remote["Remote Host(s) (synced over SSH)"]
        RT["~/.gemini/antigravity*/"]
    end

    RT -- "Antigravity Automation<br/>(sync-remote.mjs --all)" --> RS
```

- **Local sources:** transcripts from `~/.gemini/antigravity/brain` and `~/.gemini/antigravity-cli/brain` (plus hook-reported paths), enriched read-only via Node's built-in `node:sqlite` from `conversation_summaries.db` and `conversations/<id>.db`.
- **Remote host sources:** synced over OpenSSH via the opt-in **Flight Recorder Remote Sync** automation (zero remote install required) into `remote-mirrors/<host>/`, indexed locally into `remotes/<host>.sqlite`, and merged read-only by the main Flight Recorder server.
- **Calibrated telemetry & `.db`-only fallback:** Antigravity SQLite telemetry supplies live context, calibrated compaction ceilings (`ctxLimit`), thinking vs. reply tokens, live `Running`/`Killed` status, and fallback coverage for chats that only have a conversation `.db` on disk.
- **Shared local index:** both the dashboard and chat tools query the same SQLite database.

</details>

---

## Troubleshooting

- **Flight Recorder doesn't appear in the sidebar or side panel:**
  1. Fully quit and restart Antigravity 2.x (Hub) after installing or updating.
  2. Confirm `plugin.json` sits directly at `.../plugins/flight-recorder/plugin.json`.
  3. Run `node -v` and verify **Node.js `>= 22.15.0`**.
  4. Check **Settings → MCP Servers** to confirm `flight-recorder_recorder` is running, or toggle **Flight Recorder** off/on in **Customizations → Installed**.
- **A recent chat is missing:** click **Rescan**, and check the time-range and **Host** filters aren't hiding it.
- **A chat is under the wrong project:** open the chat and use **Reassign**.
- **Remote host isn't updating automatically:** open **Automations** in Antigravity, confirm **Flight Recorder Remote Sync** is enabled, and click **Run Now** to inspect its log (**"Last run: Never run"** / **"No runs yet"** is normal for zero-LLM-token script automations — verify freshness via **Remotes** `Synced ... ago` in Flight Recorder or the automation's log files). `sync-remote.mjs` tests passwordless SSH login first (`BatchMode=yes`, never prompting for passwords) and skips/stops gracefully with an explanation if password auth or host-key trust is needed—make sure your SSH key is loaded in `ssh-agent` and `ssh -o BatchMode=yes <target> true` succeeds.
- **Remote projects show the folder basename instead of package name:** expected in zero-remote-install mode (avoids probing local disk for remote paths). Installing Flight Recorder on the remote host preserves manifest display names.
- **Models show `Unpriced`:** on **Google AI Plans** or **Business / Enterprise**, select your plan in **Pricing** to track exact token shares instead; on **Pay-as-you-go / API**, add per-1M USD rates in **Pricing**.

---

## Contributing & Local Development

<details>
<summary>Developer commands &amp; repository layout</summary>

If you're modifying Flight Recorder's TypeScript or React source:

```bash
npm install
npm run build                        # Type-checks & bundles dist/server/index.js + dist/server/sidecar.js + dist/ui/index.html
npm test                             # Unit, Windows path, security, remote snapshot, and zero-node_modules tests
npm run sync-remote -- --help        # Standalone SSH sync & native Automation installer CLI
npm run install-plugin               # Links this checkout into ~/.gemini/config/plugins/flight-recorder (junction on Windows)
npm run version:check                # Verifies plugin.json, package.json, package-lock.json, and dist/ version parity
npm run version:bump -- patch        # Bumps plugin.json + package.json + package-lock.json
npm run release -- minor --dry-run   # Previews bump, CHANGELOG.md entry, build, tests, validation, and git tag
```

Remember to commit the rebuilt `dist/` — users run the prebuilt bundles directly.

| Path | Purpose |
|---|---|
| `src/server/` | Backend server: transcript scanner/parser, hook ingestor, remote snapshot ingestion (`remoteSnapshots.ts`), SQLite, analytics, app service, tools |
| `src/ui/` | React dashboard (bundled into a single `dist/ui/index.html`) |
| `src/shared/` | Paths, host IDs (`hosts.ts`), pricing, redaction, time-range helpers shared by server and UI |
| `sidecars/dashboard/` | Dashboard panel manifest (`sidecar.json`) and launcher (`run.mjs`) |
| `scripts/sync-remote.mjs` | Standalone SSH sync & Antigravity native Automation installer CLI |
| `scripts/record-event.mjs` | Passive lifecycle-hook recorder (executed via `hooks.json`) |
| `skills/flight-recorder/` | Skill that teaches the agent when and how to use the tools |

</details>

## License

[MIT](./LICENSE) © Frederic Medery

## Disclaimer

Disclaimer: This is a personal project. The views, code, and opinions expressed here are my own and do not represent those of my current or past employers.
