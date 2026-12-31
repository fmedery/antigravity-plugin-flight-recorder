import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import test from "node:test";
import {
  extractSubagentRoleFromRawSummary,
  getCompanionDbSignature,
  parseAutoCompactOverride,
  parseProto,
  readConversationAnnotations,
  readConversationGenMetadata,
  readConversationSummaries,
  readConversationSummariesWithStatus,
  readTrajectoryMetadataBlob,
  resolveStepContextLimit
} from "../src/server/antigravityDb.js";
import { ENRICHMENT_SCHEMA_VERSION, TrackerDatabase } from "../src/server/db.js";

function loadDatabaseSync(): typeof DatabaseSyncType {
  const req = createRequire(import.meta.url);
  const origEmit = process.emitWarning;
  process.emitWarning = ((warning: string | Error, ...args: unknown[]) => {
    const msg = typeof warning === "string" ? warning : warning?.message ?? "";
    const typeArg =
      typeof args[0] === "string"
        ? args[0]
        : (args[0] as { type?: string } | undefined)?.type ??
          (warning as Error)?.name ??
          "";
    if (typeArg === "ExperimentalWarning" && /sqlite/i.test(msg)) {
      return;
    }
    return (origEmit as (...a: unknown[]) => void).call(process, warning, ...args);
  }) as typeof process.emitWarning;
  try {
    const mod = req("node:sqlite") as { DatabaseSync: typeof DatabaseSyncType };
    return mod.DatabaseSync;
  } finally {
    process.emitWarning = origEmit;
  }
}

const DatabaseSync = loadDatabaseSync();

// --- Minimal protobuf wire builders for tests ---

function encodeVarint(value: number | bigint): Uint8Array {
  let v = typeof value === "bigint" ? value : BigInt(value);
  const bytes: number[] = [];
  while (v >= 0x80n) {
    bytes.push(Number(v & 0x7fn) | 0x80);
    v >>= 7n;
  }
  bytes.push(Number(v));
  return Uint8Array.from(bytes);
}

function encodeVarintField(tag: number, value: number | bigint): Uint8Array {
  const key = encodeVarint((BigInt(tag) << 3n) | 0n);
  const val = encodeVarint(value);
  return Buffer.concat([key, val]);
}

function encodeBytesField(tag: number, payload: Uint8Array | string): Uint8Array {
  const body = typeof payload === "string" ? Buffer.from(payload, "utf8") : payload;
  const key = encodeVarint((BigInt(tag) << 3n) | 2n);
  const len = encodeVarint(body.length);
  return Buffer.concat([key, len, body]);
}

function encodeFixed64Field(tag: number, value = 0n): Uint8Array {
  const key = encodeVarint((BigInt(tag) << 3n) | 1n);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64LE(value);
  return Buffer.concat([key, buf]);
}

function encodeFixed32Field(tag: number, value = 0): Uint8Array {
  const key = encodeVarint((BigInt(tag) << 3n) | 5n);
  const buf = Buffer.alloc(4);
  buf.writeUInt32LE(value);
  return Buffer.concat([key, buf]);
}

