# Antigravity SQLite Telemetry Enrichment & Accurate Context Intelligence Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enrich Flight Recorder with native Antigravity SQLite telemetry (`conversation_summaries.db` and `conversations/<id>.db`), calibrated per-chat context ceilings, true compaction vs. prefix-miss separation, thinking vs. response token attribution, and quiet live status badges — while keeping the UI clean and strictly excluding all VS Code extension features.

**Architecture:** Add a zero-dependency `src/server/antigravityDb.ts` reader using Node's built-in `node:sqlite` (`DatabaseSync(..., { readOnly: true })`) and an ~80-line protobuf wire decoder. Feed its output into `scanner.ts`, `analytics.ts`, `skillEfficiency.ts`, `db.ts`, `tools.ts`, and the React dashboard components (`ProjectOverview`, `TokenBreakdownChart`, `ChatDetail`, `ModelBreakdown`) via additive SQLite migrations and a one-time automatic upgrade backfill.

**Tech Stack:** TypeScript, Node.js `>= 22.15` (`node:sqlite`, `node:test`), React 19, Vite, esbuild. Zero new npm dependencies.

**Spec:** [2026-11-30-antigravity-db-enrichment-design.md](../specs/2026-11-30-antigravity-db-enrichment-design.md)

## Global Constraints

- Node.js `>= 22.15` with built-in `node:sqlite`; **zero external npm dependencies** and **zero external `sqlite3` CLI spawning**.
- **Zero VS Code / VS Code Antigravity extension features:** never read `vscdb`, never scan VS Code paths, never add VS Code status bar / VSIX / CLI statusLine / storage deletion code. Only scan native Antigravity roots derived from `brainRoots` (`~/.gemini/antigravity`, `~/.gemini/antigravity-ide`, `~/.gemini/antigravity-cli`).
- **Read-only, fail-open SQLite access:** open Antigravity DBs strictly read-only with `timeout: 250`, close in `finally`, introspect columns with `PRAGMA table_info`, never fail a scan on locked/missing/corrupt DBs.
- **Clean interface & clear information:** replace stale `200k`/`256k` labels 1-for-1 instead of adding extra KPI cards; show `Running`/`Killed` pills only on active/killed rows (never `Idle`); hide thinking % completely when unavailable (zero `N/A` noise); keep one consistent `Peak` value across `ChatDetail`, `TokenBreakdownChart`, `ContextHealthSummary`, and `PeriodComparison`.
- **Committed prebuilt bundles:** rebuild `dist/` with `npm run build` and keep `npm test` + `npm run version:check` passing.

## Review Focus

- **Partial WAL / trailing transcript steps:** `transcript.jsonl` has newer `PLANNER_RESPONSE` steps than checkpointed `gen_metadata` → matched prefix enriches cleanly, unmatched trailing steps fall back to model ceiling and `thinkingTokens = null` without throwing or dropping steps (tested in Task 3).
- **Corrupt / truncated protobuf or locked Antigravity DB:** truncated varints, illegal field tag `0`, or `SQLITE_BUSY` on `conversation_summaries.db` / `conversations/<id>.db` → reader fails open cleanly without aborting the scan (tested in Task 1).
- **Schema drift across Antigravity versions:** `conversation_summaries.db` missing optional columns (`status`, `not_fully_idle`, `killed`, `raw_summary`, `project_id`) → `PRAGMA table_info` adapts the query cleanly with safe defaults (tested in Task 1).
- **Multi-model ceiling switch (`256k` → `512k`) + transient V-dip:** chat peaks at `230k/256k` (`89.8%`), dips transiently to `180k` and rebounds to `220k` next step (V-dip, NOT compaction), then switches to Gemini 4 (`512k`) → `compactionCount === 0`, `peakFillRatio >= 0.89`, `warning80PctChats === 1`, chat `contextLimitTokens === 512_000` (tested in Task 3).
- **Missing thinking telemetry in UI:** chats/projects without `.db` thinking tokens (`hasThinkingTelemetry === false`) render `ModelBreakdown`, `ChatDetail`, and `TokenBreakdownChart` with zero `N/A` or bogus `0% thinking` labels (tested in Task 6).

---

### Task 1: Native Antigravity SQLite & Protobuf Reader (`src/server/antigravityDb.ts`)

**Files:**
- Create: `src/server/antigravityDb.ts`
- Test: `test/antigravityDb.test.ts`

