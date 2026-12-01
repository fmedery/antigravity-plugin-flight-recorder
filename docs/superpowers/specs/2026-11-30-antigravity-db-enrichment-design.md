# Design: Antigravity SQLite Telemetry Enrichment & Accurate Context Intelligence

**Date:** 2026-11-30
**Status:** Approved
**Repository:** `antigravity-plugin-tracker` (Flight Recorder)

---

## 1. Intent & Why

Flight Recorder helps Google Antigravity users understand which plugins, skills, MCP servers, tools, and models drive tokens, prompt-cache carry, active agent time, and quota burn or estimated USD — and diagnose concrete bottlenecks across projects and chats.

Today, Flight Recorder relies exclusively on `brain/<id>/.system_generated/logs/transcript.jsonl`, lifecycle hooks (`events.jsonl`), and the optional local `ListConversations` RPC (which only works when `ANTIGRAVITY_LS_ADDRESS` and `ANTIGRAVITY_CSRF_TOKEN` are present). As a result, four accuracy gaps affect real Antigravity sessions:

1. **Hardcoded ceilings (`200k` / `256k`):** Across real local sessions, Antigravity actually runs four distinct ceilings (`128k`, `256k`, `512k`, `840k`), with `512k` accounting for the majority of Gemini 4 steps. Hardcoding `200k` / `256k` falsely flags healthy 260k Gemini 4 chats as "past compaction."
2. **Inflated compaction counts:** Non-compaction cache misses (tool/prefix changes or backend cache evictions without a sustained context drop) are currently grouped into `"Context compaction or prefix reset"` and counted as compaction resets.
3. **Opaque output tokens:** `transcript.jsonl` only logs combined `output_tokens` and `thinking` character counts, hiding how much of expensive output spend is reasoning (`thinkingTokens`) vs. final output (`responseTokens`).
4. **Offline metadata & live state gaps:** Without LS RPC env vars, titles, workspaces (`workspace_uris`), subagent parent/role links, and live running status are harder to resolve accurately.

Antigravity already writes all of these authoritative fields locally into `~/.gemini/{antigravity,antigravity-ide,antigravity-cli}/conversation_summaries.db` and `conversations/<id>.db` (`gen_metadata`). Because Flight Recorder already runs on Node `>= 22.15` with built-in `node:sqlite`, it can read these local SQLite databases directly in-process with zero external binaries, zero network calls, and zero VS Code dependencies.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Enrich Flight Recorder's existing `transcript.jsonl` pipeline with authoritative local telemetry from Antigravity's native `conversation_summaries.db` and `conversations/<id>.db` (`gen_metadata`).
- Support clean `.db`-only fallback indexing for native Antigravity chats (`~/.gemini/antigravity*`) that have `conversations/<id>.db` without a `transcript.jsonl`.
- Calibrate context ceilings and Context Health per chat (`gen_metadata` `ctxLimit` > `AGY_CLI_AUTO_COMPACT_OVERRIDE` > `512k` for Gemini 4 > `256k` default) using `% <80% ceiling` health scoring.
- Separate **True Compactions** (sustained context drops `>10k` without `>=85%` rebound in 2 steps, recording exact tokens reclaimed) from **Prefix / Cache Eviction** misses.
- Track `liveContextTokens` for ceiling/headroom/compaction accuracy while keeping billed `inputTokens + cacheReadTokens` for cost, `Fresh + Output`, and cache-hit %.
- Expose exact `thinkingTokens` vs. `responseTokens` across Chat KPIs, step chart tooltips, `ModelBreakdown`, and MCP diagnostics.
- Use `conversation_summaries.db` for offline titles, worktree-normalized `workspace_uris`, subagent parents + decoded protobuf roles, and quiet live `Running` / `Killed` status indicators.
- Maintain a **clean, uncluttered interface** where every update replaces misleading/stale info or integrates cleanly into existing surfaces rather than piling on extra cards, noisy badges, or visual clutter.

### Non-Goals (Explicitly Excluded)
- **Zero VS Code / VS Code Antigravity extension features:** No `vscdb` reading, no VS Code status bar item, no VSIX packaging, no VS Code webview/IDE workarounds. Flight Recorder remains strictly a native Google Antigravity plugin.
- **No `agy` CLI toolkit:** No `statusLine` injection into `settings.json`, no `!agyt` terminal report, no `--watch` terminal monitor, no `quota_cache.json` stdin capture.
- **No storage hygiene / ghost-chat deletion:** No disk-size auditing or Recycle Bin/Trash file deletion features.
- **No fragile `steps` protobuf scraping:** Do not attempt to reconstruct approximate tool calls or files touched from `.db`-only `steps` blobs.
- **No new standalone context-allocation widgets:** Keep the existing dashboard layout and information hierarchy intact.