function withTempDir(fn: (dir: string) => void): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-db-test-"));
  try {
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("parseProto and extractSubagentRoleFromRawSummary handle nested roles, UTF-8, wire types, and corrupt bytes", () => {
  // Tag 17 -> Tag 8 -> Tag 2: "Codebase Researcher"
  const rawSummary = encodeBytesField(
    17,
    encodeBytesField(8, encodeBytesField(2, "Codebase Researcher"))
  );
  const parsed = parseProto(rawSummary);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].tag, 17);
  assert.equal(parsed[0].type, "message");
  assert.equal(extractSubagentRoleFromRawSummary(rawSummary), "Codebase Researcher");

  // Short string ("PM") and UTF-8 / slightly noisy characters ("Explorateur — café [v2] 🔍")
  for (const role of ["PM", "QA", "Explorateur — café [v2] 🔍"]) {
    const encoded = encodeBytesField(
      17,
      encodeBytesField(8, encodeBytesField(2, role))
    );
    assert.equal(extractSubagentRoleFromRawSummary(encoded), role);
  }

  // BigInt varint (> MAX_SAFE_INTEGER) + fixed64 (wire type 1) + fixed32 (wire type 5) + long string (>=300 bytes)
  const huge = (1n << 60n) + 123n;
  const longText = "a".repeat(320);
  const mixed = Buffer.concat([
    encodeVarintField(1, huge),
    encodeFixed64Field(2, 999n),
    encodeFixed32Field(3, 42),
    encodeBytesField(4, "ok — café!"),
    encodeBytesField(5, longText)
  ]);
  const mixedFields = parseProto(mixed);
  assert.equal(mixedFields[0].type, "varint");
  assert.equal(mixedFields[0].val, huge);
  // wire types 1 and 5 are skipped cleanly
  assert.equal(mixedFields[1].tag, 4);
  assert.equal(mixedFields[1].type, "string");
  assert.equal(mixedFields[1].val, "ok — café!");
  // >=300 byte payload is not decoded as string
  assert.equal(mixedFields[2].tag, 5);
  assert.equal(mixedFields[2].type, "message");

  // Truncated/corrupt bytes and tag 0 fail open safely
  assert.equal(extractSubagentRoleFromRawSummary(null), null);
  assert.equal(extractSubagentRoleFromRawSummary(Buffer.alloc(0)), null);
  // Tag 0 wire type 0 (0x00)
  assert.deepEqual(parseProto(Uint8Array.from([0x00, 0x05])), []);
  assert.equal(extractSubagentRoleFromRawSummary(Uint8Array.from([0x00, 0x05])), null);
  // Out-of-bounds length
  assert.deepEqual(parseProto(Uint8Array.from([0x12, 0x7f, 0x41, 0x42])), []);
  // Truncated varint
  assert.deepEqual(parseProto(Uint8Array.from([0x08, 0x80])), []);
  // Unknown wire type (wire type 3)
  assert.deepEqual(parseProto(Uint8Array.from([0x0b, 0x01])), []);
});

test("readConversationGenMetadata decodes steps, model normalization fallback, and fails open on missing/corrupt DBs", () => {
  withTempDir((dir) => {
    const dbPath = path.join(dir, "chat-1.db");
    const db = new DatabaseSync(dbPath);
    db.exec("CREATE TABLE gen_metadata (idx INTEGER PRIMARY KEY, data BLOB)");

    // Step 0: full Tag 1 payload with Tag 21 display label
    const step0 = encodeBytesField(
      1,
      Buffer.concat([
        encodeBytesField(
          4,
          Buffer.concat([
            encodeVarintField(2, 22663),
            encodeVarintField(5, 37731),
            encodeVarintField(3, 846),
            encodeVarintField(9, 508),
            encodeVarintField(10, 338)
          ])
        ),
        encodeBytesField(
          9,
          encodeBytesField(
            10,
            Buffer.concat([encodeVarintField(1, 69028), encodeVarintField(4, 512000)])
          )
        ),
        encodeBytesField(
          12,
          Buffer.concat([encodeVarintField(1, 5), encodeVarintField(2, 928169875)])
        ),
        encodeBytesField(19, "gemini-4-neon"),
        encodeBytesField(21, "Gemini 4 Neon (High)")
      ])
    );

    // Step 1: Tag 21 omitted -> fallback to Tag 19
    const step1 = encodeBytesField(
      1,
      Buffer.concat([
        encodeBytesField(
          4,
          Buffer.concat([
            encodeVarintField(2, 1200),
            encodeVarintField(5, 4800),
            encodeVarintField(3, 150)
          ])
        ),
        encodeBytesField(19, "gemini-4-neon")
      ])
    );

    const insert = db.prepare("INSERT INTO gen_metadata (idx, data) VALUES (?, ?)");
    insert.run(0, step0);
    insert.run(1, step1);
    db.close();

    const steps = readConversationGenMetadata(dbPath);
    assert.equal(steps.length, 2);

    assert.deepEqual(steps[0], {
      idx: 0,
      modelSlug: "gemini-4-neon",
      modelLabel: "Gemini 4 Neon (High)",
      resolvedModel: "gemini-4-neon-high",
      nonCachedTokens: 22663,
      cachedTokens: 37731,
      outputTokens: 846,
      thinkingTokens: 508,
      responseTokens: 338,
      liveContextTokens: 69028,
      contextLimitTokens: 512000,
      modelDurationMs: 5928
    });

    assert.deepEqual(steps[1], {
      idx: 1,
      modelSlug: "gemini-4-neon",
      modelLabel: null,
      resolvedModel: "gemini-4-neon",
      nonCachedTokens: 1200,
      cachedTokens: 4800,
      outputTokens: 150,
      thinkingTokens: null,
      responseTokens: null,
      liveContextTokens: null,
      contextLimitTokens: null,
      modelDurationMs: 0
    });

    // Missing DB -> []
    assert.deepEqual(readConversationGenMetadata(path.join(dir, "missing.db")), []);

    // Corrupt non-SQLite file -> []
    const corruptPath = path.join(dir, "corrupt.db");
    fs.writeFileSync(corruptPath, "not a sqlite database");
    assert.deepEqual(readConversationGenMetadata(corruptPath), []);

    // Locked DB (BEGIN EXCLUSIVE) -> fails open via timeout: 250 without throwing
    const locker = new DatabaseSync(dbPath);
    locker.exec("BEGIN EXCLUSIVE");
    try {
      assert.deepEqual(readConversationGenMetadata(dbPath), []);
    } finally {
      locker.exec("ROLLBACK");
      locker.close();
    }

    // Non-finite idx value falls back cleanly to 0 instead of NaN
    const nonFiniteDbPath = path.join(dir, "non-finite-idx.db");
    const nfDb = new DatabaseSync(nonFiniteDbPath);
    nfDb.exec("CREATE TABLE gen_metadata (idx TEXT, data BLOB)");
    nfDb.prepare("INSERT INTO gen_metadata (idx, data) VALUES (?, ?)").run("not-a-number", step1);
    nfDb.close();
    const nfSteps = readConversationGenMetadata(nonFiniteDbPath);
    assert.equal(nfSteps.length, 1);
    assert.equal(nfSteps[0].idx, 0);
  });
});