**Interfaces:**
- Consumes: `unwrapFileUri` from `../shared/paths.js`, `normalizeModelSelectionLabel` from `./transcriptParser.js`, `SurfaceType` from `../shared/types.js`.
- Produces:
  - `export interface ProtoField { tag: number; type: "varint" | "string" | "message"; val: number | bigint | string | ProtoField[]; }`
  - `export interface AntigravitySummaryRecord { conversationId: string; title: string; preview: string; stepCount: number; lastModifiedMs: number; workspacePaths: string[]; projectId: string; parentConversationId: string | null; nestingDepth: number; agentName: string | null; subagentRole: string | null; runStatus: "running" | "killed" | "idle"; }`
  - `export interface GenMetadataStep { idx: number; modelSlug: string | null; modelLabel: string | null; resolvedModel: string | null; nonCachedTokens: number; cachedTokens: number; outputTokens: number; thinkingTokens: number | null; responseTokens: number | null; liveContextTokens: number | null; contextLimitTokens: number | null; modelDurationMs: number; }`
  - `export interface TrajectoryMetadataFallback { workspacePaths: string[]; startedAtMs: number | null; }`
  - `export interface CompanionDbSignature { dbPath: string; exists: boolean; dbMtimeMs: number; walSize: number; walMtimeMs: number; }`
  - `export function parseProto(buf: Uint8Array, depth?: number): ProtoField[]`
  - `export function extractSubagentRoleFromRawSummary(raw: Uint8Array | Buffer | null): string | null`
  - `export function parseAutoCompactOverride(rawVal: string | undefined, modelWindowSize?: number): number | null`
  - `export function resolveStepContextLimit(model: string, dbLimit: number | null | undefined, surface: SurfaceType, overrideEnv?: string): number`
  - `export function readConversationSummaries(antigravityRootDir: string, normalizeWorkspacePath?: (p: string) => string): Map<string, AntigravitySummaryRecord>`
  - `export function readConversationGenMetadata(dbPath: string): GenMetadataStep[]`
  - `export function readTrajectoryMetadataBlob(dbPath: string): TrajectoryMetadataFallback | null`
  - `export function getCompanionDbSignature(dbPath: string): CompanionDbSignature`

- [ ] **Step 1: Write failing unit tests in `test/antigravityDb.test.ts`**

Create `test/antigravityDb.test.ts` with helper protobuf encoders (varint + length-delimited message builders) and tests asserting:
1. `parseProto` + `extractSubagentRoleFromRawSummary`: decodes `Tag 17 -> Tag 8 -> Tag 2` into `"Codebase Researcher"` and returns `null` safely on truncated/corrupt bytes or tag `0`.
2. `readConversationGenMetadata`: builds a temp SQLite `.db` with `gen_metadata(idx, data)` containing `Tag 1` with `Tag 4` (`2: 22663, 5: 37731, 3: 846, 9: 508, 10: 338`), `Tag 9 -> Tag 10` (`1: 69028, 4: 512000`), `Tag 12` (`1: 5, 2: 928169875`), `Tag 19` (`"gemini-4-neon"`), `Tag 21` (`"Gemini 4 Neon (High)"`) → asserts `resolvedModel === "gemini-4-neon-high"`, `thinkingTokens === 508`, `responseTokens === 338`, `liveContextTokens === 69028`, `contextLimitTokens === 512000`, `modelDurationMs === 5928`; and when `Tag 21` is omitted, asserts `resolvedModel === "gemini-4-neon"`.
3. `readTrajectoryMetadataBlob`: decodes `Tag 1 -> Tag 1` (`"file:///Users/dev/repo"`) and `Tag 2 -> Tag 1` (`1796056846` → `1796056846000`).
4. `readConversationSummaries`:
   - Full schema: decodes `title`, `workspace_uris` JSON array (passing through `normalizeWorkspacePath`), `parent_conversation_id`, `agent_name`, `raw_summary` subagent role, `CASCADE_RUN_STATUS_RUNNING` / `not_fully_idle=1` → `"running"`, `killed=1` → `"killed"`, default → `"idle"`.
   - Reduced schema (missing `status`, `not_fully_idle`, `killed`, `raw_summary`): adapts via `PRAGMA table_info` without throwing and returns `"idle"` / `subagentRole: null`.
   - Missing or corrupt non-SQLite file: fails open and returns empty `Map` / `[]` / `null`.
5. `resolveStepContextLimit` & `parseAutoCompactOverride`:
   - Priority: `dbLimit` (`128000` / `512000` / `840000`) wins over everything; when `dbLimit` is null and `surface === "cli"`, `AGY_CLI_AUTO_COMPACT_OVERRIDE` supports `"700000"`, `"400K"`, `"0.5M"`, `"80%"` (of `1_048_576`); when `surface !== "cli"`, override is ignored; fallback is `512_000` for `/gemini[- ]?4/i`, `256_000` otherwise.