### Anti-Goals (Failure Modes to Avoid)
- **UI bloat or conflicting numbers:** Never show two unexplained context totals side-by-side, never add `"Idle"` pills to finished chats, and never render `N/A` / `0%` thinking badges when thinking telemetry is absent.
- **Blocking Antigravity writes:** Never open Antigravity's SQLite files read-write or hold long locks; every read must be read-only, short-timeout, and fail-open.
- **Breaking existing attribution:** Plugin/skill/MCP/Swarm attribution, Quota vs. PAYG billing, and timing waterfalls must remain untouched and exact.

---

## 3. Approaches Considered

### Approach A (Selected): `node:sqlite` Enrichment + Clean `.db`-Only Fallback
- Keep `transcript.jsonl` + hooks as the authoritative source for tools, plugins, skills, Swarm orchestration, and step timing.
- Add a focused, zero-dependency `src/server/antigravityDb.ts` module using `node:sqlite` (`DatabaseSync(..., { readOnly: true })`) and a ~80-line protobuf wire decoder for:
  - `conversation_summaries.db` (columns + `raw_summary` Tag `17 -> 8 -> 2` subagent role)
  - `conversations/<id>.db` (`gen_metadata` table: `nonCached`, `cached`, `output`, `thinking`, `response`, `liveCtx`, `ctxLimit`, `model`, plus lightweight `trajectory_metadata_blob` fallback for `.db`-only chats).
- **Trade-offs:** Preserves 100% of Flight Recorder's existing strengths (skill/plugin attribution, timelines, Swarm) while eliminating all four telemetry accuracy gaps; tiny surface area; zero external binaries; cross-platform via Node 22.15+.

### Approach B (Rejected): Enrichment Only (No `.db`-Only Fallback)
- Ignore `conversations/<id>.db` whenever `transcript.jsonl` is absent.
- **Why rejected:** Native Antigravity IDE or in-flight/early sessions that write `conversations/<id>.db` before or without `transcript.jsonl` would stay invisible, even though `gen_metadata` + `conversation_summaries.db` already give clean token/context telemetry for minimal extra code.

### Approach C (Rejected): Replace `transcript.jsonl` with Full SQLite `steps` Protobuf Decoding
- Drop `transcript.jsonl` parsing and decode every tool call, file read, and skill load from `conversations/<id>.db`'s `steps` blobs.
- **Why rejected:** `steps` protobuf schemas are undocumented and churn across Antigravity releases; replacing `transcript.jsonl` would break or degrade Flight Recorder's core differentiator (deep plugin/skill/MCP/Swarm diagnostics).

---

## 4. Detailed Design

### 4.1 Native Antigravity SQLite Reader (`src/server/antigravityDb.ts`)

**Discovery roots:**
Derive the Antigravity root directories directly from `brainRoots` (each `<root>/brain` maps to parent `<root>`, covering `~/.gemini/antigravity`, `~/.gemini/antigravity-ide`, and `~/.gemini/antigravity-cli` — never VS Code paths):
- `<root>/conversation_summaries.db`
- `<root>/conversations/<conversationId>.db` (and companion `-wal` file for change detection)

**Safe read-only access (builder-enforced invariants):**
- Open with `new DatabaseSync(dbPath, { readOnly: true, timeout: 250 })` (or `PRAGMA busy_timeout = 250`), close immediately in a `finally` block.
- Never write to Antigravity's DBs or create `-wal`/`-shm` files if the DB does not exist.
- Introspect columns via `PRAGMA table_info(conversation_summaries)` once per scan so missing optional columns (`status`, `not_fully_idle`, `killed`, `raw_summary`, `project_id`, `agent_name`, `parent_conversation_id`) on older or newer Antigravity builds degrade cleanly without SQL errors.
- Wrap all reads in non-fatal `try/catch`; if a DB is missing, locked, or corrupted, fall back cleanly to `transcript.jsonl` + hooks.

