# Flight Recorder (`flight-recorder`)

**See which plugins, skills, MCP servers, tools, and models drive your tokens, prompt-cache carry, active agent time, and quota burn or estimated USD in Google Antigravity — and pinpoint concrete bottlenecks across projects and chats.**

Flight Recorder is a **local-first Antigravity plugin with an interactive dashboard and chat tools** — all transcript parsing and SQLite indexing stay on your machine, with zero background network calls or telemetry. Choose **Pay-as-you-go / API** for estimated API-equivalent USD, or switch to **Google AI Plans** (Individual Free, Google AI Pro, Google AI Ultra) or **Business / Enterprise** (Business plan via Google Cloud / Gemini Enterprise Standard & Plus) to hide dollar guesses across both the dashboard and chat tools and measure **exact transcript-derived token shares** (`Window Share`, `Project Share`, `Context Share`) and **Fresh + Output** workload across **Antigravity 2.x (Hub)** and **Antigravity CLI (`agy`)** on **Windows, macOS, and Linux**.

[Install](#installation--setup) · [Dashboard](#using-the-dashboard) · [Quota vs PAYG](#2-quota-plans-vs-pay-as-you-go) · [Asking in Chat](#asking-in-chat) · [Pricing](#pricing--rate-sources) · [How It Works](#how-it-works) · [Privacy](#privacy--security) · [Troubleshooting](#troubleshooting) · [Updating](#updating--uninstalling)

![Flight Recorder Overview dashboard with unified 5-metric strip, 30-day Token Activity bar ribbon, Activity insights and model split, Top plugins and skills pills, and health-ring workspace card](https://raw.githubusercontent.com/fmedery/antigravity-plugin-flight-recorder/main/docs/screenshots/all-projects.png)

### What Flight Recorder Answers

- **Which project or plugin burned my last 5-hour quota window or spend?** Open the glance-first **Overview** tab and its **Token activity** bar ribbon (`30m` / `Hourly` / `Daily` / `Weekly` / `Monthly` | `Cumulative`) across rolling `5h` / `Today` / `7d` / `30d` windows, or compare **Window Share**, **Fresh + Output** workload, and **Est. Cost** rolled up to each parent plugin and standalone skill.
- **Why did tokens or latency spike in a chat?** Inspect turn-by-turn waterfalls separating model reasoning, thinking vs. reply tokens, parallel tool batches, subagent / **Swarm** workers, user idle pauses, **Cache Miss** causes, and calibrated per-chat context ceilings & true compactions.
- **Which loaded skills or failing tools are wasting context?** Spot **Unused load** skills, duplicate **`N× read`** `SKILL.md` loads, and failing CLI/MCP calls with one-click **Troubleshoot With Agent** prompts.

---

## Installation & Setup

### Prerequisites

- **Antigravity 2.x (Hub)** or **Antigravity CLI (`agy`)**
- **Node.js `>= 22.15`** on your `PATH` (check with `node -v`) — required for the built-in `node:sqlite` module

> **Zero build steps required:** prebuilt, self-contained server and UI bundles (`dist/`) are committed to the repository — **no `npm install`, TypeScript build, or Python is needed.**

### Install

All Antigravity surfaces auto-discover plugins placed in your global plugins folder (`~/.gemini/config/plugins/flight-recorder` on macOS/Linux, `%USERPROFILE%\.gemini\config\plugins\flight-recorder` on Windows) — no `agy` CLI required.

#### Option 1: Git Clone (Recommended — easy 1-command updates)

**macOS / Linux (Terminal):**
```bash
git clone https://github.com/fmedery/antigravity-plugin-flight-recorder ~/.gemini/config/plugins/flight-recorder
```

**Windows (PowerShell):**
```powershell
git clone https://github.com/fmedery/antigravity-plugin-flight-recorder "$HOME\.gemini\config\plugins\flight-recorder"
```

**Windows (Command Prompt / `cmd.exe`):**
```cmd
git clone https://github.com/fmedery/antigravity-plugin-flight-recorder "%USERPROFILE%\.gemini\config\plugins\flight-recorder"
```

#### Option 2: Download ZIP (no Git or terminal needed)

1. On GitHub, click **Code → Download ZIP** and extract the archive.
2. Rename the extracted folder to `flight-recorder` and move it into your plugins directory so `plugin.json` sits directly at:
   - **Windows:** `%USERPROFILE%\.gemini\config\plugins\flight-recorder\plugin.json`
   - **macOS / Linux:** `~/.gemini/config/plugins/flight-recorder/plugin.json`
   > **Important:** `plugin.json` must be directly inside `flight-recorder/` — not nested one level deeper (e.g. `flight-recorder/antigravity-plugin-flight-recorder-main/plugin.json`).

#### Option 3: Antigravity CLI (`agy`) *(optional)*

If you already use the `agy` CLI:

```bash
agy plugin install https://github.com/fmedery/antigravity-plugin-flight-recorder
```

#### Option 4: Ask Antigravity in Chat *(unsandboxed only)*

> **Note:** Antigravity's terminal sandbox blocks network access and writes outside your workspace, so this option only works if you approve running the command outside the sandbox. If sandboxed, use Option 1 or 2 above.

Paste this prompt into any Antigravity conversation:

> Install `https://github.com/fmedery/antigravity-plugin-flight-recorder` into my global Antigravity plugins folder as `flight-recorder`.

### Verify & Open

1. **Check it's enabled:** open **Left Sidebar → Customizations** and confirm **Flight Recorder** is listed and toggled **On**.
2. **Restart Antigravity 2.x (Hub):** the plugin appears in the Customizations list right away, but its dashboard entry in the Left Sidebar and the chat `+` menu only shows up after you fully quit and reopen the app.
3. **Open the dashboard** any of these ways:
   - **Full-page (all projects):** click **Flight Recorder** in the **Left Sidebar**.
   - **Side pane (inside a chat):** click the **`+`** button in the chat's auxiliary pane (or **Overview → Plugins** / **⋮ → Extensions**) and select **Flight Recorder**.
   - **From chat:** ask *"Open Flight Recorder to inspect this project"*.

Existing chats are backfilled automatically on the first scan, so you see your project history immediately.

---

## Using the Dashboard

Navigate with the breadcrumb at the top (**All Projects / *project* / *chat***). Two global controls are always available:

- **Time range** — `5h` (matching Pro/Ultra's 5-hour quota refresh window), `Today`, `7d`, `30d`, or `All time`; every view, KPI, and leaderboard is filtered to the selected window, and `5h` / `Today` / `7d` / `30d` display period-over-period delta pills (`vs prior 5h`, `vs yesterday`, `vs prior 7d`, `vs prior 30d`).
- **Top-right bar** — **`Last scan`** shows when the index last refreshed (auto-refreshes every 30s while visible); **Rescan** re-indexes transcripts and hook events on demand; **Pricing** (or **`Plan: Google AI`** / **`Plan: Business / Enterprise`** when a quota or license plan is active) opens Billing Plan & Model Pricing settings; **Updates** checks GitHub for a newer release on demand (never automatically in the background).

Every top metric has a **`?`** tip explaining what the metric means and why it matters, and **Prompt Cache Hit** (`≥80%` `●` green Healthy, `60–79%` `▲` yellow Watch, `<60%` `◆` red Low) and **Context Health `% <80%`** (`≥85%` `●` green Healthy, `60–84%` `▲` yellow Watch, `<60%` `◆` red High risk — measured against each chat's calibrated context ceiling) render color-coded status pills — hover or click any pill or **`?`** icon to see the exact breakdown and **Color scale** legend. Panel controls (**Tokens / Steps / Model Time**, **Spend & Time / Context Tokens / Active Time**, **Context Impact / Wall Time**, **Files**, and the step token chart) also display an inline one-liner explaining the active view plus hover tooltips on every button.

### 1. All Projects (home)

Opens with a unified **5-metric strip** — **Total Tokens** (with color-coded cache-hit status pill), **Fresh + Output** (or **Est. Cost** on Pay-as-you-go), **Active Time**, **Context Health** (avg peak context, color-coded `% <80%` status pill against calibrated ceilings, `≥80%` / `≥95%` sessions, and true compactions), and **Chats** (with tracked workspace, subagent, and **Swarm** counts) — plus a container-responsive layout that compresses cleanly inside Antigravity's narrow chat side pane.

| Tab | What you get |
|---|---|
| **Overview** *(default)* | Glance-first home view: a full-width **Token activity** bar ribbon (`30m` / `Hourly` / `Daily` / `Weekly` / `Monthly` \| `Cumulative` toggle, adaptive time buckets for `5h` / `Today` / `7d` / `30d` / `All time`, and live hover/focus readouts), an open 2-column split with **Activity insights** (context ceiling health, peak bucket, clickable longest chat, Fresh + Output / cache savings, and orchestration), **Models used** (single-line split bar + top-5 legend), and **Top plugins & skills** pills, plus a bottom card switching between **Projects**, **Recent chats**, and **Outside** (when standalone/unassigned chats exist) with circular context-health rings. |
| **Projects** | Full filterable and sortable table of every tracked workspace with tokens, active time, and **Est. Cost** (PAYG) or **Window Share** % + `fresh+out` workload (Quota plans) — plus a separate **Outside of Projects** section for standalone `Conversations` and `Unassigned` chats when present. Click a row to drill in. |
| **Plugins & Models** | The global **parent-first plugin & skill leaderboard** (with expandable child breakdown and error drawers) and full **Model Mix** across all projects. |
| **Recent Chats** | Latest chats across all projects (with quiet `Running` / `Killed` status pills when active or stopped) — click one to open its timeline, or click the jump icon to open it in Antigravity. |

### 2. Quota Plans vs. Pay-as-you-go

Individual subscriptions (**Individual Free**, **Google AI Pro**, **Google AI Ultra**) and organization licenses (**Business plan via Google Cloud** with **Gemini Enterprise Standard & Plus** pooled seat credits) do not bill per-token API USD directly, and internal provider quota weights or org seat-credit pools are not exposed to local plugins. When you select **`Google AI Plans`** or **`Business / Enterprise`** in **Pricing** (turning the topbar button into **`Plan: Google AI`** or **`Plan: Business / Enterprise`**), Flight Recorder hides dollar estimates and `Unpriced` warnings across **both the dashboard and MCP chat tools**, replacing them with **100% exact metrics computed directly from local transcripts**:

- **Fresh + Output KPI & Delta:** tracks exact uncached new input + generated output tokens (excluding lightweight prompt cache reads) alongside `vs prior 5h` / `vs yesterday` / `vs prior 7d` deltas.
- **Exact Token Shares (`Window Share`, `Project Share`, `Context Share`):** replaces per-row `$` amounts in Projects, Chats, Plugins/Skills drilldowns, Tools, and chat tool answers with exact percentages (`row tokens ÷ scope total tokens`, with full numerator ÷ denominator breakdown on hover) and sorts rankings by **Fresh + Output**, **Context Tokens**, or **Active Time**.
- **Consumption-based billing & switching anytime:** use **Pay-as-you-go / API** if you are billed by token consumption (API, Google Cloud / Gemini Enterprise Pay-as-you-go with `$0` seat fee, AI credit overages, or opt-in token-billed third-party partner models). Your local per-model USD rates stay saved in SQLite when switching between modes, and any prior `Free`, `AI Pro`, `Ultra 5x`, or `Ultra 20x` selection automatically migrates to **Google AI Plans**.

![Quota Plan mode dashboard showing Plan Google AI topbar button, 5h rolling quota window, unified Fresh + Output metric, and exact Window Share table](https://raw.githubusercontent.com/fmedery/antigravity-plugin-flight-recorder/main/docs/screenshots/quota-plan-mode.png)

### 3. Plugins & Skills leaderboard

Available globally on the **Plugins & Models** tab as well as per-project and per-chat — this is where most optimization starts:

- **Parent-first:** rows are top-level plugins or standalone skills (e.g. `Superpowers`, `Cloudflare`, `Chrome DevTools`), so you see what drives your quota burn, spend, and active time *before* drilling into sub-skills, MCP tools, or CLIs. Click a row to expand its children (including **Share** `%` in Quota mode or **Spend** in PAYG mode).
- **Filter & sort:** `All / Plugins / Skills` (with hover tooltips distinguishing parent-level plugins from standalone skills), sorted by **Spend & Time** / **Context Tokens** (PAYG) or **Context Tokens** / **Active Time** (Quota plans), with a live one-liner explaining the active ranking.
- **Waste & error badges:**
  - **Unused load** — a tool-backed `SKILL.md` sat in context, but the chat never called its CLI or MCP tools.
  - **N× read** — the same `SKILL.md` was read multiple times.
  - Red **err** badges — click to open an inline error drawer with recorded samples, what it means, remediation steps, and **Troubleshoot With Agent** (or copy prompt outside Antigravity).

![Plugins and Skills leaderboard with unified metric strip, active Gemini 4 and Claude 5.5 model mix, waste badges, and expanded Superpowers error trace](https://raw.githubusercontent.com/fmedery/antigravity-plugin-flight-recorder/main/docs/screenshots/plugins-leaderboard.png)

### 4. Project view

KPIs: **Chats** (incl. subagents and **Swarms**), **Total Tokens** (with color-coded cache-hit status pill), **Active Time**, **Context Health** (with color-coded `% <80%` status pill), **Est. Cost** (or **Fresh + Output** on quota plans).

| Tab | What you get |
|---|---|
| **Overview** | Model mix, recent chats (with inline model pills, expandable subagent / **Swarm** worker rows, and **Est. Cost** or **Project Share** `%`), and the project's top plugins & skills. |
| **Usage** | Sub-tabs for **Plugins & Skills**, **Models** (toggle **Tokens**, **Steps**, or **Model Time** share, plus **Est. Cost** or **Fresh + Output**, with auto-detected **Retired / Unavailable** tags), **Tools** (sort by **Context Impact** or **Wall Time**, with **Est. Cost** or **Context Share**), and **Files** (`r` read · `e` edit · `c` create touches and `Context Carry`, click to open). |
| **Chats** | Every chat, **Swarm** coordinator/worker run, and subagent in the project with inline model pills and **Est. Cost** or **Project Share**. |

![Project view with annotated KPIs, active Gemini 4 model mix, and grouped chats with Swarm badge and expanded subagents](https://raw.githubusercontent.com/fmedery/antigravity-plugin-flight-recorder/main/docs/screenshots/project-view.png)

### 5. Chat view

KPIs: **Active Time**, **Turns & Wait**, **Tokens & Cache** (with color-coded cache-hit status pill, calibrated peak context, and thinking token share when reported), **Est. Cost** (or **Fresh + Output** on quota plans), plus quiet **`Running`** / **`Killed`** status badges when a chat is live or was terminated. Use **Reassign** to move a chat to a different project if it was attributed to the wrong workspace, or **Open chat** to jump back into that Antigravity thread. For **Swarm** sessions, **Swarm Coordinator** / **Swarm Worker** badges, expandable worker chips with inline model pills, and a **Combined Swarm** vs. **Coordinator only** KPI toggle let you inspect team totals or coordinator overhead alone.

| Tab | What you get |
|---|---|
| **Timeline** | Turn-by-turn waterfall separating **active agent time** (model + parallel-merged tools + subagents) from **user wait / idle**, with cache-miss, parallel-batch (`2.5x parallel`), and subagent markers. |
| **Tokens & Models** | Per-step context bars against each chat's **calibrated ceiling** (e.g. `512k` / `256k` or reported `ctxLimit`) and **`80%`** warning line, remaining headroom, true compaction markers (**`-Xk`**) vs. **Miss** tags, thinking vs. reply token breakdown, a **Combined / Orchestrator only / Subagents only** (or **Workers only**) scope toggle, and per-model breakdown (**Tokens**, **Steps**, or **Model Time** share, plus **`Think %`** when thinking tokens are reported) with **orchestrator model-switch** detection. |
| **Plugins & Tools** | The chat's plugin & skill leaderboard and per-tool metrics. |

#### Timeline

Inspect each user turn, parallel tool batch, cache miss, subagent run, and step-level token attribution.

![Chat Timeline waterfall with annotated turn breakdown, parallel tool batches, and step inspector](https://raw.githubusercontent.com/fmedery/antigravity-plugin-flight-recorder/main/docs/screenshots/chat-timeline.png)

#### Tokens & Models

Track live context and prompt-cache carry step by step against each chat's calibrated context ceiling and `80%` warning line, distinguish true compactions (`-Xk`) from cache misses, inspect thinking vs. reply output tokens (`Think %`), scope models across **Combined**, **Orchestrator only**, or **Subagents / Workers only**, and spot orchestrator model switches.

![Chat Tokens and Models panel with annotated calibrated context ceiling, 80% warning line, compaction marker, thinking breakdown, and model switch log](https://raw.githubusercontent.com/fmedery/antigravity-plugin-flight-recorder/main/docs/screenshots/chat-tokens-models.png)

---

## Asking in Chat

You don't have to open the dashboard. Ask your agent directly — the bundled `flight-recorder` skill calls the right tool and cites exact step indices, token counts, and durations.

| Ask something like… | Tool used |
|---|---|
| *"Which projects are tracked and what are my most token-hungry plugins?"* | `list_projects` |
| *"Which plugins and skills drove spend and active time in this project?"* | `get_project_summary` |
| *"Break down this chat turn by turn. When did the model switch?"* | `get_chat_analysis` |
| *"Which plugin caused most of my spend? How can we optimize our skills?"* | `get_skill_optimization` |
| *"Why did this chat use so many tokens?"* / *"Why was this slow?"* | `explain_bottlenecks` |
| *"Open Flight Recorder on this chat."* | `open_flight_recorder` |

`explain_bottlenecks` returns ranked root causes, including **compounded cache carry**, **calibrated compaction ceilings** (`≥80%` / `≥95%` fill and true **`-Xk`** compactions), **thinking-heavy output steps**, **unused or high-overhead skills**, **duplicate `SKILL.md` reads**, **tool retry thrash**, **subagent delegation candidates**, **prompt cache misses** (TTL expiry, model switches, prefix/cache evictions, true compaction), and the slowest model/tool steps.

---

## Pricing & Rate Sources

Costs are **local API-equivalent USD estimates** calculated per 1M **uncached input / cached read / output** tokens — they are **never fetched live** and do **not** represent official Antigravity subscription, enterprise license, quota, or AI-credit billing.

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

- **1-click local Billing Plan selector:** In the **Pricing** modal, pick your Antigravity billing mode:
  - **Pay-as-you-go / API** — Consumption-based billing (API, Google Cloud / Gemini Enterprise Pay-as-you-go, AI credit overages, or token-billed third-party models) using local per-1M USD **Est. Cost** rates.
  - **Individual / Google AI Plans** — Individual Free, Google AI Pro, and Google AI Ultra (5-hour & weekly quotas).
  - **Business / Gemini Enterprise** — Business plan via Google Cloud (Gemini Enterprise Standard & Plus with pooled seat credits).
  On **Google AI Plans** and **Business / Enterprise**, USD estimates and `Unpriced` alerts are hidden across both the dashboard and chat tools and replaced by exact transcript-derived token metrics (**Fresh + Output** workload and **Window Share** / **Project Share** / **Context Share** percentages). All settings are stored locally in `tracker.sqlite` inside your per-user Flight Recorder data directory, and prior `Free` / `AI Pro` / `Ultra 5x` / `Ultra 20x` selections migrate seamlessly to **Google AI Plans**.
- **No guessed prices:** Any unlisted or internal model alias without a published API price stays **`Unpriced`** rather than being guessed.
- **Clickable source attribution:** Click **Pricing** (or any `Unpriced` badge) to inspect each rule's **Source** (`Gemini API`, `Anthropic API`, `Custom`, or `Custom (edited)` — built-in source badges link directly to the official rate docs), edit built-in rates, or add custom rules. If you re-add a deleted built-in model from the unpriced banner, its exact official rate and source badge are restored automatically. All overrides are stored locally in `tracker.sqlite` inside your per-user Flight Recorder data directory.

![Billing Plan and Model Pricing modal showing Pay-as-you-go, Google AI Plans, and Business / Enterprise selector, verified API rate sources, search and Show retired toggle, and editable rate table](https://raw.githubusercontent.com/fmedery/antigravity-plugin-flight-recorder/main/docs/screenshots/billing-pricing-modal.png)

---

## How It Works

Every Antigravity chat leaves a transcript and local SQLite telemetry on disk. Flight Recorder reads those transcripts, enriches them read-only from Antigravity's local SQLite databases (`conversation_summaries.db` and `conversations/<id>.db`) and lightweight lifecycle-hook events, and indexes everything into its own local SQLite database. It then attributes every step's tokens, cache reads, thinking vs. reply output, and wall-clock time to the **parent plugin or top-level skill** that caused it — including downstream model reasoning and subagent runs.

```mermaid
flowchart LR
    T["Chat transcripts<br/>~/.gemini/antigravity*/brain/"] --> S["Flight Recorder<br/>local server (Node)"]
    A["Antigravity SQLite DBs (read-only)<br/>conversation_summaries.db + conversations/*.db"] --> S
    H["Passive hooks<br/>(SessionStart, PostToolUse, Stop...)"] --> S
    S --> DB[("Local SQLite index")]
    DB --> UI["Interactive dashboard"]
    DB --> C["Chat tools<br/>(ask the agent)"]
```

- **Sources:** transcripts from `~/.gemini/antigravity/brain` and `~/.gemini/antigravity-cli/brain` (plus any transcript paths reported by hooks), enriched read-only via Node's built-in `node:sqlite` from `conversation_summaries.db` and `conversations/<id>.db` (zero external binaries, zero VS Code dependencies).
- **Calibrated telemetry & `.db`-only fallback:** local Antigravity SQLite telemetry supplies authoritative per-step live context, calibrated compaction ceilings (`ctxLimit`), thinking vs. reply tokens, live `Running`/`Killed` status, and clean fallback coverage for chats that only have a conversation `.db` on disk.
- **History included:** existing chats are backfilled on the first scan, so you see past projects immediately.
- **Shared local index:** both the dashboard and chat tools query the same local SQLite database.

---

## Privacy & Security

- **Zero background network, zero telemetry:** no analytics, crash reporting, or automatic requests. The only optional outbound request is checking GitHub's latest release (with a `plugin.json` fallback) when you manually click **Updates**.
- **Passive-only hooks:** uses only `SessionStart`, `PreInvocation`, `PostToolUse`, `PostInvocation`, and `Stop` — never `PreToolUse` — and fails open (`{}`) on any error, so it can never block your agent.
- **Redacted & owner-private storage:** API keys, Bearer tokens, JWTs, URL credentials, and ANSI/OSC escape sequences are scrubbed from previews before indexing. Data files use `0700`/`0600` owner-only permissions on macOS/Linux and private `%USERPROFILE%` ACLs on Windows.

See [SECURITY.md](./SECURITY.md) for the full audit table.

---

## Troubleshooting

- **Flight Recorder doesn't appear in the sidebar or side panel:**
  1. If it's already listed under **Customizations**, fully quit and restart Antigravity 2.x (Hub). The dashboard entry only shows up after a restart.
  2. Confirm `plugin.json` is directly at `.../plugins/flight-recorder/plugin.json` (not nested from a ZIP extract).
  3. Run `node -v` and verify **Node.js `>= 22.15.0`**.
  4. Check **Settings → MCP Servers** to confirm `flight-recorder_recorder` is running, or toggle **Flight Recorder** off/on in **Customizations → Installed**.
- **A recent chat is missing:** click **Rescan**, and check the time-range filter isn't hiding it.
- **A chat is under the wrong project:** open the chat and use **Reassign**.
- **Models show `Unpriced`:** if you are on **Google AI Plans** (Free, AI Pro, AI Ultra) or **Business / Enterprise** (Gemini Enterprise Standard & Plus), select your plan in **Pricing** to hide USD estimates and track exact token shares instead; if you are on **Pay-as-you-go / API**, click **Pricing** (or the unpriced badge) to add per-1M USD rates for those model families.

---

## Updating & Uninstalling

> **Your data is safe across upgrades, re-clones, and uninstalls:** Indexed history, custom model pricing rules, and project reassignments live outside both the plugin folder and `~/.gemini/` in an OS-standard per-user data directory (requiring zero administrator rights):
> - **macOS:** `~/Library/Application Support/flight-recorder`
> - **Linux:** `~/.local/share/flight-recorder` (or `$XDG_DATA_HOME/flight-recorder`)
> - **Windows:** `%LOCALAPPDATA%\flight-recorder`
>
> You can override this location anytime with `FLIGHT_RECORDER_DATA_DIR` (or `--data-dir`). On first launch with an empty OS data directory, Flight Recorder automatically performs a safe one-time migration from legacy `${PLUGIN_DATA}` or `~/.gemini/flight-recorder-data` directories. Unlike Antigravity's built-in `${PLUGIN_DATA}` (which is cleared on plugin uninstall), deleting/renaming/re-cloning the plugin folder or uninstalling and reinstalling the plugin never deletes your data.

You can check whether a newer version is available anytime by clicking **Updates** in the top-right of the Flight Recorder dashboard (manual check only; for Git installs, it also gives you a copyable `git -C ... pull` command for your exact folder). Because prebuilt `dist/` bundles are committed to the repository, **no `npm install` or build step is needed** after updating.

### Option 1: Git Pull (Recommended)

If you installed via Git clone:

1. **Pull the latest changes:**
   - **macOS / Linux (Terminal):**
     ```bash
     git -C ~/.gemini/config/plugins/flight-recorder pull --ff-only
     ```
   - **Windows (PowerShell):**
     ```powershell
     git -C "$HOME\.gemini\config\plugins\flight-recorder" pull --ff-only
     ```
   - **Windows (Command Prompt / `cmd.exe`):**
     ```cmd
     git -C "%USERPROFILE%\.gemini\config\plugins\flight-recorder" pull --ff-only
     ```

   <details>
   <summary>If <code>git pull</code> fails due to local changes or line-ending conflicts</summary>

   If a previous update or local edit left modified files in the deployed plugin folder, reset it cleanly to `origin/main` (your SQLite index and pricing settings are stored elsewhere and won't be touched):

   - **macOS / Linux:**
     ```bash
     git -C ~/.gemini/config/plugins/flight-recorder fetch origin && git -C ~/.gemini/config/plugins/flight-recorder reset --hard origin/main
     ```
   - **Windows (PowerShell):**
     ```powershell
     git -C "$HOME\.gemini\config\plugins\flight-recorder" fetch origin; git -C "$HOME\.gemini\config\plugins\flight-recorder" reset --hard origin/main
     ```

   </details>

2. **Restart Antigravity:** fully **quit and reopen Antigravity** so it loads the updated dashboard, server, hooks, and skill.
3. **Verify:** open the dashboard and click **Updates** to confirm you are on the latest version (and optionally **Rescan**).

### Option 2: Download ZIP (no Git or terminal needed)

If you originally installed via ZIP (clicking **Updates** shows ZIP instructions because there is no `.git` folder):

- **Replace with a new ZIP:** download the latest ZIP from GitHub (**Code → Download ZIP**), replace your `flight-recorder` plugins folder so `plugin.json` sits directly at `.../plugins/flight-recorder/plugin.json`, and quit & reopen Antigravity.
- **Or switch to Git once** (so future updates are one command — your indexed data and pricing remain intact):
  - **macOS / Linux:**
    ```bash
    rm -rf ~/.gemini/config/plugins/flight-recorder && git clone https://github.com/fmedery/antigravity-plugin-flight-recorder ~/.gemini/config/plugins/flight-recorder
    ```
  - **Windows (PowerShell):**
    ```powershell
    Remove-Item -Recurse -Force "$HOME\.gemini\config\plugins\flight-recorder"; git clone https://github.com/fmedery/antigravity-plugin-flight-recorder "$HOME\.gemini\config\plugins\flight-recorder"
    ```

### Option 3: Antigravity Customizations, CLI (`agy`), or local dev install

- **Antigravity Customizations / Marketplace:** update directly from **Left Sidebar → Customizations → Installed**.
- **Antigravity CLI (`agy`):** re-run `agy plugin install https://github.com/fmedery/antigravity-plugin-flight-recorder`, then quit and reopen Antigravity.
- **Local checkout linked with `npm run install-plugin`:** run `git pull` in your repo checkout (plus `npm run build` if you are editing TypeScript/React source), then quit and reopen Antigravity.

### Option 4: Ask Antigravity in Chat *(unsandboxed only)*

> **Note:** Requires approving network and `~/.gemini/config/plugins/` access outside the terminal sandbox. If sandboxed, use Option 1 or 2 above.

Paste this prompt into any Antigravity conversation, then quit and reopen Antigravity:

> Update my `flight-recorder` plugin in my global Antigravity plugins folder to the latest version from `https://github.com/fmedery/antigravity-plugin-flight-recorder`.

### Uninstall

- **In Antigravity 2.x:** open **Left Sidebar → Customizations → Flight Recorder** to disable or uninstall it.
- **Optional — remove the local index & hook log:** delete your per-user Flight Recorder data directory (`~/Library/Application Support/flight-recorder` on macOS, `~/.local/share/flight-recorder` or `$XDG_DATA_HOME/flight-recorder` on Linux, `%LOCALAPPDATA%\flight-recorder` on Windows), or your `FLIGHT_RECORDER_DATA_DIR` path if customized.

---

## Contributing & Local Development

If you're modifying Flight Recorder's TypeScript or React source:

```bash
npm install
npm run build          # Type-checks & bundles dist/server/index.js + dist/server/sidecar.js + dist/ui/index.html
npm test               # Unit, Windows path, security, and zero-node_modules tests
npm run install-plugin         # Links this checkout into ~/.gemini/config/plugins/flight-recorder (junction on Windows)
npm run version:check          # Verifies plugin.json, package.json, package-lock.json, and dist/ version parity
npm run version:bump -- patch  # Bumps plugin.json + package.json + package-lock.json (patch | minor | major | X.Y.Z[-pre.N])
npm run release -- minor --dry-run  # Previews bump, CHANGELOG.md entry, build, tests, validation, and git tag
```

Remember to commit the rebuilt `dist/` — users run the prebuilt bundles directly.

| Path | Purpose |
|---|---|
| `src/server/` | Backend server: transcript scanner/parser, hook ingestor, SQLite, analytics, app service, tools |
| `src/ui/` | React dashboard (bundled into a single `dist/ui/index.html`) |
| `src/shared/` | Paths, pricing, redaction, time-range helpers shared by server and UI |
| `sidecars/dashboard/` | Dashboard panel manifest (`sidecar.json`) and launcher (`run.mjs`) |
| `scripts/record-event.mjs` | Passive lifecycle-hook recorder (executed via `hooks.json`) |
| `skills/flight-recorder/` | Skill that teaches the agent when and how to use the tools |

## License

[MIT](./LICENSE) © Frederic Medery

## Disclaimer

Disclaimer: This is a personal project. The views, code, and opinions expressed here are my own and do not represent those of my current or past employers.