6. `getCompanionDbSignature`: detects `.db` and `.db-wal` mtime/size changes and returns `{ exists: false, ... }` when missing.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd .worktrees/feat-antigravity-db-enrichment && npm test -- --test-name-pattern="antigravityDb"` (or `tsc -p tsconfig.test.json && node --test dist-test/test/antigravityDb.test.js`)
Expected: FAIL (`Cannot find module '../src/server/antigravityDb.js'`).

- [ ] **Step 3: Implement `src/server/antigravityDb.ts`**

Implement all exported functions in `src/server/antigravityDb.ts` using `DatabaseSync` from `"node:sqlite"` opened with `{ readOnly: true, timeout: 250 }` and closed in `finally`:
- `parseProto(buf, depth = 0)` handles wire types `0` (varint, capping safe integers with BigInt), `1` (skip 8 bytes), `2` (length-delimited: printable UTF-8 `< 300` bytes without control chars decoded as string, otherwise recursively parsed as message up to `depth <= 6`), `5` (skip 4 bytes), and stops cleanly on tag `0`, out-of-bounds lengths, or unknown wire types.
- `readConversationSummaries` runs `PRAGMA table_info(conversation_summaries)` to build the `SELECT` list dynamically for only existing columns; parses `workspace_uris` JSON array (or single URI fallback), unwraps `file://` via `unwrapFileUri`, and applies `normalizeWorkspacePath` if provided; converts ISO or numeric `last_modified_time` to ms.
- `readConversationGenMetadata` queries `SELECT idx, data FROM gen_metadata ORDER BY idx ASC` and decodes `Tag 1` fields per spec; normalizes `Tag 21` via `normalizeModelSelectionLabel` with `Tag 19` fallback.
- `readTrajectoryMetadataBlob` queries `SELECT data FROM trajectory_metadata_blob LIMIT 1` and extracts `Tag 1 -> Tag 1` / `Tag 7` workspace URIs and `Tag 2 -> Tag 1` timestamp seconds `* 1000`.
- `resolveStepContextLimit` implements exact priority `dbLimit (> 0)` → `cli override` → `gemini-4 => 512_000` → `256_000`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd .worktrees/feat-antigravity-db-enrichment && npx tsc -p tsconfig.test.json && node --test dist-test/test/antigravityDb.test.js`
Expected: PASS (all `antigravityDb` unit tests green).

- [ ] **Step 5: Commit**

```bash
cd .worktrees/feat-antigravity-db-enrichment
git add src/server/antigravityDb.ts test/antigravityDb.test.ts
git commit -m "feat: add read-only Antigravity SQLite and protobuf telemetry reader"
```

---

### Task 2: Shared Types & Additive SQLite Schema Migration (`src/shared/types.ts`, `src/server/db.ts`)

**Files:**
- Modify: `src/shared/types.ts:13-21,74-112,151-172,287-346`
- Modify: `src/server/db.ts:1-160,181-265,385-430,900-1220`
- Test: `test/antigravityDb.test.ts`

**Interfaces:**
- Consumes: `TelemetrySource = "transcript" | "db_only"`, `RunStatus = "running" | "killed" | "idle"`.
- Produces:
  - `ProjectSource` adds `"summary_db"`.
  - `PlannerStepRecord` adds `liveContextTokens?: number | null`, `contextLimitTokens?: number | null`, `thinkingTokens?: number | null`, `responseTokens?: number | null`, `isCompaction?: boolean`, `compactedTokens?: number`.
  - `TokenSummary` adds `contextLimitTokens?: number | null`, `peakFillRatio?: number`, `thinkingTokens?: number`, `responseTokens?: number`, `hasThinkingTelemetry?: boolean`.
  - `ModelUsageMetric` adds `thinkingTokens?: number`, `responseTokens?: number`, `hasThinkingTelemetry?: boolean`, `thinkingShare?: number | null`.
  - `ConversationSummary` adds `telemetrySource?: TelemetrySource`, `runStatus?: RunStatus`, `compactionCount?: number`.
  - `ContextHealthSummary` updates to calibrated fields: `measuredChatCount`, `avgPeakContextTokens`, `maxPeakContextTokens`, `avgPeakFillRatio`, `under80PctCount`, `under80PctRatio`, `warning80PctChats`, `critical95PctChats`, `compactionEventCount` (keep `under200kCount`/`under200kRatio`/`cliff200kChats`/`compaction256kChats` removed cleanly once all callers in Tasks 3, 5, 6 are updated — or keep Task 2 compiling cleanly by updating `emptyContextHealth` / `db.ts` first).
  - `TrackerDatabase` adds:
    - `ENRICHMENT_SCHEMA_VERSION = "2"` (read/written via `app_meta` key `"enrichment_version"` via `getAppMeta(key)` / `setAppMeta(key, value)`)
    - `updateConversationRunStatus(conversationId: string, runStatus: RunStatus): void`
    - `PersistConversationInput` and `StoredConversationRow` gain `telemetrySource`, `contextLimitTokens`, `peakLiveContextTokens`, `peakFillRatio`, `thinkingTokens`, `responseTokens`, `compactionCount`, `runStatus`, `dbMtimeMs`, `dbWalSize`.

- [ ] **Step 1: Write failing migration & persistence tests in `test/antigravityDb.test.ts`**

Add tests that:
1. Create a legacy v0.8.4 SQLite DB (without the new columns on `conversations` and `planner_steps`), open it with `new TrackerDatabase(dbPath)`, and assert all new columns exist via `PRAGMA table_info`.
2. Persist a conversation with `telemetrySource: "db_only"`, `contextLimitTokens: 512000`, `peakLiveContextTokens: 105414`, `peakFillRatio: 0.2059`, `thinkingTokens: 2140`, `responseTokens: 823`, `compactionCount: 1`, `runStatus: "running"`, `dbMtimeMs: 1234`, `dbWalSize: 4096`, plus a `planner_steps` row with `liveContextTokens: 105414`, `contextLimitTokens: 512000`, `thinkingTokens: 2140`, `responseTokens: 823`, `isCompaction: true`, `compactedTokens: 464515`. Read them back via `getConversationRecord` and `getPlannerSteps` and assert exact equality.
3. Call `updateConversationRunStatus(id, "killed")` and assert `runStatus === "killed"` without altering `indexedAtMs`.
4. Assert `getAppMeta("enrichment_version")` / `setAppMeta("enrichment_version", "2")` round-trip cleanly.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd .worktrees/feat-antigravity-db-enrichment && npx tsc -p tsconfig.test.json && node --test dist-test/test/antigravityDb.test.js`
Expected: FAIL (missing types/methods/columns).