**Protobuf wire decoding (zero-dependency):**
1. **`conversation_summaries.db` -> `raw_summary` blob:**
   - Extract subagent role string from `Tag 17 (invocation metadata) -> Tag 8 (subagent spec) -> Tag 2 (role string)` when `parent_conversation_id` is non-empty.
   - Parse `workspace_uris` (JSON array of `file://` URIs or raw paths) through existing `unwrapFileUri` + `resolveWorktreeMainRoot`.
   - Extract live run status:
     - `isRunning = (status === "CASCADE_RUN_STATUS_RUNNING" || Number(not_fully_idle) === 1)`
     - `isKilled = Number(killed) === 1`
2. **`conversations/<id>.db` -> `gen_metadata` table (`SELECT idx, data FROM gen_metadata ORDER BY idx ASC`):**
   - Decode `Tag 1` message:
     - Model: `Tag 19` (canonical API slug, e.g. `"gemini-4-neon"`) and `Tag 21` (display label, e.g. `"Gemini 4 Neon (High)"`).
       - *Builder-resolved rule (our call):* On transcript-backed chats, `transcript.jsonl`'s exact model slug remains authoritative (`gen_metadata` only fills `"unknown"` steps). For `.db`-only chats or `"unknown"` fallback, prefer `normalizeModelSelectionLabel(Tag 21)` (which yields `"gemini-4-neon-high"`, preserving effort tier and matching `pricing.ts` glob patterns like `gemini-4-neon*`), falling back to `Tag 19` when `Tag 21` is absent or fails to normalize.
     - Usage (`Tag 4` message): `Tag 2` (`nonCached`), `Tag 5` (`cached`), `Tag 3` (`output`), `Tag 9` (`thinkingTokens`), `Tag 10` (`responseTokens`)
     - Live context (`Tag 1 -> Tag 9 -> Tag 10` message): `Tag 1` (`liveContextTokens`), `Tag 4` (`contextLimit`)
     - Model duration (`Tag 1 -> Tag 12` protobuf `Duration` message): `seconds * 1000 + Math.round(nanos / 1e6)` (`Tag 1` = seconds, `Tag 2` = nanos), used as real `modelDurationMs` on `.db`-only chats (falling back to `0` if absent).
   - **Alignment with `transcript.jsonl` `PLANNER_RESPONSE` steps:**
     - Primary match by sequential index `i` (`gen_metadata` ordered by `idx ASC` aligns 1-to-1 with `PLANNER_RESPONSE` rows in `transcript.jsonl`).
     - Sanity-verify alignment on each matched step: accept the enrichment when `gen_metadata` `(nonCached + cached)` and `output` match the transcript step within a small tolerance (exact match observed in practice, or `idx` offset scan within ±2 if a transient step was skipped) so misaligned steps never corrupt transcript data.
     - If `transcript.jsonl` has newer trailing steps not yet checkpointed from WAL (or vice versa), enrich the matched prefix and gracefully fall back to heuristic ceiling / `null` thinking tokens on unmatched trailing steps.
3. **`conversations/<id>.db` -> `trajectory_metadata_blob` (fallback for `.db`-only chats when `conversation_summaries.db` has no row yet):**
   - Workspace URI: `Tag 1 -> Tag 1` (fallback `Tag 7`), passed through `unwrapFileUri` + `resolveWorktreeMainRoot`.
   - Start timestamp: `Tag 2 -> Tag 1` (protobuf Timestamp `seconds * 1000`).

### 4.2 Metadata Priority & `.db`-Only Fallback (`src/server/scanner.ts`)

**Project attribution priority:**
1. `manual` — user project reassignment override (`project_overrides`)
2. `parent` — inherited from parent conversation (for subagents / Swarm workers)
3. `hook` — `workspacePaths` / `cwd` from lifecycle hooks (worktree-normalized)
4. `summary_db` *(new `ProjectSource` value)* — `workspace_uris` from `conversation_summaries.db` (worktree-normalized)
5. `sidebar` — `ListConversations` RPC `metadata.projectId` sibling lookup
6. `inferred` — heuristic from file/command paths in transcript
7. `standalone` / `unassigned`

**Title & subagent resolution:**
- Custom sidebar title (`isCustomTitle === true`) > `conversation_summaries.db` `title` (or decoded `raw_summary` role for subagents when `title` is empty) > sidebar summary title > Swarm title / first user prompt.
- Subagent parent linking merges `transcript.jsonl` `invoke_subagent` / Swarm roster links with `conversation_summaries.db` `parent_conversation_id`, `agent_name`, and decoded `raw_summary` role.

