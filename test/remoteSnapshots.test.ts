import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import test from "node:test";
import { pathToFileURL } from "node:url";
import {
  buildConversationDetail,
  buildDashboardData,
  buildProjectDetail,
  projectDisplayName
} from "../src/server/analytics.js";
import {
  buildOpenDirectoryCommand,
  createTrackerAppService
} from "../src/server/appService.js";
import { TrackerDatabase, type PersistConversationInput } from "../src/server/db.js";
import {
  deleteRemoteHostConfig,
  getRemotesDir,
  getRemoteSyncStatusPath,
  getSavedRemoteHostsPath,
  indexRemoteMirrorToSnapshot,
  ingestRemoteSnapshots,
  isValidSqliteHeader,
  loadRemoteSyncStatuses,
  loadSavedRemoteHostConfigs,
  removeRemoteSnapshotFile,
  saveRemoteHostConfig,
  STALE_REMOTE_RUNNING_MS,
  writeRemoteSnapshotFile
} from "../src/server/remoteSnapshots.js";
import { createTrackerSidecarServer } from "../src/server/sidecar.js";
import {
  deriveHostIdFromSshTarget,
  formatHostLabel,
  isRemoteHost,
  LOCAL_HOST_ID,
  makeProjectKey,
  normalizeHostId
} from "../src/shared/hosts.js";

function loadDatabaseSync(): typeof DatabaseSyncType {
  const req = createRequire(import.meta.url);
  return (req("node:sqlite") as { DatabaseSync: typeof DatabaseSyncType }).DatabaseSync;
}

function reserveFreePort(): Promise<number> {
  return new Promise((resolvePromise, rejectPromise) => {
    const srv = net.createServer();
    srv.once("error", rejectPromise);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = addr && typeof addr === "object" ? addr.port : 0;
      srv.close(() => resolvePromise(port));
    });
  });
}

function makeConv(
  overrides: Partial<PersistConversationInput> & {
    conversationId: string;
    projectPath: string;
  }
): PersistConversationInput {
  const now = Date.now();
  return {
    hostId: LOCAL_HOST_ID,
    remoteProjectName: null,
    title: `Chat ${overrides.conversationId}`,
    titleSource: "prompt",
    firstPromptPreview: "hello world",
    surface: "antigravity",
    transcriptPath: `/fake/${overrides.conversationId}/transcript.jsonl`,
    projectSource: "hook",
    parentConversationId: null,
    subagentRole: null,
    subagentType: null,
    startedAtMs: now - 60_000,
    endedAtMs: now - 10_000,
    terminationReason: "stop",
    models: ["gemini-4-neon"],
    slashCommands: [],
    skillsUsed: [],
    hasLiveHooks: false,
    hasTokenTelemetry: true,
    inputTokens: 1000,
    cacheReadTokens: 4000,
    outputTokens: 500,
    peakContextTokens: 5000,
    telemetrySource: "transcript",
    contextLimitTokens: 256_000,
    peakLiveContextTokens: 5000,
    peakFillRatio: 5000 / 256_000,
    thinkingTokens: 200,
    responseTokens: 300,
    compactionCount: 0,
    runStatus: "idle",
    dbMtimeMs: now - 10_000,
    dbWalSize: 0,
    activeMs: 5000,
    modelMs: 4000,
    toolWallMs: 1000,
    toolSumMs: 1000,
    userIdleMs: 0,
    wallClockMs: 50_000,
    errorCount: 0,
    turns: [
      {
        turnIndex: 0,
        promptPreview: "hello world",
        slashCommand: null,
        startedAtMs: now - 60_000,
        endedAtMs: now - 10_000,
        activeMs: 5000,
        modelMs: 4000,
        toolWallMs: 1000,
        userIdleBeforeMs: 0,
        inputTokens: 1000,
        cacheReadTokens: 4000,
        outputTokens: 500,
        cacheHitRatio: 0.8
      }
    ],
    plannerSteps: [
      {
        stepIndex: 0,
        turnIndex: 0,
        model: "gemini-4-neon",
        createdAtMs: now - 55_000,
        completedAtMs: now - 51_000,
        modelDurationMs: 4000,
        inputTokens: 1000,
        cacheReadTokens: 4000,
        outputTokens: 500,
        totalContextTokens: 5000,
        cacheHitRatio: 0.8,
        isCacheMiss: false,
        cacheMissCause: null,
        thinkingChars: 100,
        contentChars: 100,
        toolCallCount: 1,
        status: "done",
        attributedSummary: "Read file",
        liveContextTokens: 5000,
        contextLimitTokens: 256_000,
        thinkingTokens: 200,
        responseTokens: 300,
        isCompaction: false,
        compactedTokens: 0
      }
    ],
    toolCalls: [
      {
        stepIndex: 1,
        plannerStepIndex: 0,
        turnIndex: 0,
        toolCallId: `tc-${overrides.conversationId}`,
        toolName: "read_file",
        category: "file_read",
        mcpServer: null,
        skillName: null,
        skillPlugin: null,
        targetPath: `${overrides.projectPath}/src/index.ts`,
        childConversationId: null,
        startedAtMs: now - 50_000,
        completedAtMs: now - 49_000,
        durationMs: 1000,
        argsPreview: "src/index.ts",
        resultBytes: 200,
        estResultTokens: 50,
        attributedInputTokens: 50,
        compoundedCacheTokens: 100,
        isError: false,
        errorPreview: null
      }
    ],
    diagnostics: [],
    filesTouched: [
      {
        path: `${overrides.projectPath}/src/index.ts`,
        reads: 1,
        edits: 0,
        creates: 0,
        totalBytesRead: 200,
        directTokens: 50,
        compoundedCacheTokens: 100,
        lastTouchedAtMs: now - 49_000
      }
    ],
    indexedAtMs: now,
    ...overrides
  };
}