- [ ] **Step 3: Update `src/shared/types.ts` and `src/server/db.ts`**

- In `src/shared/types.ts`, add `TelemetrySource`, `RunStatus`, `"summary_db"` in `ProjectSource`, and the new optional fields on `PlannerStepRecord`, `TokenSummary`, `ModelUsageMetric`, `ConversationSummary`. Keep `ContextHealthSummary` additive in this commit (adding `avgPeakFillRatio`, `under80PctCount`, `under80PctRatio`, `warning80PctChats`, `critical95PctChats` as optional until Task 3 flips `analytics.ts` and Task 6 flips UI, or make them required in Task 3 so Task 2 compiles cleanly on its own).
- In `src/server/db.ts`, add the `CREATE TABLE` columns + guarded `ALTER TABLE ... ADD COLUMN` migrations for `conversations` (`telemetry_source`, `context_limit_tokens`, `peak_live_context_tokens`, `peak_fill_ratio`, `thinking_tokens`, `response_tokens`, `compaction_count`, `run_status`, `db_mtime_ms`, `db_wal_size`) and `planner_steps` (`live_context_tokens`, `context_limit_tokens`, `thinking_tokens`, `response_tokens`, `is_compaction`, `compacted_tokens`), plus `updateConversationRunStatus`, `getAppMeta`/`setAppMeta` (using existing `app_meta` table), and updated `INSERT`/`SELECT` mappers.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd .worktrees/feat-antigravity-db-enrichment && npx tsc -p tsconfig.test.json && node --test dist-test/test/antigravityDb.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
cd .worktrees/feat-antigravity-db-enrichment
git add src/shared/types.ts src/server/db.ts test/antigravityDb.test.ts
git commit -m "feat(db): add schema migrations for Antigravity DB enrichment and thinking tokens"
```

---

### Task 3: Dual Context, Calibrated Ceilings, True Compactions & Thinking Rollups (`src/server/analytics.ts`, `src/server/skillEfficiency.ts`)

**Files:**
- Modify: `src/shared/types.ts:336-350`
- Modify: `src/server/analytics.ts:81-100,143-340,1040-1180,1849-1925,1985-2180,2440-2620`
- Modify: `src/server/skillEfficiency.ts:1065-1085,1558-1595,1765-1790`
- Modify: `test/analytics.test.ts`, `test/skillEfficiency.test.ts`

**Interfaces:**
- Consumes: `GenMetadataStep`, `resolveStepContextLimit` from `./antigravityDb.js`.
- Produces:
  - `AnalyzeMeta` adds optional `genMetadata?: GenMetadataStep[]`, `telemetrySource?: TelemetrySource`, `runStatus?: RunStatus`, `dbMtimeMs?: number`, `dbWalSize?: number`, `autoCompactOverride?: string`.
  - `export function alignGenMetadataToSteps(steps: ParsedPlannerStepRaw[], genMetadata: GenMetadataStep[]): Map<number, GenMetadataStep>`
  - `export function detectTrueCompactions(effectiveContexts: number[]): Array<{ isCompaction: boolean; compactedTokens: number }>`
  - `export function analyzeDbOnlyConversation(input: { conversationId: string; surface: SurfaceType; projectPath: string; projectSource: ProjectSource; title: string; parentConversationId: string | null; subagentRole: string | null; subagentType: string | null; runStatus: RunStatus; startedAtMs: number; endedAtMs: number; dbPath: string; dbMtimeMs: number; dbWalSize: number; genMetadata: GenMetadataStep[]; autoCompactOverride?: string; }): PersistConversationInput`
  - `computeContextHealth(chats: Array<{ hasTokenTelemetry: boolean; peakContextTokens: number; peakFillRatio?: number; contextLimitTokens?: number | null }>, compactionEventCount: number): ContextHealthSummary`
  - `ContextHealthSummary` uses calibrated fields: `measuredChatCount`, `avgPeakContextTokens`, `maxPeakContextTokens`, `avgPeakFillRatio`, `under80PctCount`, `under80PctRatio`, `warning80PctChats`, `critical95PctChats`, `compactionEventCount`.

- [ ] **Step 1: Write failing tests in `test/analytics.test.ts` and `test/skillEfficiency.test.ts`**

Add focused tests covering:
1. **Partial WAL alignment (`alignGenMetadataToSteps`):** 4 transcript steps + 2 `gen_metadata` rows (matching steps 0 and 1, trailing steps 2 and 3 unmatched) → steps 0–1 receive `liveContextTokens`, `contextLimitTokens`, `thinkingTokens`, `responseTokens`; steps 2–3 fall back to `resolveStepContextLimit` (`512_000` for Gemini 4) and `thinkingTokens: null`, keeping transcript model slug authoritative (only filling `"unknown"`).
2. **True compaction vs. V-dip vs. prefix cache miss (`detectTrueCompactions` & `analyzeConversation`):**
   - Multi-model sequence: Gemini 3 (`256k`) steps `[100k, 230k, 180k, 220k]` (drop `-50k` rebounds `220k >= 230k * 0.85` → V-dip, `isCompaction === false`), followed by Gemini 4 (`512k`) steps `[240k, 504k, 40k, 42k, 45k]` (drop `-464k` stays low → `isCompaction === true`, `compactedTokens === 464_000`, `cacheMissCause === "Context compaction (-464.0k)"`).
   - Non-drop cache miss (`prevContext = 100k`, `curr = 105k`, `cacheRead = 10k`, gap `10s`, same model) → `isCompaction === false`, `cacheMissCause === "Prefix change or cache eviction"`, `compactionCount` unaffected.
   - Asserts chat `peakFillRatio` reflects worst step (`504k / 512k = 0.9844`, and on a V-dip-only `230k/256k -> 512k` chat asserts `peakFillRatio >= 0.89`, `contextLimitTokens === 512_000`, `warning80PctChats === 1`, `compactionEventCount === 0`).
3. **Consistent `Peak` + Thinking rollups:** `analyzeConversation` with `liveCtx = 105_414` and billed `98_480` sets `peakLiveContextTokens = 105_414`, `TokenSummary.peakContextTokens = 105_414`, while keeping `inputTokens`, `cacheReadTokens`, `cacheHitRatio`, and `estimatedCostUsd` strictly billed; rolls up `thinkingTokens`, `responseTokens`, `hasThinkingTelemetry = true`, and `ModelUsageMetric.thinkingShare`.
4. **`analyzeDbOnlyConversation`:** synthesizes valid `PersistConversationInput` with `telemetrySource: "db_only"`, `turns: []`, real `Tag 12` `modelDurationMs`, calibrated ceilings, compactions, and thinking tokens.
5. **`skillEfficiency.ts`:**
   - Guiding skill survives `"Prefix change or cache eviction"` and resets ONLY on `isCompaction === true`.
   - `compaction_cliff` diagnostic does NOT fire on a `260k` Gemini 4 (`512k` ceiling = 51%) step, fires `warning` at `>=80%` (`410k/512k`), and fires `critical` at `>=95%` or on a true compaction (citing `-464.0k` reclaimed and `512k` ceiling).
   - Slow-step diagnostic cites `(2.1k thinking · 823 reply)` when thinking tokens are present.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd .worktrees/feat-antigravity-db-enrichment && npx tsc -p tsconfig.test.json && node --test dist-test/test/analytics.test.js dist-test/test/skillEfficiency.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement changes in `src/shared/types.ts`, `src/server/analytics.ts`, and `src/server/skillEfficiency.ts`**

- Update `ContextHealthSummary` in `src/shared/types.ts` (if UI files in `src/ui/` reference old fields, update their references in Task 6 or keep build green by updating `tools.ts` / `ProjectOverview.tsx` only when ready — note `tsconfig.test.json` compiles `src/ui/` too! So either update the old `ContextHealthSummary` field references in `ProjectOverview.tsx` and `tools.ts` in Task 3 or keep deprecated aliases until Task 6 removes them; **cleanest:** keep `under80Pct*`/`warning80PctChats`/`critical95PctChats`/`avgPeakFillRatio` primary on `ContextHealthSummary` and remove old `200k`/`256k` fields in Task 6 after UI + `tools.ts` switch over, OR update `tools.ts` + `ProjectOverview.tsx` references cleanly). Let's keep old fields absent from new code and remove them in Task 6 so every intermediate commit passes `tsc` cleanly!
- Implement `alignGenMetadataToSteps` (sequential index match verified against `(nonCached + cached)` and `output` within small tolerance, scanning `±2` indices if offset), `detectTrueCompactions`, and `analyzeDbOnlyConversation`.
- Wire dual context, thinking/response rollups (in `TokenSummary` and `aggregateModelUsage` / `mergeModelBreakdowns`), and `computeContextHealth` using `peakFillRatio` (`< 0.8` healthy, `>= 0.8` warning, `>= 0.95` critical) and `effectivePeak` (`peakLiveContextTokens > 0 ? peakLiveContextTokens : peakContextTokens`).
- Update `skillEfficiency.ts` compaction reset check (`step.isCompaction === true`), calibrated `compaction_cliff` findings, and thinking token citations on slow steps.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd .worktrees/feat-antigravity-db-enrichment && npx tsc -p tsconfig.test.json && node --test dist-test/test/analytics.test.js dist-test/test/skillEfficiency.test.js`
Expected: PASS (excluding the pre-existing worktree-path assertion in `analytics.test.ts` which is fixed in Task 7, or fix it cleanly here if convenient).

