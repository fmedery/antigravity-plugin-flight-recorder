# <img src="assets/logo.svg" width="32" height="32" align="absmiddle" alt="" /> Flight Recorder

**See which plugins, skills, MCP servers, tools, and models drive your tokens, quota burn, prompt-cache carry, and wait time in Google Antigravity — and pinpoint bottlenecks across projects and chats.**

Flight Recorder gives you an interactive dashboard and chat tools across **Antigravity 2.x (Hub)** and **Antigravity CLI (`agy`)** on **Windows, macOS, and Linux**. Choose **Google AI Plans** or **Business / Enterprise** to track exact transcript-derived token shares (`Window Share`, `Project Share`, `Context Share`) and **Fresh + Output** workload, or **Pay-as-you-go / API** for estimated USD — with everything indexed locally and zero setup required.

[What It Answers](#what-it-helps-you-answer) · [What You Can Do](#what-you-can-do) · [Asking in Chat](#asking-in-chat) · [Plans & Pricing](#plans--pricing) · [Install](#installation--setup) · [Updating](#updating--uninstalling) · [How It Works & Privacy](#how-it-works--privacy) · [Troubleshooting](#troubleshooting)

https://github.com/user-attachments/assets/bdc46ef5-2f12-4eb7-ab49-a9918fb2f1bb

*56-second silent walkthrough: Select your billing plan → Filter quota windows (5h / 30d) → Spot token-hungry plugins & errors → Inspect turn-by-turn waterfalls → Track context ceilings & compactions → Ask directly in chat.*

---

## What It Helps You Answer

- **"Why did a single chat burn my 5-hour quota or compact so fast?"** — Inspect turn-by-turn waterfalls separating active agent time from user wait/idle, parallel tool batches, subagent / **Swarm** workers, **Cache Miss** triggers, and calibrated per-chat context ceilings & true compactions.
- **"Which plugins, `SKILL.md` files, or MCP servers are bloating prompt cache?"** — Roll up tokens and cache carry to parent plugins and standalone skills, and flag **Unused load** skills, duplicate **`N× read`** `SKILL.md` loads, and failing CLI/MCP calls with one-click **Troubleshoot With Agent** prompts.
- **"Which project or model drove my recent usage or spend?"** — Slice every KPI, leaderboard, and **Token activity** bar ribbon across `5h`, `Today`, `7d`, `30d`, or `All time`, comparing **Window Share**, **Fresh + Output** workload, and **Est. Cost**.
- **"Do I need cloud infra or extra build steps to try it?"** — No: prebuilt bundles (`dist/`) and built-in SQLite run directly inside Antigravity, automatically backfilling your existing project history on first open.

---

## What You Can Do

Navigate with the breadcrumb (**All Projects / *project* / *chat***), switch rolling **Time range** windows (`5h`, `Today`, `7d`, `30d`, `All time` with period-over-period delta pills), and hover any **`?`** icon or color-coded **Prompt Cache Hit** (`≥80%` `●` / `60–79%` `▲` / `<60%` `◆`) and **Context Health `% <80%`** status pill for exact breakdowns.

| View | What you get |
|---|---|
| **All Projects** (`Overview` / `Projects`) | Unified **5-metric strip**, adaptive **Token activity** bar ribbon (`30m` / `Hourly` / `Daily` / `Weekly` / `Monthly` \| `Cumulative`), **Activity insights**, **Models used** split bar, **Top plugins & skills**, and workspace table (`Window Share` + `fresh+out` or `Est. Cost`) plus standalone **Outside of Projects** chats. |
| **Plugins & Skills Leaderboard** | **Parent-first** ranking rolling sub-skills, CLIs, and MCP tools up to top-level plugins (`All / Plugins / Skills`), flagging **Unused load**, **`N× read`** duplicate `SKILL.md` loads, and clickable red **`err`** drawers with recorded samples and **Troubleshoot With Agent**. |
| **Project View** | Per-workspace KPIs, **Model Mix**, grouped chats with live `Running` / `Killed` status, **Swarm** tags, and expandable subagent rows, plus **Usage** sub-tabs (**Plugins & Skills**, **Models**, **Tools**, **Files**). |
| **Chat View** (`Timeline` / `Tokens & Models` / `Plugins & Tools`) | Turn-by-turn **Timeline** waterfall separating active agent time (model + parallel-merged tools + subagents) from user wait/idle; **Tokens & Models** stacked step bars against calibrated context ceilings (`512k`/`256k`) & `80%` lines distinguishing true compactions (`-Xk`) from cache misses, `Think %` splits, and **orchestrator model-switch** detection. |

Top-right controls: **`Last scan`** (auto-refreshes every 30s while open), **Rescan** (re-indexes on demand), **Pricing** (or **`Plan: Google AI`** / **`Plan: Business / Enterprise`**), and **Updates** (manual GitHub release check).

<details>
<summary>📸 Annotated dashboard screenshots (Overview, Plugins, Project, Timeline, Context Ceilings)</summary>

**All Projects (Overview):** unified 5-metric strip, 30-day Token Activity bar ribbon, Activity insights, Models used, Top plugins & skills, and health-ring workspace card.

![Flight Recorder Overview dashboard with unified 5-metric strip, 30-day Token Activity bar ribbon, Activity insights and model split, Top plugins and skills pills, and health-ring workspace card](https://raw.githubusercontent.com/fmedery/antigravity-plugin-flight-recorder/main/docs/screenshots/all-projects.png)

**Plugins & Skills Leaderboard:** parent-first impact ranking, `Unused load` / `3× read` waste badges, and expanded `Superpowers` error drawer.

![Plugins and Skills leaderboard with unified metric strip, active Gemini 4 and Claude 5.5 model mix, waste badges, and expanded Superpowers error trace](https://raw.githubusercontent.com/fmedery/antigravity-plugin-flight-recorder/main/docs/screenshots/plugins-leaderboard.png)

**Project View:** workspace KPIs, active model mix, and grouped chats with `Swarm` badge and expandable subagent rows.

![Project view with annotated KPIs, active Gemini 4 model mix, and grouped chats with Swarm badge and expanded subagents](https://raw.githubusercontent.com/fmedery/antigravity-plugin-flight-recorder/main/docs/screenshots/project-view.png)

**Chat Timeline Waterfall:** turn-by-turn breakdown separating active model/tool/subagent bars (`2.5x parallel`) from idle wait, with inline Step Detail Inspector.

![Chat Timeline waterfall with annotated turn breakdown, parallel tool batches, and step inspector](https://raw.githubusercontent.com/fmedery/antigravity-plugin-flight-recorder/main/docs/screenshots/chat-timeline.png)

**Chat Tokens & Models:** per-step stacked bars against calibrated context ceiling and `80%` warning line, `-175.0k` compaction marker, `Think %`, and orchestrator model switch log.

![Chat Tokens and Models panel with annotated calibrated context ceiling, 80% warning line, compaction marker, thinking breakdown, and model switch log](https://raw.githubusercontent.com/fmedery/antigravity-plugin-flight-recorder/main/docs/screenshots/chat-tokens-models.png)

</details>

---

## Asking in Chat

You don't have to open the dashboard. Ask your agent directly — the bundled `flight-recorder` skill calls the right tool and cites exact step indices, token counts, and durations:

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

## Plans & Pricing

Click **Pricing** in the top-right to match Flight Recorder to how you use Antigravity (stored locally in SQLite; switch modes anytime without losing saved rates):

- **Individual / Google AI Plans** (`Free`, `Google AI Pro`, `Google AI Ultra` — 5-hour & weekly quotas) & **Business / Gemini Enterprise** (`Standard & Plus` pooled seat credits): turns the topbar button into **`Plan: Google AI`** or **`Plan: Business / Enterprise`**, hides dollar guesses and `Unpriced` noise across **both the dashboard and chat tools**, and replaces them with **exact transcript-derived Fresh + Output workload** and **Window / Project / Context Share %**.
- **Pay-as-you-go / API**: for consumption-based billing (API, Google Cloud / Gemini Enterprise Pay-as-you-go with `$0` seat fee, AI credit overages, or token-billed third-party partner models) using editable per-1M USD **Est. Cost** rates. Unlisted or internal model aliases stay **`Unpriced`** rather than being guessed.

<details>
<summary>📸 Billing plan & quota-mode screenshots</summary>

**Quota Plan mode (`Plan: Google AI`):** `5h` rolling quota window, `Fresh + Output` workload, and exact `Window Share` table with `Outside of Projects` separated below.

![Quota Plan mode dashboard showing Plan Google AI topbar button, 5h rolling quota window, unified Fresh + Output metric, and exact Window Share table](https://raw.githubusercontent.com/fmedery/antigravity-plugin-flight-recorder/main/docs/screenshots/quota-plan-mode.png)

**Billing Plan & Model Pricing modal:** 1-click selector for Pay-as-you-go, Google AI Plans, and Business / Enterprise, search + retired model filter, clickable official rate links, and editable per-1M USD table.

![Billing Plan and Model Pricing modal showing Pay-as-you-go, Google AI Plans, and Business / Enterprise selector, verified API rate sources, search and Show retired toggle, and editable rate table](https://raw.githubusercontent.com/fmedery/antigravity-plugin-flight-recorder/main/docs/screenshots/billing-pricing-modal.png)

</details>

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

Click **Pricing** (or any `Unpriced` badge) to inspect each rule's **Source** badge (`Gemini API`, `Anthropic API`, `Custom`, or `Custom (edited)` — built-in source badges link directly to the official rate docs), edit built-in rates, or add custom rules. If you re-add a deleted built-in model from the unpriced banner, its exact official rate and source badge are restored automatically.

</details>

---

## Installation & Setup

### Prerequisites

- **Antigravity 2.x (Hub)** or **Antigravity CLI (`agy`)**
- **Node.js `>= 22.15`** on your `PATH` (check with `node -v`) — required for the built-in `node:sqlite` module

> **Zero build steps required:** prebuilt, self-contained server and UI bundles (`dist/`) are committed to the repository — **no `npm install`, TypeScript build, or Python is needed.**

### Install (Git Clone — Recommended)

All Antigravity surfaces auto-discover plugins placed in your global plugins folder (`~/.gemini/config/plugins/flight-recorder` on macOS/Linux, `%USERPROFILE%\.gemini\config\plugins\flight-recorder` on Windows) — no `agy` CLI required.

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

<details>
<summary>Other install options (Download ZIP, Antigravity CLI <code>agy</code>, or Ask in Chat)</summary>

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

> **Note:** Antigravity's terminal sandbox blocks network access and writes outside your workspace, so this option only works if you approve running the command outside the sandbox. If sandboxed, use Git Clone or Download ZIP above.

Paste this prompt into any Antigravity conversation:

> Install `https://github.com/fmedery/antigravity-plugin-flight-recorder` into my global Antigravity plugins folder as `flight-recorder`.

</details>

### Verify & Open

1. **Check it's enabled:** open **Left Sidebar → Customizations** and confirm **Flight Recorder** is listed and toggled **On**.
2. **Restart Antigravity 2.x (Hub):** the plugin appears in the Customizations list right away, but its dashboard entry in the Left Sidebar and the chat `+` menu only shows up after you fully quit and reopen the app.
3. **Open the dashboard** any of these ways:
   - **Full-page (all projects):** click **Flight Recorder** in the **Left Sidebar**.
   - **Side pane (inside a chat):** click the **`+`** button in the chat's auxiliary pane (or **Overview → Plugins** / **⋮ → Extensions**) and select **Flight Recorder**.
   - **From chat:** ask *"Open Flight Recorder to inspect this project"*.
4. **Select your billing plan:** click **Pricing** in the top-right to choose **Google AI Plans**, **Business / Enterprise**, or **Pay-as-you-go**.

Existing chats are backfilled automatically on the first scan, so you see your project history immediately.

---

## Updating & Uninstalling

> **Your data is safe across upgrades, re-clones, and uninstalls:** Indexed history, custom model pricing rules, and project reassignments live outside both the plugin folder and `~/.gemini/` in an OS-standard per-user data directory (requiring zero administrator rights):
> - **macOS:** `~/Library/Application Support/flight-recorder`
> - **Linux:** `~/.local/share/flight-recorder` (or `$XDG_DATA_HOME/flight-recorder`)
> - **Windows:** `%LOCALAPPDATA%\flight-recorder`
>
> You can override this location anytime with `FLIGHT_RECORDER_DATA_DIR` (or `--data-dir`). On first launch with an empty OS data directory, Flight Recorder automatically performs a safe one-time migration from legacy `${PLUGIN_DATA}` or `~/.gemini/flight-recorder-data` directories. Unlike Antigravity's built-in `${PLUGIN_DATA}` (which is cleared on plugin uninstall), deleting/renaming/re-cloning the plugin folder or uninstalling and reinstalling the plugin never deletes your data.

You can check whether a newer version is available anytime by clicking **Updates** in the top-right of the Flight Recorder dashboard (manual check only; for Git installs, it also gives you a copyable `git -C ... pull` command for your exact folder). Because prebuilt `dist/` bundles are committed to the repository, **no `npm install` or build step is needed** after updating.

### Git Pull (Recommended)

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

<details>
<summary>Other update options (Download ZIP, Customizations / <code>agy</code> CLI, or Ask in Chat)</summary>

#### Option 2: Download ZIP (no Git or terminal needed)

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

#### Option 3: Antigravity Customizations, CLI (`agy`), or local dev install

- **Antigravity Customizations / Marketplace:** update directly from **Left Sidebar → Customizations → Installed**.
- **Antigravity CLI (`agy`):** re-run `agy plugin install https://github.com/fmedery/antigravity-plugin-flight-recorder`, then quit and reopen Antigravity.
- **Local checkout linked with `npm run install-plugin`:** run `git pull` in your repo checkout (plus `npm run build` if you are editing TypeScript/React source), then quit and reopen Antigravity.

#### Option 4: Ask Antigravity in Chat *(unsandboxed only)*

> **Note:** Requires approving network and `~/.gemini/config/plugins/` access outside the terminal sandbox. If sandboxed, use Git Pull or Download ZIP above.

Paste this prompt into any Antigravity conversation, then quit and reopen Antigravity:

> Update my `flight-recorder` plugin in my global Antigravity plugins folder to the latest version from `https://github.com/fmedery/antigravity-plugin-flight-recorder`.

</details>

### Uninstall

- **In Antigravity 2.x:** open **Left Sidebar → Customizations → Flight Recorder** to disable or uninstall it.
- **Optional — remove the local index & hook log:** delete your per-user Flight Recorder data directory (`~/Library/Application Support/flight-recorder` on macOS, `~/.local/share/flight-recorder` or `$XDG_DATA_HOME/flight-recorder` on Linux, `%LOCALAPPDATA%\flight-recorder` on Windows), or your `FLIGHT_RECORDER_DATA_DIR` path if customized.

---

## How It Works & Privacy

- **Zero background network, zero telemetry:** no analytics, crash reporting, or automatic requests. The only optional outbound request is checking GitHub's latest release (with a `plugin.json` fallback) when you manually click **Updates**.
- **Passive-only hooks:** uses only `SessionStart`, `PreInvocation`, `PostToolUse`, `PostInvocation`, and `Stop` — never `PreToolUse` — and fails open (`{}`) on any error, so it can never block your agent.
- **Redacted & owner-private storage:** API keys, Bearer tokens, JWTs, URL credentials, and ANSI/OSC escape sequences are scrubbed from previews before indexing. Data files use `0700`/`0600` owner-only permissions on macOS/Linux and private `%USERPROFILE%` ACLs on Windows.

See [SECURITY.md](./SECURITY.md) for the full audit table.

<details>
<summary>Architecture diagram & local data sources</summary>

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

</details>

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

## Contributing & Local Development

<details>
<summary>Developer commands & repository layout</summary>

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

</details>

## License

[MIT](./LICENSE) © Frederic Medery

## Disclaimer

Disclaimer: This is a personal project. The views, code, and opinions expressed here are my own and do not represent those of my current or past employers.