function exportDbBuffer(dataDir: string, db: TrackerDatabase): Buffer {
  const outPath = path.join(dataDir, `export-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`);
  const escaped = outPath.replace(/'/g, "''");
  db.db.exec(`VACUUM INTO '${escaped}'`);
  const buf = fs.readFileSync(outPath);
  fs.unlinkSync(outPath);
  return buf;
}

test("shared host helpers normalize, derive SSH host IDs, and reject invalid names", () => {
  assert.equal(normalizeHostId("DevBox.sqlite"), "devbox");
  assert.equal(normalizeHostId("ssh:GPU_1.db"), "gpu_1");
  assert.equal(normalizeHostId("prod web 01"), "prod-web-01");
  assert.equal(normalizeHostId("local"), null);
  assert.equal(normalizeHostId("ALL"), null);
  assert.equal(normalizeHostId("../evil"), null);
  assert.equal(normalizeHostId("a/b"), null);
  assert.equal(normalizeHostId("a\\b"), null);
  assert.equal(normalizeHostId(".."), null);
  assert.equal(normalizeHostId("host\0name"), null);
  assert.equal(normalizeHostId(""), null);

  assert.equal(deriveHostIdFromSshTarget("alice@devbox.internal:2222"), "devbox.internal");
  assert.equal(deriveHostIdFromSshTarget("ssh://ubuntu@ml-box"), "ml-box");
  assert.equal(deriveHostIdFromSshTarget("prod-box"), "prod-box");

  assert.equal(isRemoteHost("local"), false);
  assert.equal(isRemoteHost(null), false);
  assert.equal(isRemoteHost("devbox"), true);

  assert.equal(formatHostLabel("local"), "Local");
  assert.equal(formatHostLabel("devbox", "Dev Box"), "Dev Box");
  assert.equal(formatHostLabel("devbox"), "devbox");

  assert.equal(makeProjectKey("/home/dev/app", "local"), "/home/dev/app");
  assert.equal(makeProjectKey("/home/dev/app", "devbox"), "devbox::/home/dev/app");
});

test("TrackerDatabase migrates legacy DBs without host_id/project_name/remote_hosts", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-migrate-host-"));
  const DatabaseSync = loadDatabaseSync();
  try {
    const dbPath = path.join(tmp, "tracker.sqlite");
    const raw = new DatabaseSync(dbPath);
    raw.exec(`
      CREATE TABLE conversations (
        conversation_id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        surface TEXT NOT NULL,
        transcript_path TEXT NOT NULL,
        project_path TEXT NOT NULL,
        project_source TEXT NOT NULL,
        parent_conversation_id TEXT,
        subagent_role TEXT,
        subagent_type TEXT,
        started_at_ms INTEGER NOT NULL,
        ended_at_ms INTEGER NOT NULL,
        termination_reason TEXT,
        models_json TEXT NOT NULL,
        slash_commands_json TEXT NOT NULL,
        skills_used_json TEXT NOT NULL,
        input_tokens INTEGER NOT NULL DEFAULT 0,
        cache_read_tokens INTEGER NOT NULL DEFAULT 0,
        output_tokens INTEGER NOT NULL DEFAULT 0,
        peak_context_tokens INTEGER NOT NULL DEFAULT 0,
        active_ms INTEGER NOT NULL DEFAULT 0,
        model_ms INTEGER NOT NULL DEFAULT 0,
        tool_wall_ms INTEGER NOT NULL DEFAULT 0,
        tool_sum_ms INTEGER NOT NULL DEFAULT 0,
        user_idle_ms INTEGER NOT NULL DEFAULT 0,
        wall_clock_ms INTEGER NOT NULL DEFAULT 0,
        error_count INTEGER NOT NULL DEFAULT 0,
        indexed_at_ms INTEGER NOT NULL
      );
      INSERT INTO conversations (
        conversation_id, title, surface, transcript_path, project_path, project_source,
        started_at_ms, ended_at_ms, models_json, slash_commands_json, skills_used_json, indexed_at_ms
      ) VALUES (
        'legacy-conv-1', 'Legacy Chat', 'antigravity', '/tmp/t.jsonl', '/work/legacy', 'hook',
        1000, 2000, '["gemini-4-neon"]', '[]', '[]', 2000
      );
    `);
    raw.close();

    const db = new TrackerDatabase(tmp);
    const rec = db.getConversationRecord("legacy-conv-1");
    assert.ok(rec);
    assert.equal(rec.hostId, LOCAL_HOST_ID);
    assert.equal(rec.remoteProjectName, null);
    assert.deepEqual(db.getRemoteHosts(), []);
    db.close();
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("ingestRemoteSnapshots imports, skips unchanged, prunes deleted, handles older schemas, prevents loops, protects local rows, and enforces security guards", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-remote-ingest-"));
  const DatabaseSync = loadDatabaseSync();
  try {
    const localDir = path.join(tmp, "local");
    const remoteDir = path.join(tmp, "remote");
    const localDb = new TrackerDatabase(localDir);
    const remoteDb = new TrackerDatabase(remoteDir);

    // Seed local conversation
    localDb.upsertConversation(
      makeConv({
        conversationId: "conv-local-1",
        projectPath: "/home/dev/app",
        title: "Local App Chat",
        remoteProjectName: "LocalApp"
      })
    );

    // Seed remote conversations: one owned by remote, one fake already-imported host_id, one colliding with local ID, one running
    remoteDb.upsertConversation(
      makeConv({
        conversationId: "conv-rem-1",
        hostId: LOCAL_HOST_ID,
        projectPath: "/home/dev/app",
        title: "Remote App Chat",
        remoteProjectName: "RemoteApp",
        runStatus: "running",
        lifecycleStatus: "archived",
        inputTokens: 2000,
        cacheReadTokens: 8000,
        outputTokens: 1000
      })
    );
    remoteDb.upsertConversation(
      makeConv({
        conversationId: "conv-rem-2",
        hostId: LOCAL_HOST_ID,
        projectPath: "/srv/ml",
        title: "ML Job Chat",
        remoteProjectName: "MLService",
        lifecycleStatus: "deleted"
      })
    );
    // Re-import loop row (non-local host_id inside remote DB) — MUST be ignored
    remoteDb.upsertConversation(
      makeConv({
        conversationId: "conv-loop-row",
        hostId: "other-box",
        projectPath: "/srv/other",
        title: "Should Not Reimport"
      })
    );
    // Colliding local ID inside remote DB — MUST NOT overwrite local row
    remoteDb.upsertConversation(
      makeConv({
        conversationId: "conv-local-1",
        hostId: LOCAL_HOST_ID,
        projectPath: "/evil/overwrite",
        title: "Overwrite Attempt"
      })
    );

    const snapshotBytes = exportDbBuffer(remoteDir, remoteDb);
    assert.equal(isValidSqliteHeader(snapshotBytes), true);

    const written = writeRemoteSnapshotFile(localDir, "devbox", snapshotBytes);
    // Backdate mtime > 10m to test stale running -> idle downgrade
    const oldTime = (Date.now() - STALE_REMOTE_RUNNING_MS - 60_000) / 1000;
    fs.utimesSync(written.filePath, oldTime, oldTime);

    const stats1 = ingestRemoteSnapshots(localDb, localDir);
    assert.equal(stats1.snapshotsDiscovered, 1);
    assert.equal(stats1.snapshotsImported, 1);
    assert.equal(stats1.conversationsImported, 2);

    // Local conversation untouched
    const localRec = localDb.getConversationRecord("conv-local-1");
    assert.equal(localRec?.hostId, LOCAL_HOST_ID);
    assert.equal(localRec?.title, "Local App Chat");
    // Re-import loop row ignored
    assert.equal(localDb.getConversationRecord("conv-loop-row"), null);
    // Stale running downgraded to idle; lifecycle_status preserved across snapshots
    const rem1 = localDb.getConversationRecord("conv-rem-1");
    assert.equal(rem1?.hostId, "devbox");
    assert.equal(rem1?.runStatus, "idle");
    assert.equal(rem1?.lifecycleStatus, "archived");
    assert.equal(rem1?.remoteProjectName, "RemoteApp");
    assert.equal(localDb.getConversationRecord("conv-rem-2")?.lifecycleStatus, "deleted");

    // Incremental skip when unchanged
    const stats2 = ingestRemoteSnapshots(localDb, localDir);
    assert.equal(stats2.snapshotsImported, 0);

    // Local manual project override persists across forced re-import
    localDb.setProjectOverride("conv-rem-2", "/custom/override-ml");
    // Also remove conv-rem-1 from remote and re-export to verify pruning
    remoteDb.db.prepare("DELETE FROM conversations WHERE conversation_id = 'conv-rem-1'").run();
    const snapshotBytes2 = exportDbBuffer(remoteDir, remoteDb);
    writeRemoteSnapshotFile(localDir, "devbox", snapshotBytes2);
    const stats3 = ingestRemoteSnapshots(localDb, localDir, { forceHostId: "devbox" });
    assert.equal(stats3.snapshotsImported, 1);
    assert.equal(stats3.conversationsImported, 1);
    assert.equal(localDb.getConversationRecord("conv-rem-1"), null);
    assert.equal(localDb.getConversationRecord("conv-rem-2")?.projectPath, "/custom/override-ml");
    assert.equal(localDb.getConversationRecord("conv-rem-2")?.projectSource, "manual");

    // Sidebar sync never touches remote rows
    const sidebarMap = new Map([
      ["conv-rem-2", { title: "Local Sidebar Hijack", isCustomTitle: true, projectId: "p1" }],
      ["conv-local-1", { title: "Updated Local Sidebar", isCustomTitle: true, projectId: "p1" }]
    ]);
    assert.equal(localDb.syncSidebarTitles(sidebarMap), 1);
    assert.equal(localDb.getConversationRecord("conv-rem-2")?.title, "ML Job Chat");
    assert.equal(localDb.getConversationRecord("conv-local-1")?.title, "Updated Local Sidebar");

    // Older schema remote DB (missing host_id, project_name, error_triage_json, swarm_role, seq_index)
    const oldSchemaPath = path.join(getRemotesDir(localDir), "legacybox.sqlite");
    const oldDb = new DatabaseSync(oldSchemaPath);
    oldDb.exec(`
      CREATE TABLE conversations (
        conversation_id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        surface TEXT NOT NULL,
        transcript_path TEXT NOT NULL,
        project_path TEXT NOT NULL,
        project_source TEXT NOT NULL,
        started_at_ms INTEGER NOT NULL,
        ended_at_ms INTEGER NOT NULL,
        models_json TEXT NOT NULL,
        slash_commands_json TEXT NOT NULL,
        skills_used_json TEXT NOT NULL,
        input_tokens INTEGER NOT NULL DEFAULT 0,
        cache_read_tokens INTEGER NOT NULL DEFAULT 0,
        output_tokens INTEGER NOT NULL DEFAULT 0,
        peak_context_tokens INTEGER NOT NULL DEFAULT 0,
        active_ms INTEGER NOT NULL DEFAULT 0,
        model_ms INTEGER NOT NULL DEFAULT 0,
        tool_wall_ms INTEGER NOT NULL DEFAULT 0,
        tool_sum_ms INTEGER NOT NULL DEFAULT 0,
        user_idle_ms INTEGER NOT NULL DEFAULT 0,
        wall_clock_ms INTEGER NOT NULL DEFAULT 0,
        error_count INTEGER NOT NULL DEFAULT 0,
        indexed_at_ms INTEGER NOT NULL
      );
      CREATE TABLE turns (
        conversation_id TEXT NOT NULL,
        turn_index INTEGER NOT NULL,
        prompt_preview TEXT NOT NULL,
        slash_command TEXT,
        started_at_ms INTEGER NOT NULL,
        ended_at_ms INTEGER NOT NULL,
        active_ms INTEGER NOT NULL,
        model_ms INTEGER NOT NULL,
        tool_wall_ms INTEGER NOT NULL,
        user_idle_before_ms INTEGER NOT NULL,
        input_tokens INTEGER NOT NULL,
        cache_read_tokens INTEGER NOT NULL,
        output_tokens INTEGER NOT NULL
      );
      CREATE TABLE planner_steps (
        conversation_id TEXT NOT NULL,
        step_index INTEGER NOT NULL,
        turn_index INTEGER NOT NULL,
        model TEXT NOT NULL,
        created_at_ms INTEGER NOT NULL,
        completed_at_ms INTEGER,
        model_duration_ms INTEGER NOT NULL,
        input_tokens INTEGER NOT NULL,
        cache_read_tokens INTEGER NOT NULL,
        output_tokens INTEGER NOT NULL,
        total_context_tokens INTEGER NOT NULL,
        is_cache_miss INTEGER NOT NULL DEFAULT 0,
        cache_miss_cause TEXT,
        thinking_chars INTEGER NOT NULL DEFAULT 0,
        content_chars INTEGER NOT NULL DEFAULT 0,
        tool_call_count INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL,
        attributed_summary TEXT NOT NULL DEFAULT ''
      );
      CREATE TABLE tool_calls (
        conversation_id TEXT NOT NULL,
        step_index INTEGER NOT NULL,
        planner_step_index INTEGER NOT NULL,
        turn_index INTEGER NOT NULL,
        tool_call_id TEXT,
        tool_name TEXT NOT NULL,
        category TEXT NOT NULL,
        mcp_server TEXT,
        skill_name TEXT,
        skill_plugin TEXT,
        target_path TEXT,
        child_conversation_id TEXT,
        started_at_ms INTEGER,
        completed_at_ms INTEGER,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        args_preview TEXT NOT NULL DEFAULT '',
        result_bytes INTEGER NOT NULL DEFAULT 0,
        est_result_tokens INTEGER NOT NULL DEFAULT 0,
        attributed_input_tokens INTEGER NOT NULL DEFAULT 0,
        compounded_cache_tokens INTEGER NOT NULL DEFAULT 0,
        is_error INTEGER NOT NULL DEFAULT 0,
        error_preview TEXT
      );
      INSERT INTO conversations VALUES (
        'old-rem-1', 'Old Remote Chat', 'cli', '/remote/t.jsonl', '/opt/old-repo', 'hook',
        1000, 2000, '["gemini-4-neon"]', '[]', '[]', 500, 1000, 200, 1500, 3000, 2000, 1000, 1000, 0, 1000, 0, 2000
      );
    `);
    oldDb.close();

    // Corrupt non-SQLite file records lastError without breaking scan
    fs.writeFileSync(path.join(getRemotesDir(localDir), "corrupt.sqlite"), "not a sqlite database");
    // Symlink in remotes/ is skipped
    const outsideFile = path.join(tmp, "outside.sqlite");
    fs.writeFileSync(outsideFile, snapshotBytes2);
    try {
      fs.symlinkSync(outsideFile, path.join(getRemotesDir(localDir), "symlinked.sqlite"));
    } catch {
      // Symlinks may be restricted on some environments
    }
    // Security rejection in writeRemoteSnapshotFile
    assert.throws(() => writeRemoteSnapshotFile(localDir, "../evil", snapshotBytes2));
    assert.throws(() => writeRemoteSnapshotFile(localDir, "local", snapshotBytes2));
    assert.throws(() => writeRemoteSnapshotFile(localDir, "bad", Buffer.from("nope")));

    const stats4 = ingestRemoteSnapshots(localDb, localDir);
    assert.equal(stats4.snapshotsImported, 1);
    const oldImported = localDb.getConversationRecord("old-rem-1");
    assert.equal(oldImported?.hostId, "legacybox");
    assert.equal(oldImported?.remoteProjectName, "old-repo");
    const corruptMeta = localDb.getRemoteHosts().find((h) => h.hostId === "corrupt");
    assert.ok(corruptMeta?.lastError);
    assert.equal(localDb.getRemoteHosts().find((h) => h.hostId === "symlinked"), undefined);

    // Deleting file from remotes/ removes host rows on next scan
    assert.equal(removeRemoteSnapshotFile(localDir, "devbox"), true);
    const stats5 = ingestRemoteSnapshots(localDb, localDir);
    assert.equal(stats5.hostsRemoved, 1);
    assert.equal(localDb.getConversationRecord("conv-rem-2"), null);

    remoteDb.close();
    localDb.close();
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("multi-host analytics keep colliding project paths distinct, preserve remote project names, and slice by hostId", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-remote-analytics-"));
  try {
    const db = new TrackerDatabase(tmp);
    const now = Date.now();
    // Same path /home/dev/app on local, devbox, and gpu-1
    db.upsertConversation(
      makeConv({
        conversationId: "c-loc",
        hostId: LOCAL_HOST_ID,
        projectPath: "/home/dev/app",
        inputTokens: 1000,
        cacheReadTokens: 0,
        outputTokens: 100,
        startedAtMs: now - 5000,
        endedAtMs: now - 1000
      })
    );
    db.upsertConversation(
      makeConv({
        conversationId: "c-devbox",
        hostId: "devbox",
        projectPath: "/home/dev/app",
        remoteProjectName: "DevboxApp",
        inputTokens: 2000,
        cacheReadTokens: 0,
        outputTokens: 200,
        startedAtMs: now - 4000,
        endedAtMs: now - 500
      })
    );
    db.upsertConversation(
      makeConv({
        conversationId: "c-gpu",
        hostId: "gpu-1",
        projectPath: "/home/dev/app",
        remoteProjectName: "GpuApp",
        inputTokens: 4000,
        cacheReadTokens: 0,
        outputTokens: 400,
        startedAtMs: now - 3000,
        endedAtMs: now - 200
      })
    );
    db.upsertRemoteHost({
      hostId: "devbox",
      displayName: "devbox",
      sourceFile: "devbox.sqlite",
      fileSize: 1024,
      fileMtimeMs: now,
      lastSyncedAtMs: now,
      conversationCount: 1,
      lastError: null
    });
    db.upsertRemoteHost({
      hostId: "gpu-1",
      displayName: "GPU Box",
      sourceFile: "gpu-1.sqlite",
      fileSize: 2048,
      fileMtimeMs: now,
      lastSyncedAtMs: now,
      conversationCount: 1,
      lastError: null
    });

    assert.equal(
      projectDisplayName("/nonexistent/remote/repo", { isRemote: true, cachedName: "MyRemoteRepo" }),
      "MyRemoteRepo"
    );
    assert.equal(
      projectDisplayName("/nonexistent/remote/repo", { isRemote: true }),
      "repo"
    );

    const allDash = buildDashboardData(db, { preset: "all", hostId: "all" });
    assert.equal(allDash.projects.length, 3);
    assert.equal(allDash.totals.tokens.inputTokens, 7000);
    assert.equal(allDash.availableHosts?.length, 4); // all + local + devbox + gpu-1
    assert.equal(allDash.availableHosts?.[0].hostId, "all");
    assert.equal(allDash.availableHosts?.[0].chatCount, 3);

    const devboxDash = buildDashboardData(db, { preset: "all", hostId: "devbox" });
    assert.equal(devboxDash.projects.length, 1);
    assert.equal(devboxDash.projects[0].hostId, "devbox");
    assert.equal(devboxDash.projects[0].projectName, "DevboxApp");
    assert.equal(devboxDash.totals.tokens.inputTokens, 2000);
    assert.equal(devboxDash.availableHosts?.length, 4); // filter bar stays populated

    const projDetail = buildProjectDetail(db, "/home/dev/app", { hostId: "gpu-1" });
    assert.equal(projDetail?.summary.hostId, "gpu-1");
    assert.equal(projDetail?.summary.projectName, "GpuApp");
    assert.equal(projDetail?.chats.length, 1);

    const convDetail = buildConversationDetail(db, "c-devbox");
    assert.equal(convDetail?.summary.hostId, "devbox");
    assert.equal(convDetail?.summary.projectName, "DevboxApp");

    db.close();
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("appService and sidecar HTTP routes import >1 MiB remote snapshots, reject invalid payloads, and remove hosts", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-remote-api-"));
  const localDir = path.join(tmp, "local");
  const remoteDir = path.join(tmp, "remote");
  const uiHtmlPath = path.join(tmp, "index.html");
  fs.writeFileSync(uiHtmlPath, "<html><body>ok</body></html>");

  const localDb = new TrackerDatabase(localDir);
  const remoteDb = new TrackerDatabase(remoteDir);
  try {
    // Pad remote snapshot past 1 MiB to prove route-specific body limit works
    const bigPreview = "x".repeat(1_200_000);
    remoteDb.upsertConversation(
      makeConv({
        conversationId: "conv-big-1",
        projectPath: "/home/ubuntu/big",
        remoteProjectName: "BigRepo",
        firstPromptPreview: bigPreview
      })
    );
    const bigBuf = exportDbBuffer(remoteDir, remoteDb);
    assert.ok(bigBuf.length > 1024 * 1024, `expected >1 MiB snapshot, got ${bigBuf.length}`);

    const service = createTrackerAppService({
      db: localDb,
      dataDir: localDir,
      brainRoots: []
    });

    await assert.rejects(
      () =>
        service.importRemoteSnapshot({
          hostId: "local",
          sqliteBase64: bigBuf.toString("base64")
        }),
      /Invalid host ID/
    );
    await assert.rejects(
      () =>
        service.importRemoteSnapshot({
          hostId: "badhost",
          sqliteBase64: Buffer.from("not sqlite").toString("base64")
        }),
      /not a valid SQLite/
    );
    await assert.rejects(
      () => service.removeRemoteHost({ hostId: "local" }),
      /Invalid remote host ID/
    );

    const port = await reserveFreePort();
    const token = "test-secret-token";
    const created = await createTrackerSidecarServer({
      db: localDb,
      dataDir: localDir,
      brainRoots: [],
      uiHtmlPath,
      port,
      uiToken: token,
      forceStandalone: true
    });
    const handle = await created.start();
    try {
      const importRes = await fetch(`${handle.url}/api/import-remote-snapshot`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Sidecar-Token": token
        },
        body: JSON.stringify({
          hostId: "bigbox",
          displayName: "Big Box",
          sqliteBase64: bigBuf.toString("base64")
        })
      });
      assert.equal(importRes.status, 200);
      const importJson = (await importRes.json()) as {
        importedCount: number;
        host: { hostId: string; displayName: string };
        dashboard: { remoteHosts: Array<{ hostId: string }> };
      };
      assert.equal(importJson.importedCount, 1);
      assert.equal(importJson.host.hostId, "bigbox");
      assert.equal(importJson.dashboard.remoteHosts.length, 1);

      const removeRes = await fetch(`${handle.url}/api/remove-remote-host`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Sidecar-Token": token
        },
        body: JSON.stringify({ hostId: "bigbox", hostFilter: "bigbox" })
      });
      assert.equal(removeRes.status, 200);
      const removeJson = (await removeRes.json()) as {
        removedHostId: string;
        dashboard: { hostFilter: string; remoteHosts: Array<unknown> };
      };
      assert.equal(removeJson.removedHostId, "bigbox");
      assert.equal(removeJson.dashboard.hostFilter, "all");
      assert.equal(removeJson.dashboard.remoteHosts.length, 0);
    } finally {
      await handle.close();
    }
  } finally {
    remoteDb.close();
    localDb.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("scripts/sync-remote.mjs parses args and VACUUM INTO script captures uncheckpointed WAL rows", async () => {
  const repoRoot = path.resolve(import.meta.dirname, "../..");
  const syncMod = (await import(
    pathToFileURL(path.join(repoRoot, "scripts", "sync-remote.mjs")).href
  )) as {
    parseSyncArgs: (argv: string[]) => {
      sshTarget: string;
      hostId: string;
      remotePath: string | null;
      dataDir: string | null;
      dryRun: boolean;
    };
    buildRemoteVacuumScript: (remotePath?: string | null) => string;
  };

  const parsed = syncMod.parseSyncArgs([
    "ubuntu@gpu-01.example.com:2222",
    "--name",
    "gpu-box",
    "--remote-path",
    "/custom/tracker.sqlite",
    "--data-dir",
    "/local/data",
    "--dry-run"
  ]);
  assert.equal(parsed.sshTarget, "ubuntu@gpu-01.example.com:2222");
  assert.equal(parsed.hostId, "gpu-box");
  assert.equal(parsed.remotePath, "/custom/tracker.sqlite");
  assert.equal(parsed.dataDir, "/local/data");
  assert.equal(parsed.dryRun, true);
  assert.throws(() => syncMod.parseSyncArgs(["-oProxyCommand=bad"]));
  assert.throws(() => syncMod.parseSyncArgs(["devbox", "--name", "local"]));

  // Live WAL test: insert uncommitted/uncheckpointed WAL row while DB stays open
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-wal-sync-"));
  const DatabaseSync = loadDatabaseSync();
  const db = new TrackerDatabase(tmp);
  try {
    db.upsertConversation(
      makeConv({
        conversationId: "wal-conv-1",
        projectPath: "/srv/wal-repo",
        title: "Uncheckpointed WAL Chat"
      })
    );
    const script = syncMod.buildRemoteVacuumScript(db.dbPath);
    const res = spawnSync(process.execPath, ["-e", script], {
      encoding: null,
      maxBuffer: 32 * 1024 * 1024
    });
    assert.equal(res.status, 0, res.stderr?.toString("utf8"));
    assert.equal(isValidSqliteHeader(res.stdout), true);

    const outPath = path.join(tmp, "snapshot.sqlite");
    fs.writeFileSync(outPath, res.stdout);
    const verifyDb = new DatabaseSync(outPath, { readOnly: true });
    const row = verifyDb
      .prepare("SELECT title FROM conversations WHERE conversation_id = 'wal-conv-1'")
      .get() as { title?: string } | undefined;
    verifyDb.close();
    assert.equal(row?.title, "Uncheckpointed WAL Chat");
  } finally {
    db.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("SSR renders HostFilterBar, RemoteHostsModal, host badges, and suppresses local OpenChatIcon on remote chats", async () => {
  const repoRoot = path.resolve(import.meta.dirname, "../..");
  const rootReq = createRequire(path.join(repoRoot, "package.json"));
  let esbuild: typeof import("esbuild");
  try {
    esbuild = rootReq("esbuild");
  } catch {
    const vitePkgPath = rootReq.resolve("vite/package.json");
    const viteReq = createRequire(vitePkgPath);
    esbuild = viteReq("esbuild");
  }

  const tmpBase = path.join(repoRoot, "dist-test");
  fs.mkdirSync(tmpBase, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(tmpBase, "fr-remote-ssr-"));
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), "fr-remote-ssr-db-"));
  const db = new TrackerDatabase(dbDir);
  try {
    db.upsertConversation(
      makeConv({
        conversationId: "ssr-loc",
        hostId: LOCAL_HOST_ID,
        projectPath: "/local/app",
        title: "Local Chat"
      })
    );
    const localOnlyDash = buildDashboardData(db, { preset: "all" });

    db.upsertConversation(
      makeConv({
        conversationId: "ssr-rem",
        hostId: "devbox",
        projectPath: "/home/dev/app",
        remoteProjectName: "RemoteApp",
        title: "Remote Chat"
      })
    );
    db.upsertRemoteHost({
      hostId: "devbox",
      displayName: "devbox",
      sourceFile: "devbox.sqlite",
      fileSize: 4096,
      fileMtimeMs: Date.now(),
      lastSyncedAtMs: Date.now(),
      conversationCount: 1,
      lastError: null
    });
    const multiDash = buildDashboardData(db, { preset: "all" });
    const remoteProjDetail = buildProjectDetail(db, "/home/dev/app", { hostId: "devbox" })!;
    const remoteChatDetail = buildConversationDetail(db, "ssr-rem")!;

    const outFile = path.join(tmpDir, "remote-ui.mjs");
    await esbuild.build({
      stdin: {
        contents: [
          'export { AllProjectsView, ProjectDetailView } from "./src/ui/components/ProjectOverview.tsx";',
          'export { ChatDetailView } from "./src/ui/components/ChatDetail.tsx";',
          'export { HostFilterBar } from "./src/ui/components/HostFilterBar.tsx";',
          'export { RemoteHostsModal } from "./src/ui/components/RemoteHostsModal.tsx";'
        ].join("\n"),
        resolveDir: repoRoot,
        loader: "tsx"
      },
      outfile: outFile,
      bundle: true,
      platform: "node",
      format: "esm",
      external: ["react", "react-dom", "react-dom/*"]
    });

    const React = (await import("react")).default;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const ui = (await import(pathToFileURL(outFile).href)) as {
      AllProjectsView: React.ComponentType<Record<string, unknown>>;
      ProjectDetailView: React.ComponentType<Record<string, unknown>>;
      ChatDetailView: React.ComponentType<Record<string, unknown>>;
      HostFilterBar: React.ComponentType<Record<string, unknown>>;
      RemoteHostsModal: React.ComponentType<Record<string, unknown>>;
    };

    // HostFilterBar hidden when only local exists
    const singleHostHtml = renderToStaticMarkup(
      React.createElement(ui.AllProjectsView, {
        dashboard: localOnlyDash,
        onSelectProject: () => {},
        onSelectChat: () => {},
        onOpenSettings: () => {}
      })
    );
    assert.equal(singleHostHtml.includes("host-filter-bar"), false);

    // HostFilterBar and SSH badge shown when remote host exists
    const multiHostHtml = renderToStaticMarkup(
      React.createElement(ui.AllProjectsView, {
        dashboard: multiDash,
        hostFilter: "all",
        onSelectProject: () => {},
        onSelectChat: () => {},
        onOpenSettings: () => {},
        onOpenConversation: () => {}
      })
    );
    assert.ok(multiHostHtml.includes("host-filter-bar"));
    assert.ok(multiHostHtml.includes("All Hosts"));
    assert.ok(multiHostHtml.includes("SSH · devbox"));

    // ProjectDetailView shows SSH badge
    const projHtml = renderToStaticMarkup(
      React.createElement(ui.ProjectDetailView, {
        detail: remoteProjDetail,
        onSelectChat: () => {},
        onOpenSettings: () => {},
        onOpenConversation: () => {},
        onOpenFile: () => {}
      })
    );
    assert.ok(projHtml.includes("SSH · devbox"));

    // ChatDetailView shows SSH badge and omits local "Open chat" button
    const chatHtml = renderToStaticMarkup(
      React.createElement(ui.ChatDetailView, {
        detail: remoteChatDetail,
        knownProjects: [],
        canSendMessage: false,
        onAssignProject: async () => {},
        onSelectChat: () => {},
        onOpenSettings: () => {},
        onOpenConversation: () => {}
      })
    );
    assert.ok(chatHtml.includes("SSH · devbox"));
    assert.equal(chatHtml.includes("chat-open-btn"), false);

    // RemoteHostsModal renders unified SSH Hosts list, Save Host form, chat automation button, and dynamic script path
    const customScriptPath = "/custom/plugin/flight-recorder/scripts/sync-remote.mjs";
    const modalHtml = renderToStaticMarkup(
      React.createElement(ui.RemoteHostsModal, {
        remoteHosts: multiDash.remoteHosts ?? [],
        savedRemoteHosts: [
          {
            hostId: "gpu-1",
            sshTarget: "ubuntu@10.0.0.8",
            mode: "raw",
            transport: "auto",
            remotePath: null,
            remoteHome: null
          },
          {
            hostId: "devbox",
            sshTarget: "ubuntu@10.0.0.5",
            mode: "raw",
            transport: "auto",
            remotePath: null,
            remoteHome: null
          }
        ],
        remotesDir: "/tmp/fr/remotes",
        syncScriptPath: customScriptPath,
        importing: false,
        removingHostId: null,
        rescanning: false,
        onClose: () => {},
        onRescan: async () => {},
        onOpenRemotesDir: async () => {},
        onImportSnapshot: async () => {},
        onRemoveHost: async () => {},
        onSaveHostConfig: async () => {},
        onDeleteHostConfig: async () => {},
        onSetupAutomationInChat: () => {},
        onCopyText: () => {}
      })
    );
    assert.ok(modalHtml.includes("Remote SSH Hosts"));
    assert.ok(modalHtml.includes("SSH Hosts (2)"));
    assert.ok(modalHtml.includes("Save Host"));
    assert.ok(modalHtml.includes("Schedule Remote Data Sync"));
    assert.ok(modalHtml.includes("Set Up Scheduled Sync"));
    assert.equal(modalHtml.includes("Import Snapshot"), false);
    assert.equal(modalHtml.includes("Manual import"), false);
    assert.ok(modalHtml.includes("CLI Sync"));
    assert.ok(modalHtml.includes("ubuntu@10.0.0.8"));
    assert.ok(modalHtml.includes("SSH · gpu-1"));
    assert.ok(modalHtml.includes("ubuntu@10.0.0.5"));
    assert.ok(
      modalHtml.includes("Not synced yet · First sync runs on next 5-min automation tick")
    );
    assert.ok(modalHtml.includes("within 30s or on Refresh"));
    assert.ok(
      modalHtml.includes(
        "Newly saved hosts wait for the next tick unless you click Run Now in Automations"
      )
    );
    assert.ok(modalHtml.includes(">Refresh<"));
    assert.equal(
      modalHtml.match(/SSH · devbox/g)?.length ?? 0,
      1,
      "Expected devbox to appear once in the unified host list"
    );
    assert.ok(modalHtml.includes(customScriptPath));
    assert.equal(
      modalHtml.includes("~/.gemini/config/plugins/flight-recorder/scripts/sync-remote.mjs"),
      false
    );
    assert.ok(modalHtml.includes("sync-remote.mjs"));
    assert.ok(modalHtml.includes("SSH · devbox"));
    assert.ok(
      modalHtml.includes("Open Folder") ||
        modalHtml.includes("Open in Finder") ||
        modalHtml.includes("Open in Explorer"),
      "Expected open-folder button label inside CLI Sync"
    );

    const macModalHtml = renderToStaticMarkup(
      React.createElement(ui.RemoteHostsModal, {
        remoteHosts: multiDash.remoteHosts ?? [],
        savedRemoteHosts: [],
        remotesDir: "/Users/dev/Library/Application Support/flight-recorder/remotes",
        importing: false,
        removingHostId: null,
        onClose: () => {},
        onOpenRemotesDir: async () => {},
        onCopyText: () => {}
      })
    );
    assert.ok(macModalHtml.includes("Open in Finder"));

    const winModalHtml = renderToStaticMarkup(
      React.createElement(ui.RemoteHostsModal, {
        remoteHosts: multiDash.remoteHosts ?? [],
        savedRemoteHosts: [],
        remotesDir: "C:\\Users\\dev\\AppData\\Local\\flight-recorder\\remotes",
        importing: false,
        removingHostId: null,
        onClose: () => {},
        onOpenRemotesDir: async () => {},
        onCopyText: () => {}
      })
    );
    assert.ok(winModalHtml.includes("Open in Explorer"));

    const refreshingModalHtml = renderToStaticMarkup(
      React.createElement(ui.RemoteHostsModal, {
        remoteHosts: multiDash.remoteHosts ?? [],
        savedRemoteHosts: [],
        importing: false,
        removingHostId: null,
        rescanning: true,
        onClose: () => {},
        onRescan: async () => {},
        onImportSnapshot: async () => {},
        onCopyText: () => {}
      })
    );
    assert.ok(refreshingModalHtml.includes(">Refreshing...<"));
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(dbDir, { recursive: true, force: true });
  }
});

function encodeVarint(value: number): Buffer {
  let n = BigInt(value);
  const out: number[] = [];
  do {
    let byte = Number(n & 0x7fn);
    n >>= 7n;
    if (n > 0n) byte |= 0x80;
    out.push(byte);
  } while (n > 0n);
  return Buffer.from(out);
}

function encodeVarintField(tag: number, value: number): Buffer {
  return Buffer.concat([encodeVarint((tag << 3) | 0), encodeVarint(value)]);
}

function encodeBytesField(tag: number, data: Buffer | string): Buffer {
  const buf = typeof data === "string" ? Buffer.from(data, "utf8") : data;
  return Buffer.concat([encodeVarint((tag << 3) | 2), encodeVarint(buf.length), buf]);
}

test("indexRemoteMirrorToSnapshot indexes mirrored remote ~/.gemini/ (transcript + summary DB + db-only) incrementally without local disk probes", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-mirror-index-"));
  const DatabaseSync = loadDatabaseSync();
  try {
    const mirrorGemini = path.join(tmp, "remote-mirrors", "devbox", "gemini");
    const mirrorIndex = path.join(tmp, "remote-mirrors", "devbox", "index");
    const localDataDir = path.join(tmp, "local-data");
    const antigravityDir = path.join(mirrorGemini, "antigravity");
    const transcriptConvId = "11111111-1111-4111-8111-111111111111";
    const dbOnlyConvId = "22222222-2222-4222-8222-222222222222";

    const logsDir = path.join(
      antigravityDir,
      "brain",
      transcriptConvId,
      ".system_generated",
      "logs"
    );
    const convDbDir = path.join(antigravityDir, "conversations");
    fs.mkdirSync(logsDir, { recursive: true });
    fs.mkdirSync(convDbDir, { recursive: true });

    const transcriptLines = [
      {
        type: "USER_INPUT",
        status: "DONE",
        created_at: "2026-12-20T10:00:00Z",
        content: "<USER_REQUEST>\nInspect remote API latency\n</USER_REQUEST>"
      },
      {
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: "2026-12-20T10:00:02Z",
        completed_at: "2026-12-20T10:00:05Z",
        model: "gemini-4-neon",
        input_tokens: 1500,
        cache_read_tokens: 3000,
        output_tokens: 400,
        content: "Checking remote endpoints."
      }
    ];
    fs.writeFileSync(
      path.join(logsDir, "transcript_full.jsonl"),
      transcriptLines.map((l) => JSON.stringify(l)).join("\n") + "\n"
    );

    const summaryDb = new DatabaseSync(
      path.join(antigravityDir, "conversation_summaries.db")
    );
    summaryDb.exec(`
      CREATE TABLE conversation_summaries (
        conversation_id TEXT PRIMARY KEY,
        title TEXT,
        preview TEXT,
        step_count INTEGER,
        last_modified_time TEXT,
        workspace_uris TEXT,
        project_id TEXT
      );
    `);
    summaryDb
      .prepare(
        "INSERT INTO conversation_summaries VALUES (?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        transcriptConvId,
        "Remote API Latency",
        "Inspect remote API latency",
        2,
        "2026-12-20T10:00:05Z",
        JSON.stringify(["file:///home/ubuntu/remote-api"]),
        "proj-remote-1"
      );
    summaryDb
      .prepare(
        "INSERT INTO conversation_summaries VALUES (?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        dbOnlyConvId,
        "Remote DB-Only Chat",
        "DB only",
        1,
        "2026-12-20T10:05:00Z",
        JSON.stringify(["file:///home/ubuntu/remote-api"]),
        "proj-remote-1"
      );
    summaryDb.close();

    const dbOnlyPath = path.join(convDbDir, `${dbOnlyConvId}.db`);
    const dbOnly = new DatabaseSync(dbOnlyPath);
    dbOnly.exec("CREATE TABLE gen_metadata (idx INTEGER PRIMARY KEY, data BLOB)");
    const stepPayload = encodeBytesField(
      1,
      Buffer.concat([
        encodeBytesField(
          4,
          Buffer.concat([
            encodeVarintField(2, 1200),
            encodeVarintField(5, 4800),
            encodeVarintField(3, 350)
          ])
        ),
        encodeBytesField(
          12,
          Buffer.concat([encodeVarintField(1, 3), encodeVarintField(2, 0)])
        ),
        encodeBytesField(19, "gemini-4-neon")
      ])
    );
    dbOnly
      .prepare("INSERT INTO gen_metadata (idx, data) VALUES (?, ?)")
      .run(0, stepPayload);
    dbOnly.close();

    // First run indexes both transcript and db-only conversation.
    const res1 = await indexRemoteMirrorToSnapshot({
      mirrorGeminiDir: mirrorGemini,
      mirrorIndexDir: mirrorIndex,
      dataDir: localDataDir,
      hostId: "devbox",
      remoteHomeDir: "/home/ubuntu"
    });
    assert.equal(res1.hostId, "devbox");
    assert.equal(res1.conversationCount, 2);
    assert.equal(res1.transcriptsIndexed, 2);
    assert.equal(res1.transcriptsSkipped, 0);
    assert.ok(fs.existsSync(res1.snapshotPath));

    // Second run skips both unchanged items incrementally.
    const res2 = await indexRemoteMirrorToSnapshot({
      mirrorGeminiDir: mirrorGemini,
      mirrorIndexDir: mirrorIndex,
      dataDir: localDataDir,
      hostId: "devbox",
      remoteHomeDir: "/home/ubuntu"
    });
    assert.equal(res2.transcriptsIndexed, 0);
    assert.equal(res2.transcriptsSkipped, 2);

    // Local DB ingests snapshot and keeps remote projectPath & basename without probing disk.
    const localDb = new TrackerDatabase(localDataDir);
    const ingest = ingestRemoteSnapshots(localDb, localDataDir);
    assert.equal(ingest.snapshotsImported, 1);
    assert.equal(ingest.conversationsImported, 2);

    const dash = buildDashboardData(localDb, { preset: "all" });
    assert.equal(dash.projects.length, 1);
    assert.equal(dash.projects[0].hostId, "devbox");
    assert.equal(dash.projects[0].projectPath, "/home/ubuntu/remote-api");
    assert.equal(dash.projects[0].projectName, "remote-api");
    assert.equal(dash.projects[0].chatCount, 2);
    localDb.close();
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("scripts/sync-remote.mjs supports multi-host aliases, zero-install rsync filtering, tar validation, saved hosts, and sidecar bundle export", async () => {
  const repoRoot = path.resolve(import.meta.dirname, "../..");
  const syncMod = (await import(
    pathToFileURL(path.join(repoRoot, "scripts", "sync-remote.mjs")).href
  )) as {
    parseSyncArgs: (argv: string[]) => {
      targets: Array<{ hostId: string; sshTarget: string }>;
      mode: string;
      transport: string;
      save: boolean;
      all: boolean;
    };
    buildRsyncArgs: (opts: {
      source: string;
      destDir: string;
      sshBin?: string | null;
      deleteExtra?: boolean;
    }) => string[];
    buildRemoteTarShellCommand: (remoteHome?: string | null) => string;
    validateTarEntries: (entries: string[]) => string[];
    saveSyncHost: (
      dataDir: string,
      entry: {
        hostId: string;
        sshTarget: string;
        mode: string;
        transport: string;
        remotePath: string | null;
        remoteHome: string | null;
      }
    ) => Array<{ hostId: string; sshTarget: string }>;
    loadSavedSyncHosts: (dataDir: string) => Array<{
      hostId: string;
      sshTarget: string;
      mode: string;
      transport: string;
    }>;
  };

  // Multi-host & alias parsing
  const multi = syncMod.parseSyncArgs([
    "devbox",
    "gpu=ubuntu@10.0.0.8:2222",
    "--mode",
    "raw",
    "--transport",
    "rsync",
    "--save"
  ]);
  assert.deepEqual(multi.targets, [
    { hostId: "devbox", sshTarget: "devbox" },
    { hostId: "gpu", sshTarget: "ubuntu@10.0.0.8:2222" }
  ]);
  assert.equal(multi.mode, "raw");
  assert.equal(multi.transport, "rsync");
  assert.equal(multi.save, true);

  const allArgs = syncMod.parseSyncArgs(["--all"]);
  assert.equal(allArgs.all, true);

  assert.throws(() => syncMod.parseSyncArgs(["a", "b", "--name", "dup"]));
  assert.throws(() => syncMod.parseSyncArgs(["--all", "devbox"]));
  assert.throws(() => syncMod.parseSyncArgs(["devbox", "--mode", "ftp"]));
  assert.throws(() => syncMod.parseSyncArgs(["devbox", "--transport", "scp"]));

  // Tar entry traversal validation
  assert.deepEqual(
    syncMod.validateTarEntries([
      "./antigravity/conversation_summaries.db",
      "antigravity/brain/abc/.system_generated/logs/transcript_full.jsonl",
      "antigravity-cli/conversations/123.db"
    ]),
    [
      "antigravity/conversation_summaries.db",
      "antigravity/brain/abc/.system_generated/logs/transcript_full.jsonl",
      "antigravity-cli/conversations/123.db"
    ]
  );
  assert.throws(() => syncMod.validateTarEntries(["/etc/passwd"]));
  assert.throws(() => syncMod.validateTarEntries(["../escape"]));
  assert.throws(() => syncMod.validateTarEntries(["antigravity/../../escape"]));
  assert.throws(() => syncMod.validateTarEntries(["config/secrets.json"]));

  // Real local rsync (macOS openrsync) include/exclude check
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-rsync-test-"));
  try {
    const srcGemini = path.join(tmp, "src-gemini");
    const dstGemini = path.join(tmp, "dst-gemini");
    fs.mkdirSync(
      path.join(srcGemini, "antigravity", "brain", "c1", ".system_generated", "logs"),
      { recursive: true }
    );
    fs.mkdirSync(
      path.join(srcGemini, "antigravity", "brain", "c1", ".system_generated", "swarm"),
      { recursive: true }
    );
    fs.mkdirSync(
      path.join(srcGemini, "antigravity", "brain", "c1", "browser_sandbox"),
      { recursive: true }
    );
    fs.mkdirSync(path.join(srcGemini, "antigravity", "conversations"), {
      recursive: true
    });
    fs.mkdirSync(path.join(srcGemini, "config"), { recursive: true });

    fs.writeFileSync(
      path.join(srcGemini, "antigravity", "conversation_summaries.db"),
      "sum"
    );
    fs.writeFileSync(
      path.join(srcGemini, "antigravity", "conversations", "c1.db"),
      "conv"
    );
    fs.writeFileSync(
      path.join(
        srcGemini,
        "antigravity",
        "brain",
        "c1",
        ".system_generated",
        "logs",
        "transcript_full.jsonl"
      ),
      "{}\n"
    );
    fs.writeFileSync(
      path.join(
        srcGemini,
        "antigravity",
        "brain",
        "c1",
        ".system_generated",
        "swarm",
        "plan.json"
      ),
      "{}"
    );
    // Heavy/sensitive files that MUST be excluded
    fs.writeFileSync(
      path.join(srcGemini, "antigravity", "brain", "c1", "browser_sandbox", "huge.png"),
      "img"
    );
    fs.writeFileSync(path.join(srcGemini, "config", "oauth.json"), "secret");

    const rsyncArgs = syncMod.buildRsyncArgs({
      source: srcGemini,
      destDir: dstGemini,
      deleteExtra: true
    });
    assert.ok(rsyncArgs.includes("--include=/antigravity/conversation_summaries.db"));
    assert.ok(rsyncArgs.includes("--include=/antigravity/annotations/"));
    assert.ok(rsyncArgs.includes("--include=/antigravity/annotations/*.pbtxt"));
    assert.ok(rsyncArgs.includes("--exclude=*"));
    assert.match(syncMod.buildRemoteTarShellCommand(), /"\$s"\/annotations\/\*\.pbtxt/);

    const hasRsync = !spawnSync("rsync", ["--version"], { stdio: "ignore" }).error;
    if (hasRsync) {
      const rsyncRes = spawnSync("rsync", rsyncArgs, { encoding: "utf8" });
      assert.equal(rsyncRes.status, 0, rsyncRes.stderr || rsyncRes.stdout);

      assert.ok(
        fs.existsSync(path.join(dstGemini, "antigravity", "conversation_summaries.db"))
      );
      assert.ok(
        fs.existsSync(path.join(dstGemini, "antigravity", "conversations", "c1.db"))
      );
      assert.ok(
        fs.existsSync(
          path.join(
            dstGemini,
            "antigravity",
            "brain",
            "c1",
            ".system_generated",
            "logs",
            "transcript_full.jsonl"
          )
        )
      );
      assert.ok(
        fs.existsSync(
          path.join(
            dstGemini,
            "antigravity",
            "brain",
            "c1",
            ".system_generated",
            "swarm",
            "plan.json"
          )
        )
      );
      assert.equal(
        fs.existsSync(
          path.join(dstGemini, "antigravity", "brain", "c1", "browser_sandbox", "huge.png")
        ),
        false
      );
      assert.equal(fs.existsSync(path.join(dstGemini, "config", "oauth.json")), false);
    }

    // Saved hosts round-trip & 0600 permissions
    const savedDir = path.join(tmp, "saved");
    syncMod.saveSyncHost(savedDir, {
      hostId: "gpu-1",
      sshTarget: "ubuntu@10.0.0.8:2222",
      mode: "raw",
      transport: "auto",
      remotePath: null,
      remoteHome: "/home/ubuntu"
    });
    const loaded = syncMod.loadSavedSyncHosts(savedDir);
    assert.equal(loaded.length, 1);
    assert.equal(loaded[0].hostId, "gpu-1");
    assert.equal(loaded[0].mode, "raw");
    if (process.platform !== "win32") {
      const mode = fs.statSync(path.join(savedDir, "remote-hosts.json")).mode & 0o777;
      assert.equal(mode, 0o600);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  // Verify built dist/server/sidecar.js exports indexRemoteMirrorToSnapshot
  const sidecarBundlePath = path.join(repoRoot, "dist", "server", "sidecar.js");
  const sidecarBundle = (await import(pathToFileURL(sidecarBundlePath).href)) as {
    indexRemoteMirrorToSnapshot?: unknown;
  };
  assert.equal(typeof sidecarBundle.indexRemoteMirrorToSnapshot, "function");
});

test("scripts/sync-remote.mjs --install-automation builds and writes a disabled Antigravity native schedule sidecar without touching config.json", async () => {
  const repoRoot = path.resolve(import.meta.dirname, "../..");
  const syncMod = (await import(
    pathToFileURL(path.join(repoRoot, "scripts", "sync-remote.mjs")).href
  )) as {
    parseSyncArgs: (argv: string[]) => {
      installAutomation: boolean;
      schedule: string;
      timezone: string | null;
      automationId: string;
      configDir: string | null;
    };
    buildAutomationSidecarConfig: (opts: {
      schedule?: string;
      timezone?: string | null;
      nodeBin?: string;
      scriptPath?: string;
      dataDir?: string;
      displayName?: string;
    }) => {
      builtin: string;
      args: string[];
      restart_policy: string;
      display_name: string;
      description: string;
      sandbox: { read_write_paths: string[] };
    };
    installNativeAutomation: (opts: {
      configDir: string;
      automationId?: string;
      schedule?: string;
      timezone?: string | null;
      nodeBin?: string;
      scriptPath?: string;
      dataDir?: string;
    }) => {
      automationId: string;
      sidecarPath: string;
      config: { builtin: string; args: string[]; restart_policy: string };
    };
  };

  const parsed = syncMod.parseSyncArgs([
    "--install-automation",
    "--schedule",
    "*/5 * * * *",
    "--timezone",
    "America/Toronto",
    "--automation-id",
    "fr-sync-test",
    "--config-dir",
    "/tmp/cfg"
  ]);
  assert.equal(parsed.installAutomation, true);
  assert.equal(parsed.schedule, "*/5 * * * *");
  assert.equal(parsed.timezone, "America/Toronto");
  assert.equal(parsed.automationId, "fr-sync-test");
  assert.equal(parsed.configDir, "/tmp/cfg");

  assert.throws(() =>
    syncMod.parseSyncArgs(["--install-automation", "--schedule", "bad cron"])
  );
  assert.throws(() =>
    syncMod.parseSyncArgs(["--install-automation", "--automation-id", "BAD_ID"])
  );

  // Prefixing CRON_TZ does not double-prefix
  const prefixed = syncMod.buildAutomationSidecarConfig({
    schedule: "CRON_TZ=UTC 0 * * * *",
    timezone: "America/Toronto",
    nodeBin: "/usr/local/bin/node",
    scriptPath: "/opt/fr/scripts/sync-remote.mjs",
    dataDir: "/tmp/fr-data"
  });
  assert.equal(prefixed.args[0], "CRON_TZ=UTC 0 * * * *");
  assert.equal(prefixed.builtin, "schedule");
  assert.equal(prefixed.restart_policy, "always");
  assert.deepEqual(prefixed.args.slice(1), [
    "/usr/local/bin/node",
    path.resolve("/opt/fr/scripts/sync-remote.mjs"),
    "--all"
  ]);
  assert.deepEqual(prefixed.sandbox.read_write_paths, [path.resolve("/tmp/fr-data")]);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-auto-install-"));
  try {
    const res = syncMod.installNativeAutomation({
      configDir: tmp,
      automationId: "flight-recorder-remote-sync",
      schedule: "*/5 * * * *",
      timezone: "America/Toronto",
      nodeBin: "/opt/homebrew/bin/node",
      scriptPath: "/opt/fr/scripts/sync-remote.mjs",
      dataDir: path.join(tmp, "data")
    });
    assert.ok(fs.existsSync(res.sidecarPath));
    assert.equal(fs.existsSync(path.join(tmp, "config.json")), false);

    const written = JSON.parse(fs.readFileSync(res.sidecarPath, "utf8")) as {
      builtin: string;
      args: string[];
      restart_policy: string;
    };
    assert.equal(written.builtin, "schedule");
    assert.equal(written.args[0], "CRON_TZ=America/Toronto */5 * * * *");
    assert.equal(written.restart_policy, "always");
    if (process.platform !== "win32") {
      const mode = fs.statSync(res.sidecarPath).mode & 0o777;
      assert.equal(mode, 0o600);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("saved remote SSH host configs persist atomically with validation and sidecar CRUD endpoints", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-saved-hosts-"));
  const dataDir = path.join(tmp, "data");
  const fakePluginRoot = path.join(tmp, "custom-plugin");
  const uiHtmlPath = path.join(tmp, "index.html");
  fs.writeFileSync(uiHtmlPath, "<html><body>ok</body></html>");

  const db = new TrackerDatabase(dataDir);
  try {
    // Direct helper round-trip & validation
    assert.throws(() =>
      saveRemoteHostConfig(dataDir, { sshTarget: "-oProxyCommand=evil" })
    );
    assert.throws(() =>
      saveRemoteHostConfig(dataDir, { sshTarget: "ubuntu@host bad" })
    );
    assert.throws(() =>
      saveRemoteHostConfig(dataDir, { sshTarget: "ubuntu@host\n" })
    );
    assert.throws(() =>
      saveRemoteHostConfig(dataDir, { sshTarget: "devbox", hostId: "local" })
    );
    assert.throws(() =>
      saveRemoteHostConfig(dataDir, { sshTarget: "devbox", hostId: "all" })
    );

    const saved1 = saveRemoteHostConfig(dataDir, {
      sshTarget: "ubuntu@10.0.0.5",
      hostId: "DevBox",
      mode: "raw"
    });
    assert.equal(saved1.saved.hostId, "devbox");
    assert.equal(saved1.saved.mode, "raw");
    if (process.platform !== "win32") {
      const mode = fs.statSync(getSavedRemoteHostsPath(dataDir)).mode & 0o777;
      assert.equal(mode, 0o600);
    }

    // Overwrite same hostId cleanly
    const saved2 = saveRemoteHostConfig(dataDir, {
      sshTarget: "ops@10.0.0.9",
      hostId: "devbox",
      mode: "auto"
    });
    assert.equal(saved2.hosts.length, 1);
    assert.equal(saved2.hosts[0].sshTarget, "ops@10.0.0.9");
    assert.equal(saved2.hosts[0].mode, "auto");

    const del = deleteRemoteHostConfig(dataDir, "devbox");
    assert.equal(del.removed, true);
    assert.equal(loadSavedRemoteHostConfigs(dataDir).length, 0);

    // Sidecar HTTP routes + DashboardData fields
    const port = await reserveFreePort();
    const token = "saved-host-token";
    const created = await createTrackerSidecarServer({
      db,
      dataDir,
      pluginRoot: fakePluginRoot,
      brainRoots: [],
      uiHtmlPath,
      port,
      uiToken: token,
      forceStandalone: true
    });
    const handle = await created.start();
    try {
      const badRes = await fetch(`${handle.url}/api/save-remote-host-config`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Sidecar-Token": token
        },
        body: JSON.stringify({ sshTarget: "-bad-target" })
      });
      assert.equal(badRes.status, 400);

      const saveRes = await fetch(`${handle.url}/api/save-remote-host-config`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Sidecar-Token": token
        },
        body: JSON.stringify({
          sshTarget: "ubuntu@10.0.0.8",
          hostId: "gpu-box",
          mode: "raw"
        })
      });
      assert.equal(saveRes.status, 200);
      const saveJson = (await saveRes.json()) as {
        saved: { hostId: string; sshTarget: string; mode: string };
        dashboard: {
          savedRemoteHosts: Array<{ hostId: string }>;
          syncScriptPath: string;
        };
      };
      assert.equal(saveJson.saved.hostId, "gpu-box");
      assert.equal(saveJson.saved.sshTarget, "ubuntu@10.0.0.8");
      assert.equal(saveJson.saved.mode, "raw");
      assert.equal(saveJson.dashboard.savedRemoteHosts.length, 1);
      assert.equal(
        saveJson.dashboard.syncScriptPath,
        path.join(path.resolve(fakePluginRoot), "scripts", "sync-remote.mjs")
      );

      const delRes = await fetch(`${handle.url}/api/delete-remote-host-config`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Sidecar-Token": token
        },
        body: JSON.stringify({ hostId: "gpu-box" })
      });
      assert.equal(delRes.status, 200);
      const delJson = (await delRes.json()) as {
        removedHostId: string;
        dashboard: { savedRemoteHosts: Array<unknown> };
      };
      assert.equal(delJson.removedHostId, "gpu-box");
      assert.equal(delJson.dashboard.savedRemoteHosts.length, 0);
    } finally {
      await handle.close();
    }
  } finally {
    db.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("scripts/sync-remote.mjs resolveAutomationScriptPath and includeDataDirArg propagate dynamic paths", async () => {
  const repoRoot = path.resolve(import.meta.dirname, "../..");
  const syncMod = (await import(
    pathToFileURL(path.join(repoRoot, "scripts", "sync-remote.mjs")).href
  )) as {
    resolveAutomationScriptPath: (opts?: { scriptPath?: string; homeDir?: string }) => string;
    buildAutomationSidecarConfig: (opts?: {
      schedule?: string;
      timezone?: string | null;
      nodeBin?: string;
      scriptPath?: string;
      dataDir?: string;
      includeDataDirArg?: boolean;
    }) => {
      args: string[];
      sandbox: { read_write_paths: string[] };
    };
  };

  assert.equal(
    syncMod.resolveAutomationScriptPath({ scriptPath: "/custom/sync-remote.mjs" }),
    path.resolve("/custom/sync-remote.mjs")
  );

  const withoutFlag = syncMod.buildAutomationSidecarConfig({
    schedule: "*/5 * * * *",
    timezone: "UTC",
    nodeBin: "/usr/local/bin/node",
    scriptPath: "/custom/sync-remote.mjs",
    dataDir: "/tmp/custom-data"
  });
  assert.deepEqual(withoutFlag.args, [
    "CRON_TZ=UTC */5 * * * *",
    "/usr/local/bin/node",
    path.resolve("/custom/sync-remote.mjs"),
    "--all"
  ]);

  const withFlag = syncMod.buildAutomationSidecarConfig({
    schedule: "*/5 * * * *",
    timezone: "UTC",
    nodeBin: "/usr/local/bin/node",
    scriptPath: "/custom/sync-remote.mjs",
    dataDir: "/tmp/custom-data",
    includeDataDirArg: true
  });
  assert.deepEqual(withFlag.args, [
    "CRON_TZ=UTC */5 * * * *",
    "/usr/local/bin/node",
    path.resolve("/custom/sync-remote.mjs"),
    "--all",
    "--data-dir",
    path.resolve("/tmp/custom-data")
  ]);
  assert.deepEqual(withFlag.sandbox.read_write_paths, [path.resolve("/tmp/custom-data")]);
});

test("scripts/sync-remote.mjs resolves symlinked entry paths and enforces passwordless SSH preflight", async () => {
  const repoRoot = path.resolve(import.meta.dirname, "../..");
  const scriptPath = path.join(repoRoot, "scripts", "sync-remote.mjs");
  const scriptUrl = pathToFileURL(scriptPath).href;
  const syncMod = (await import(scriptUrl)) as {
    isDirectEntryModule: (argv1?: string, moduleUrl?: string) => boolean;
    buildSshOptionArgs: () => string[];
    testPasswordlessSsh: (
      sshTarget: string,
      sshBin?: string,
      sshArgs?: string[]
    ) => { ok: boolean; code?: string; error?: string };
    runSyncCli: (argv?: string[]) => Promise<number>;
    buildRsyncArgs: (opts: {
      source: string;
      destDir: string;
      sshBin?: string | null;
      sshArgs?: string[];
      deleteExtra?: boolean;
    }) => string[];
  };

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-symlink-entry-"));
  try {
    const linkDir = path.join(tmp, "plugin-link");
    fs.symlinkSync(repoRoot, linkDir, process.platform === "win32" ? "junction" : "dir");
    const symlinkedScript = path.join(linkDir, "scripts", "sync-remote.mjs");

    assert.equal(syncMod.isDirectEntryModule(symlinkedScript, scriptUrl), true);

    const cliRes = spawnSync(process.execPath, [symlinkedScript, "--help"], {
      encoding: "utf8"
    });
    assert.equal(cliRes.status, 0, cliRes.stderr);
    assert.ok(cliRes.stdout.includes("Usage: node scripts/sync-remote.mjs"));

    if (process.platform !== "win32") {
      const writeFakeSsh = (name: string, body: string) => {
        const binPath = path.join(tmp, name);
        fs.writeFileSync(binPath, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
        return binPath;
      };

      const authFailSsh = writeFakeSsh(
        "ssh-auth-fail",
        'echo "Permission denied (publickey,password)." >&2\nexit 255'
      );
      const authRes = syncMod.testPasswordlessSsh("user@host", authFailSsh);
      assert.equal(authRes.ok, false);
      assert.equal(authRes.code, "auth_required");
      assert.ok(authRes.error?.includes("ssh-agent"));
      assert.ok(authRes.error?.includes("ssh-copy-id"));

      const dataDir = path.join(tmp, "data");
      const exitCode = await syncMod.runSyncCli([
        "user@host",
        "--data-dir",
        dataDir,
        "--ssh-bin",
        authFailSsh
      ]);
      assert.equal(exitCode, 1);
      assert.equal(fs.existsSync(path.join(dataDir, "remotes", "host.sqlite")), false);

      const hostKeySsh = writeFakeSsh(
        "ssh-host-key",
        'echo "Host key verification failed." >&2\nexit 255'
      );
      const hostKeyRes = syncMod.testPasswordlessSsh("user@host", hostKeySsh);
      assert.equal(hostKeyRes.ok, false);
      assert.equal(hostKeyRes.code, "host_key");
      assert.ok(hostKeyRes.error?.toLowerCase().includes("trust"));

      const okSsh = writeFakeSsh(
        "ssh-ok",
        'args="$*"\ncase "$args" in *"-o BatchMode=yes"*"true") exit 0 ;; *) echo "missing BatchMode or true: $args" >&2; exit 2 ;; esac'
      );
      const okRes = syncMod.testPasswordlessSsh("user@host", okSsh);
      assert.equal(okRes.ok, true);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  const sshArgs = syncMod.buildSshOptionArgs();
  assert.deepEqual(sshArgs, ["-o", "BatchMode=yes", "-o", "ConnectTimeout=15"]);

  const rsyncArgs = syncMod.buildRsyncArgs({
    source: "devbox:.gemini",
    destDir: "/tmp/dst",
    sshBin: "ssh",
    sshArgs
  });
  const eIdx = rsyncArgs.indexOf("-e");
  assert.ok(eIdx >= 0);
  assert.equal(rsyncArgs[eIdx + 1], "ssh -o BatchMode=yes -o ConnectTimeout=15");
});

test("unreachable SSH hosts exit 0 gracefully, persist remote-sync-status.json, trigger auto-refresh, and render green/red UI indicators", async () => {
  const repoRoot = path.resolve(import.meta.dirname, "../..");
  const scriptUrl = pathToFileURL(
    path.join(repoRoot, "scripts", "sync-remote.mjs")
  ).href;
  const syncMod = (await import(scriptUrl)) as {
    testPasswordlessSsh: (
      sshTarget: string,
      sshBin?: string,
      sshArgs?: string[]
    ) => { ok: boolean; code?: string; error?: string };
    runSyncCli: (argv?: string[]) => Promise<number>;
    loadRemoteSyncStatuses: (dataDir: string) => Record<
      string,
      {
        status: string;
        code: string | null;
        message: string | null;
        checkedAtMs: number;
        lastSuccessAtMs: number | null;
      }
    >;
  };

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-unreachable-"));
  const dataDir = path.join(tmp, "data");
  const db = new TrackerDatabase(dataDir);
  try {
    if (process.platform !== "win32") {
      const unreachableSsh = path.join(tmp, "ssh-timeout");
      fs.writeFileSync(
        unreachableSsh,
        '#!/bin/sh\necho "ssh: connect to host 192.168.7.173 port 22: Connection timed out" >&2\nexit 255\n',
        { mode: 0o755 }
      );

      const preflight = syncMod.testPasswordlessSsh("user@192.168.7.173", unreachableSsh);
      assert.equal(preflight.ok, false);
      assert.equal(preflight.code, "unreachable");
      assert.ok(preflight.error?.toLowerCase().includes("unreachable"));

      const exitCode = await syncMod.runSyncCli([
        "element-os=user@192.168.7.173",
        "--data-dir",
        dataDir,
        "--ssh-bin",
        unreachableSsh
      ]);
      assert.equal(exitCode, 0, "Unreachable SSH host should exit 0 gracefully");

      const statusFile = getRemoteSyncStatusPath(dataDir);
      assert.ok(fs.existsSync(statusFile));
      const mode = fs.statSync(statusFile).mode & 0o777;
      assert.equal(mode, 0o600);

      const cliStatuses = syncMod.loadRemoteSyncStatuses(dataDir);
      assert.equal(cliStatuses["element-os"]?.status, "unreachable");
      assert.equal(cliStatuses["element-os"]?.code, "unreachable");
    }

    // Seed real snapshot files for element-os and san so ingestRemoteSnapshots keeps them
    const now = Date.now();
    const seedDir = path.join(tmp, "seed");
    const seedDb = new TrackerDatabase(seedDir);
    try {
      const snapBytes = exportDbBuffer(seedDir, seedDb);
      writeRemoteSnapshotFile(dataDir, "san", snapBytes);
      writeRemoteSnapshotFile(dataDir, "element-os", snapBytes);
    } finally {
      seedDb.close();
    }
    ingestRemoteSnapshots(db, dataDir);

    const appService = createTrackerAppService({
      db,
      dataDir,
      brainRoots: [],
      eventsPath: path.join(tmp, "events.jsonl"),
      fetchSidebarTitles: async () => new Map()
    });

    const initialStatuses = loadRemoteSyncStatuses(dataDir);
    if (process.platform !== "win32") {
      assert.equal(initialStatuses["element-os"]?.status, "unreachable");
    }

    // Write/overwrite status with newer mtime and verify rescanAll({ onlyIfChanged: true }) detects it
    const statusPath = getRemoteSyncStatusPath(dataDir);
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(
      statusPath,
      `${JSON.stringify(
        {
          hosts: {
            "element-os": {
              status: "unreachable",
              code: "unreachable",
              message: 'Host "user@192.168.7.173" is unreachable or offline.',
              checkedAtMs: now + 5000,
              lastSuccessAtMs: now
            },
            san: {
              status: "ok",
              code: null,
              message: null,
              checkedAtMs: now + 5000,
              lastSuccessAtMs: now + 5000
            }
          }
        },
        null,
        2
      )}\n`
    );
    const bumpedTime = new Date(now + 10_000);
    fs.utimesSync(statusPath, bumpedTime, bumpedTime);

    const rescanRes = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(rescanRes.changed, true);
    const dash = rescanRes.dashboard!;
    const elRemote = dash.remoteHosts?.find((h) => h.hostId === "element-os");
    const sanRemote = dash.remoteHosts?.find((h) => h.hostId === "san");
    assert.equal(elRemote?.syncStatus, "unreachable");
    assert.ok(elRemote?.lastError?.includes("unreachable"));
    assert.equal(sanRemote?.syncStatus, "ok");

    const elFilter = dash.availableHosts?.find((h) => h.hostId === "element-os");
    assert.equal(elFilter?.syncStatus, "unreachable");

    // SSR check for HostFilterBar & RemoteHostsModal green/red dots + Unreachable badge
    const rootReq = createRequire(path.join(repoRoot, "package.json"));
    let esbuild: typeof import("esbuild");
    try {
      esbuild = rootReq("esbuild");
    } catch {
      const vitePkgPath = rootReq.resolve("vite/package.json");
      const viteReq = createRequire(vitePkgPath);
      esbuild = viteReq("esbuild");
    }
    const ssrBase = path.join(repoRoot, "dist-test");
    fs.mkdirSync(ssrBase, { recursive: true });
    const ssrDir = fs.mkdtempSync(path.join(ssrBase, "fr-unreachable-ssr-"));
    try {
      const outFile = path.join(ssrDir, "ui.mjs");
      await esbuild.build({
        stdin: {
          contents: [
            'export { HostFilterBar } from "./src/ui/components/HostFilterBar.tsx";',
            'export { RemoteHostsModal } from "./src/ui/components/RemoteHostsModal.tsx";'
          ].join("\n"),
          resolveDir: repoRoot,
          loader: "tsx"
        },
        outfile: outFile,
        bundle: true,
        platform: "node",
        format: "esm",
        external: ["react", "react-dom", "react-dom/*"]
      });
      const ui = (await import(pathToFileURL(outFile).href)) as {
        HostFilterBar: React.ComponentType<Record<string, unknown>>;
        RemoteHostsModal: React.ComponentType<Record<string, unknown>>;
      };
      const React = (await import("react")).default;
      const { renderToStaticMarkup } = await import("react-dom/server");

      const filterHtml = renderToStaticMarkup(
        React.createElement(ui.HostFilterBar, {
          value: "all",
          hosts: dash.availableHosts ?? [],
          onChange: () => {}
        })
      );
      assert.ok(filterHtml.includes("host-status-dot is-ok"));
      assert.ok(filterHtml.includes("host-status-dot is-error"));

      const modalHtml = renderToStaticMarkup(
        React.createElement(ui.RemoteHostsModal, {
          remoteHosts: dash.remoteHosts ?? [],
          remoteSyncStatuses: dash.remoteSyncStatuses ?? {},
          importing: false,
          removingHostId: null,
          onClose: () => {},
          onImportSnapshot: async () => {},
          onRemoveHost: async () => {},
          onCopyText: () => {}
        })
      );
      assert.ok(modalHtml.includes("host-status-dot is-ok"));
      assert.ok(modalHtml.includes("host-status-dot is-error"));
      assert.ok(modalHtml.includes("Unreachable"));
    } finally {
      fs.rmSync(ssrDir, { recursive: true, force: true });
    }
  } finally {
    db.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("removing a host from UI config preserves snapshot & history, clears sync status, omits Remove button on history-only hosts, and empty --all exits 0", async () => {
  const repoRoot = path.resolve(import.meta.dirname, "../..");
  const syncMod = (await import(
    pathToFileURL(path.join(repoRoot, "scripts", "sync-remote.mjs")).href
  )) as {
    runSyncCli: (argv?: string[]) => Promise<number>;
  };

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-keep-history-"));
  const dataDir = path.join(tmp, "data");
  const seedDir = path.join(tmp, "seed");
  const db = new TrackerDatabase(dataDir);
  try {
    // Seed snapshot with a real conversation for devbox-old
    const seedDb = new TrackerDatabase(seedDir);
    try {
      seedDb.upsertConversation(
        makeConv({
          conversationId: "old-chat-1",
          hostId: LOCAL_HOST_ID,
          projectPath: "/home/dev/app",
          title: "Saved Remote Chat"
        })
      );
      writeRemoteSnapshotFile(dataDir, "devbox-old", exportDbBuffer(seedDir, seedDb));
    } finally {
      seedDb.close();
    }
    ingestRemoteSnapshots(db, dataDir);
    saveRemoteHostConfig(dataDir, {
      sshTarget: "user@10.0.0.5",
      hostId: "devbox-old",
      mode: "raw"
    });
    const statusPath = getRemoteSyncStatusPath(dataDir);
    fs.writeFileSync(
      statusPath,
      `${JSON.stringify(
        {
          hosts: {
            "devbox-old": {
              status: "unreachable",
              code: "unreachable",
              message: "Host is offline",
              checkedAtMs: Date.now(),
              lastSuccessAtMs: Date.now() - 60_000
            }
          }
        },
        null,
        2
      )}\n`
    );

    const service = createTrackerAppService({
      db,
      dataDir,
      brainRoots: [],
      eventsPath: path.join(tmp, "events.jsonl"),
      fetchSidebarTitles: async () => new Map()
    });

    const delRes = await service.deleteRemoteHostConfig({ hostId: "devbox-old" });
    assert.equal(delRes.removedHostId, "devbox-old");
    assert.equal(delRes.dashboard.savedRemoteHosts?.length ?? 0, 0);
    assert.equal(loadRemoteSyncStatuses(dataDir)["devbox-old"], undefined);

    // Snapshot file & DB conversations remain preserved
    const snapshotPath = path.join(getRemotesDir(dataDir), "devbox-old.sqlite");
    assert.ok(fs.existsSync(snapshotPath), "Snapshot file must be preserved");
    assert.equal(db.getConversationIdsForHost("devbox-old").length, 1);

    // Sync status clears cleanly to null (no stale red or misleading green dot)
    const oldRemote = delRes.dashboard.remoteHosts?.find((h) => h.hostId === "devbox-old");
    assert.equal(oldRemote?.syncStatus, null);
    assert.equal(oldRemote?.lastError, null);
    const oldFilter = delRes.dashboard.availableHosts?.find((h) => h.hostId === "devbox-old");
    assert.equal(oldFilter?.syncStatus, null);

    // Empty --all exits 0 cleanly (automation won't error after removing last host)
    const emptyExit = await syncMod.runSyncCli(["--all", "--data-dir", dataDir]);
    assert.equal(emptyExit, 0);

    // SSR: history-only host shows "Auto-sync off (history kept)" and no Remove button or status dot
    const rootReq = createRequire(path.join(repoRoot, "package.json"));
    let esbuild: typeof import("esbuild");
    try {
      esbuild = rootReq("esbuild");
    } catch {
      const vitePkgPath = rootReq.resolve("vite/package.json");
      const viteReq = createRequire(vitePkgPath);
      esbuild = viteReq("esbuild");
    }
    const ssrBase = path.join(repoRoot, "dist-test");
    fs.mkdirSync(ssrBase, { recursive: true });
    const ssrDir = fs.mkdtempSync(path.join(ssrBase, "fr-history-only-ssr-"));
    try {
      const outFile = path.join(ssrDir, "ui.mjs");
      await esbuild.build({
        stdin: {
          contents: [
            'export { HostFilterBar } from "./src/ui/components/HostFilterBar.tsx";',
            'export { RemoteHostsModal } from "./src/ui/components/RemoteHostsModal.tsx";'
          ].join("\n"),
          resolveDir: repoRoot,
          loader: "tsx"
        },
        outfile: outFile,
        bundle: true,
        platform: "node",
        format: "esm",
        external: ["react", "react-dom", "react-dom/*"]
      });
      const ui = (await import(pathToFileURL(outFile).href)) as {
        HostFilterBar: React.ComponentType<Record<string, unknown>>;
        RemoteHostsModal: React.ComponentType<Record<string, unknown>>;
      };
      const React = (await import("react")).default;
      const { renderToStaticMarkup } = await import("react-dom/server");

      const modalHtml = renderToStaticMarkup(
        React.createElement(ui.RemoteHostsModal, {
          remoteHosts: delRes.dashboard.remoteHosts ?? [],
          savedRemoteHosts: [],
          remoteSyncStatuses: {},
          importing: false,
          removingHostId: null,
          onClose: () => {},
          onImportSnapshot: async () => {},
          onDeleteHostConfig: async () => {},
          onCopyText: () => {}
        })
      );
      assert.ok(modalHtml.includes("Auto-sync off (history kept)"));
      assert.equal(modalHtml.includes(">Remove<"), false);
      assert.equal(modalHtml.includes("host-status-dot"), false);

      const filterHtml = renderToStaticMarkup(
        React.createElement(ui.HostFilterBar, {
          value: "all",
          hosts: delRes.dashboard.availableHosts ?? [],
          onChange: () => {}
        })
      );
      assert.ok(filterHtml.includes("Auto-sync off (history kept)"));
      assert.equal(filterHtml.includes("host-status-dot"), false);
    } finally {
      fs.rmSync(ssrDir, { recursive: true, force: true });
    }
  } finally {
    db.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("buildOpenDirectoryCommand, appService.openRemotesDir, and POST /api/open-remotes-dir open only Flight Recorder's remotes directory", async () => {
  assert.deepEqual(buildOpenDirectoryCommand("/tmp/remotes", "darwin"), {
    command: "open",
    args: ["/tmp/remotes"],
    detached: false
  });
  assert.deepEqual(buildOpenDirectoryCommand("C:\\fr\\remotes", "win32"), {
    command: "explorer.exe",
    args: ["C:\\fr\\remotes"],
    detached: true
  });
  assert.deepEqual(buildOpenDirectoryCommand("/home/u/.local/share/flight-recorder/remotes", "linux"), {
    command: "xdg-open",
    args: ["/home/u/.local/share/flight-recorder/remotes"],
    detached: true
  });

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-open-remotes-test-"));
  const dataDir = path.join(tmp, "data");
  const expectedRemotesDir = getRemotesDir(dataDir);
  const uiHtmlPath = path.join(tmp, "ui.html");
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(uiHtmlPath, "<html></html>", "utf8");
  const db = new TrackerDatabase(dataDir);

  try {
    assert.equal(fs.existsSync(expectedRemotesDir), false);
    const openedPaths: string[] = [];

    const appService = createTrackerAppService({
      db,
      dataDir,
      brainRoots: [],
      openDirectory: async (dirPath) => {
        openedPaths.push(dirPath);
        return { ok: true };
      }
    });

    const svcRes = await appService.openRemotesDir();
    assert.equal(svcRes.ok, true);
    assert.equal(svcRes.path, expectedRemotesDir);
    assert.equal(fs.existsSync(expectedRemotesDir), true);
    assert.deepEqual(openedPaths, [expectedRemotesDir]);

    const port = await reserveFreePort();
    const token = "open-remotes-token";
    const created = await createTrackerSidecarServer({
      db,
      dataDir,
      brainRoots: [],
      uiHtmlPath,
      port,
      uiToken: token,
      forceStandalone: true,
      openDirectory: async (dirPath) => {
        openedPaths.push(dirPath);
        return { ok: true };
      }
    });
    const handle = await created.start();
    try {
      const res = await fetch(`${handle.url}/api/open-remotes-dir`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Sidecar-Token": token
        },
        body: JSON.stringify({ path: "/etc" })
      });
      assert.equal(res.status, 200);
      const json = (await res.json()) as { ok: boolean; path: string };
      assert.equal(json.ok, true);
      assert.equal(json.path, expectedRemotesDir);
      assert.deepEqual(openedPaths, [expectedRemotesDir, expectedRemotesDir]);
    } finally {
      await handle.close();
    }
  } finally {
    db.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
