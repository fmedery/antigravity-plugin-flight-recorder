# Changelog

All notable changes to **Flight Recorder** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html):

- **PATCH (`0.0.x`)**: Bug fixes, copy/tooltip refinements, and security hardening.
- **MINOR (`0.x.0`)**: Backwards-compatible dashboard features, metrics, analytics, and optional MCP tool fields.
- **MAJOR (`x.0.0`)**: Breaking MCP tool schema changes or incompatible hook/storage format changes.

## [Unreleased]

## [0.18.0] - 2026-12-31

### Added

- **lifecycle:** Track `active`, `archived`, and `deleted` status separately from live `runStatus` for both conversations (`conversations.lifecycle_status`) and projects (`ProjectSummary.lifecycleStatus` / `isPathMissing`), detecting archived chats from live `ConversationService` (`annotations.archived`) and offline `annotations/*.pbtxt` (also mirrored in `scripts/sync-remote.mjs`) and detecting deleted chats/projects fail-open while preserving all historical totals as read-only history.
- **ui & mcp:** Added quiet `Archived` and `Deleted` badges, a 3-way **`All | Active | Inactive`** filter bar across Home, All Projects, and Project Detail chat/project lists, disabled dead **Open chat** / missing-folder **Files** links with read-only history banners, and emitted `[Archived]` / `[Deleted]` tags (omitting broken `conversation://` links on deleted chats) in MCP tool output.

### Fixed

- **scanner:** Reconciled stale `run_status = 'running'` rows for deleted or summary-missing local conversations during scans (gated on authoritative `conversation_summaries.db` readability via `readConversationSummariesWithStatus()` so transient SQLite locks or corrupt DBs never clear active runs).

## [0.17.0] - 2026-12-31

### Added

- **triage:** Preserved full searchable error signatures in `errorTriage` and `buildErrorSearchQuery`, automatically adding `Google Antigravity` sandbox, pre-tool hook, and MCP server search context while stripping local home/temp paths and secrets (schema enrichment v6).
- **ui:** Added compact 2-line hover/focus explanation bubbles (`BadgeInfoTip` on `KpiPopover` with `popover="hint"`) explaining what each signal means and its time/token impact across **Conversation Timeline** (`Nx parallel`, `Cache Miss`, `Model Switch`, `Switch + Miss`, `Needs attention`, `Recovered`, expected non-zero exits, `Skill`, `MCP`, `Subagent`, `Swarm`, and `Direct` / `Cache Carry` metrics), **Token Breakdown Chart** (`Compacted -Xk`, `Cache Miss`, `Peak` ceiling), **Chat & Project headers** (`Live Hooks`, `Swarm Coordinator`, `Swarm Worker`, `Standalone`), and **Plugins & Skills** warning pills.

## [0.16.0] - 2026-12-30

### Added