- [ ] **Step 5: Commit**

```bash
cd .worktrees/feat-antigravity-db-enrichment
git add src/shared/types.ts src/server/analytics.ts src/server/skillEfficiency.ts test/analytics.test.ts test/skillEfficiency.test.ts
git commit -m "feat(analytics): calibrate per-chat ceilings, true compactions, live context, and thinking tokens"
```

---

### Task 4: Scanner Integration — Enrichment, `.db`-Only Fallback, Live Status & Backfill (`src/server/scanner.ts`)

**Files:**
- Modify: `src/server/scanner.ts:37-115,620-970`
- Test: `test/integration.test.ts`

**Interfaces:**
- Consumes: `readConversationSummaries`, `readConversationGenMetadata`, `readTrajectoryMetadataBlob`, `getCompanionDbSignature`, `AntigravitySummaryRecord` from `./antigravityDb.js`; `analyzeDbOnlyConversation` from `./analytics.js`; `ENRICHMENT_SCHEMA_VERSION` / `getAppMeta` / `setAppMeta` / `updateConversationRunStatus` from `./db.js`.
- Produces: `runScan()` enriches transcript chats with `conversation_summaries.db` + `conversations/<id>.db`, discovers and indexes non-empty `.db`-only chats under `brainRoots` parents, syncs `runStatus` live without full re-parsing, and runs a one-time automatic backfill when `enrichment_version` changes.