**`.db`-only fallback chats:**
- When a `conversations/<id>.db` exists under a configured Antigravity root (`~/.gemini/antigravity*`) with **no** matching `transcript.jsonl`, discover and index it from `conversation_summaries.db` + `gen_metadata` (falling back to `trajectory_metadata_blob` for workspace/start timestamp if `conversation_summaries.db` has no row yet).
- *Builder-resolved rules (our call):*
  - **Skip empty `.db`-only files:** If a `.db`-only file has zero `gen_metadata` rows, skip indexing it (matching how 0-byte transcripts are skipped, so abandoned empty DBs never inflate `chatCount`).
  - **Timestamps, durations & turns:** Derive `startedAtMs` from `trajectory_metadata_blob` `Tag 2 -> Tag 1` (fallback `.db` `birthtimeMs` / `mtimeMs`), `endedAtMs` from `conversation_summaries.db` `last_modified_time` (fallback `.db`/`.db-wal` `mtimeMs`), `modelDurationMs` per step from `gen_metadata` `Tag 1 -> Tag 12` (`0` if absent, so `activeMs` equals sum of real model durations without fabricating tool/idle time), and synthesize `turns = []` (`turnCount = 0`) so `.db`-only chats never invent fake user prompts while still populating `plannerSteps` (`Tokens & Models` tab).
- Store `telemetrySource: "transcript" | "db_only"` on the conversation record.
- On `.db`-only chats, `toolCalls = []`, `skillToolMetrics = []`, `pluginSkillMetrics = []`, `filesTouched = []`.
- **Incremental scan & backfill:**
  - Track companion `.db` + `.db-wal` `(size, mtimeMs)` alongside `transcript.jsonl` so live sessions re-enrich as new `gen_metadata` rows arrive.
  - Refresh lightweight `runStatus` (`running` / `killed` / `idle`) from `conversation_summaries.db` on each scan without forcing full transcript re-parsing when only status changed.
  - Store an `enrichment_version` marker in `tracker.sqlite` (`meta` / `settings` table); bumping it triggers a single automatic re-index pass on upgrade so existing historical chats immediately populate calibrated ceilings, live context, true compactions, and thinking tokens.

### 4.3 Dual Context Tracking, Calibrated Ceilings & Compaction Detection (`src/server/analytics.ts`, `src/server/skillEfficiency.ts`)