test("readTrajectoryMetadataBlob decodes Tag 1 -> Tag 1, Tag 7 fallback, Tag 2 -> Tag 1 timestamp, and fails open", () => {
  withTempDir((dir) => {
    const db1 = path.join(dir, "traj-1.db");
    {
      const db = new DatabaseSync(db1);
      db.exec("CREATE TABLE trajectory_metadata_blob (data BLOB)");
      const blob = Buffer.concat([
        encodeBytesField(1, encodeBytesField(1, "file:///Users/dev/repo")),
        encodeBytesField(2, encodeVarintField(1, 1796056846))
      ]);
      db.prepare("INSERT INTO trajectory_metadata_blob (data) VALUES (?)").run(blob);
      db.close();
    }

    assert.deepEqual(readTrajectoryMetadataBlob(db1), {
      workspacePaths: ["/Users/dev/repo"],
      startedAtMs: 1796056846000
    });

    // Tag 7 fallback when Tag 1 -> Tag 1 is absent
    const db2 = path.join(dir, "traj-2.db");
    {
      const db = new DatabaseSync(db2);
      db.exec("CREATE TABLE trajectory_metadata_blob (data BLOB)");
      const blob = Buffer.concat([
        encodeBytesField(7, "file:///Users/dev/fallback-repo"),
        encodeBytesField(2, encodeVarintField(1, 1796000000))
      ]);
      db.prepare("INSERT INTO trajectory_metadata_blob (data) VALUES (?)").run(blob);
      db.close();
    }

    assert.deepEqual(readTrajectoryMetadataBlob(db2), {
      workspacePaths: ["/Users/dev/fallback-repo"],
      startedAtMs: 1796000000000
    });

    assert.equal(readTrajectoryMetadataBlob(path.join(dir, "missing.db")), null);

    const corruptPath = path.join(dir, "corrupt.db");
    fs.writeFileSync(corruptPath, "garbage");
    assert.equal(readTrajectoryMetadataBlob(corruptPath), null);
  });
});