- [ ] **Step 1: Write failing integration tests in `test/integration.test.ts`**

Add tests with a temp fake Antigravity root (`<tmp>/antigravity/{brain,conversations,conversation_summaries.db}`) verifying:
1. **Transcript + DB enrichment:** transcript chat with no hooks and no LS RPC gets authoritative `title`, worktree-normalized `projectPath` (`projectSource: "summary_db"`), subagent role from `raw_summary`, `runStatus: "running"`, `contextLimitTokens: 512000`, `liveContextTokens`, and `thinkingTokens`/`responseTokens`.
2. **Project priority:** manual override > parent > hook > `summary_db` > sidebar > inferred.
3. **`.db`-only fallback & empty `.db` skipping:** a `conversations/<id>.db` with 2 `gen_metadata` rows and no `transcript.jsonl` is indexed with `telemetrySource: "db_only"`, `turns: []`, real `modelDurationMs`, and calibrated ceiling; another `.db`-only file with 0 `gen_metadata` rows is skipped and does NOT increment `chatCount`.
4. **Live `runStatus` refresh & companion `.db-wal` detection:** changing `status` in `conversation_summaries.db` from `CASCADE_RUN_STATUS_RUNNING` to `CASCADE_RUN_STATUS_IDLE` updates `runStatus` on the next scan without re-parsing unchanged transcripts; growing `conversations/<id>.db-wal` triggers re-enrichment.
5. **Upgrade backfill:** a DB with `enrichment_version` absent (or `"1"`) automatically re-indexes existing unchanged transcripts once on scan to populate `gen_metadata` enrichment, then skips them on the subsequent scan.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd .worktrees/feat-antigravity-db-enrichment && npx tsc -p tsconfig.test.json && node --test dist-test/test/integration.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement scanner integration in `src/server/scanner.ts`**