- **remotes:** Added an **Open in Finder** (macOS) / **Open in Explorer** (Windows) / **Open Folder** (Linux) button next to **Snapshots directory** inside **Remote SSH Hosts → CLI Sync** (`RemoteHostsModal`), backed by a locked-down `POST /api/open-remotes-dir` endpoint (`appService.openRemotesDir` / `openDirectoryInOs`, no shell, strictly scoped to Flight Recorder's own `remotes/` folder with clipboard fallback if opening fails).

## [0.15.0] - 2026-12-30

### Changed

- **ui:** Separated and highlighted the **Add Remote Server** form into a dedicated high-contrast card (`.remotes-add-card`) inside **Remote SSH Hosts** (`RemoteHostsModal`), with crisp light/dark input fields above the **SSH Hosts** list.
- **remotes:** Renamed **Antigravity Automation** → **Schedule Remote Data Sync** with a **Required** badge and **Set Up Scheduled Sync** button to clarify that scheduling is required to pull remote host data, removed the manual `.sqlite` **Import Snapshot** form from the modal while keeping the collapsed **CLI Sync** section, and updated `README.md` and `skills/flight-recorder/SKILL.md`.

### Fixed

- **ui:** Added `height: auto` and `overflow-y: auto` to `.updates-modal-card` in `src/ui/styles.css` so the **Updates** modal sizes cleanly to its content instead of inheriting `.modal-card`'s fixed `720px` height.

## [0.14.2] - 2026-12-30

### Fixed

- **ui:** Preserved each server's assigned color and fill pattern in **Token activity** (`TokenActivityRibbon`) when filtering to a single server (`Local`, `san`, `element-os`, etc.) instead of resetting single-server bars to purple, and added a compact `[■ <server>]` swatch badge in the ribbon header when viewing a single server in a multi-host setup.
- **ui:** Replaced model-overlapping server colors with dedicated light/dark mineral `--host-*` theme tokens (`src/ui/hostColors.ts` and `src/ui/styles.css`) paired with subtle CSS textures for remote SSH hosts (`45°` / `-45°` diagonal hatches, micro-dots, horizontal strata, crosshatch, vertical pinstripes) while keeping `Local` solid, enforced by automated palette disjointness tests against `MODEL_PALETTE`.

## [0.14.1] - 2026-12-30

### Fixed

- **remotes:** Clarified in `RemoteHostsModal` (unsynced host rows, inline save confirmation notice, and Antigravity Automation copy), the save toast, and `README.md` that clicking **Save Host** does not run SSH immediately — the first sync runs on the next 5-minute Automation tick (or via **Automations → Run Now** / manual CLI sync) and loads within 30 seconds or on **Refresh** / **Rescan**.
- **ui:** Kept the 30-second auto-refresh active while the **Remotes** modal is open (pausing only during in-flight remote mutations), wired live `nowTickMs` relative timestamps into the modal, and added an in-modal **Refresh** button so newly synced remote hosts update without closing the modal.

## [0.14.0] - 2026-12-29

### Added

- **ui:** Added per-server stacked vertical bars, deterministic order-independent host colors (`src/ui/hostColors.ts`), inline color-coded hover/focus readouts, and an interactive server legend (hover to highlight, click to pin/unpin, muted `0` for zero-activity hosts) to the **Token activity** ribbon (`TokenActivityRibbon`) across interval and **Cumulative** modes when viewing **All Hosts** with remote hosts configured.
- **analytics:** Extended `ActivityBucket` (`byHost`), `ActivitySeries` (`hosts`), `TrackerDatabase.getStepTokenActivity`, and `buildActivitySeries` to aggregate per-host token and chat counts (including stepless DB-only fallback) when viewing **All Hosts**, while keeping single-host views unchanged.

## [0.13.2] - 2026-12-23

### Fixed

- **remotes:** Removing a saved SSH host in the UI (`RemoteHostsModal`) now only removes its auto-sync config (`deleteRemoteHostConfig`) and preserves synced snapshot files and historical chat/token data; history-only hosts display `Auto-sync off (history kept)` with no **Remove** button or stale status dot.
- **remotes:** Cleared `remote-sync-status.json` entries unconditionally when a host config is deleted, defaulted `syncStatus` to `null` when no status record or snapshot error exists, and updated `scripts/sync-remote.mjs --all` to exit `0` gracefully when no saved remote hosts are configured.
- **docs:** Noted in `README.md` that removing a host in **Remotes** stops auto-sync while preserving historical data.

## [0.13.1] - 2026-12-23

### Fixed

- **remotes:** Handled unreachable/offline SSH hosts gracefully in `scripts/sync-remote.mjs` (exits `0` instead of failing the automation when a host is down, classifying connection/timeout/DNS failures as `unreachable` while keeping auth/host-key errors as exit `1`).
- **ui:** Persisted per-host reachability status in `remote-sync-status.json` (`0600`) and surfaced green/red status dots on remote host badges, `HostFilterBar` pills, the **Remotes** topbar button, and `RemoteHostsModal` (`Unreachable` badge + last-checked message), plus a warning banner when viewing offline/errored hosts and automatic refresh detection on status file changes.

## [0.13.0] - 2026-12-23

### Added

- **remotes:** Unified local + remote Linux host monitoring with read-only `remotes/<host>.sqlite` ingestion, `HostFilterBar`, `SSH · <host>` badges, streamlined `RemoteHostsModal`, and `hostId` filtering across dashboard views and MCP tools.
- **sync:** Zero-remote-install SSH sync script (`scripts/sync-remote.mjs`) supporting `--mode raw|sqlite|auto`, `--save`, `--all`, and `--install-automation` to create a disabled zero-LLM-token Antigravity scheduled automation.
- **updates:** `UpdatesModal` with toggleable 24-hour automatic update checks (stored preference) and manual **Check Now**.

### Fixed

- **sync:** Resolved symlinked plugin entry paths via `fs.realpathSync` so `scripts/sync-remote.mjs` executes reliably when run via symlinked plugin directories, and added an upfront passwordless SSH preflight (`-o BatchMode=yes -o ConnectTimeout=15`, `stdin: "ignore"`) that never prompts for passwords and skips gracefully with clear setup instructions.

### Documentation

- Updated `README.md`, `SECURITY.md`, and `SKILL.md` to distinguish Remote Control / `agy` CLI remote machines from Connect over SSH, link official Antigravity docs, clarify passwordless `ssh-agent` prerequisites (not managed by the plugin), note that remote SSH sync is untested on Windows, and document that Automations displays "Last run: Never run" for zero-token script automations.

## [0.12.0] - 2026-12-20

### Added

- **triage:** Smart error triage engine (`src/shared/errorTriage.ts`) that interprets command exit codes (TypeScript, ESLint, npm, Python, Node, git, curl, signals, and test runners), treats expected non-zero results (`grep` no-match, `diff` differences, `test`/`which` probes, and agent-confirmed TDD failures) as non-errors, captures the agent's next-step reaction ("Agent's take"), and builds clean web-search queries only for real searchable error signatures.
- **ui:** One-click **"Ask agent in new chat"** / **"Troubleshoot in New Chat"** actions powered by local Antigravity `ConversationService/CreateConversation` (`POST /api/start-conversation`) with automatic project/environment inheritance and immediate conversation opening, plus graceful fallback to sending or copying.
- **ui:** Structured Timeline error detail drawer (`Tried`, `Failed`, `Why`, `Agent`, `Next` with clickable retry step links, collapsible full output) and high-visibility error styling with `Needs attention` vs. `Recovered` row badges, turn step summaries, and `Needs attention` / `All errors` filter pills.

### Fixed

- **parser:** Prevented false-positive errors on successful tool outputs (such as `read_file` or `grep` results containing `isError: true` or `Command exited with code 1`) by inspecting only the leading status line or top-level JSON `isError` field, and raised stored error previews from 180 to 500 characters (`ENRICHMENT_SCHEMA_VERSION` bumped to `"4"` for automatic one-time re-indexing).

## [0.11.0] - 2026-12-15

### Documentation

- embed demo video and streamline README for new users
- update README

## [0.10.1] - 2026-12-10

### Security

- **ci:** pin GitHub Actions to commit SHAs and isolate release publish
- **paths:** block Windows UNC, device, and remote file:// paths

## [0.10.0] - 2026-12-10

### Added

- **storage:** unify MCP, sidecar, and hook spooler on OS per-user data dir
- **storage:** add atomic WAL-preserving legacy data migration
- **storage:** resolve OS-standard per-user data dir by plugin name

### Fixed

- **storage:** checkpoint staged SQLite after indexed_files path rewrite

### Changed

- docs,test: update storage docs, gitignore, and tests for OS per-user data dir

### Maintenance

- **build:** rebuild server and UI bundles for OS per-user data dir

## [0.9.3] - 2026-12-04

### Added

- **ui:** Unified `KpiPopover` mouseover popovers across all KPI labels, period delta pills, units (`avg peak`, `(+N sub)`), sub-labels, and Overview `Activity insights` rows, with neutral gray pill cues on informational hover targets.
- **ui:** Green/yellow/red `KpiToolErrorPill` status pill with color-scale legend on the Project Detail `Chats` card (`No tool errors` / Watch / High).
- **ui:** Adaptive interval toggle label (`30m` / `Hourly` / `Daily` / `Weekly` / `Monthly`) and tooltips in `TokenActivityRibbon` matching the active bucket granularity.
- **ui:** Built-in vs. External and Global vs. Project origin/scope indicators for plugins and skills across Overview, Plugins & Skills leaderboard, and MCP tools.

### Changed

- **ui:** Default the dashboard's initial time range to `7d` so period-over-period trend delta pills display immediately on open (`All time` remains one click away).

### Documentation

- Updated `README.md` for adaptive `TokenActivityRibbon` granularity labels.
- Added a personal-project disclaimer section to `README.md`.
- Removed internal planning specs under `docs/superpowers/` from the published repository bundle.

## [0.9.2] - 2026-12-02

### Added

- integrate unified 5-metric strip, Overview default tab, and side-pane CSS
- add HomeOverview glance panel with billing plan parity
- add TokenActivityRibbon component with Daily/Cumulative toggle
- add real time-bucketed activity series telemetry

### Fixed

- preserve db_only activity tokens, wire focusModel, and stabilize overview state

### Documentation

- document glance-first home overview and rebuild dist bundles

## [0.9.1] - 2026-12-01

### Added

- **mcp:** make MCP chat tools and flight-recorder skill honor active billing plan
- **ui:** align plan selector copy and KPI help with Google AI Plans and Business / Gemini Enterprise
- **pricing:** streamline billing plans to PAYG, Google AI Plans, and Business / Enterprise with legacy migration

### Fixed

- **mcp:** guard empty quota windows from N/A (legacy) and align structuredContent plugin/child order

### Documentation

- **readme:** document 3 billing modes and rebuild dist bundles
- remove Antigravity IDE references from documentation

## [0.9.0] - 2026-12-01

### Added

- **telemetry:** Read-only local Antigravity SQLite & protobuf telemetry enrichment (`conversation_summaries.db` and `conversations/<id>.db` via Node's built-in `node:sqlite`, zero external dependencies) with clean `.db`-only fallback for conversations without transcripts.
- **analytics:** Calibrated per-chat context ceilings (using reported `ctxLimit`, CLI `AGY_CLI_AUTO_COMPACT_OVERRIDE`, `512k` for Gemini 4, or `256k` fallback), `% <80%` Context Health, sustained true compaction detection (`-Xk`) vs. prefix/cache evictions, consistent live `Peak` context across all views, and full-pipeline `thinkingTokens` vs. `responseTokens` (`Think %`) tracking while keeping billed cost/cache/Fresh+Output calculations pure.
- **ui:** Calibrated ceiling & `80%` dashed lines with headroom and `-Xk` compaction markers in **Tokens & Models**, conditional `Think %` column in **Model Breakdown**, quiet `Running` / `Killed` status pills, and a separate **Outside of Projects** section on All Projects (excluding virtual `Conversations` / `Unassigned` buckets from `Projects` count).
- **mcp:** Report calibrated context ceilings, headroom, true compactions (`-Xk`), thinking token breakdowns & citations, and live run status across `get_chat_analysis`, `explain_bottlenecks`, and `get_project_summary`.

### Documentation

- Updated `README.md` for calibrated ceilings, thinking share, `Outside of Projects`, and read-only SQLite telemetry, and refreshed 4 annotated screenshots in `docs/screenshots/`.

## [0.8.4] - 2026-11-29

### Fixed

- label standalone conversations as Conversations and link sibling project chats

## [0.8.3] - 2026-11-28

### Fixed

- remove unsupported plugin.json keys and fix React popover props

## [0.8.2] - 2026-11-28

### Fixed

- **ui:** Keep the **Token & Cache Breakdown by Planner Step** chart readable on long sessions (such as 5h / 200+ step chats) by switching to fixed CSS-pixel vertical height with a pinned Y-axis, pinned collision-free `200k cliff` / `256k compaction` labels, a **Fit all / Zoom** toggle (with auto-centered scrolling and double-click zoom), continuous pointer scrubbing, previous/next steppers, **Inspect** timeline jump, quota-plan cost hiding, compact `10px`/`9.5px` chart typography, and collision guards that prevent adjacent `Miss` tags and step labels from overlapping.

### Documentation

- Updated `README.md` and refreshed v0.8.1 screenshots.

## [0.8.1] - 2026-11-28

### Fixed

- **ui:** Hide misleading per-token USD estimates and `Unpriced` alerts when a flat-rate quota billing plan (`Free`, `AI Pro`, `Ultra 5x`, `Ultra 20x`) is selected, replacing them with exact transcript-derived **Fresh + Output** workload (with prior-window period deltas) and exact **Window Share** / **Project Share** / **Context Share** percentages across dashboard, project, chat, model, plugin, and tool views, and collapsing the per-1M USD rate table by default in the Billing Plan modal while keeping saved rates intact for **Pay-as-you-go / AI Credits**.

## [0.8.0] - 2026-11-28

### Added

- **ui:** 1-click local **Billing Plan** selector in the Pricing modal (`Pay-as-you-go / AI Credits`, `Individual Free ($0/mo)`, `Google AI Pro ($19.99/mo)`, `Google AI Ultra 5x ($99.99/mo)`, `Google AI Ultra 20x ($199.99/mo)`, saved locally in `tracker.sqlite`), switching the Cost KPI to **API-Equiv Value** with `30d` plan multipliers and `5h` quota window context for subscription plans.
- **ui:** **`5h`** rolling time-range preset (`Last 5 hours` / `vs prior 5h`) across the dashboard, project view, and MCP tools to match Antigravity Pro/Ultra's 5-hour quota refresh window.

## [0.7.0] - 2026-11-28

### Added

- **pricing:** Bundled verified official Google Gemini API (Gemini 4 Carbon/Neon/Hydrogen/Argon, Gemini 3.x, Gemini 2.5/2.0) and Anthropic Claude API (Claude 5.5/5/4.5–4.8/4) standard-tier rates (verified `2026-11-28`) with automatic non-destructive SQLite sync on upgrade (preserving user edits and deletions), smart catalog pre-fill when re-adding deleted built-in models, and clickable official documentation source badges in the Pricing modal.

## [0.6.2] - 2026-11-28

### Fixed

- **ui:** Keep the Pricing settings modal at a fixed height with an internal scrollable rules table, sticky column headers, capped unpriced-models banner, search + `Show retired` toolbar, wider pattern/label/rate inputs, and auto-scroll/auto-focus on newly added rows.

## [0.6.1] - 2026-11-28

### Fixed

- **ui:** Refresh the pricing modal's **Unpriced models detected** banner immediately against live draft rules, prevent duplicate rule additions on repeated clicks (re-enabling matching disabled rules instead of duplicating), and remove the redundant header `Close` button.

## [0.6.0] - 2026-11-28

### Added

- Sync Antigravity left-sidebar chat titles (`annotations.title` and `state.summary`) via loopback-only `ConversationService/ListConversations` while preserving `First prompt:` fallback and subtitle context.
- Direct **Open chat** jump controls (inline SVG icon button on chat rows and header button in Chat Detail wired to `window.sidecar.ui.toggleConversation`).
- Clickable `conversation://` markdown links in `get_project_summary` and `get_chat_analysis` MCP outputs.

### Fixed

- Harmonized semantic UI surfaces, primary button contrast, and dark scrollbars.

### Documentation

- Clarified account-type wording across `README.md`, `CHANGELOG.md`, and skill documentation.
- Documented loopback-only sidebar title synchronization and in-memory CSRF handling in `SECURITY.md`.

## [0.5.0] - 2026-11-27

### Added

- Full dashboard support across **all Antigravity account types** (personal, corporate, and pay-as-you-go) in the Left Sidebar, chat Side Panel, and chat links.
- Automatic Antigravity host theme matching on first paint across dark, light, and system modes (Catppuccin, Nord, Dracula, Tokyo Night, Onyx, Solarized, Gruvbox Material, One Dark Pro / One Light, Monokai, Vesper, and custom theme seeds).

### Changed

- Streamlined the single-file dashboard UI bundle (~45% smaller) and simplified the chat tool surface to 6 focused analytics tools sharing one local WAL-mode SQLite index.
- Reordered `README.md` with an above-the-fold overview screenshot and sandbox-friendly, non-CLI install and update guides (Git clone/pull and ZIP download first).
- Updated `SECURITY.md` to document the loopback-only, token-authenticated local dashboard server and read-only Antigravity theme preference lookup.

### Documentation

- Updated `README.md` and annotated screenshots for KPI status pills, Swarm tracking, and 30-second auto-refresh.

## [0.4.2] - 2026-11-26

### Added

- **pricing:** disclose built-in static API rate sources and start custom rules at 0

### Fixed

- **windows:** resolve git worktree commondir cross-platform and upgrade CI actions to v7

### Documentation

- clarify local-first behavior and remove unpublished Marketplace commands

## [0.4.1] - 2026-11-26

### Changed

- Completed Antigravity Marketplace manifest metadata (`$schema`, `license`, `keywords`, structured `author`, and 144-char card description).
- Moved passive hook spooler to `scripts/record-event.mjs` to match Marketplace bundle script conventions (`0755`).
- Added `license`/`compatibility` metadata and non-UI CLI `app_*` guardrail to `skills/flight-recorder/SKILL.md`.
- Bounded `open_flight_recorder` initial `pluginSkillMetrics` payload to stay safely under Antigravity's 1 MiB trajectory result cap.
- Updated `README.md` to lead with Antigravity Marketplace install/update instructions and absolute screenshot URLs for pre-install card rendering.
- Removed internal planning specs under `docs/superpowers/` from the published repository bundle.

## [0.4.0] - 2026-11-26

### Added

- Hardened single-source-of-truth versioning (`scripts/version-utils.mjs`, `npm run version:check`, `npm run release`), `CHANGELOG.md`, and GitHub Actions CI + tag-release workflows.
- Marketplace-aware and GitHub Releases-aware manual update check.

## [0.3.0] - 2026-11-25

### Added

- Manual **Updates** check button and header version badge (`app_check_update`).
- **Context Health** KPI (`200k` cliff / `256k` compaction tracking) and period-over-period delta pills (`Today`, `7d`, `30d`).
- Time-range filter bar, compact cost cells, Recent Chats tab, interactive error guidance drawers, and inline panel captions/tooltips.
- `npm run version:bump` helper script.

### Documentation

- Rewrote `README.md` with architecture diagram, annotated dashboard screenshots, and cross-platform update/uninstall guides.

## [0.2.0] - 2026-11-23

### Added

- Zero-install prebuilt `dist/server/index.js` and `dist/ui/index.html` bundles (no `npm install` or Python required).
- Cross-platform Windows, macOS, and Linux support (RFC 8089 `file://` URIs, Windows backslash paths, `.exe`/`.cmd` plugin CLI discovery).
- Passive Node.js lifecycle hook spooler (`hooks/record-event.mjs`).
- Parent-first plugin & skill efficiency attribution and KPI help tooltips.

### Security

- Added secret redaction (`src/shared/redact.ts`), ANSI/OSC control-character stripping, POSIX `0700`/`0600` data permissions, ReDoS-safe pricing glob matching, bounded hook ingestion, `SECURITY.md`, and `MIT` `LICENSE`.

[Unreleased]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.18.0...HEAD
[0.18.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.17.0...v0.18.0
[0.17.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.16.0...v0.17.0
[0.16.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.15.0...v0.16.0
[0.15.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.14.2...v0.15.0
[0.14.2]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.14.1...v0.14.2
[0.14.1]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.14.0...v0.14.1
[0.14.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.13.2...v0.14.0
[0.13.2]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.13.1...v0.13.2
[0.13.1]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.13.0...v0.13.1
[0.13.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.10.1...v0.11.0
[0.10.1]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.10.0...v0.10.1
[0.10.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.9.3...v0.10.0
[0.9.3]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.9.2...v0.9.3
[0.9.2]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.9.1...v0.9.2
[0.9.1]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.8.4...v0.9.0
[0.8.4]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.8.3...v0.8.4
[0.8.3]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.8.2...v0.8.3
[0.8.2]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.8.1...v0.8.2
[0.8.1]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.6.2...v0.7.0
[0.6.2]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.6.1...v0.6.2
[0.6.1]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.4.2...v0.5.0
[0.4.2]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.4.1...v0.4.2
[0.4.1]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/commits/69efe49
[0.2.0]: https://github.com/fmedery/antigravity-plugin-flight-recorder/commits/0ef1c88