**Ceiling resolution (per step, rolled up to chat's effective `contextLimitTokens`):**
1. `step.contextLimitTokens` from `gen_metadata` (`Tag 1 -> Tag 9 -> Tag 10 -> Tag 4`) when `> 0`
2. For `surface === "cli"` when `gen_metadata` lacks a ceiling: `AGY_CLI_AUTO_COMPACT_OVERRIDE` env var (supporting raw integer, `K`/`M` shorthand, or `%` of `1,048,576`)
3. Model heuristic fallback: `512_000` for Gemini 4 models (`/gemini[- ]?4/i`), `256_000` otherwise.

**Dual context tracking (purpose-matched) & Peak consistency:**
- `totalContextTokens = inputTokens + cacheReadTokens` — **unchanged** for billing/cost, Quota-plan `Fresh + Output`, prompt cache-hit %, and cumulative token totals.
- `liveContextTokens` — populated from `gen_metadata` `liveCtx` (`null` when unavailable).
- `effectiveContextTokens = liveContextTokens ?? totalContextTokens` — used for:
  - Per-step fill ratio (`effectiveContextTokens / stepContextLimitTokens`)
  - Remaining headroom (`max(0, latestStepLimit - latestEffectiveContext)`)
  - Context Health bands (`<80%` healthy, `>=80%` warning, `>=95%` critical / compaction zone)
  - Compaction drop detection.
- *Builder-resolved rules (our call):*
  - **Single consistent `Peak` across every surface:** All displayed `Peak` context metrics (`TokenSummary.peakContextTokens` in `ChatDetail` KPI & MCP tools, `TokenBreakdownChart` header, `ContextHealthSummary.avgPeakContextTokens`, and `PeriodComparison.avgPeakContextDeltaPct`) use `effectivePeak = peak_live_context_tokens > 0 ? peak_live_context_tokens : peak_context_tokens` (preferring Antigravity's live window peak when `.db` telemetry is available, falling back to billed peak when `.db` data is absent). This prevents `ChatDetail`'s KPI card and `TokenBreakdownChart` directly beneath it from ever displaying conflicting `Peak` numbers, while keeping `inputTokens`, `cacheReadTokens`, `outputTokens`, `cacheHitRatio`, and `estimatedCostUsd` 100% pure billed tokens.
  - **Multi-model chat ceiling rollup:** Persist both `conversations.context_limit_tokens` (set to the **latest step's** resolved ceiling, matching live headroom and current chart ceiling line) AND `conversations.peak_fill_ratio` (`max_i(effectiveContext[i] / stepLimit[i])`). `ContextHealthSummary` (`under80PctCount`, `warning80PctChats`, `critical95PctChats`, `avgPeakFillRatio`) classifies each chat by its persisted worst-step `peak_fill_ratio` — so a chat that hit 90% on a `256k` model before switching to a `512k` model is still accurately counted as crossing 80%, without scanning `planner_steps` at query time.

**True Compactions vs. Prefix/Backend Cache Misses:**
- Across a chat's sequential planner steps, compute sustained compactions on `effectiveContextTokens`:
  - A step `i` is a **True Compaction** (`isCompaction = true`, `compactedTokens = prev - curr`) iff:
    1. `prev > 0` and `curr < prev - 10_000`, AND
    2. Neither `step[i + 1]` nor `step[i + 2]` rebounds to `>= prev * 0.85` (filtering out transient 1–2 step planner V-dips).
- Cache-miss classification (`cacheMissCause`) when `prevContext > 1000 && step.cacheReadTokens < prevContext * 0.8`:
  1. `"Idle gap expired prompt cache TTL"` (turn advanced and gap `>= 4m`)
  2. `"Model changed (<prev> -> <curr>)"` (model changed)
  3. `"Context compaction (-<Xk>)"` **only when `step.isCompaction === true`**
  4. `"Prefix change or cache eviction"` (all other non-drop cache misses).
- Update `compactionEventCount` and `skillEfficiency.ts`'s skill-compaction reset check to trigger **only** on `step.isCompaction === true`.
- Update `ContextHealthSummary`:
  - Replace hardcoded `200k` / `256k` semantics with calibrated ratio metrics:
    - `under80PctCount` / `under80PctRatio` (% of measured chats staying `<80%` of their calibrated ceiling)
    - `warning80PctChats` (chats reaching `>=80%` of ceiling)
    - `critical95PctChats` (chats reaching `>=95%` of ceiling)
    - `compactionEventCount` (true sustained compactions only)
    - `avgPeakContextTokens`, `maxPeakContextTokens`, `avgPeakFillRatio`.
  - Update `explain_bottlenecks` `compaction_cliff` diagnostics to trigger at `>=80%` (warning) and `>=95%` or true compaction (critical) of the chat's calibrated ceiling, citing exact ceiling (`512k`, `256k`, `128k`, etc.) and tokens reclaimed on compaction.

### 4.4 Thinking vs. Response Token Attribution

- Persist `thinking_tokens INTEGER` (nullable; `null` when unavailable) and `response_tokens INTEGER` (nullable) on `planner_steps`, and roll up `thinkingTokens` / `responseTokens` / `hasThinkingTelemetry` on `TokenSummary` and `ModelUsageMetric`.
- Compute `thinkingShare = thinkingTokens / (thinkingTokens + responseTokens)` (or `thinkingTokens / outputTokens`) only when `hasThinkingTelemetry` is true and `outputTokens > 0`.
- Cite `thinkingTokens` vs. `responseTokens` in `explain_bottlenecks` slow-step findings and `get_chat_analysis` / `get_project_summary` MCP tool text output when available.

### 4.5 Clean Interface & Clear Information Design (`src/ui/`)

Every UI change follows strict **anti-clutter** rules — replacing stale labels in place rather than adding visual noise:

1. **Global & Project `Context Health` KPI (`ProjectOverview.tsx`, `format.ts`):**
   - Keep the exact same single KPI card footprint.
   - Replace `% <200k` pill with **`% <80%`** (green `>=85%`, yellow `60–84%`, red `<60%`).
   - Sub-line stays concise: e.g. `Avg peak 142k · 2 ≥80% · 1 compaction` (never listing 4 separate counters if zero).
   - Hover `?` popover explains per-chat calibrated ceilings (`128k`–`840k`) and clearly notes that ceiling health uses Antigravity's live window counter while billing/cache metrics use billed tokens.
2. **Chat `TokenBreakdownChart.tsx`:**
   - Replace hardcoded `200k cliff` / `256k compaction` lines 1-for-1 with the chat's calibrated **`80%`** guideline and **`<ceiling>`** line (e.g. `512k ceiling`, `256k ceiling`).
   - Header peak summary becomes: `Peak: 504k (98% of 512k ceiling · 8k headroom)` (or `Peak: 105k (21% of 512k)`).
   - Mark true compaction steps clearly with a compact compaction badge (`-464k`) distinct from non-drop cache-miss markers (`Miss`).
   - Step hover tooltip shows Output split cleanly when available: `Output: 3.0k (2.1k thinking · 823 reply)` — and keeps the simple `Output: 3.0k` format when thinking telemetry is absent.
   - If `liveContextTokens` differs from billed `input + cacheRead`, show a single clean line in the tooltip (`Window: 105k / 512k (21%)`) alongside the existing billed breakdown — never cluttering the chart axes with duplicate series.
3. **Chat Detail KPIs (`ChatDetail.tsx`):**
   - Keep the existing 4-card KPI grid unchanged.
   - Inside the existing **Tokens & Cache** card sub-text (or tooltip), show Thinking share concisely when present (e.g., `Output 12.4k (64% thinking)`).
   - On `.db`-only chats (`telemetrySource === "db_only"`), display one calm, inline info strip on the Timeline and Plugins & Tools tabs explaining *"Token & context telemetry only — no transcript log available for step-level tool/plugin attribution."*
4. **`ModelBreakdown.tsx`:**
   - Add a clean, quiet `Think %` indicator (e.g., compact secondary text under Output or a clean column only rendered when at least one model in scope has thinking telemetry — completely hidden when unavailable, zero `N/A` placeholders).
5. **Live `Running` / `Killed` Status (`ProjectOverview.tsx`, `ChatDetail.tsx`):**
   - Show a minimal live dot + `Running` pill **only** on actively running chats/subagents, and a muted `Killed` tag **only** on killed subagents/workers.
   - Never render an `Idle` or `Completed` badge on normal finished chats.

---

## 5. Data Model & Migration (`src/server/db.ts`, `src/shared/types.ts`)

Additive, backward-compatible SQLite migrations (`ALTER TABLE ... ADD COLUMN` guarded by `PRAGMA table_info`):
- **`conversations` table:**
  - `telemetry_source TEXT NOT NULL DEFAULT 'transcript'` (`'transcript' | 'db_only'`)
  - `context_limit_tokens INTEGER` (nullable; latest step's resolved chat ceiling)
  - `peak_live_context_tokens INTEGER NOT NULL DEFAULT 0`
  - `peak_fill_ratio REAL NOT NULL DEFAULT 0` (worst per-step `effectiveContext / stepLimit` across the chat)
  - `thinking_tokens INTEGER` (nullable)
  - `response_tokens INTEGER` (nullable)
  - `compaction_count INTEGER NOT NULL DEFAULT 0`
  - `run_status TEXT NOT NULL DEFAULT 'idle'` (`'running' | 'killed' | 'idle'`)
  - `db_mtime_ms REAL NOT NULL DEFAULT 0` / `db_wal_size INTEGER NOT NULL DEFAULT 0` (for incremental `.db` change detection)
- **`planner_steps` table:**
  - `live_context_tokens INTEGER` (nullable)
  - `context_limit_tokens INTEGER` (nullable)
  - `thinking_tokens INTEGER` (nullable)
  - `response_tokens INTEGER` (nullable)
  - `is_compaction INTEGER NOT NULL DEFAULT 0`
  - `compacted_tokens INTEGER NOT NULL DEFAULT 0`

---

## 6. Verification & Builder Scope

- **Left to the builder:** Exact CSS tokens/spacing matching `hostTheme.ts` dark/light/high-contrast palettes, helper decomposition inside `antigravityDb.ts`, exact `enrichment_version` key naming in `db.ts`, and unit/integration test fixture layout.
- **Required verification:**
  - Unit tests for protobuf wire decoding (`gen_metadata` + `raw_summary` subagent role), ceiling resolution priority (`gen_metadata` > `AGY_CLI_AUTO_COMPACT_OVERRIDE` > `512k` Gemini 4 > `256k`), V-dip vs. true compaction filtering, prefix-miss vs. compaction separation, and worktree-normalized `workspace_uris`.
  - Integration tests covering transcript+DB enrichment, `.db`-only fallback, WAL-locked/missing DB fail-open behavior, and automatic upgrade backfill.
  - Full `npm run build`, `npm test`, and `npm run version:check` passing cleanly with zero new npm dependencies.