- Derive unique Antigravity root dirs from `brainRoots` (`path.basename(dir) === "brain" ? path.dirname(dir) : null`).
- Read `conversation_summaries.db` once per root via `readConversationSummaries(rootDir, resolveWorktreeMainRoot)`.
- Check `needsEnrichmentBackfill = db.getAppMeta("enrichment_version") !== ENRICHMENT_SCHEMA_VERSION`.
- For each discovered transcript, check companion `<root>/conversations/<id>.db` via `getCompanionDbSignature`. Trigger re-index if transcript changed, hooks changed, override changed, `.db` mtime or `.db-wal` size changed, or `needsEnrichmentBackfill` is true.
- For skipped transcripts whose `runStatus` differs from `summaryRecord.runStatus`, call `db.updateConversationRunStatus(id, summaryRecord.runStatus)` cheaply.
- Insert `summary_db` (`workspacePaths[0]`) into `resolveProjectAttribution` right after hook paths (step 4) and merge `summaryRecord.parentConversationId`, `agentName`, `subagentRole`, and `title` cleanly (preserving `isCustomTitle` precedence).
- Discover `<root>/conversations/*.db` files not present in discovered transcripts; skip any with 0 `gen_metadata` rows; index the rest via `analyzeDbOnlyConversation` using `summaryRecord` + `readTrajectoryMetadataBlob` fallback.
- After scan completes cleanly, set `db.setAppMeta("enrichment_version", ENRICHMENT_SCHEMA_VERSION)`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd .worktrees/feat-antigravity-db-enrichment && npx tsc -p tsconfig.test.json && node --test dist-test/test/integration.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
cd .worktrees/feat-antigravity-db-enrichment
git add src/server/scanner.ts test/integration.test.ts
git commit -m "feat(scanner): enrich transcripts from Antigravity SQLite DBs and add .db-only fallback"
```

---

### Task 5: MCP Tools & Skill Output Updates (`src/server/tools.ts`, `skills/flight-recorder/SKILL.md`)

**Files:**
- Modify: `src/server/tools.ts:75-110,200-520,660-850`
- Modify: `skills/flight-recorder/SKILL.md`
- Test: `test/integration.test.ts`

**Interfaces:**
- Consumes: updated `ContextHealthSummary`, `TokenSummary`, `ModelUsageMetric`, `ConversationSummary`, `PlannerStepRecord` from `../shared/types.js`.
- Produces: accurate MCP tool markdown output for `list_projects`, `get_project_summary`, `get_chat_analysis`, and `explain_bottlenecks`.

- [ ] **Step 1: Write failing MCP output assertions in `test/integration.test.ts`**

Add assertions verifying that:
- `list_projects` and `get_project_summary` report `% <80% ceiling` (not `% <200k`), `>=80%` / `>=95%` / true compaction counts, and live `[Running]` tag when active.
- `get_chat_analysis` reports calibrated ceiling + headroom, thinking vs. response token split when present, `[Running]` / `[Killed]` status when non-idle, and a clear note on `.db`-only chats.
- `explain_bottlenecks` reports true compactions with `-Xk` reclaimed and calibrated ceiling warnings without false 200k/256k alarms on Gemini 4.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd .worktrees/feat-antigravity-db-enrichment && npx tsc -p tsconfig.test.json && node --test dist-test/test/integration.test.js`
Expected: FAIL.

- [ ] **Step 3: Update `src/server/tools.ts` and `skills/flight-recorder/SKILL.md`**

- Update `formatContextHealthLine` in `src/server/tools.ts` to format `avgPeakContextTokens`, `% <80% ceiling`, `warning80PctChats`, `critical95PctChats`, and `compactionEventCount`.
- Include thinking vs. response tokens in `get_chat_analysis` / `get_project_summary` model lines when `hasThinkingTelemetry` is true, omit cleanly otherwise.
- Append `[Running]` or `[Killed]` on active/killed chats and a one-line note when `telemetrySource === "db_only"`.
- Update `skills/flight-recorder/SKILL.md` to mention calibrated ceilings, true compactions, and thinking vs. response token breakdown.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd .worktrees/feat-antigravity-db-enrichment && npx tsc -p tsconfig.test.json && node --test dist-test/test/integration.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
cd .worktrees/feat-antigravity-db-enrichment
git add src/server/tools.ts skills/flight-recorder/SKILL.md test/integration.test.ts
git commit -m "feat(mcp): report calibrated ceilings, true compactions, thinking tokens, and live status"
```

---

### Task 6: Clean Dashboard UI Updates (`src/ui/`)

**Files:**
- Modify: `src/shared/types.ts:336-346` (remove deprecated `200k`/`256k` fields from `ContextHealthSummary`)
- Modify: `src/ui/format.ts:340-405`
- Modify: `src/ui/components/ProjectOverview.tsx:95-190,620-720,1450-1650`
- Modify: `src/ui/components/TokenBreakdownChart.tsx:120-210,480-540,740-866`
- Modify: `src/ui/components/ChatDetail.tsx:120-260,350-460`
- Modify: `src/ui/components/ModelBreakdown.tsx:180-360`
- Modify: `src/ui/styles.css` (minimal styles for subtle `running-dot` / `status-pill-running` / `status-pill-killed` / `.db`-only calm strip, using existing CSS theme vars)
- Test: `test/tokenBreakdownChart.test.ts`, `test/analytics.test.ts`

**Interfaces:**
- Consumes: `ContextHealthSummary`, `TokenSummary`, `ModelUsageMetric`, `ConversationSummary`, `PlannerStepRecord`.
- Produces: uncluttered 1-for-1 UI replacements honoring every anti-clutter rule in the spec.

- [ ] **Step 1: Write failing UI SSR & layout tests in `test/tokenBreakdownChart.test.ts` and `test/analytics.test.ts`**

Add tests asserting:
1. `TokenBreakdownChart` layout helper + SSR:
   - Draws calibrated `80%` and `512k ceiling` (or `256k ceiling` / `128k ceiling`) reference lines instead of hardcoded `200k` / `256k`.
   - Renders `Peak: 105.4k (21% of 512k ceiling)` (and headroom when `>= 50%` or in header) and compaction marker (`-464k`) distinct from `Miss`.
   - When `hasThinkingTelemetry` is true, renders thinking/reply split in tooltip data; when false, renders clean `Output` with zero `N/A` / `0% thinking`.
2. `ProjectOverview` SSR:
   - Context Health KPI renders `% <80%` status pill (no `% <200k`), concise sub-line, and zero emoji.
   - Renders subtle `Running` pill only for `runStatus: "running"`, muted `Killed` tag only for `runStatus: "killed"`, and renders **neither** (`Idle` never appears) for normal finished chats.
3. `ModelBreakdown` & `ChatDetail` SSR:
   - `ModelBreakdown` renders `Think %` only when at least one model has `hasThinkingTelemetry: true`, and omits it completely when none do (zero `N/A`).
   - `ChatDetail` renders the calm `.db`-only notice only when `telemetrySource === "db_only"`, and omits it on transcript chats.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd .worktrees/feat-antigravity-db-enrichment && npx tsc -p tsconfig.test.json && node --test dist-test/test/tokenBreakdownChart.test.js dist-test/test/analytics.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement clean UI updates**

- Remove old `under200k*` / `cliff200kChats` / `compaction256kChats` fields from `ContextHealthSummary` in `src/shared/types.ts` and `src/server/analytics.ts`.
- Update `src/ui/format.ts` KPI help copy and status-pill helper (`formatContextHealthStatus` using `under80PctRatio` with green `>=85%`, yellow `60-84%`, red `<60%`).
- Update `src/ui/components/ProjectOverview.tsx`: 1-for-1 `% <80%` pill replacement, concise sub-line (`Avg peak X · N ≥80% · N compaction`), quiet `Running` / `Killed` badges only when non-idle.
- Update `src/ui/components/TokenBreakdownChart.tsx`: calibrated ceiling & `80%` lines, peak/headroom header, compaction badge (`-Xk`) distinct from `Miss`, clean tooltip breakdown (`Output: X (Y thinking · Z reply)` and `Window: X / Z (Y%)` when `liveContextTokens` differs from billed).
- Update `src/ui/components/ChatDetail.tsx`: keep 4-card KPI grid unchanged, concise `(X% thinking)` in Tokens & Cache card when present, calm `.db`-only strip on Timeline / Plugins & Tools tabs when `telemetrySource === "db_only"`.
- Update `src/ui/components/ModelBreakdown.tsx`: quiet `Think %` indicator rendered only when thinking telemetry exists in scope.
- Add minimal CSS rules in `src/ui/styles.css` respecting light/dark/high-contrast theme variables (`--accent`, `--ok`, `--warn`, `--err`, `--txt-tertiary`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd .worktrees/feat-antigravity-db-enrichment && npx tsc -p tsconfig.test.json && node --test dist-test/test/tokenBreakdownChart.test.js dist-test/test/analytics.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
cd .worktrees/feat-antigravity-db-enrichment
git add src/shared/types.ts src/server/analytics.ts src/ui/ test/tokenBreakdownChart.test.ts test/analytics.test.ts
git commit -m "feat(ui): surface calibrated ceilings, compaction markers, thinking share, and live status cleanly"
```