test("readConversationSummaries handles full schema, runStatus precedence, reduced schema, and missing/corrupt DB", () => {
  withTempDir((dir) => {
    const fullRoot = path.join(dir, "full");
    fs.mkdirSync(fullRoot, { recursive: true });
    const fullDbPath = path.join(fullRoot, "conversation_summaries.db");

    {
      const db = new DatabaseSync(fullDbPath);
      db.exec(`
        CREATE TABLE conversation_summaries (
          conversation_id TEXT PRIMARY KEY,
          title TEXT,
          preview TEXT,
          step_count INTEGER,
          last_modified_time TEXT,
          workspace_uris TEXT,
          project_id TEXT,
          parent_conversation_id TEXT,
          nesting_depth INTEGER,
          agent_name TEXT,
          raw_summary BLOB,
          status TEXT,
          not_fully_idle INTEGER,
          killed INTEGER
        )
      `);

      const rawSummary = encodeBytesField(
        17,
        encodeBytesField(8, encodeBytesField(2, "Codebase Researcher"))
      );

      const ins = db.prepare(`
        INSERT INTO conversation_summaries (
          conversation_id, title, preview, step_count, last_modified_time,
          workspace_uris, project_id, parent_conversation_id, nesting_depth,
          agent_name, raw_summary, status, not_fully_idle, killed
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      // Row 1: running via status === CASCADE_RUN_STATUS_RUNNING
      ins.run(
        "conv-running-status",
        "Investigate auth",
        "Look at tokens",
        12,
        "2026-11-30T10:00:00.000Z",
        JSON.stringify(["file:///Users/dev/repo/.worktrees/wt-1"]),
        "proj-1",
        "conv-parent",
        1,
        "Researcher",
        rawSummary,
        "CASCADE_RUN_STATUS_RUNNING",
        0,
        0
      );

      // Row 2: running via not_fully_idle === 1
      ins.run(
        "conv-running-idleflag",
        "Active chat",
        "Working...",
        4,
        "1796056846",
        JSON.stringify(["file:///Users/dev/repo"]),
        "proj-1",
        null,
        0,
        null,
        null,
        "CASCADE_RUN_STATUS_IDLE",
        1,
        0
      );

      // Row 3: killed === 1 takes precedence even if not_fully_idle === 1
      ins.run(
        "conv-killed",
        "Stopped chat",
        "Aborted",
        2,
        "1796056847000",
        JSON.stringify(["/Users/dev/other"]),
        "proj-2",
        null,
        0,
        null,
        null,
        "CASCADE_RUN_STATUS_RUNNING",
        1,
        1
      );

      // Row 4: idle default
      ins.run(
        "conv-idle",
        "Done chat",
        "Finished",
        8,
        "2026-11-30T12:00:00.000Z",
        "file:///Users/dev/single",
        "proj-3",
        null,
        0,
        null,
        null,
        "CASCADE_RUN_STATUS_IDLE",
        0,
        0
      );

      db.close();
    }

    const normalize = (p: string) => p.replace(/\/\.worktrees\/[^/]+$/, "");
    const summaries = readConversationSummaries(fullRoot, normalize);
    assert.equal(summaries.size, 4);

    assert.deepEqual(summaries.get("conv-running-status"), {
      conversationId: "conv-running-status",
      title: "Investigate auth",
      preview: "Look at tokens",
      stepCount: 12,
      lastModifiedMs: Date.parse("2026-11-30T10:00:00.000Z"),
      workspacePaths: ["/Users/dev/repo"],
      projectId: "proj-1",
      parentConversationId: "conv-parent",
      nestingDepth: 1,
      agentName: "Researcher",
      subagentRole: "Codebase Researcher",
      runStatus: "running"
    });
    assert.equal(summaries.get("conv-running-idleflag")?.runStatus, "running");
    assert.equal(summaries.get("conv-running-idleflag")?.lastModifiedMs, 1796056846000);
    assert.equal(summaries.get("conv-killed")?.runStatus, "killed");
    assert.equal(summaries.get("conv-killed")?.lastModifiedMs, 1796056847000);
    assert.equal(summaries.get("conv-idle")?.runStatus, "idle");
    assert.deepEqual(summaries.get("conv-idle")?.workspacePaths, ["/Users/dev/single"]);

    // Reduced schema: missing status, not_fully_idle, killed, raw_summary, project_id, agent_name, parent_conversation_id
    const reducedRoot = path.join(dir, "reduced");
    fs.mkdirSync(reducedRoot, { recursive: true });
    {
      const db = new DatabaseSync(path.join(reducedRoot, "conversation_summaries.db"));
      db.exec(`
        CREATE TABLE conversation_summaries (
          conversation_id TEXT PRIMARY KEY,
          title TEXT,
          preview TEXT,
          step_count INTEGER,
          last_modified_time TEXT,
          workspace_uris TEXT
        )
      `);
      db.prepare(
        "INSERT INTO conversation_summaries VALUES (?, ?, ?, ?, ?, ?)"
      ).run(
        "conv-reduced",
        "Legacy chat",
        "Hello",
        3,
        "2026-11-30T09:00:00.000Z",
        JSON.stringify(["file:///Users/dev/legacy"])
      );
      db.close();
    }

    const reducedMap = readConversationSummaries(reducedRoot);
    assert.equal(reducedMap.size, 1);
    assert.deepEqual(reducedMap.get("conv-reduced"), {
      conversationId: "conv-reduced",
      title: "Legacy chat",
      preview: "Hello",
      stepCount: 3,
      lastModifiedMs: Date.parse("2026-11-30T09:00:00.000Z"),
      workspacePaths: ["/Users/dev/legacy"],
      projectId: "",
      parentConversationId: null,
      nestingDepth: 0,
      agentName: null,
      subagentRole: null,
      runStatus: "idle"
    });

    // Missing directory / DB -> empty Map
    assert.equal(readConversationSummaries(path.join(dir, "missing")).size, 0);

    // Corrupt non-SQLite DB -> empty Map
    const corruptRoot = path.join(dir, "corrupt");
    fs.mkdirSync(corruptRoot, { recursive: true });
    fs.writeFileSync(path.join(corruptRoot, "conversation_summaries.db"), "corrupt bytes");
    assert.equal(readConversationSummaries(corruptRoot).size, 0);
  });
});

test("readConversationSummariesWithStatus distinguishes valid, missing, corrupt, and schema-invalid DBs", () => {
  withTempDir((dir) => {
    const validRoot = path.join(dir, "valid");
    fs.mkdirSync(validRoot, { recursive: true });
    {
      const db = new DatabaseSync(path.join(validRoot, "conversation_summaries.db"));
      db.exec(`
        CREATE TABLE conversation_summaries (
          conversation_id TEXT,
          title TEXT,
          status TEXT
        )
      `);
      db.prepare(
        "INSERT INTO conversation_summaries (conversation_id, title, status) VALUES (?, ?, ?)"
      ).run("conv-1", "Valid Chat", "CASCADE_RUN_STATUS_RUNNING");
      db.close();
    }
    const validRes = readConversationSummariesWithStatus(validRoot);
    assert.equal(validRes.dbExists, true);
    assert.equal(validRes.dbReadable, true);
    assert.equal(validRes.summaries.size, 1);
    assert.equal(validRes.summaries.get("conv-1")?.runStatus, "running");

    const missingRes = readConversationSummariesWithStatus(path.join(dir, "missing"));
    assert.equal(missingRes.dbExists, false);
    assert.equal(missingRes.dbReadable, false);
    assert.equal(missingRes.summaries.size, 0);

    const corruptRoot = path.join(dir, "corrupt");
    fs.mkdirSync(corruptRoot, { recursive: true });
    fs.writeFileSync(path.join(corruptRoot, "conversation_summaries.db"), "not sqlite");
    const corruptRes = readConversationSummariesWithStatus(corruptRoot);
    assert.equal(corruptRes.dbExists, true);
    assert.equal(corruptRes.dbReadable, false);
    assert.equal(corruptRes.summaries.size, 0);

    const badSchemaRoot = path.join(dir, "bad-schema");
    fs.mkdirSync(badSchemaRoot, { recursive: true });
    {
      const db = new DatabaseSync(path.join(badSchemaRoot, "conversation_summaries.db"));
      db.exec("CREATE TABLE conversation_summaries (title TEXT)");
      db.close();
    }
    const badSchemaRes = readConversationSummariesWithStatus(badSchemaRoot);
    assert.equal(badSchemaRes.dbExists, true);
    assert.equal(badSchemaRes.dbReadable, false);
    assert.equal(badSchemaRes.summaries.size, 0);
  });
});

test("readConversationAnnotations parses archived flags safely and ignores quoted title text", () => {
  withTempDir((dir) => {
    // Missing annotations dir
    const missing = readConversationAnnotations(path.join(dir, "missing"));
    assert.equal(missing.dirExists, false);
    assert.equal(missing.archivedById.size, 0);

    const root = path.join(dir, "antigravity");
    const annDir = path.join(root, "annotations");
    fs.mkdirSync(annDir, { recursive: true });
    fs.writeFileSync(
      path.join(annDir, "conv-archived.pbtxt"),
      'title:"Old chat" archived:true pinned:false'
    );
    fs.writeFileSync(
      path.join(annDir, "conv-active.pbtxt"),
      'title:"Still open" archived:false'
    );
    fs.writeFileSync(
      path.join(annDir, "conv-spoofed.pbtxt"),
      'title:"Contains archived:true in title" pinned:true'
    );
    fs.writeFileSync(
      path.join(annDir, "conv-oversized.pbtxt"),
      `title:"x" archived:true ${"a".repeat(70_000)}`
    );
    fs.writeFileSync(path.join(annDir, ".hidden.pbtxt"), "archived:true");
    fs.writeFileSync(path.join(annDir, "conv-ignored.txt"), "archived:true");

    const res = readConversationAnnotations(root);
    assert.equal(res.dirExists, true);
    assert.equal(res.archivedById.get("conv-archived"), true);
    assert.equal(res.archivedById.get("conv-active"), false);
    assert.equal(res.archivedById.has("conv-spoofed"), false);
    assert.equal(res.archivedById.has("conv-oversized"), false);
    assert.equal(res.archivedById.has(".hidden"), false);
    assert.equal(res.archivedById.has("conv-ignored"), false);
  });
});

test("resolveStepContextLimit and parseAutoCompactOverride obey exact precedence and formats", () => {
  assert.equal(parseAutoCompactOverride(undefined), null);
  assert.equal(parseAutoCompactOverride(""), null);
  assert.equal(parseAutoCompactOverride("0"), null);
  assert.equal(parseAutoCompactOverride("-100"), null);
  assert.equal(parseAutoCompactOverride("150%"), null);
  assert.equal(parseAutoCompactOverride("not-a-number"), null);

  assert.equal(parseAutoCompactOverride("700000"), 700000);
  assert.equal(parseAutoCompactOverride("400K"), 400000);
  assert.equal(parseAutoCompactOverride("0.5M"), 500000);
  assert.equal(parseAutoCompactOverride("80%"), Math.round(0.8 * 1_048_576));

  // dbLimit wins over everything
  assert.equal(resolveStepContextLimit("claude-sonnet-4-6", 128000, "cli", "400K"), 128000);
  assert.equal(resolveStepContextLimit("gemini-4-neon", 512000, "antigravity", "400K"), 512000);
  assert.equal(resolveStepContextLimit("gemini-4-neon", 840000, "cli", "700000"), 840000);

  // CLI override applies only on surface === "cli" when dbLimit is null/0
  assert.equal(resolveStepContextLimit("claude-sonnet-4-6", null, "cli", "700000"), 700000);
  assert.equal(resolveStepContextLimit("claude-sonnet-4-6", null, "cli", "400K"), 400000);
  assert.equal(resolveStepContextLimit("claude-sonnet-4-6", null, "cli", "0.5M"), 500000);
  assert.equal(
    resolveStepContextLimit("claude-sonnet-4-6", 0, "cli", "80%"),
    Math.round(0.8 * 1_048_576)
  );
  assert.equal(resolveStepContextLimit("claude-sonnet-4-6", null, "antigravity", "700000"), 256000);
  assert.equal(resolveStepContextLimit("gemini-4-neon", null, "ide", "700000"), 512000);

  // Model heuristic fallback
  assert.equal(resolveStepContextLimit("gemini-4-neon-high", null, "antigravity"), 512000);
  assert.equal(resolveStepContextLimit("Gemini 4 Pro", null, "cli"), 512000);
  assert.equal(resolveStepContextLimit("claude-opus-4-6", null, "antigravity"), 256000);
});

test("getCompanionDbSignature tracks missing files and .db / .db-wal mtime and size changes", () => {
  withTempDir((dir) => {
    const dbPath = path.join(dir, "conv.db");
    const walPath = `${dbPath}-wal`;

    assert.deepEqual(getCompanionDbSignature(dbPath), {
      dbPath,
      exists: false,
      dbMtimeMs: 0,
      walSize: 0,
      walMtimeMs: 0
    });

    fs.writeFileSync(dbPath, "db-v1");
    fs.utimesSync(dbPath, 1000, 1000);
    const sig1 = getCompanionDbSignature(dbPath);
    assert.equal(sig1.exists, true);
    assert.equal(sig1.walSize, 0);
    assert.equal(sig1.walMtimeMs, 0);
    assert.ok(sig1.dbMtimeMs > 0);

    // Add WAL
    fs.writeFileSync(walPath, "wal-bytes-1");
    fs.utimesSync(walPath, 2000, 2000);
    const sig2 = getCompanionDbSignature(dbPath);
    assert.equal(sig2.exists, true);
    assert.equal(sig2.walSize, Buffer.byteLength("wal-bytes-1"));
    assert.ok(sig2.walMtimeMs > 0);

    // Grow WAL and touch DB
    fs.writeFileSync(walPath, "wal-bytes-1-expanded");
    fs.utimesSync(walPath, 3000, 3000);
    fs.utimesSync(dbPath, 4000, 4000);
    const sig3 = getCompanionDbSignature(dbPath);
    assert.ok(sig3.walSize > sig2.walSize);
    assert.ok(sig3.walMtimeMs > sig2.walMtimeMs);
    assert.ok(sig3.dbMtimeMs > sig2.dbMtimeMs);
  });
});

test("TrackerDatabase migrates legacy v0.8.4 schema cleanly with all enrichment columns", () => {
  withTempDir((dir) => {
    const sqlitePath = path.join(dir, "tracker.sqlite");
    const legacyDb = new DatabaseSync(sqlitePath);
    legacyDb.exec(`
      CREATE TABLE indexed_files (
        path TEXT PRIMARY KEY,
        file_size INTEGER NOT NULL,
        mtime_ms REAL NOT NULL,
        last_offset INTEGER NOT NULL DEFAULT 0,
        updated_at_ms INTEGER NOT NULL
      );

      CREATE TABLE conversations (
        conversation_id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        title_source TEXT NOT NULL DEFAULT 'prompt',
        first_prompt_preview TEXT,
        surface TEXT NOT NULL,
        transcript_path TEXT NOT NULL,
        project_path TEXT NOT NULL,
        project_source TEXT NOT NULL,
        parent_conversation_id TEXT,
        subagent_role TEXT,
        subagent_type TEXT,
        swarm_role TEXT,
        swarm_title TEXT,
        swarm_tasks_json TEXT NOT NULL DEFAULT '{}',
        started_at_ms INTEGER NOT NULL,
        ended_at_ms INTEGER NOT NULL,
        termination_reason TEXT,
        models_json TEXT NOT NULL,
        slash_commands_json TEXT NOT NULL,
        skills_used_json TEXT NOT NULL,
        has_live_hooks INTEGER NOT NULL DEFAULT 0,
        has_token_telemetry INTEGER NOT NULL DEFAULT 1,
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
        diagnostics_json TEXT NOT NULL DEFAULT '[]',
        files_touched_json TEXT NOT NULL DEFAULT '[]',
        indexed_at_ms INTEGER NOT NULL
      );

      CREATE TABLE planner_steps (
        conversation_id TEXT NOT NULL,
        seq_index INTEGER NOT NULL,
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
        attributed_summary TEXT NOT NULL DEFAULT '',
        PRIMARY KEY (conversation_id, seq_index)
      );
    `);
    legacyDb.close();

    const trackerDb = new TrackerDatabase(dir);
    try {
      const convCols = (
        trackerDb.db.prepare("PRAGMA table_info(conversations)").all() as Array<{ name: string }>
      ).map((c) => c.name);
      for (const expectedCol of [
        "telemetry_source",
        "context_limit_tokens",
        "peak_live_context_tokens",
        "peak_fill_ratio",
        "thinking_tokens",
        "response_tokens",
        "compaction_count",
        "run_status",
        "db_mtime_ms",
        "db_wal_size"
      ]) {
        assert.ok(convCols.includes(expectedCol), `missing conversations column: ${expectedCol}`);
      }

      const stepCols = (
        trackerDb.db.prepare("PRAGMA table_info(planner_steps)").all() as Array<{ name: string }>
      ).map((c) => c.name);
      for (const expectedCol of [
        "live_context_tokens",
        "context_limit_tokens",
        "thinking_tokens",
        "response_tokens",
        "is_compaction",
        "compacted_tokens"
      ]) {
        assert.ok(stepCols.includes(expectedCol), `missing planner_steps column: ${expectedCol}`);
      }
    } finally {
      trackerDb.close();
    }
  });
});

test("TrackerDatabase persists and reads enriched conversation and planner_steps fields", () => {
  withTempDir((dir) => {
    const trackerDb = new TrackerDatabase(dir);
    try {
      trackerDb.upsertConversation({
        conversationId: "conv-enriched-1",
        title: "Enriched chat",
        surface: "antigravity",
        transcriptPath: "/tmp/conv-enriched-1.pb",
        projectPath: "/Users/dev/repo",
        projectSource: "summary_db",
        parentConversationId: null,
        subagentRole: null,
        subagentType: null,
        startedAtMs: 1000,
        endedAtMs: 5000,
        terminationReason: null,
        models: ["gemini-4-neon-high"],
        slashCommands: [],
        skillsUsed: [],
        hasLiveHooks: false,
        hasTokenTelemetry: true,
        inputTokens: 22663,
        cacheReadTokens: 37731,
        outputTokens: 2963,
        peakContextTokens: 105414,
        telemetrySource: "db_only",
        contextLimitTokens: 512000,
        peakLiveContextTokens: 105414,
        peakFillRatio: 0.2059,
        thinkingTokens: 2140,
        responseTokens: 823,
        compactionCount: 1,
        runStatus: "running",
        dbMtimeMs: 1234,
        dbWalSize: 4096,
        activeMs: 4000,
        modelMs: 2500,
        toolWallMs: 500,
        toolSumMs: 500,
        userIdleMs: 0,
        wallClockMs: 4000,
        errorCount: 0,
        turns: [],
        plannerSteps: [
          {
            stepIndex: 0,
            turnIndex: 0,
            model: "gemini-4-neon-high",
            createdAtMs: 1000,
            completedAtMs: 3500,
            modelDurationMs: 2500,
            inputTokens: 22663,
            cacheReadTokens: 37731,
            outputTokens: 2963,
            totalContextTokens: 60394,
            cacheHitRatio: 37731 / (22663 + 37731),
            isCacheMiss: false,
            cacheMissCause: null,
            thinkingChars: 0,
            contentChars: 0,
            toolCallCount: 0,
            status: "DONE",
            attributedSummary: "",
            liveContextTokens: 105414,
            contextLimitTokens: 512000,
            thinkingTokens: 2140,
            responseTokens: 823,
            isCompaction: true,
            compactedTokens: 464515
          }
        ],
        toolCalls: [],
        diagnostics: [],
        filesTouched: [],
        indexedAtMs: 9000
      });

      const rec = trackerDb.getConversationRecord("conv-enriched-1");
      assert.ok(rec);
      assert.equal(rec.projectSource, "summary_db");
      assert.equal(rec.telemetrySource, "db_only");
      assert.equal(rec.contextLimitTokens, 512000);
      assert.equal(rec.peakLiveContextTokens, 105414);
      assert.equal(rec.peakFillRatio, 0.2059);
      assert.equal(rec.thinkingTokens, 2140);
      assert.equal(rec.responseTokens, 823);
      assert.equal(rec.compactionCount, 1);
      assert.equal(rec.runStatus, "running");
      assert.equal(rec.dbMtimeMs, 1234);
      assert.equal(rec.dbWalSize, 4096);

      const steps = trackerDb.getPlannerStepsForConversation("conv-enriched-1");
      assert.equal(steps.length, 1);
      assert.equal(steps[0].liveContextTokens, 105414);
      assert.equal(steps[0].contextLimitTokens, 512000);
      assert.equal(steps[0].thinkingTokens, 2140);
      assert.equal(steps[0].responseTokens, 823);
      assert.equal(steps[0].isCompaction, true);
      assert.equal(steps[0].compactedTokens, 464515);
    } finally {
      trackerDb.close();
    }
  });
});

test("TrackerDatabase.updateConversationRunStatus updates run_status without altering indexedAtMs", () => {
  withTempDir((dir) => {
    const trackerDb = new TrackerDatabase(dir);
    try {
      trackerDb.upsertConversation({
        conversationId: "conv-status-1",
        title: "Status chat",
        surface: "antigravity",
        transcriptPath: "/tmp/conv-status-1.jsonl",
        projectPath: "/Users/dev/repo",
        projectSource: "hook",
        parentConversationId: null,
        subagentRole: null,
        subagentType: null,
        startedAtMs: 1000,
        endedAtMs: 2000,
        terminationReason: null,
        models: ["gemini-4-neon"],
        slashCommands: [],
        skillsUsed: [],
        hasLiveHooks: true,
        hasTokenTelemetry: true,
        inputTokens: 100,
        cacheReadTokens: 0,
        outputTokens: 50,
        peakContextTokens: 100,
        runStatus: "running",
        activeMs: 1000,
        modelMs: 500,
        toolWallMs: 0,
        toolSumMs: 0,
        userIdleMs: 0,
        wallClockMs: 1000,
        errorCount: 0,
        turns: [],
        plannerSteps: [],
        toolCalls: [],
        diagnostics: [],
        filesTouched: [],
        indexedAtMs: 424242
      });

      trackerDb.updateConversationRunStatus("conv-status-1", "killed");
      const rec = trackerDb.getConversationRecord("conv-status-1");
      assert.ok(rec);
      assert.equal(rec.runStatus, "killed");
      assert.equal(rec.indexedAtMs, 424242);
    } finally {
      trackerDb.close();
    }
  });
});

test("TrackerDatabase getAppMeta and setAppMeta round-trip enrichment_version cleanly", () => {
  withTempDir((dir) => {
    const trackerDb = new TrackerDatabase(dir);
    try {
      assert.equal(ENRICHMENT_SCHEMA_VERSION, "6");
      assert.equal(trackerDb.getAppMeta("enrichment_version"), null);
      trackerDb.setAppMeta("enrichment_version", ENRICHMENT_SCHEMA_VERSION);
      assert.equal(trackerDb.getAppMeta("enrichment_version"), "6");
      trackerDb.setAppMeta("enrichment_version", "7");
      assert.equal(trackerDb.getAppMeta("enrichment_version"), "7");
    } finally {
      trackerDb.close();
    }
  });
});