---

### Task 7: Worktree-Safe Test Fix, Bundle Rebuild & Full Verification

**Files:**
- Modify: `test/analytics.test.ts` (make `.git` root inference test worktree-safe)
- Rebuild: `dist/server/index.js`, `dist/server/sidecar.js`, `dist/ui/index.html`

**Interfaces:**
- Consumes: all changes from Tasks 1–6.
- Produces: rebuilt `dist/` bundles and 100% green test & version checks.

- [ ] **Step 1: Make the existing `.git` root test in `test/analytics.test.ts` worktree-safe**

In `test/analytics.test.ts` (`project inference finds .git roots and ignores ~/.gemini and /tmp paths`), test `findProjectRootForPath` against a temp fixture directory with a `.git` folder (or assert `resolveWorktreeMainRoot`-aware root) so the test passes reliably in both standard checkouts and git worktrees.

- [ ] **Step 2: Rebuild production bundles**

Run: `cd .worktrees/feat-antigravity-db-enrichment && npm run build`
Expected: Clean TypeScript check, Vite UI build, and esbuild server/sidecar bundle with exit code `0`.

- [ ] **Step 3: Run full test suite and version check**

Run: `cd .worktrees/feat-antigravity-db-enrichment && npm test && npm run version:check`
Expected: 100% of tests PASS (0 failures), zero external runtime dependencies verified by the zero-`node_modules` sidecar boot test, and `version:check` exits `0`.

- [ ] **Step 4: Audit diff against Global Constraints**

Run: `cd .worktrees/feat-antigravity-db-enrichment && git diff main...HEAD --stat && grep -rnE "(vscdb|vscode|statusLine|agyt|recycle)" src/ || echo "CLEAN_NO_VSCODE"`
Expected: `CLEAN_NO_VSCODE` (zero VS Code / `agy` statusLine / deletion leakage in `src/`).

- [ ] **Step 5: Commit rebuilt `dist/` and test fix**

```bash
cd .worktrees/feat-antigravity-db-enrichment
git add test/analytics.test.ts dist/
git commit -m "build: rebuild dist bundles and make git-root test worktree-safe"
```
