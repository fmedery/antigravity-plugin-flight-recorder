import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import {
  buildConversationDetail,
  buildDashboardData,
  buildProjectDetail
} from "../src/server/analytics.js";
import { createTrackerAppService } from "../src/server/appService.js";
import type { SidebarConversationTitle } from "../src/server/conversationTitles.js";
import { ENRICHMENT_SCHEMA_VERSION, TrackerDatabase } from "../src/server/db.js";
import { runScan } from "../src/server/scanner.js";
import { createTrackerMcpServer } from "../src/server/tools.js";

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

function encodeGenMetaStep(opts: {
  modelSlug?: string;
  modelLabel?: string;
  nonCached: number;
  cached: number;
  output: number;
  thinking?: number;
  response?: number;
  liveCtx?: number;
  ctxLimit?: number;
  durationSecs?: number;
  durationNanos?: number;
}): Uint8Array {
  const inner: Uint8Array[] = [];
  const usage: Uint8Array[] = [
    encodeVarintField(2, opts.nonCached),
    encodeVarintField(5, opts.cached),
    encodeVarintField(3, opts.output)
  ];
  if (opts.thinking !== undefined) usage.push(encodeVarintField(9, opts.thinking));
  if (opts.response !== undefined) usage.push(encodeVarintField(10, opts.response));
  inner.push(encodeBytesField(4, Buffer.concat(usage)));

  if (opts.liveCtx !== undefined || opts.ctxLimit !== undefined) {
    const ctxFields: Uint8Array[] = [];
    if (opts.liveCtx !== undefined) ctxFields.push(encodeVarintField(1, opts.liveCtx));
    if (opts.ctxLimit !== undefined) ctxFields.push(encodeVarintField(4, opts.ctxLimit));
    inner.push(encodeBytesField(9, encodeBytesField(10, Buffer.concat(ctxFields))));
  }

  if (opts.durationSecs !== undefined || opts.durationNanos !== undefined) {
    const durFields: Uint8Array[] = [];
    if (opts.durationSecs !== undefined) durFields.push(encodeVarintField(1, opts.durationSecs));
    if (opts.durationNanos !== undefined) durFields.push(encodeVarintField(2, opts.durationNanos));
    inner.push(encodeBytesField(12, Buffer.concat(durFields)));
  }

  if (opts.modelSlug) inner.push(encodeBytesField(19, opts.modelSlug));
  if (opts.modelLabel) inner.push(encodeBytesField(21, opts.modelLabel));
  return encodeBytesField(1, Buffer.concat(inner));
}

function encodeRawSummaryRole(role: string): Uint8Array {
  return encodeBytesField(17, encodeBytesField(8, encodeBytesField(2, role)));
}

function encodeTrajectoryMetadata(opts: {
  workspaceUri?: string;
  startedSecs?: number;
}): Uint8Array {
  const parts: Uint8Array[] = [];
  if (opts.workspaceUri) {
    parts.push(encodeBytesField(1, encodeBytesField(1, opts.workspaceUri)));
  }
  if (opts.startedSecs !== undefined) {
    parts.push(encodeBytesField(2, encodeVarintField(1, opts.startedSecs)));
  }
  return Buffer.concat(parts);
}

function createFakeRepoBase(prefix: string): string {
  const repoRoot = path.resolve(import.meta.dirname, "..", "..");
  const tmpBase = path.join(repoRoot, "dist-test");
  fs.mkdirSync(tmpBase, { recursive: true });
  return fs.mkdtempSync(path.join(tmpBase, prefix));
}

function writeTranscriptJsonl(
  brainDir: string,
  convId: string,
  lines: unknown[]
): void {
  const logDir = path.join(brainDir, convId, ".system_generated", "logs");
  fs.mkdirSync(logDir, { recursive: true });
  fs.writeFileSync(
    path.join(logDir, "transcript_full.jsonl"),
    lines.map((l) => JSON.stringify(l)).join("\n") + "\n",
    "utf8"
  );
}

function createSummariesDb(
  rootDir: string,
  rows: Array<{
    conversationId: string;
    title?: string;
    preview?: string;
    stepCount?: number;
    lastModifiedTime?: string;
    workspaceUris?: string[];
    projectId?: string;
    parentConversationId?: string | null;
    nestingDepth?: number;
    agentName?: string | null;
    rawSummary?: Uint8Array | null;
    status?: string;
    notFullyIdle?: number;
    killed?: number;
  }>
): string {
  const dbPath = path.join(rootDir, "conversation_summaries.db");
  const db = new DatabaseSync(dbPath);
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS conversation_summaries (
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
    const ins = db.prepare(`
      INSERT INTO conversation_summaries (
        conversation_id, title, preview, step_count, last_modified_time,
        workspace_uris, project_id, parent_conversation_id, nesting_depth,
        agent_name, raw_summary, status, not_fully_idle, killed
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of rows) {
      ins.run(
        r.conversationId,
        r.title ?? "",
        r.preview ?? "",
        r.stepCount ?? 0,
        r.lastModifiedTime ?? "2026-12-01T10:00:00.000Z",
        JSON.stringify(r.workspaceUris ?? []),
        r.projectId ?? "",
        r.parentConversationId ?? null,
        r.nestingDepth ?? 0,
        r.agentName ?? null,
        r.rawSummary ?? null,
        r.status ?? "CASCADE_RUN_STATUS_IDLE",
        r.notFullyIdle ?? 0,
        r.killed ?? 0
      );
    }
  } finally {
    db.close();
  }
  return dbPath;
}

function createConversationDb(
  rootDir: string,
  convId: string,
  steps: Uint8Array[],
  opts?: { trajectoryBlob?: Uint8Array; walMode?: boolean }
): string {
  const convDir = path.join(rootDir, "conversations");
  fs.mkdirSync(convDir, { recursive: true });
  const dbPath = path.join(convDir, `${convId}.db`);
  const db = new DatabaseSync(dbPath);
  try {
    if (opts?.walMode) {
      db.exec("PRAGMA journal_mode = WAL;");
    }
    db.exec("CREATE TABLE IF NOT EXISTS gen_metadata (idx INTEGER PRIMARY KEY, data BLOB)");
    const ins = db.prepare("INSERT INTO gen_metadata (idx, data) VALUES (?, ?)");
    steps.forEach((data, idx) => ins.run(idx, data));
    if (opts?.trajectoryBlob) {
      db.exec("CREATE TABLE IF NOT EXISTS trajectory_metadata_blob (data BLOB)");
      db.prepare("INSERT INTO trajectory_metadata_blob (data) VALUES (?)").run(
        opts.trajectoryBlob
      );
    }
    if (opts?.walMode) {
      db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
    }
  } finally {
    db.close();
  }
  return dbPath;
}

test("full scanner + parent/subagent linkage + MCP server tools/resources + CSP check", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-int-test-"));
  const brainDir = path.join(tmpDir, "brain");
  const dataDir = path.join(tmpDir, "data");
  const eventsPath = path.join(dataDir, "events.jsonl");

  const parentId = "aaaaaaaa-1111-2222-3333-444444444444";
  const childId = "bbbbbbbb-1111-2222-3333-444444444444";

  const parentLogDir = path.join(brainDir, parentId, ".system_generated", "logs");
  const childLogDir = path.join(brainDir, childId, ".system_generated", "logs");
  fs.mkdirSync(parentLogDir, { recursive: true });
  fs.mkdirSync(childLogDir, { recursive: true });
  fs.mkdirSync(dataDir, { recursive: true });

  const parentLines = [
    {
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      status: "DONE",
      created_at: "2026-11-21T20:00:00Z",
      content: "<USER_REQUEST>\nBuild feature X\n</USER_REQUEST>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-11-21T20:00:00Z",
      model: "gemini-2.5-pro",
      input_tokens: 15_000,
      cache_read_tokens: 0,
      output_tokens: 600,
      tool_calls: [
        {
          id: "sub-call",
          name: "invoke_subagent",
          args: { TypeName: "research", Role: "Code Reviewer" }
        },
        {
          id: "skill-call",
          name: "read_file",
          args: { Path: "/builtin/skills/writing-plans/SKILL.md" }
        }
      ]
    },
    {
      step_index: 2,
      source: "MODEL",
      type: "GENERIC",
      status: "DONE",
      created_at: "2026-11-21T20:00:02Z",
      content: `Created At: 2026-11-21T20:00:02Z\nCompleted At: 2026-11-21T20:00:08Z\nLaunched ${childId}`
    },
    {
      step_index: 3,
      source: "MODEL",
      type: "GENERIC",
      status: "DONE",
      created_at: "2026-11-21T20:00:02Z",
      content: "Created At: 2026-11-21T20:00:02Z\nCompleted At: 2026-11-21T20:00:03Z\n---\nname: writing-plans\n---\n# Writing Plans"
    },
    {
      step_index: 3,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-11-21T20:00:08Z",
      model: "gemini-2.5-pro",
      input_tokens: 2_000,
      cache_read_tokens: 15_000,
      output_tokens: 400,
      content: "All done!"
    }
  ];

  const childLines = [
    {
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      status: "DONE",
      created_at: "2026-11-21T20:00:02Z",
      content: "<USER_REQUEST>\nInspect codebase\n</USER_REQUEST>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-11-21T20:00:02Z",
      model: "gemini-2.5-flash",
      input_tokens: 8_000,
      cache_read_tokens: 0,
      output_tokens: 300,
      tool_calls: [
        {
          id: "child-read",
          name: "read_file",
          args: { Path: "/Users/dev/sample-project/README.md" }
        }
      ],
      content: "Inspected."
    },
    {
      step_index: 2,
      source: "MODEL",
      type: "GENERIC",
      status: "DONE",
      created_at: "2026-11-21T20:00:03Z",
      content: "Created At: 2026-11-21T20:00:03Z\nCompleted At: 2026-11-21T20:00:07Z\n# Sample"
    }
  ];

  fs.writeFileSync(
    path.join(parentLogDir, "transcript_full.jsonl"),
    parentLines.map((l) => JSON.stringify(l)).join("\n") + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(childLogDir, "transcript_full.jsonl"),
    childLines.map((l) => JSON.stringify(l)).join("\n") + "\n",
    "utf8"
  );

  fs.writeFileSync(
    eventsPath,
    JSON.stringify({
      tsMs: Date.parse("2026-11-21T20:00:00Z"),
      hookEventName: "SessionStart",
      conversationId: parentId,
      workspacePaths: ["/Users/dev/sample-project"]
    }) + "\n",
    "utf8"
  );

  const db = new TrackerDatabase(dataDir);
  const uiHtmlPath = path.resolve(
    import.meta.dirname,
    "..",
    "..",
    "dist",
    "ui",
    "index.html"
  );

  try {
    const stats = await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    assert.equal(stats.transcriptsDiscovered, 2);
    assert.equal(stats.transcriptsIndexed, 2);

    const dash = buildDashboardData(db);
    assert.equal(dash.totals.projectCount, 1);
    assert.equal(dash.totals.chatCount, 1);
    assert.equal(dash.totals.subagentCount, 1);
    assert.equal(dash.projects[0].projectPath, "/Users/dev/sample-project");
    assert.ok(Array.isArray(dash.pluginSkillMetrics));
    assert.ok(Array.isArray(dash.projects[0].topPluginsSkills));
    assert.equal(dash.totals.modelBreakdown.length, 2);
    assert.equal(dash.projects[0].modelBreakdown.length, 2);
    assert.equal(dash.projects[0].modelBreakdown[0].model, "gemini-2.5-pro");
    assert.equal(dash.projects[0].modelBreakdown[0].totalTokens, 33_000);
    assert.equal(dash.projects[0].modelBreakdown[1].model, "gemini-2.5-flash");
    assert.equal(dash.projects[0].modelBreakdown[1].totalTokens, 8_300);
    const totalShareSum = dash.projects[0].modelBreakdown.reduce(
      (s, m) => s + m.tokenShare,
      0
    );
    assert.ok(Math.abs(totalShareSum - 1) < 1e-9);

    const parentDetail = buildConversationDetail(db, parentId);
    assert.ok(parentDetail);
    assert.equal(parentDetail.subagents.length, 1);
    assert.equal(parentDetail.subagents[0].conversationId, childId);
    assert.equal(parentDetail.subagents[0].projectPath, "/Users/dev/sample-project");

    // Verify single-file UI bundle CSP compliance (no external CDN scripts/stylesheets)
    assert.ok(fs.existsSync(uiHtmlPath), `Expected built UI at ${uiHtmlPath}`);
    const uiHtml = fs.readFileSync(uiHtmlPath, "utf8");
    assert.ok(Buffer.byteLength(uiHtml, "utf8") < 10 * 1024 * 1024);
    assert.equal(/<(?:script|link)\b[^>]*(?:src|href)=["']https?:\/\//i.test(uiHtml), false);

    // Connect MCP server + client via InMemoryTransport to verify the 6 clean model tools (zero app_* leakage)
    const mcpServer = createTrackerMcpServer({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    const client = new Client({ name: "test-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([
      mcpServer.connect(serverTransport),
      client.connect(clientTransport)
    ]);

    const toolsList = await client.listTools();
    assert.deepEqual(
      toolsList.tools.map((t) => t.name).sort(),
      [
        "explain_bottlenecks",
        "get_chat_analysis",
        "get_project_summary",
        "get_skill_optimization",
        "list_projects",
        "open_flight_recorder"
      ]
    );
    assert.equal(
      toolsList.tools.some((t) => t.name.startsWith("app_")),
      false,
      "MCP server should not expose internal app_* tools when using pure UI Sidecar"
    );

    const openResult = await client.callTool({
      name: "open_flight_recorder",
      arguments: {}
    });
    const openText =
      Array.isArray(openResult.content) && openResult.content[0]?.type === "text"
        ? (openResult.content[0].text ?? "")
        : "";
    assert.match(openText, /\[Flight Recorder\]\(sidecar:\/\/flight-recorder\/dashboard\/\)/);
    const payloadBytes = Buffer.byteLength(
      JSON.stringify(openResult.structuredContent ?? {}),
      "utf8"
    );
    assert.ok(payloadBytes < 1024 * 1024);

    const listProjectsRes = await client.callTool({
      name: "list_projects",
      arguments: {}
    });
    const listContent = Array.isArray(listProjectsRes.content)
      ? (listProjectsRes.content as Array<{ type?: string; text?: string }>)
      : [];
    const listProjectsText =
      listContent[0]?.type === "text" ? (listContent[0].text ?? "") : "";
    assert.match(listProjectsText, /gemini-2\.5-pro 80%/);
    assert.match(listProjectsText, /gemini-2\.5-flash 20%/);
    assert.match(listProjectsText, /Most Token-Hungry Plugins & Skills \(All Projects\)/);
    assert.match(listProjectsText, /writing-plans/);

    const projSummaryRes = await client.callTool({
      name: "get_project_summary",
      arguments: { projectPath: "/Users/dev/sample-project" }
    });
    const summaryContent = Array.isArray(projSummaryRes.content)
      ? (projSummaryRes.content as Array<{ type?: string; text?: string }>)
      : [];
    const projSummaryText =
      summaryContent[0]?.type === "text" ? (summaryContent[0].text ?? "") : "";
    assert.match(projSummaryText, /Model Breakdown/);
    assert.match(projSummaryText, /gemini-2\.5-pro.*80% tokens/);
    assert.match(projSummaryText, /gemini-2\.5-flash.*20% tokens/);
    assert.match(projSummaryText, /active time/i);

    assert.equal(
      toolsList.tools.some((t) => t.name === "get_skill_optimization"),
      true,
      "Expected get_skill_optimization MCP tool to be registered"
    );

    const optProjRes = await client.callTool({
      name: "get_skill_optimization",
      arguments: { projectPath: "/Users/dev/sample-project" }
    });
    const optProjSc = (optProjRes.structuredContent ?? {}) as {
      scope?: string;
      totalActiveMs?: number;
      items?: Array<{
        name: string;
        drivenActiveMs: number;
        timeShare: number;
        instructionTokens: number;
        children: unknown[];
      }>;
    };
    assert.ok(Array.isArray(optProjSc.items) && optProjSc.items.length >= 1);
    const wpItem = optProjSc.items.find((i) => i.name === "writing-plans");
    assert.ok(wpItem, "Expected writing-plans item in get_skill_optimization");
    assert.ok(wpItem.drivenActiveMs > 0);
    assert.ok(wpItem.timeShare > 0);
    assert.ok(wpItem.instructionTokens > 0);
    assert.ok(wpItem.children.length >= 1);

    const optChatRes = await client.callTool({
      name: "get_skill_optimization",
      arguments: {
        pluginOrSkill: "writing-plans",
        conversationId: parentId
      }
    });
    const optChatSc = (optChatRes.structuredContent ?? {}) as {
      totalActiveMs?: number;
      items?: Array<{ name: string; drivenActiveMs: number; timeShare: number; chatCount: number }>;
    };
    assert.equal(optChatSc.items?.length, 1);
    assert.equal(optChatSc.items?.[0]?.name, "writing-plans");
    assert.equal(optChatSc.items?.[0]?.chatCount, 1);
    // Single-chat totalActiveMs must equal merged wall-clock scopeActiveMs (matching 100% timeShare item)
    // and strictly avoid double-counting synchronous subagent wait + child activeMs (13,154ms vs 19,154ms).
    assert.equal(optChatSc.totalActiveMs, optChatSc.items?.[0]?.drivenActiveMs);
    assert.ok(
      typeof optChatSc.totalActiveMs === "number" &&
        optChatSc.totalActiveMs <
          parentDetail.summary.time.activeMs + parentDetail.summary.time.subagentMs,
      `Expected merged single-chat totalActiveMs (${optChatSc.totalActiveMs}) < raw sum (${parentDetail.summary.time.activeMs + parentDetail.summary.time.subagentMs})`
    );

    // Verify time-range filtering across shared appService dashboard and project detail endpoints
    const appService = createTrackerAppService({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    const convEndedMs = parentDetail.summary.endedAtMs;
    const matchDashSc = await appService.getDashboardData({
      timeRange: "today",
      sinceMs: convEndedMs - 60_000,
      skipScan: true
    });
    assert.equal(matchDashSc.timeRange?.preset, "today");
    assert.equal(matchDashSc.timeRange?.sinceMs, convEndedMs - 60_000);
    assert.equal(matchDashSc.totals?.projectCount, 1);
    assert.equal(matchDashSc.totals?.chatCount, 1);

    const futureSinceMs = convEndedMs + 60_000;
    const emptyDashSc = await appService.getDashboardData({
      timeRange: "today",
      sinceMs: futureSinceMs,
      skipScan: true
    });
    assert.equal(emptyDashSc.totals?.projectCount, 0);
    assert.equal(emptyDashSc.totals?.chatCount, 0);
    assert.deepEqual(emptyDashSc.projects, []);

    const emptyProjSc = await appService.getProjectDetail({
      projectPath: "/Users/dev/sample-project",
      timeRange: "today",
      sinceMs: futureSinceMs
    });
    assert.equal(emptyProjSc.summary?.chatCount, 0);
    assert.deepEqual(emptyProjSc.chats, []);
    assert.equal(emptyProjSc.timeRange?.preset, "today");

    await client.close();
    await mcpServer.close();
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("end-to-end Swarm coordinator + plan.json + multi-worker linkage + isolated workspace + swarm_wait + MCP output", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-swarm-int-"));
  const brainDir = path.join(tmpDir, "brain");
  const dataDir = path.join(tmpDir, "data");
  const eventsPath = path.join(dataDir, "events.jsonl");

  const coordId = "cccccccc-1111-2222-3333-444444444440";
  const worker1Id = "cccccccc-1111-2222-3333-444444444441";
  const worker2Id = "cccccccc-1111-2222-3333-444444444442";

  const coordLogDir = path.join(brainDir, coordId, ".system_generated", "logs");
  const coordSwarmDir = path.join(brainDir, coordId, ".system_generated", "swarm");
  const w1LogDir = path.join(brainDir, worker1Id, ".system_generated", "logs");
  const w2LogDir = path.join(brainDir, worker2Id, ".system_generated", "logs");
  fs.mkdirSync(coordLogDir, { recursive: true });
  fs.mkdirSync(coordSwarmDir, { recursive: true });
  fs.mkdirSync(w1LogDir, { recursive: true });
  fs.mkdirSync(w2LogDir, { recursive: true });
  fs.mkdirSync(dataDir, { recursive: true });

  fs.writeFileSync(
    path.join(coordSwarmDir, "plan.json"),
    JSON.stringify({
      goal: { title: "Refactor auth module", line: "Split and test auth." },
      tasks: {
        "worker-1": "Refactor auth handlers",
        "worker-2": "Add integration tests"
      },
      threads: [
        {
          id: "t-auth",
          title: "Auth refactor",
          goal: "Clean modular auth",
          tasks: ["worker-1", "worker-2"]
        }
      ]
    }),
    "utf8"
  );

  const coordLines = [
    {
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      status: "DONE",
      created_at: "2026-11-25T15:00:00Z",
      content: "<USER_REQUEST>\n/swarm Refactor auth module\n</USER_REQUEST>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-11-25T15:00:00Z",
      model: "gemini-4-neon-high",
      input_tokens: 10_000,
      cache_read_tokens: 0,
      output_tokens: 400,
      tool_calls: [
        {
          id: "sw-title",
          name: "swarm",
          args: { action: "title", title: "Refactor auth" }
        },
        {
          id: "sw-add",
          name: "swarm",
          args: {
            action: "add",
            name: "worker",
            tasks: ["auth", "tests"],
            workspace: "share"
          }
        }
      ]
    },
    {
      step_index: 2,
      source: "MODEL",
      type: "GENERIC",
      status: "DONE",
      created_at: "2026-11-25T15:00:01Z",
      content: "Created At: 2026-11-25T15:00:01Z\nCompleted At: 2026-11-25T15:00:02Z\nTitle set."
    },
    {
      step_index: 3,
      source: "MODEL",
      type: "GENERIC",
      status: "DONE",
      created_at: "2026-11-25T15:00:02Z",
      content: `Created At: 2026-11-25T15:00:02Z\nCompleted At: 2026-11-25T15:00:04Z\nworker-1 conversationId: ${worker1Id}\nworker-2 conversationId: ${worker2Id}`
    }
  ];

  const w1Lines = [
    {
      step_index: 0,
      source: "SYSTEM",
      type: "SYSTEM_MESSAGE",
      status: "DONE",
      created_at: "2026-11-25T15:00:03Z",
      content: "<swarm_worker>\nHandle auth refactor.\n</swarm_worker>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-11-25T15:00:04Z",
      model: "gemini-4-neon-high",
      input_tokens: 4_000,
      cache_read_tokens: 0,
      output_tokens: 200,
      tool_calls: [
        { id: "w1-read", name: "read_file", args: { Path: "/Users/dev/swarm-repo/src/auth.ts" } }
      ]
    },
    {
      step_index: 2,
      source: "MODEL",
      type: "GENERIC",
      status: "DONE",
      created_at: "2026-11-25T15:00:05Z",
      content: "Created At: 2026-11-25T15:00:05Z\nCompleted At: 2026-11-25T15:00:07Z\nexport const auth = true;"
    }
  ];

  const w2Lines = [
    {
      step_index: 0,
      source: "SYSTEM",
      type: "SYSTEM_MESSAGE",
      status: "DONE",
      created_at: "2026-11-25T15:00:03Z",
      content: "<swarm_worker>\nHandle tests.\n</swarm_worker>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-11-25T15:00:04Z",
      model: "gemini-2.5-flash",
      input_tokens: 3_000,
      cache_read_tokens: 0,
      output_tokens: 150,
      tool_calls: [
        { id: "w2-board", name: "read_board", args: { since: 0 } },
        { id: "w2-wait", name: "swarm_wait", args: { since: 1 } }
      ]
    },
    {
      step_index: 2,
      source: "MODEL",
      type: "GENERIC",
      status: "DONE",
      created_at: "2026-11-25T15:00:05Z",
      content: "Created At: 2026-11-25T15:00:05Z\nCompleted At: 2026-11-25T15:00:06Z\n[]"
    },
    {
      step_index: 3,
      source: "MODEL",
      type: "GENERIC",
      status: "DONE",
      created_at: "2026-11-25T15:00:06Z",
      content: "Created At: 2026-11-25T15:00:06Z\nCompleted At: 2026-11-25T15:05:06Z\nMessage posted"
    }
  ];

  fs.writeFileSync(
    path.join(coordLogDir, "transcript_full.jsonl"),
    coordLines.map((l) => JSON.stringify(l)).join("\n") + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(w1LogDir, "transcript_full.jsonl"),
    w1Lines.map((l) => JSON.stringify(l)).join("\n") + "\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(w2LogDir, "transcript_full.jsonl"),
    w2Lines.map((l) => JSON.stringify(l)).join("\n") + "\n",
    "utf8"
  );

  // Worker 1 reports an isolated share worktree path in hooks — should still fold under coordinator's project!
  fs.writeFileSync(
    eventsPath,
    [
      JSON.stringify({
        tsMs: Date.parse("2026-11-25T15:00:00Z"),
        hookEventName: "SessionStart",
        conversationId: coordId,
        workspacePaths: ["/Users/dev/swarm-repo"]
      }),
      JSON.stringify({
        tsMs: Date.parse("2026-11-25T15:00:03Z"),
        hookEventName: "SessionStart",
        conversationId: worker1Id,
        workspacePaths: ["/Users/dev/swarm-repo-share-wt1"]
      })
    ].join("\n") + "\n",
    "utf8"
  );

  const db = new TrackerDatabase(dataDir);
  const uiHtmlPath = path.resolve(
    import.meta.dirname,
    "..",
    "..",
    "dist",
    "ui",
    "index.html"
  );

  try {
    const stats = await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    assert.equal(stats.transcriptsDiscovered, 3);
    assert.equal(stats.transcriptsIndexed, 3);

    const dash = buildDashboardData(db);
    assert.equal(dash.totals.projectCount, 1);
    assert.equal(dash.totals.chatCount, 1);
    assert.equal(dash.totals.subagentCount, 2);
    assert.equal(dash.totals.swarmCount, 1);
    assert.equal(dash.projects[0].projectPath, "/Users/dev/swarm-repo");
    assert.equal(dash.projects[0].swarmCount, 1);

    const coordDetail = buildConversationDetail(db, coordId);
    assert.ok(coordDetail);
    assert.equal(coordDetail.summary.swarmRole, "coordinator");
    assert.equal(coordDetail.summary.swarmTitle, "Refactor auth");
    assert.deepEqual(coordDetail.swarmTasks, {
      "worker-1": "Refactor auth handlers",
      "worker-2": "Add integration tests"
    });
    assert.equal(coordDetail.subagents.length, 2);
    assert.ok(coordDetail.subagents.every((s) => s.swarmRole === "worker"));
    assert.ok(coordDetail.subagents.every((s) => s.projectPath === "/Users/dev/swarm-repo"));
    assert.deepEqual(
      coordDetail.subagents.map((s) => s.subagentRole).sort(),
      ["worker-1", "worker-2"]
    );
    assert.ok(coordDetail.combinedTokens);
    const combinedTokTotal =
      coordDetail.combinedTokens.inputTokens +
      coordDetail.combinedTokens.cacheReadTokens +
      coordDetail.combinedTokens.outputTokens;
    assert.equal(combinedTokTotal, 10_400 + 4_200 + 3_150);

    // Worker 2's 5-minute (300,000ms) swarm_wait must NOT inflate activeMs or userIdleMs
    const w2Detail = buildConversationDetail(db, worker2Id);
    assert.ok(w2Detail);
    assert.equal(w2Detail.summary.swarmRole, "worker");
    assert.equal(w2Detail.summary.time.userIdleMs, 0);
    assert.ok(
      w2Detail.summary.time.activeMs < 10_000,
      `Expected worker2 activeMs (${w2Detail.summary.time.activeMs}) < 10s with 5m swarm_wait excluded`
    );

    const mcpServer = createTrackerMcpServer({
      db,
      dataDir,
      uiHtmlPath,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    const client = new Client({ name: "swarm-test-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([
      mcpServer.connect(serverTransport),
      client.connect(clientTransport)
    ]);

    try {
      const listRes = await client.callTool({ name: "list_projects", arguments: {} });
      const listText = ((listRes.content as Array<{ text?: string }>)?.[0]?.text ?? "");
      assert.match(listText, /1 swarm/);

      const projRes = await client.callTool({
        name: "get_project_summary",
        arguments: { projectPath: "/Users/dev/swarm-repo" }
      });
      const projText = ((projRes.content as Array<{ text?: string }>)?.[0]?.text ?? "");
      assert.match(projText, /\*\*Swarm Runs\*\*: 1/);
      assert.match(projText, /\[Swarm\]/);

      const chatRes = await client.callTool({
        name: "get_chat_analysis",
        arguments: { conversationId: coordId }
      });
      const chatText = ((chatRes.content as Array<{ text?: string }>)?.[0]?.text ?? "");
      assert.match(chatText, /\*\*Mode\*\*: Swarm coordinator \("Refactor auth"\)/);
      assert.match(chatText, /\*\*Combined Swarm Totals/);
      assert.match(chatText, /\*\*Swarm Workers \(2\)\*\*/);
      assert.match(chatText, /`\[swarm\]`/);
    } finally {
      await client.close();
      await mcpServer.close();
    }
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("transcript + DB enrichment: offline title, worktree-normalized summary_db project, raw_summary subagent role, running status, calibrated 512k ceiling, live context & thinking tokens", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-db-enrich-1-"));
  const repoBase = createFakeRepoBase("agy-wt-enrich-");
  const fakeRoot = path.join(tmpDir, "antigravity");
  const brainDir = path.join(fakeRoot, "brain");
  const dataDir = path.join(tmpDir, "data");
  const eventsPath = path.join(dataDir, "events.jsonl");

  const mainRepo = path.join(repoBase, "main-repo");
  const worktreeDir = path.join(repoBase, "wt-1");
  fs.mkdirSync(path.join(mainRepo, ".git", "worktrees", "wt-1"), { recursive: true });
  fs.writeFileSync(
    path.join(mainRepo, ".git", "worktrees", "wt-1", "commondir"),
    "../..\n",
    "utf8"
  );
  fs.mkdirSync(worktreeDir, { recursive: true });
  fs.writeFileSync(
    path.join(worktreeDir, ".git"),
    `gitdir: ${path.join(mainRepo, ".git", "worktrees", "wt-1")}\n`,
    "utf8"
  );
  fs.mkdirSync(dataDir, { recursive: true });

  const parentId = "11111111-aaaa-bbbb-cccc-000000000001";
  const subId = "11111111-aaaa-bbbb-cccc-000000000002";
  const customWinId = "11111111-aaaa-bbbb-cccc-000000000003";
  const nonCustomLoseId = "11111111-aaaa-bbbb-cccc-000000000004";

  writeTranscriptJsonl(brainDir, parentId, [
    {
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      status: "DONE",
      created_at: "2026-12-01T10:00:00Z",
      content: "<USER_REQUEST>\nPrompt fallback that DB title should beat\n</USER_REQUEST>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-12-01T10:00:01Z",
      model: "gemini-4-neon",
      input_tokens: 12_000,
      cache_read_tokens: 0,
      output_tokens: 846,
      content: "Step 1"
    },
    {
      step_index: 2,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-12-01T10:00:05Z",
      model: "gemini-4-neon",
      input_tokens: 2_500,
      cache_read_tokens: 68_000,
      output_tokens: 400,
      content: "Step 2"
    }
  ]);

  writeTranscriptJsonl(brainDir, subId, [
    {
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      status: "DONE",
      created_at: "2026-12-01T10:00:02Z",
      content: "<USER_REQUEST>\nInspect auth files\n</USER_REQUEST>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-12-01T10:00:03Z",
      model: "gemini-4-neon",
      input_tokens: 4_000,
      cache_read_tokens: 0,
      output_tokens: 200,
      content: "Subagent done"
    }
  ]);

  writeTranscriptJsonl(brainDir, customWinId, [
    {
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      status: "DONE",
      created_at: "2026-12-01T10:01:00Z",
      content: "<USER_REQUEST>\nCustom prompt\n</USER_REQUEST>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-12-01T10:01:01Z",
      model: "gemini-4-neon",
      input_tokens: 1_000,
      cache_read_tokens: 0,
      output_tokens: 100
    }
  ]);

  writeTranscriptJsonl(brainDir, nonCustomLoseId, [
    {
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      status: "DONE",
      created_at: "2026-12-01T10:02:00Z",
      content: "<USER_REQUEST>\nNon custom prompt\n</USER_REQUEST>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-12-01T10:02:01Z",
      model: "gemini-4-neon",
      input_tokens: 1_000,
      cache_read_tokens: 0,
      output_tokens: 100
    }
  ]);

  createSummariesDb(fakeRoot, [
    {
      conversationId: parentId,
      title: "Auth DB Enriched Title",
      workspaceUris: [pathToFileURL(worktreeDir).href],
      status: "CASCADE_RUN_STATUS_RUNNING"
    },
    {
      conversationId: subId,
      title: "",
      parentConversationId: parentId,
      nestingDepth: 1,
      agentName: "research",
      rawSummary: encodeRawSummaryRole("Codebase Researcher"),
      status: "CASCADE_RUN_STATUS_RUNNING"
    },
    {
      conversationId: customWinId,
      title: "Summary Should Lose To Custom",
      workspaceUris: [pathToFileURL(worktreeDir).href]
    },
    {
      conversationId: nonCustomLoseId,
      title: "Summary Should Beat Non-Custom",
      workspaceUris: [pathToFileURL(worktreeDir).href]
    }
  ]);

  createConversationDb(fakeRoot, parentId, [
    encodeGenMetaStep({
      modelSlug: "gemini-4-neon",
      modelLabel: "Gemini 4 Neon (High)",
      nonCached: 12_000,
      cached: 0,
      output: 846,
      thinking: 508,
      response: 338,
      liveCtx: 69_028,
      ctxLimit: 512_000,
      durationSecs: 3,
      durationNanos: 200_000_000
    }),
    encodeGenMetaStep({
      modelSlug: "gemini-4-neon",
      modelLabel: "Gemini 4 Neon (High)",
      nonCached: 2_500,
      cached: 68_000,
      output: 400,
      thinking: 250,
      response: 150,
      liveCtx: 105_000,
      ctxLimit: 512_000,
      durationSecs: 2,
      durationNanos: 0
    })
  ]);

  const db = new TrackerDatabase(dataDir);
  try {
    const sidebarMap = new Map<string, SidebarConversationTitle>([
      [customWinId, { title: "Custom Sidebar Wins", isCustomTitle: true }],
      [nonCustomLoseId, { title: "Auto Summary Loses", isCustomTitle: false }]
    ]);

    const stats = await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath,
      fetchSidebarTitles: async () => sidebarMap
    });
    assert.equal(stats.transcriptsDiscovered, 4);
    assert.equal(stats.transcriptsIndexed, 4);

    const parentDetail = buildConversationDetail(db, parentId);
    assert.ok(parentDetail);
    assert.equal(parentDetail.summary.title, "Auth DB Enriched Title");
    assert.equal(parentDetail.summary.projectPath, mainRepo);
    assert.equal(parentDetail.summary.projectSource, "summary_db");
    assert.equal(parentDetail.summary.runStatus, "running");
    assert.equal(parentDetail.summary.telemetrySource, "transcript");
    assert.equal(parentDetail.summary.tokens.contextLimitTokens, 512_000);
    assert.equal(parentDetail.summary.tokens.peakContextTokens, 105_000);
    assert.equal(parentDetail.summary.tokens.thinkingTokens, 758);
    assert.equal(parentDetail.summary.tokens.responseTokens, 488);
    assert.equal(parentDetail.summary.tokens.hasThinkingTelemetry, true);
    assert.equal(parentDetail.plannerSteps[0].liveContextTokens, 69_028);
    assert.equal(parentDetail.plannerSteps[1].liveContextTokens, 105_000);
    assert.equal(parentDetail.plannerSteps[0].thinkingTokens, 508);
    assert.equal(parentDetail.plannerSteps[0].responseTokens, 338);

    assert.equal(parentDetail.subagents.length, 1);
    assert.equal(parentDetail.subagents[0].conversationId, subId);
    assert.equal(parentDetail.subagents[0].subagentRole, "Codebase Researcher");
    assert.equal(parentDetail.subagents[0].subagentType, "research");
    assert.equal(parentDetail.subagents[0].title, "Codebase Researcher");
    assert.equal(parentDetail.subagents[0].projectPath, mainRepo);
    assert.equal(parentDetail.subagents[0].projectSource, "parent");
    assert.equal(parentDetail.subagents[0].runStatus, "running");

    // Title precedence checks
    assert.equal(db.getConversationRecord(customWinId)?.title, "Custom Sidebar Wins");
    assert.equal(
      db.getConversationRecord(nonCustomLoseId)?.title,
      "Summary Should Beat Non-Custom"
    );

    // Re-scan unchanged with same sidebarMap must NOT let non-custom sidebar overwrite DB summary title
    const rescanStats = await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath,
      fetchSidebarTitles: async () => sidebarMap
    });
    assert.equal(rescanStats.transcriptsIndexed, 0);
    assert.equal(
      db.getConversationRecord(nonCustomLoseId)?.title,
      "Summary Should Beat Non-Custom"
    );
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(repoBase, { recursive: true, force: true });
  }
});

test("project attribution priority: manual > parent > hook > summary_db > sidebar > inferred", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-db-prio-2-"));
  const repoBase = createFakeRepoBase("agy-prio-repos-");
  const fakeRoot = path.join(tmpDir, "antigravity");
  const brainDir = path.join(fakeRoot, "brain");
  const dataDir = path.join(tmpDir, "data");
  const eventsPath = path.join(dataDir, "events.jsonl");
  fs.mkdirSync(dataDir, { recursive: true });

  const inferredRepo = path.join(repoBase, "inferred-repo");
  fs.mkdirSync(path.join(inferredRepo, ".git"), { recursive: true });
  const inferredFile = path.join(inferredRepo, "src", "app.ts");
  fs.mkdirSync(path.dirname(inferredFile), { recursive: true });
  fs.writeFileSync(inferredFile, "export const x = 1;\n", "utf8");

  const parentHookId = "22222222-aaaa-bbbb-cccc-000000000001";
  const childParentWinsId = "22222222-aaaa-bbbb-cccc-000000000002";
  const childManualWinsId = "22222222-aaaa-bbbb-cccc-000000000003";
  const summaryWinsId = "22222222-aaaa-bbbb-cccc-000000000004";
  const sidebarSiblingId = "22222222-aaaa-bbbb-cccc-000000000005";
  const inferredOnlyId = "22222222-aaaa-bbbb-cccc-000000000006";

  const makeSteps = (fileToRead?: string) => [
    {
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      status: "DONE",
      created_at: "2026-12-01T11:00:00Z",
      content: "<USER_REQUEST>\nWork on task\n</USER_REQUEST>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-12-01T11:00:01Z",
      model: "gemini-4-neon",
      input_tokens: 1_000,
      cache_read_tokens: 0,
      output_tokens: 100,
      ...(fileToRead
        ? {
            tool_calls: [
              { id: "r-1", name: "read_file", args: { Path: fileToRead } }
            ]
          }
        : {})
    }
  ];

  writeTranscriptJsonl(brainDir, parentHookId, makeSteps(inferredFile));
  writeTranscriptJsonl(brainDir, childParentWinsId, makeSteps(inferredFile));
  writeTranscriptJsonl(brainDir, childManualWinsId, makeSteps(inferredFile));
  writeTranscriptJsonl(brainDir, summaryWinsId, makeSteps(inferredFile));
  writeTranscriptJsonl(brainDir, sidebarSiblingId, makeSteps(inferredFile));
  writeTranscriptJsonl(brainDir, inferredOnlyId, makeSteps(inferredFile));

  fs.writeFileSync(
    eventsPath,
    [
      {
        tsMs: Date.parse("2026-12-01T11:00:00Z"),
        hookEventName: "SessionStart",
        conversationId: parentHookId,
        workspacePaths: ["/Users/dev/hook-parent-proj"]
      },
      {
        tsMs: Date.parse("2026-12-01T11:00:02Z"),
        hookEventName: "SessionStart",
        conversationId: childParentWinsId,
        workspacePaths: ["/Users/dev/hook-child-should-lose"]
      }
    ]
      .map((e) => JSON.stringify(e))
      .join("\n") + "\n",
    "utf8"
  );

  createSummariesDb(fakeRoot, [
    {
      conversationId: parentHookId,
      title: "Parent Hook Wins",
      workspaceUris: ["file:///Users/dev/summary-parent-should-lose"]
    },
    {
      conversationId: childParentWinsId,
      title: "Child Parent Wins",
      parentConversationId: parentHookId,
      workspaceUris: ["file:///Users/dev/summary-child-should-lose"]
    },
    {
      conversationId: childManualWinsId,
      title: "Child Manual Wins",
      parentConversationId: parentHookId,
      workspaceUris: ["file:///Users/dev/summary-manual-should-lose"]
    },
    {
      conversationId: summaryWinsId,
      title: "Summary DB Wins",
      workspaceUris: ["file:///Users/dev/summary-db-wins"]
    }
  ]);

  const db = new TrackerDatabase(dataDir);
  try {
    db.setProjectOverride(childManualWinsId, "/Users/dev/manual-override-wins");

    const sidebarMap = new Map<string, SidebarConversationTitle>([
      [
        summaryWinsId,
        {
          title: "Summary Anchor",
          isCustomTitle: false,
          projectId: "shared-summary-proj-id"
        }
      ],
      [
        sidebarSiblingId,
        {
          title: "Sidebar Sibling",
          isCustomTitle: false,
          projectId: "shared-summary-proj-id"
        }
      ]
    ]);

    await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath,
      fetchSidebarTitles: async () => sidebarMap
    });

    const manualRec = db.getConversationRecord(childManualWinsId);
    assert.equal(manualRec?.projectPath, "/Users/dev/manual-override-wins");
    assert.equal(manualRec?.projectSource, "manual");

    const parentWinRec = db.getConversationRecord(childParentWinsId);
    assert.equal(parentWinRec?.projectPath, "/Users/dev/hook-parent-proj");
    assert.equal(parentWinRec?.projectSource, "parent");

    const hookWinRec = db.getConversationRecord(parentHookId);
    assert.equal(hookWinRec?.projectPath, "/Users/dev/hook-parent-proj");
    assert.equal(hookWinRec?.projectSource, "hook");

    const summaryWinRec = db.getConversationRecord(summaryWinsId);
    assert.equal(summaryWinRec?.projectPath, "/Users/dev/summary-db-wins");
    assert.equal(summaryWinRec?.projectSource, "summary_db");

    const sidebarWinRec = db.getConversationRecord(sidebarSiblingId);
    assert.equal(sidebarWinRec?.projectPath, "/Users/dev/summary-db-wins");
    assert.equal(sidebarWinRec?.projectSource, "sidebar");

    const inferredWinRec = db.getConversationRecord(inferredOnlyId);
    assert.equal(inferredWinRec?.projectPath, inferredRepo);
    assert.equal(inferredWinRec?.projectSource, "inferred");
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(repoBase, { recursive: true, force: true });
  }
});

test("db-only fallback & empty .db skipping: indexes gen_metadata with real modelDurationMs, trajectory_metadata_blob fallback, and skips 0-row DBs", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-db-only-3-"));
  const fakeRoot = path.join(tmpDir, "antigravity");
  const brainDir = path.join(fakeRoot, "brain");
  const dataDir = path.join(tmpDir, "data");
  const eventsPath = path.join(dataDir, "events.jsonl");
  fs.mkdirSync(brainDir, { recursive: true });
  fs.mkdirSync(dataDir, { recursive: true });

  const dbOnlyId = "33333333-aaaa-bbbb-cccc-000000000001";
  const trajFallbackId = "33333333-aaaa-bbbb-cccc-000000000002";
  const emptyDbId = "33333333-aaaa-bbbb-cccc-000000000003";

  createSummariesDb(fakeRoot, [
    {
      conversationId: dbOnlyId,
      title: "DB Only With Summary",
      lastModifiedTime: "2026-12-01T12:00:00.000Z",
      workspaceUris: ["file:///Users/dev/db-only-proj"],
      status: "CASCADE_RUN_STATUS_IDLE"
    }
  ]);

  createConversationDb(fakeRoot, dbOnlyId, [
    encodeGenMetaStep({
      modelSlug: "claude-sonnet-4-6",
      nonCached: 10_000,
      cached: 20_000,
      output: 800,
      thinking: 500,
      response: 300,
      liveCtx: 40_000,
      ctxLimit: 128_000,
      durationSecs: 5,
      durationNanos: 928_000_000
    }),
    encodeGenMetaStep({
      modelSlug: "gemini-4-neon",
      modelLabel: "Gemini 4 Neon (High)",
      nonCached: 2_000,
      cached: 35_000,
      output: 400,
      thinking: 300,
      response: 100,
      liveCtx: 110_000,
      ctxLimit: 512_000,
      durationSecs: 2,
      durationNanos: 72_000_000
    })
  ]);

  // No summary row: uses trajectory_metadata_blob fallback and heuristic 512k ceiling for gemini-4
  createConversationDb(
    fakeRoot,
    trajFallbackId,
    [
      encodeGenMetaStep({
        modelSlug: "gemini-4-neon",
        nonCached: 5_000,
        cached: 0,
        output: 250,
        durationSecs: 4,
        durationNanos: 200_000_000
      })
    ],
    {
      trajectoryBlob: encodeTrajectoryMetadata({
        workspaceUri: "file:///Users/dev/traj-fallback-proj",
        startedSecs: 1796056846
      })
    }
  );

  // Empty .db with 0 gen_metadata rows (even with trajectory_metadata_blob) must be skipped
  createConversationDb(fakeRoot, emptyDbId, [], {
    trajectoryBlob: encodeTrajectoryMetadata({
      workspaceUri: "file:///Users/dev/empty-should-skip",
      startedSecs: 1796056800
    })
  });

  const db = new TrackerDatabase(dataDir);
  try {
    const stats1 = await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    assert.equal(stats1.transcriptsDiscovered, 2);
    assert.equal(stats1.transcriptsIndexed, 2);
    assert.equal(stats1.transcriptsSkipped, 0);

    const dash = buildDashboardData(db);
    assert.equal(dash.totals.chatCount, 2);
    assert.equal(db.getConversationRecord(emptyDbId), null);

    const detail1 = buildConversationDetail(db, dbOnlyId);
    assert.ok(detail1);
    assert.equal(detail1.summary.telemetrySource, "db_only");
    assert.equal(detail1.summary.title, "DB Only With Summary");
    assert.equal(detail1.summary.projectPath, "/Users/dev/db-only-proj");
    assert.equal(detail1.summary.projectSource, "summary_db");
    assert.deepEqual(detail1.turns, []);
    assert.deepEqual(detail1.toolCalls, []);
    assert.equal(detail1.plannerSteps.length, 2);
    assert.equal(detail1.plannerSteps[0].modelDurationMs, 5928);
    assert.equal(detail1.plannerSteps[1].modelDurationMs, 2072);
    assert.equal(detail1.summary.time.modelMs, 8000);
    assert.equal(detail1.summary.time.activeMs, 8000);
    assert.equal(detail1.summary.tokens.contextLimitTokens, 512_000);
    assert.equal(detail1.summary.tokens.peakContextTokens, 110_000);
    assert.equal(detail1.summary.tokens.thinkingTokens, 800);
    assert.equal(detail1.summary.tokens.responseTokens, 400);

    const detail2 = buildConversationDetail(db, trajFallbackId);
    assert.ok(detail2);
    assert.equal(detail2.summary.telemetrySource, "db_only");
    assert.equal(detail2.summary.title, trajFallbackId.slice(0, 8));
    assert.equal(detail2.summary.projectPath, "/Users/dev/traj-fallback-proj");
    assert.equal(detail2.summary.projectSource, "summary_db");
    assert.equal(detail2.summary.startedAtMs, 1796056846000);
    assert.equal(detail2.summary.tokens.contextLimitTokens, 512_000);
    assert.equal(detail2.summary.time.modelMs, 4200);
    assert.deepEqual(detail2.turns, []);

    // Subsequent unchanged scan skips both .db-only chats cleanly and still ignores the 0-row .db
    const stats2 = await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    assert.equal(stats2.transcriptsDiscovered, 2);
    assert.equal(stats2.transcriptsIndexed, 0);
    assert.equal(stats2.transcriptsSkipped, 2);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("live runStatus refresh on unchanged transcripts & companion .db-wal change detection", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-wal-status-4-"));
  const fakeRoot = path.join(tmpDir, "antigravity");
  const brainDir = path.join(fakeRoot, "brain");
  const dataDir = path.join(tmpDir, "data");
  const eventsPath = path.join(dataDir, "events.jsonl");
  fs.mkdirSync(dataDir, { recursive: true });

  const convId = "44444444-aaaa-bbbb-cccc-000000000001";
  writeTranscriptJsonl(brainDir, convId, [
    {
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      status: "DONE",
      created_at: "2026-12-01T13:00:00Z",
      content: "<USER_REQUEST>\nLive WAL session\n</USER_REQUEST>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-12-01T13:00:01Z",
      model: "gemini-4-neon",
      input_tokens: 10_000,
      cache_read_tokens: 0,
      output_tokens: 600
    },
    {
      step_index: 2,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-12-01T13:00:04Z",
      model: "gemini-4-neon",
      input_tokens: 2_000,
      cache_read_tokens: 10_000,
      output_tokens: 400
    }
  ]);

  const summariesDbPath = createSummariesDb(fakeRoot, [
    {
      conversationId: convId,
      title: "Live Session",
      workspaceUris: ["file:///Users/dev/live-proj"],
      status: "CASCADE_RUN_STATUS_RUNNING"
    }
  ]);

  const convDbPath = createConversationDb(
    fakeRoot,
    convId,
    [
      encodeGenMetaStep({
        modelSlug: "gemini-4-neon",
        nonCached: 10_000,
        cached: 0,
        output: 600,
        thinking: 500,
        response: 100,
        liveCtx: 50_000,
        ctxLimit: 512_000
      })
    ],
    { walMode: true }
  );

  const db = new TrackerDatabase(dataDir);
  let liveWriter: DatabaseSyncType | null = null;
  try {
    // Scan 1: running + 1 gen_metadata row
    const stats1 = await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    assert.equal(stats1.transcriptsIndexed, 1);
    const rec1 = db.getConversationRecord(convId);
    assert.ok(rec1);
    assert.equal(rec1.runStatus, "running");
    assert.equal(rec1.dbWalSize, 0);
    const detail1 = buildConversationDetail(db, convId);
    assert.equal(detail1?.plannerSteps[0].thinkingTokens, 500);
    assert.equal(detail1?.plannerSteps[1].thinkingTokens, null);

    // Update conversation_summaries status to IDLE without touching transcript or .db
    const sumDb = new DatabaseSync(summariesDbPath);
    try {
      sumDb
        .prepare("UPDATE conversation_summaries SET status = ? WHERE conversation_id = ?")
        .run("CASCADE_RUN_STATUS_IDLE", convId);
    } finally {
      sumDb.close();
    }

    // Scan 2: unchanged transcript is skipped, runStatus is cheaply synced to idle and triggers rescanAll({ onlyIfChanged: true })
    const appService = createTrackerAppService({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    const rescan2 = await appService.rescanAll({ onlyIfChanged: true });
    const stats2 = rescan2.stats;
    assert.equal(stats2.transcriptsIndexed, 0);
    assert.equal(stats2.transcriptsSkipped, 1);
    assert.equal(stats2.runStatusUpdated, 1);
    assert.equal(rescan2.changed, true);
    assert.ok(rescan2.dashboard !== undefined);
    assert.equal(db.getConversationRecord(convId)?.runStatus, "idle");

    // Immediate steady rescan with no status or file changes reports changed: false
    const rescanSteady = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(rescanSteady.stats.transcriptsIndexed, 0);
    assert.equal(rescanSteady.stats.runStatusUpdated, 0);
    assert.equal(rescanSteady.changed, false);
    assert.equal(rescanSteady.dashboard, undefined);

    // Open companion .db in WAL mode with autocheckpoint disabled and append step 1 into -wal
    const origStat = fs.statSync(convDbPath);
    liveWriter = new DatabaseSync(convDbPath);
    liveWriter.exec("PRAGMA journal_mode = WAL; PRAGMA wal_autocheckpoint = 0;");
    liveWriter
      .prepare("INSERT INTO gen_metadata (idx, data) VALUES (?, ?)")
      .run(
        1,
        encodeGenMetaStep({
          modelSlug: "gemini-4-neon",
          nonCached: 2_000,
          cached: 10_000,
          output: 400,
          thinking: 300,
          response: 100,
          liveCtx: 88_000,
          ctxLimit: 512_000
        })
      );
    // Keep main .db mtime unchanged so -wal growth alone must trigger re-enrichment
    fs.utimesSync(convDbPath, origStat.atime, origStat.mtime);
    const walPath = `${convDbPath}-wal`;
    assert.ok(fs.existsSync(walPath), "Expected companion -wal file to exist");
    assert.ok(fs.statSync(walPath).size > 0, "Expected companion -wal to have non-zero size");

    // Scan 3: -wal growth triggers re-enrichment and reads row 1 from WAL safely
    const stats3 = await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    assert.equal(stats3.transcriptsIndexed, 1);
    assert.equal(stats3.transcriptsSkipped, 0);

    const detail3 = buildConversationDetail(db, convId);
    assert.ok(detail3);
    assert.equal(detail3.plannerSteps[1].thinkingTokens, 300);
    assert.equal(detail3.plannerSteps[1].liveContextTokens, 88_000);
    assert.equal(detail3.summary.tokens.peakContextTokens, 88_000);
    assert.equal(detail3.summary.tokens.thinkingTokens, 800);
  } finally {
    if (liveWriter) {
      try {
        liveWriter.close();
      } catch {
        // ignore close error
      }
    }
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("upgrade backfill re-indexes unchanged transcripts once when enrichment_version is absent or '1', then skips on subsequent scans", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-backfill-5-"));
  const fakeRoot = path.join(tmpDir, "antigravity");
  const brainDir = path.join(fakeRoot, "brain");
  const dataDir = path.join(tmpDir, "data");
  const eventsPath = path.join(dataDir, "events.jsonl");
  fs.mkdirSync(dataDir, { recursive: true });

  const convId = "55555555-aaaa-bbbb-cccc-000000000001";
  writeTranscriptJsonl(brainDir, convId, [
    {
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      status: "DONE",
      created_at: "2026-12-01T14:00:00Z",
      content: "<USER_REQUEST>\nHistorical chat\n</USER_REQUEST>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-12-01T14:00:01Z",
      model: "gemini-4-neon",
      input_tokens: 15_000,
      cache_read_tokens: 0,
      output_tokens: 600
    }
  ]);

  createSummariesDb(fakeRoot, [
    {
      conversationId: convId,
      title: "Historical Chat",
      workspaceUris: ["file:///Users/dev/hist-proj"]
    }
  ]);

  createConversationDb(fakeRoot, convId, [
    encodeGenMetaStep({
      modelSlug: "gemini-4-neon",
      nonCached: 15_000,
      cached: 0,
      output: 600,
      thinking: 420,
      response: 180,
      liveCtx: 75_000,
      ctxLimit: 512_000
    })
  ]);

  const db = new TrackerDatabase(dataDir);
  try {
    // Initial scan establishes baseline and records ENRICHMENT_SCHEMA_VERSION
    const stats1 = await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    assert.equal(stats1.transcriptsIndexed, 1);
    assert.equal(db.getAppMeta("enrichment_version"), ENRICHMENT_SCHEMA_VERSION);

    const resetPreEnrichmentColumns = () => {
      db.db
        .prepare(
          `UPDATE conversations
           SET context_limit_tokens = NULL,
               peak_live_context_tokens = 0,
               thinking_tokens = NULL,
               response_tokens = NULL
           WHERE conversation_id = ?`
        )
        .run(convId);
      db.db
        .prepare(
          `UPDATE planner_steps
           SET live_context_tokens = NULL,
               context_limit_tokens = NULL,
               thinking_tokens = NULL,
               response_tokens = NULL
           WHERE conversation_id = ?`
        )
        .run(convId);
    };

    // Case A: enrichment_version absent (upgraded pre-enrichment DB with matching file/db signatures)
    resetPreEnrichmentColumns();
    db.db.prepare("DELETE FROM app_meta WHERE key = 'enrichment_version'").run();

    const backfillA = await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    assert.equal(backfillA.transcriptsIndexed, 1);
    assert.equal(backfillA.transcriptsSkipped, 0);
    assert.equal(db.getAppMeta("enrichment_version"), ENRICHMENT_SCHEMA_VERSION);
    const detailA = buildConversationDetail(db, convId);
    assert.equal(detailA?.summary.tokens.contextLimitTokens, 512_000);
    assert.equal(detailA?.summary.tokens.peakContextTokens, 75_000);
    assert.equal(detailA?.summary.tokens.thinkingTokens, 420);
    assert.equal(detailA?.summary.tokens.responseTokens, 180);

    // Subsequent scan skips unchanged transcript
    const steadyA = await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    assert.equal(steadyA.transcriptsIndexed, 0);
    assert.equal(steadyA.transcriptsSkipped, 1);

    // Case B: enrichment_version === "1"
    resetPreEnrichmentColumns();
    db.setAppMeta("enrichment_version", "1");

    const backfillB = await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    assert.equal(backfillB.transcriptsIndexed, 1);
    assert.equal(backfillB.transcriptsSkipped, 0);
    assert.equal(db.getAppMeta("enrichment_version"), ENRICHMENT_SCHEMA_VERSION);
    const detailB = buildConversationDetail(db, convId);
    assert.equal(detailB?.summary.tokens.thinkingTokens, 420);
    assert.equal(detailB?.summary.tokens.peakContextTokens, 75_000);

    const steadyB = await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    assert.equal(steadyB.transcriptsIndexed, 0);
    assert.equal(steadyB.transcriptsSkipped, 1);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("MCP tools report calibrated ceilings, true compactions, thinking tokens, live status, and .db-only note", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-mcp-calibrated-"));
  const fakeRoot = path.join(tmpDir, "antigravity");
  const brainDir = path.join(fakeRoot, "brain");
  const dataDir = path.join(tmpDir, "data");
  const eventsPath = path.join(dataDir, "events.jsonl");
  fs.mkdirSync(dataDir, { recursive: true });

  const healthyRunningId = "66666666-aaaa-bbbb-cccc-000000000001";
  const subKilledId = "66666666-aaaa-bbbb-cccc-000000000002";
  const compactedKilledId = "66666666-aaaa-bbbb-cccc-000000000003";
  const dbOnlyId = "66666666-aaaa-bbbb-cccc-000000000004";
  const legacyNoThinkId = "66666666-aaaa-bbbb-cccc-000000000005";

  // 1. Healthy running Gemini 4 chat at 260k liveCtx on 512k ceiling (~51%, <80% ceiling — NO false 200k/256k alarm)
  //    Spawns a killed subagent.
  writeTranscriptJsonl(brainDir, healthyRunningId, [
    {
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      status: "DONE",
      created_at: "2026-12-01T15:00:00Z",
      content: "<USER_REQUEST>\nAnalyze large codebase\n</USER_REQUEST>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-12-01T15:00:01Z",
      model: "gemini-4-neon",
      input_tokens: 10_000,
      cache_read_tokens: 40_000,
      output_tokens: 1_500,
      tool_calls: [
        {
          id: "sub-1",
          name: "invoke_subagent",
          args: { TypeName: "research", Role: "Repo Explorer" }
        }
      ]
    },
    {
      step_index: 2,
      source: "MODEL",
      type: "GENERIC",
      status: "DONE",
      created_at: "2026-12-01T15:00:02Z",
      content: `Created At: 2026-12-01T15:00:02Z\nCompleted At: 2026-12-01T15:00:05Z\nLaunched ${subKilledId}`
    }
  ]);

  writeTranscriptJsonl(brainDir, subKilledId, [
    {
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      status: "DONE",
      created_at: "2026-12-01T15:00:02Z",
      content: "<USER_REQUEST>\nExplore repo\n</USER_REQUEST>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-12-01T15:00:03Z",
      model: "gemini-4-neon",
      input_tokens: 4_000,
      cache_read_tokens: 0,
      output_tokens: 200
    }
  ]);

  // 2. Compacted killed Gemini 4 chat: 495k (~97% of 512k) -> 31k (true compaction -464.0k)
  writeTranscriptJsonl(brainDir, compactedKilledId, [
    {
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      status: "DONE",
      created_at: "2026-12-01T15:10:00Z",
      content: "<USER_REQUEST>\nLong refactor\n</USER_REQUEST>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-12-01T15:10:01Z",
      model: "gemini-4-neon",
      input_tokens: 25_000,
      cache_read_tokens: 150_000,
      output_tokens: 1_500
    },
    {
      step_index: 2,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-12-01T15:10:10Z",
      model: "gemini-4-neon",
      input_tokens: 12_000,
      cache_read_tokens: 19_000,
      output_tokens: 1_000
    }
  ]);

  // 3. Separate project with non-thinking chat to verify thinking split is cleanly omitted
  writeTranscriptJsonl(brainDir, legacyNoThinkId, [
    {
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      status: "DONE",
      created_at: "2026-12-01T14:00:00Z",
      content: "<USER_REQUEST>\nPlain chat\n</USER_REQUEST>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-12-01T14:00:01Z",
      model: "gemini-2.5-flash",
      input_tokens: 5_000,
      cache_read_tokens: 0,
      output_tokens: 300
    }
  ]);

  createSummariesDb(fakeRoot, [
    {
      conversationId: healthyRunningId,
      title: "Healthy 260k Running Chat",
      workspaceUris: ["file:///Users/dev/mcp-calibrated-proj"],
      status: "CASCADE_RUN_STATUS_RUNNING"
    },
    {
      conversationId: subKilledId,
      title: "",
      parentConversationId: healthyRunningId,
      nestingDepth: 1,
      agentName: "research",
      rawSummary: encodeRawSummaryRole("Repo Explorer"),
      status: "CASCADE_RUN_STATUS_IDLE",
      killed: 1
    },
    {
      conversationId: compactedKilledId,
      title: "Compacted 464k Killed Chat",
      workspaceUris: ["file:///Users/dev/mcp-calibrated-proj"],
      status: "CASCADE_RUN_STATUS_IDLE",
      killed: 1
    },
    {
      conversationId: dbOnlyId,
      title: "DB Only Inspection Chat",
      lastModifiedTime: "2026-12-01T15:20:00.000Z",
      workspaceUris: ["file:///Users/dev/db-only-mcp-proj"],
      status: "CASCADE_RUN_STATUS_IDLE"
    },
    {
      conversationId: legacyNoThinkId,
      title: "Plain Flash Chat",
      workspaceUris: ["file:///Users/dev/plain-no-think-proj"],
      status: "CASCADE_RUN_STATUS_IDLE"
    }
  ]);

  createConversationDb(fakeRoot, healthyRunningId, [
    encodeGenMetaStep({
      modelSlug: "gemini-4-neon",
      nonCached: 10_000,
      cached: 40_000,
      output: 1_500,
      thinking: 1_200,
      response: 300,
      liveCtx: 260_000,
      ctxLimit: 512_000,
      durationSecs: 2,
      durationNanos: 500_000_000
    })
  ]);

  createConversationDb(fakeRoot, compactedKilledId, [
    encodeGenMetaStep({
      modelSlug: "gemini-4-neon",
      nonCached: 25_000,
      cached: 150_000,
      output: 1_500,
      thinking: 1_200,
      response: 300,
      liveCtx: 495_000,
      ctxLimit: 512_000,
      durationSecs: 3,
      durationNanos: 0
    }),
    encodeGenMetaStep({
      modelSlug: "gemini-4-neon",
      nonCached: 12_000,
      cached: 19_000,
      output: 1_000,
      thinking: 800,
      response: 200,
      liveCtx: 31_000,
      ctxLimit: 512_000,
      durationSecs: 2,
      durationNanos: 0
    })
  ]);

  createConversationDb(fakeRoot, dbOnlyId, [
    encodeGenMetaStep({
      modelSlug: "gemini-4-neon",
      nonCached: 8_000,
      cached: 32_000,
      output: 900,
      thinking: 600,
      response: 300,
      liveCtx: 120_000,
      ctxLimit: 512_000,
      durationSecs: 4,
      durationNanos: 0
    })
  ]);

  const db = new TrackerDatabase(dataDir);
  try {
    await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });

    const mcpServer = createTrackerMcpServer({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    const client = new Client({ name: "mcp-calibrated-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([
      mcpServer.connect(serverTransport),
      client.connect(clientTransport)
    ]);

    try {
      // Group 1: list_projects + get_project_summary
      const listRes = await client.callTool({ name: "list_projects", arguments: {} });
      const listText = (listRes.content as Array<{ text?: string }>)?.[0]?.text ?? "";
      assert.match(listText, /% <80% ceiling/);
      assert.match(listText, /≥80%/);
      assert.match(listText, /≥95%/);
      assert.match(listText, /1 compaction\b/);
      assert.equal(/% <200k/.test(listText), false);
      assert.match(listText, /\*\*mcp-calibrated-proj\*\*.*\[Running\]/);
      assert.equal(/\[Idle\]/.test(listText), false);

      const projRes = await client.callTool({
        name: "get_project_summary",
        arguments: { projectPath: "/Users/dev/mcp-calibrated-proj" }
      });
      const projText = (projRes.content as Array<{ text?: string }>)?.[0]?.text ?? "";
      assert.match(projText, /\*\*Context Health\*\*:.*% <80% ceiling/);
      assert.match(projText, /1 ≥80%, 1 ≥95%, 1 compaction\b/);
      assert.equal(/<200k/.test(projText), false);
      assert.match(projText, /3\.2k thinking \/ 800 reply/);
      assert.match(projText, /76% thinking \(3\.2k think \/ 800 reply\)/);
      assert.match(projText, /\[Running\] \[Healthy 260k Running Chat\]/);
      assert.match(projText, /\[Killed\] \[Compacted 464k Killed Chat\]/);
      assert.equal(/\[Idle\]/.test(projText), false);

      // Non-thinking project omits thinking/reply cleanly (no N/A)
      const plainProjRes = await client.callTool({
        name: "get_project_summary",
        arguments: { projectPath: "/Users/dev/plain-no-think-proj" }
      });
      const plainProjText = (plainProjRes.content as Array<{ text?: string }>)?.[0]?.text ?? "";
      assert.equal(/thinking|reply/i.test(plainProjText), false);
      assert.equal(/N\/A/.test(plainProjText), false);

      // Group 2: get_chat_analysis (running chat with killed subagent, ceiling/headroom, thinking split, compaction chat, .db-only note)
      const runningChatRes = await client.callTool({
        name: "get_chat_analysis",
        arguments: { conversationId: healthyRunningId }
      });
      const runningChatText =
        (runningChatRes.content as Array<{ text?: string }>)?.[0]?.text ?? "";
      assert.match(runningChatText, /^# Chat:.*\[Running\]/m);
      assert.match(runningChatText, /ceiling 512\.0k \(headroom 252\.0k\)/);
      assert.match(runningChatText, /51% peak fill/);
      assert.match(runningChatText, /1\.2k thinking \/ 300 reply/);
      assert.match(runningChatText, /1\.2k think \/ 300 reply/);
      assert.match(runningChatText, /Repo Explorer.*\[Killed\]/);
      assert.equal(/\[Idle\]/.test(runningChatText), false);

      const compactedChatRes = await client.callTool({
        name: "get_chat_analysis",
        arguments: { conversationId: compactedKilledId }
      });
      const compactedChatText =
        (compactedChatRes.content as Array<{ text?: string }>)?.[0]?.text ?? "";
      assert.match(compactedChatText, /^# Chat:.*\[Killed\]/m);
      assert.match(compactedChatText, /ceiling 512\.0k \(headroom 481\.0k\)/);
      assert.match(compactedChatText, /\[COMPACTION: -464\.0k\]/);

      const dbOnlyChatRes = await client.callTool({
        name: "get_chat_analysis",
        arguments: { conversationId: dbOnlyId }
      });
      const dbOnlyChatText =
        (dbOnlyChatRes.content as Array<{ text?: string }>)?.[0]?.text ?? "";
      assert.match(
        dbOnlyChatText,
        /- \*\*Note\*\*: Token & context telemetry only — no transcript log available for tool\/plugin\/turn attribution\./
      );
      assert.match(dbOnlyChatText, /ceiling 512\.0k \(headroom 392\.0k\)/);
      assert.match(dbOnlyChatText, /600 thinking \/ 300 reply/);
      assert.equal(/\[Idle\]/.test(dbOnlyChatText), false);

      // Group 3: explain_bottlenecks (Gemini 4 260k no false alarm + true -464.0k compaction)
      const healthyBottlenecksRes = await client.callTool({
        name: "explain_bottlenecks",
        arguments: { conversationId: healthyRunningId }
      });
      const healthyBottlenecksText =
        (healthyBottlenecksRes.content as Array<{ text?: string }>)?.[0]?.text ?? "";
      const healthySc = (healthyBottlenecksRes.structuredContent ?? {}) as {
        findings?: Array<{ category: string }>;
      };
      assert.equal(
        (healthySc.findings ?? []).filter((f) => f.category === "compaction_cliff").length,
        0,
        "Gemini 4 at 260k / 512k (~51%) must NOT trigger compaction_cliff false alarm"
      );
      assert.equal(/200k|256k/i.test(healthyBottlenecksText), false);

      const compactedBottlenecksRes = await client.callTool({
        name: "explain_bottlenecks",
        arguments: { conversationId: compactedKilledId }
      });
      const compactedBottlenecksText =
        (compactedBottlenecksRes.content as Array<{ text?: string }>)?.[0]?.text ?? "";
      assert.match(compactedBottlenecksText, /-464\.0k/);
      assert.match(compactedBottlenecksText, /512k ceiling/);
      assert.equal(/200k|256k/i.test(compactedBottlenecksText), false);
    } finally {
      await client.close();
      await mcpServer.close();
    }
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("get_chat_analysis falls back to totalContextTokens when liveContextTokens is 0, omits zero-output thinking split, and db-only runStatus flip triggers rescanAll", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-live0-headroom-"));
  const fakeRoot = path.join(tmpDir, "antigravity");
  const brainDir = path.join(fakeRoot, "brain");
  const dataDir = path.join(tmpDir, "data");
  const eventsPath = path.join(dataDir, "events.jsonl");
  fs.mkdirSync(dataDir, { recursive: true });

  const zeroLiveId = "77777777-aaaa-bbbb-cccc-000000000001";
  const dbOnlyFlipId = "77777777-aaaa-bbbb-cccc-000000000002";

  writeTranscriptJsonl(brainDir, zeroLiveId, [
    {
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      status: "DONE",
      created_at: "2026-12-01T16:00:00Z",
      content: "<USER_REQUEST>\nZero liveCtx check\n</USER_REQUEST>"
    },
    {
      step_index: 1,
      source: "MODEL",
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: "2026-12-01T16:00:01Z",
      model: "gemini-3.1-pro",
      input_tokens: 20_000,
      cache_read_tokens: 80_000,
      output_tokens: 0
    }
  ]);

  const summariesDbPath = createSummariesDb(fakeRoot, [
    {
      conversationId: zeroLiveId,
      title: "Zero LiveCtx Zero Out",
      workspaceUris: ["file:///Users/dev/zero-live-proj"],
      status: "CASCADE_RUN_STATUS_IDLE"
    },
    {
      conversationId: dbOnlyFlipId,
      title: "DB Only Status Flip",
      lastModifiedTime: "2026-12-01T16:05:00.000Z",
      workspaceUris: ["file:///Users/dev/zero-live-proj"],
      status: "CASCADE_RUN_STATUS_RUNNING"
    }
  ]);

  createConversationDb(fakeRoot, zeroLiveId, [
    encodeGenMetaStep({
      modelSlug: "gemini-3.1-pro",
      nonCached: 20_000,
      cached: 80_000,
      output: 0,
      thinking: 0,
      response: 0,
      liveCtx: 0,
      ctxLimit: 256_000
    })
  ]);

  createConversationDb(fakeRoot, dbOnlyFlipId, [
    encodeGenMetaStep({
      modelSlug: "gemini-4-neon",
      nonCached: 5_000,
      cached: 15_000,
      output: 400,
      thinking: 250,
      response: 150,
      liveCtx: 40_000,
      ctxLimit: 512_000
    })
  ]);

  const db = new TrackerDatabase(dataDir);
  try {
    const appService = createTrackerAppService({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });

    const firstRescan = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(firstRescan.changed, true);

    // Flip .db-only conversation status from running -> killed without modifying .db
    const sumDb = new DatabaseSync(summariesDbPath);
    try {
      sumDb
        .prepare("UPDATE conversation_summaries SET killed = 1, status = ? WHERE conversation_id = ?")
        .run("CASCADE_RUN_STATUS_IDLE", dbOnlyFlipId);
    } finally {
      sumDb.close();
    }

    const statusFlipRescan = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(statusFlipRescan.stats.transcriptsIndexed, 0);
    assert.equal(statusFlipRescan.stats.runStatusUpdated, 1);
    assert.equal(statusFlipRescan.changed, true);
    assert.ok(statusFlipRescan.dashboard !== undefined);
    assert.equal(db.getConversationRecord(dbOnlyFlipId)?.runStatus, "killed");

    const steadyRescan = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(steadyRescan.stats.runStatusUpdated, 0);
    assert.equal(steadyRescan.changed, false);

    // Verify get_chat_analysis headroom (256k - 100k = 156.0k, NOT 256.0k) and zero-output thinking guard
    const mcpServer = createTrackerMcpServer({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    const client = new Client({ name: "mcp-live0-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([
      mcpServer.connect(serverTransport),
      client.connect(clientTransport)
    ]);

    try {
      const chatRes = await client.callTool({
        name: "get_chat_analysis",
        arguments: { conversationId: zeroLiveId }
      });
      const chatText =
        (chatRes.content as Array<{ text?: string }>)?.[0]?.text ?? "";
      assert.match(chatText, /ceiling 256\.0k \(headroom 156\.0k\)/);
      assert.equal(/headroom 256\.0k/.test(chatText), false);
      assert.equal(/0 output \(0 thinking/.test(chatText), false);

      // Verify get_project_summary omits (0 thinking / 0 reply) when zero-output project is inspected
      // (zeroLiveId has 0 output while dbOnlyFlipId has 400 output; test zeroLiveId in standalone or separate check)
      const standaloneChatId = "77777777-aaaa-bbbb-cccc-000000000003";
      writeTranscriptJsonl(brainDir, standaloneChatId, [
        {
          step_index: 0,
          source: "USER_EXPLICIT",
          type: "USER_INPUT",
          status: "DONE",
          created_at: "2026-12-01T16:10:00Z",
          content: "<USER_REQUEST>\nZero output proj\n</USER_REQUEST>"
        },
        {
          step_index: 1,
          source: "MODEL",
          type: "PLANNER_RESPONSE",
          status: "DONE",
          created_at: "2026-12-01T16:10:01Z",
          model: "gemini-3.1-pro",
          input_tokens: 10_000,
          cache_read_tokens: 0,
          output_tokens: 0
        }
      ]);
      createConversationDb(fakeRoot, standaloneChatId, [
        encodeGenMetaStep({
          modelSlug: "gemini-3.1-pro",
          nonCached: 10_000,
          cached: 0,
          output: 0,
          thinking: 0,
          response: 0,
          liveCtx: 15_000,
          ctxLimit: 256_000
        })
      ]);
      const sumDb2 = new DatabaseSync(summariesDbPath);
      try {
        sumDb2
          .prepare(
            "INSERT INTO conversation_summaries (conversation_id, title, workspace_uris, status) VALUES (?, ?, ?, ?)"
          )
          .run(
            standaloneChatId,
            "Zero Output Standalone",
            JSON.stringify(["file:///Users/dev/zero-output-only-proj"]),
            "CASCADE_RUN_STATUS_IDLE"
          );
      } finally {
        sumDb2.close();
      }
      await runScan({
        db,
        dataDir,
        brainRoots: [{ surface: "antigravity", dir: brainDir }],
        eventsPath
      });
      const zeroProjRes = await client.callTool({
        name: "get_project_summary",
        arguments: { projectPath: "/Users/dev/zero-output-only-proj" }
      });
      const zeroProjText =
        (zeroProjRes.content as Array<{ text?: string }>)?.[0]?.text ?? "";
      assert.equal(/0 thinking \/ 0 reply/.test(zeroProjText), false);
    } finally {
      await client.close();
      await mcpServer.close();
    }
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("MCP tools honor active billingPlan (payg vs enterprise vs google_ai, including Swarm, period deltas, ranking, and legacy zero-token chats)", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-mcp-plan-"));
  const brainDir = path.join(tmpDir, "brain");
  const dataDir = path.join(tmpDir, "data");
  const eventsPath = path.join(dataDir, "events.jsonl");
  fs.mkdirSync(brainDir, { recursive: true });
  fs.mkdirSync(dataDir, { recursive: true });

  const db = new TrackerDatabase(dataDir);
  try {
    const now = Date.now();
    const curStart = new Date(now - 30 * 60 * 1000).toISOString();
    const curStep1 = new Date(now - 29 * 60 * 1000).toISOString();
    const curStep2 = new Date(now - 28 * 60 * 1000).toISOString();
    const curStep3 = new Date(now - 27 * 60 * 1000).toISOString();
    const curStep4 = new Date(now - 26 * 60 * 1000).toISOString();
    const curStep5 = new Date(now - 25 * 60 * 1000).toISOString();
    const curStep6 = new Date(now - 24 * 60 * 1000).toISOString();
    const priorStart = new Date(now - 6 * 60 * 60 * 1000).toISOString();
    const priorStep1 = new Date(now - 6 * 60 * 60 * 1000 + 2_000).toISOString();
    const legacyStart = new Date(now - 20 * 60 * 1000).toISOString();
    const legacyStep1 = new Date(now - 19 * 60 * 1000).toISOString();

    const coordId = "88888888-1111-2222-3333-000000000001";
    const workerId = "88888888-1111-2222-3333-000000000002";
    const priorId = "88888888-1111-2222-3333-000000000003";
    const legacyId = "88888888-1111-2222-3333-000000000004";
    const unpricedId = "88888888-1111-2222-3333-000000000005";

    // Current-window Swarm coordinator with two plugins:
    // - superpowers: small context on expensive claude-opus-5-5 (higher driven USD spend)
    // - cloudflare: large context on cheap claude-haiku-5-5 (higher totalTokens, lower USD spend)
    writeTranscriptJsonl(brainDir, coordId, [
      {
        step_index: 0,
        source: "USER_EXPLICIT",
        type: "USER_INPUT",
        status: "DONE",
        created_at: curStart,
        content: "<USER_REQUEST>\nDeploy worker with superpowers and cloudflare\n</USER_REQUEST>"
      },
      {
        step_index: 1,
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: curStep1,
        completed_at: curStep2,
        model: "claude-opus-5-5",
        input_tokens: 40_000,
        cache_read_tokens: 10_000,
        output_tokens: 15_000,
        tool_calls: [
          {
            id: "tc-sp-1",
            name: "read_file",
            args: {
              Path: "/Users/dev/.gemini/config/plugins/superpowers/skills/brainstorming/SKILL.md"
            }
          },
          {
            id: "tc-sw-1",
            name: "swarm",
            args: {
              action: "add",
              name: "worker-1",
              brief: "Check deployment config"
            }
          }
        ]
      },
      {
        step_index: 2,
        source: "MODEL",
        type: "GENERIC",
        status: "DONE",
        created_at: curStep2,
        content: `Created At: ${curStep2}\nCompleted At: ${curStep3}\n${"S".repeat(2_000)}`
      },
      {
        step_index: 3,
        source: "MODEL",
        type: "GENERIC",
        status: "DONE",
        created_at: curStep2,
        content: `Created At: ${curStep2}\nCompleted At: ${curStep3}\nAdded worker conversationId: ${workerId}`
      },
      {
        step_index: 4,
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: curStep3,
        completed_at: curStep4,
        model: "claude-opus-5-5",
        input_tokens: 20_000,
        cache_read_tokens: 20_000,
        output_tokens: 15_000,
        tool_calls: [
          {
            id: "tc-cf-1",
            name: "read_file",
            args: {
              Path: "/Users/dev/.gemini/config/plugins/cloudflare/skills/workers-best-practices/SKILL.md"
            }
          }
        ]
      },
      {
        step_index: 5,
        source: "MODEL",
        type: "GENERIC",
        status: "DONE",
        created_at: curStep4,
        content: `Created At: ${curStep4}\nCompleted At: ${curStep5}\n${"C".repeat(48_000)}`
      },
      {
        step_index: 6,
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: curStep5,
        completed_at: curStep6,
        model: "claude-haiku-5-5",
        input_tokens: 250_000,
        cache_read_tokens: 50_000,
        output_tokens: 5_000,
        content: "Checked both plugins in /Users/dev/enterprise-proj/src/index.ts"
      }
    ]);

    writeTranscriptJsonl(brainDir, workerId, [
      {
        step_index: 0,
        source: "USER_EXPLICIT",
        type: "USER_INPUT",
        status: "DONE",
        created_at: curStep2,
        content: "Check deployment config for /Users/dev/enterprise-proj/wrangler.toml"
      },
      {
        step_index: 1,
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: curStep3,
        completed_at: curStep4,
        model: "gemini-4-neon",
        input_tokens: 20_000,
        cache_read_tokens: 5_000,
        output_tokens: 5_000,
        content: "Worker verified"
      }
    ]);

    // Prior 5h window chat so 5h periodComparison has both costDeltaPct and freshOutputDeltaPct
    writeTranscriptJsonl(brainDir, priorId, [
      {
        step_index: 0,
        source: "USER_EXPLICIT",
        type: "USER_INPUT",
        status: "DONE",
        created_at: priorStart,
        content: "<USER_REQUEST>\nPrior window task in /Users/dev/enterprise-proj/src/app.ts\n</USER_REQUEST>"
      },
      {
        step_index: 1,
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: priorStep1,
        model: "gemini-4-neon",
        input_tokens: 50_000,
        cache_read_tokens: 10_000,
        output_tokens: 10_000,
        content: "Prior done"
      }
    ]);

    // Legacy zero-token transcript in a second workspace
    writeTranscriptJsonl(brainDir, legacyId, [
      {
        step_index: 0,
        source: "USER_EXPLICIT",
        type: "USER_INPUT",
        status: "DONE",
        created_at: legacyStart,
        content: "<USER_REQUEST>\nLegacy chat in /Users/dev/legacy-proj/main.ts\n</USER_REQUEST>"
      },
      {
        step_index: 1,
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: legacyStep1,
        model: "legacy-model-x",
        content: "Done without token telemetry"
      }
    ]);

    // Unpriced model with tokens in a third workspace
    writeTranscriptJsonl(brainDir, unpricedId, [
      {
        step_index: 0,
        source: "USER_EXPLICIT",
        type: "USER_INPUT",
        status: "DONE",
        created_at: curStart,
        content: "<USER_REQUEST>\nInternal model check in /Users/dev/internal-proj/app.ts\n</USER_REQUEST>"
      },
      {
        step_index: 1,
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: curStep1,
        completed_at: curStep2,
        model: "internal-enterprise-model",
        input_tokens: 25_000,
        cache_read_tokens: 10_000,
        output_tokens: 5_000,
        content: "Done on internal model"
      }
    ]);

    await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    db.setProjectOverride(coordId, "/Users/dev/enterprise-proj");
    db.setProjectOverride(workerId, "/Users/dev/enterprise-proj");
    db.setProjectOverride(priorId, "/Users/dev/enterprise-proj");
    db.setProjectOverride(legacyId, "/Users/dev/legacy-proj");
    db.setProjectOverride(unpricedId, "/Users/dev/internal-proj");

    const mcpServer = createTrackerMcpServer({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    const client = new Client({ name: "mcp-plan-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([
      mcpServer.connect(serverTransport),
      client.connect(clientTransport)
    ]);

    const getText = (res: Awaited<ReturnType<typeof client.callTool>>): string =>
      (res.content as Array<{ text?: string }>)?.[0]?.text ?? "";

    try {
      // 1. Default PAYG mode preserves USD estimates, Estimated Cost, Driven Spend, Unpriced, and cost delta
      const paygListRes = await client.callTool({
        name: "list_projects",
        arguments: { timeRange: "5h" }
      });
      const paygListText = getText(paygListRes);
      assert.match(paygListText, /\$\d/);
      assert.match(paygListText, /Unpriced \(internal-enterprise-model\)/);
      assert.equal(
        (paygListRes.structuredContent as { billingPlan?: string })?.billingPlan,
        "payg"
      );

      const paygProjRes = await client.callTool({
        name: "get_project_summary",
        arguments: { projectPath: "/Users/dev/enterprise-proj", timeRange: "5h" }
      });
      const paygProjText = getText(paygProjRes);
      assert.match(paygProjText, /\*\*Estimated Cost\*\*:/);
      assert.match(paygProjText, /\*\*Period Trend\*\*:.*cost/);
      assert.equal(
        (paygProjRes.structuredContent as { billingPlan?: string })?.billingPlan,
        "payg"
      );

      const paygSkillRes = await client.callTool({
        name: "get_skill_optimization",
        arguments: { projectPath: "/Users/dev/enterprise-proj" }
      });
      const paygSkillText = getText(paygSkillRes);
      assert.match(paygSkillText, /\*\*Driven Spend\*\*:/);
      const paygSuperIdx = paygSkillText.search(
        /## \d+\.\s+\[Plugin\]\s+superpowers/i
      );
      const paygCfIdx = paygSkillText.search(
        /## \d+\.\s+\[Plugin\]\s+cloudflare/i
      );
      assert.ok(
        paygSuperIdx >= 0 && paygCfIdx >= 0 && paygSuperIdx < paygCfIdx,
        `Expected PAYG skill optimization to rank priced Superpowers ahead of cheaper Cloudflare:\n${paygSkillText}`
      );

      // 2. Enterprise mode hides USD & Unpriced across all MCP tools and reports exact Fresh + Output & shares
      db.saveBillingPlan("enterprise");

      const entOpenRes = await client.callTool({
        name: "open_flight_recorder",
        arguments: { timeRange: "5h" }
      });
      const entOpenText = getText(entOpenRes);
      assert.match(entOpenText, /Business \/ Gemini Enterprise/);
      assert.match(entOpenText, /fresh\+out/);
      assert.doesNotMatch(entOpenText, /\$\d|\bcost\b/);

      const entListRes = await client.callTool({
        name: "list_projects",
        arguments: { timeRange: "5h" }
      });
      const entListText = getText(entListRes);
      assert.match(
        entListText,
        /Billing Plan: Business \/ Gemini Enterprise \(exact token shares & Fresh \+ Output; USD hidden\)/
      );
      assert.match(entListText, /window share/);
      assert.match(entListText, /fresh\+out/);
      assert.match(entListText, /context share/);
      assert.doesNotMatch(entListText, /\$\d|Unpriced|unpriced|spend|\bcost\b/);
      assert.equal(
        (entListRes.structuredContent as { billingPlan?: string })?.billingPlan,
        "enterprise"
      );

      const entProjRes = await client.callTool({
        name: "get_project_summary",
        arguments: { projectPath: "/Users/dev/enterprise-proj", timeRange: "5h" }
      });
      const entProjText = getText(entProjRes);
      assert.match(entProjText, /\*\*Billing Plan\*\*: Business \/ Gemini Enterprise \(USD hidden\)/);
      assert.match(entProjText, /\*\*Fresh \+ Output\*\*:/);
      assert.match(entProjText, /\*\*Period Trend\*\*:.*fresh\+out/);
      assert.match(entProjText, /project share/);
      assert.match(entProjText, /context share/);
      assert.match(entProjText, /fresh\+out/);
      assert.doesNotMatch(entProjText, /\$\d|Unpriced|unpriced|Estimated Cost|spend|\bcost\b/);
      assert.equal(
        (entProjRes.structuredContent as { billingPlan?: string })?.billingPlan,
        "enterprise"
      );

      const entUnpricedProjRes = await client.callTool({
        name: "get_project_summary",
        arguments: { projectPath: "/Users/dev/internal-proj", timeRange: "5h" }
      });
      const entUnpricedProjText = getText(entUnpricedProjRes);
      assert.match(entUnpricedProjText, /\*\*Fresh \+ Output\*\*: 30\.0k/);
      assert.doesNotMatch(entUnpricedProjText, /\$\d|Unpriced|unpriced|Estimated Cost/);

      const entChatRes = await client.callTool({
        name: "get_chat_analysis",
        arguments: { conversationId: coordId }
      });
      const entChatText = getText(entChatRes);
      assert.match(entChatText, /\*\*Billing Plan\*\*: Business \/ Gemini Enterprise \(USD hidden\)/);
      assert.match(entChatText, /\*\*Fresh \+ Output\*\*:/);
      assert.match(entChatText, /Combined Swarm Totals[\s\S]*fresh\+out/);
      assert.doesNotMatch(entChatText, /\$\d|Unpriced|unpriced|Estimated Cost|spend/);
      assert.equal(
        (entChatRes.structuredContent as { billingPlan?: string })?.billingPlan,
        "enterprise"
      );

      const entSkillRes = await client.callTool({
        name: "get_skill_optimization",
        arguments: { projectPath: "/Users/dev/enterprise-proj" }
      });
      const entSkillText = getText(entSkillRes);
      assert.match(entSkillText, /Business \/ Gemini Enterprise/);
      assert.match(entSkillText, /\*\*Context Share\*\*:/);
      assert.match(entSkillText, /share/);
      assert.doesNotMatch(entSkillText, /\$\d|Unpriced|unpriced|Driven Spend|spend/);
      const entCfIdx = entSkillText.search(
        /## \d+\.\s+\[Plugin\]\s+cloudflare/i
      );
      const entSuperIdx = entSkillText.search(
        /## \d+\.\s+\[Plugin\]\s+superpowers/i
      );
      assert.ok(
        entCfIdx >= 0 && entSuperIdx >= 0 && entCfIdx < entSuperIdx,
        `Expected Enterprise skill optimization to rank higher-token Cloudflare ahead of Superpowers:\n${entSkillText}`
      );
      const entSkillSc = entSkillRes.structuredContent as {
        billingPlan?: string;
        totalEstimatedCostUsd?: number | null;
      };
      assert.equal(entSkillSc.billingPlan, "enterprise");
      assert.equal(entSkillSc.totalEstimatedCostUsd, null);

      // 3. Google AI Plans mode with legacy zero-token transcript renders N/A (legacy) cleanly (no NaN / Infinity / $)
      db.saveBillingPlan("google_ai");

      const legacyListRes = await client.callTool({
        name: "list_projects",
        arguments: { timeRange: "5h" }
      });
      const legacyListText = getText(legacyListRes);
      assert.match(legacyListText, /Individual \/ Google AI Plans/);
      assert.match(legacyListText, /N\/A \(legacy\)/);
      assert.doesNotMatch(legacyListText, /NaN|Infinity|\$\d|Unpriced|unpriced/);

      const legacyProjRes = await client.callTool({
        name: "get_project_summary",
        arguments: { projectPath: "/Users/dev/legacy-proj", timeRange: "5h" }
      });
      const legacyProjText = getText(legacyProjRes);
      assert.match(legacyProjText, /\*\*Billing Plan\*\*: Individual \/ Google AI Plans \(USD hidden\)/);
      assert.match(legacyProjText, /\*\*Fresh \+ Output\*\*: N\/A \(legacy\)/);
      assert.doesNotMatch(legacyProjText, /NaN|Infinity|\$\d|Unpriced|Estimated Cost/);

      const legacyChatRes = await client.callTool({
        name: "get_chat_analysis",
        arguments: { conversationId: legacyId }
      });
      const legacyChatText = getText(legacyChatRes);
      assert.match(legacyChatText, /\*\*Billing Plan\*\*: Individual \/ Google AI Plans \(USD hidden\)/);
      assert.match(legacyChatText, /\*\*Fresh \+ Output\*\*: N\/A \(legacy\)/);
      assert.doesNotMatch(legacyChatText, /NaN|Infinity|\$\d|Unpriced|Estimated Cost/);
    } finally {
      await client.close();
      await mcpServer.close();
    }
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("MCP tools on quota plans avoid N/A (legacy) on empty 5h windows and align structuredContent child ranking with text", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-mcp-quota-edge-"));
  const brainDir = path.join(tmpDir, "brain");
  const dataDir = path.join(tmpDir, "data");
  const eventsPath = path.join(dataDir, "events.jsonl");
  fs.mkdirSync(brainDir, { recursive: true });
  fs.mkdirSync(dataDir, { recursive: true });

  const db = new TrackerDatabase(dataDir);
  try {
    const now = Date.now();
    // Place chat 2 days ago so timeRange: "5h" has 0 chats in window
    const oldBase = now - 48 * 60 * 60 * 1000;
    const t0 = new Date(oldBase).toISOString();
    const t1 = new Date(oldBase + 10_000).toISOString();
    const t2 = new Date(oldBase + 20_000).toISOString();
    const t3 = new Date(oldBase + 30_000).toISOString();
    const t4 = new Date(oldBase + 40_000).toISOString();
    const t5 = new Date(oldBase + 50_000).toISOString();
    const t6 = new Date(oldBase + 60_000).toISOString();

    const oldChatId = "99999999-1111-2222-3333-000000000001";
    // Single plugin (cloudflare) with 2 child skills:
    // - durable-objects: small context on expensive claude-opus-5-5 (higher drivenCostUsd)
    // - workers-best-practices: huge context on cheap claude-haiku-5-5 (higher totalTokens)
    writeTranscriptJsonl(brainDir, oldChatId, [
      {
        step_index: 0,
        source: "USER_EXPLICIT",
        type: "USER_INPUT",
        status: "DONE",
        created_at: t0,
        content: "<USER_REQUEST>\nReview cloudflare skills in /Users/dev/cf-edge/index.ts\n</USER_REQUEST>"
      },
      {
        step_index: 1,
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: t1,
        completed_at: t2,
        model: "claude-opus-5-5",
        input_tokens: 15_000,
        cache_read_tokens: 5_000,
        output_tokens: 12_000,
        tool_calls: [
          {
            id: "tc-do-1",
            name: "read_file",
            args: {
              Path: "/Users/dev/.gemini/config/plugins/cloudflare/skills/durable-objects/SKILL.md"
            }
          }
        ]
      },
      {
        step_index: 2,
        source: "MODEL",
        type: "GENERIC",
        status: "DONE",
        created_at: t2,
        content: `Created At: ${t2}\nCompleted At: ${t3}\n${"D".repeat(2_000)}`
      },
      {
        step_index: 3,
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: t3,
        completed_at: t4,
        model: "claude-opus-5-5",
        input_tokens: 15_000,
        cache_read_tokens: 20_000,
        output_tokens: 18_000,
        tool_calls: [
          {
            id: "tc-wbp-1",
            name: "read_file",
            args: {
              Path: "/Users/dev/.gemini/config/plugins/cloudflare/skills/workers-best-practices/SKILL.md"
            }
          }
        ]
      },
      {
        step_index: 4,
        source: "MODEL",
        type: "GENERIC",
        status: "DONE",
        created_at: t4,
        content: `Created At: ${t4}\nCompleted At: ${t5}\n${"W".repeat(48_000)}`
      },
      {
        step_index: 5,
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: t5,
        completed_at: t6,
        model: "claude-haiku-5-5",
        input_tokens: 240_000,
        cache_read_tokens: 40_000,
        output_tokens: 4_000,
        content: "Done reviewing /Users/dev/cf-edge/index.ts"
      }
    ]);

    await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    db.setProjectOverride(oldChatId, "/Users/dev/cf-edge");
    db.saveBillingPlan("enterprise");

    const mcpServer = createTrackerMcpServer({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    const client = new Client({ name: "mcp-quota-edge-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([
      mcpServer.connect(serverTransport),
      client.connect(clientTransport)
    ]);

    const getText = (res: Awaited<ReturnType<typeof client.callTool>>): string =>
      (res.content as Array<{ text?: string }>)?.[0]?.text ?? "";

    try {
      // 1. Empty 5h window must NOT claim "N/A (legacy)"
      const openEmptyRes = await client.callTool({
        name: "open_flight_recorder",
        arguments: { timeRange: "5h" }
      });
      const openEmptyText = getText(openEmptyRes);
      assert.match(openEmptyText, /Business \/ Gemini Enterprise/);
      assert.doesNotMatch(openEmptyText, /N\/A \(legacy\)/);

      const projEmptyRes = await client.callTool({
        name: "get_project_summary",
        arguments: { projectPath: "/Users/dev/cf-edge", timeRange: "5h" }
      });
      const projEmptyText = getText(projEmptyRes);
      assert.match(projEmptyText, /\*\*Fresh \+ Output\*\*: 0 \(no activity in range\)/);
      assert.doesNotMatch(projEmptyText, /\*\*Fresh \+ Output\*\*: N\/A \(legacy\)/);

      // 2. Multi-child plugin in get_skill_optimization ranks higher-token child first in BOTH text and structuredContent
      const skillRes = await client.callTool({
        name: "get_skill_optimization",
        arguments: { projectPath: "/Users/dev/cf-edge" }
      });
      const skillText = getText(skillRes);
      const breakdownSection = skillText.slice(skillText.indexOf("**Breakdown"));
      assert.ok(
        breakdownSection.indexOf("workers-best-practices") <
          breakdownSection.indexOf("durable-objects"),
        `Expected Breakdown text to rank workers-best-practices before durable-objects:\n${breakdownSection}`
      );
      const skillSc = skillRes.structuredContent as {
        items?: Array<{ name: string; children: Array<{ name: string }> }>;
      };
      assert.equal(skillSc.items?.[0]?.children?.[0]?.name, "workers-best-practices");
      assert.equal(skillSc.items?.[0]?.children?.[1]?.name, "durable-objects");
    } finally {
      await client.close();
      await mcpServer.close();
    }
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("reconciles stale running conversations across deleted, summary-missing, killed, corrupt DB, and non-local rows", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-stale-running-"));
  const fakeRoot = path.join(tmpDir, "antigravity");
  const brainDir = path.join(fakeRoot, "brain");
  const dataDir = path.join(tmpDir, "data");
  const eventsPath = path.join(dataDir, "events.jsonl");
  fs.mkdirSync(dataDir, { recursive: true });

  const makeTranscript = (convId: string, prompt: string) =>
    writeTranscriptJsonl(brainDir, convId, [
      {
        step_index: 0,
        source: "USER_EXPLICIT",
        type: "USER_INPUT",
        status: "DONE",
        created_at: "2026-12-01T14:00:00Z",
        content: `<USER_REQUEST>\n${prompt}\n</USER_REQUEST>`
      },
      {
        step_index: 1,
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: "2026-12-01T14:00:02Z",
        model: "gemini-4-neon",
        input_tokens: 1_000,
        cache_read_tokens: 0,
        output_tokens: 200
      }
    ]);

  const deletedIdleId = "55555555-aaaa-bbbb-cccc-000000000001";
  const onDiskMissingSummaryId = "55555555-aaaa-bbbb-cccc-000000000002";
  const deletedKilledId = "55555555-aaaa-bbbb-cccc-000000000003";
  const activeCorruptCheckId = "55555555-aaaa-bbbb-cccc-000000000004";
  const remoteRunningId = "55555555-aaaa-bbbb-cccc-000000000005";

  makeTranscript(deletedIdleId, "Deleted chat");
  makeTranscript(onDiskMissingSummaryId, "On disk without summary");
  makeTranscript(deletedKilledId, "Deleted killed chat");
  makeTranscript(activeCorruptCheckId, "Still active chat");

  createConversationDb(fakeRoot, deletedIdleId, [
    encodeGenMetaStep({
      modelSlug: "gemini-4-neon",
      nonCached: 1_000,
      cached: 0,
      output: 200,
      thinking: 50,
      response: 150,
      liveCtx: 1_200,
      ctxLimit: 512_000
    })
  ]);

  const summariesDbPath = createSummariesDb(fakeRoot, [
    {
      conversationId: deletedIdleId,
      title: "Deleted Chat",
      workspaceUris: ["file:///Users/dev/reconcile-proj"],
      status: "CASCADE_RUN_STATUS_RUNNING"
    },
    {
      conversationId: onDiskMissingSummaryId,
      title: "On Disk Without Summary",
      workspaceUris: ["file:///Users/dev/reconcile-proj"],
      status: "CASCADE_RUN_STATUS_RUNNING"
    },
    {
      conversationId: deletedKilledId,
      title: "Deleted Killed Chat",
      workspaceUris: ["file:///Users/dev/reconcile-proj"],
      status: "CASCADE_RUN_STATUS_RUNNING"
    },
    {
      conversationId: activeCorruptCheckId,
      title: "Still Active Chat",
      workspaceUris: ["file:///Users/dev/reconcile-proj"],
      status: "CASCADE_RUN_STATUS_RUNNING"
    }
  ]);

  const db = new TrackerDatabase(dataDir);
  try {
    const appService = createTrackerAppService({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });

    const scan1 = await appService.rescanAll();
    assert.equal(scan1.stats.transcriptsIndexed, 4);
    assert.equal(db.getConversationRecord(deletedIdleId)?.runStatus, "running");
    assert.equal(db.getConversationRecord(onDiskMissingSummaryId)?.runStatus, "running");
    assert.equal(db.getConversationRecord(deletedKilledId)?.runStatus, "running");
    assert.equal(db.getConversationRecord(activeCorruptCheckId)?.runStatus, "running");

    // Seed a non-local running conversation; local reconciliation must leave it untouched.
    db.upsertConversation({
      conversationId: remoteRunningId,
      hostId: "remote-ssh-1",
      title: "Remote Running Chat",
      firstPromptPreview: "Remote Running Chat",
      surface: "antigravity",
      transcriptPath: "",
      projectPath: "/Users/remote/reconcile-proj",
      projectSource: "summary_db",
      parentConversationId: null,
      subagentRole: null,
      subagentType: null,
      startedAtMs: 1_764_597_600_000,
      endedAtMs: 1_764_597_605_000,
      terminationReason: null,
      models: ["gemini-4-neon"],
      slashCommands: [],
      skillsUsed: [],
      hasLiveHooks: false,
      hasTokenTelemetry: true,
      inputTokens: 100,
      cacheReadTokens: 0,
      outputTokens: 20,
      peakContextTokens: 120,
      runStatus: "running",
      activeMs: 1_000,
      modelMs: 1_000,
      toolWallMs: 0,
      toolSumMs: 0,
      userIdleMs: 0,
      wallClockMs: 1_000,
      errorCount: 0,
      turns: [],
      plannerSteps: [],
      toolCalls: [],
      diagnostics: [],
      filesTouched: [],
      indexedAtMs: 1_764_597_605_000
    });
    assert.equal(db.getConversationRecord(remoteRunningId)?.runStatus, "running");

    // 1. Delete brain/<id>, companion .db, and summary row for deletedIdleId
    fs.rmSync(path.join(brainDir, deletedIdleId), { recursive: true, force: true });
    fs.rmSync(path.join(fakeRoot, "conversations", `${deletedIdleId}.db`), { force: true });
    {
      const sumDb = new DatabaseSync(summariesDbPath);
      try {
        sumDb
          .prepare("DELETE FROM conversation_summaries WHERE conversation_id = ?")
          .run(deletedIdleId);
      } finally {
        sumDb.close();
      }
    }

    const rescanDeleted = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(rescanDeleted.stats.runStatusUpdated, 1);
    assert.equal(rescanDeleted.changed, true);
    assert.equal(db.getConversationRecord(deletedIdleId)?.runStatus, "idle");
    assert.equal(db.getConversationRecord(remoteRunningId)?.runStatus, "running");

    const rescanSteady = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(rescanSteady.stats.runStatusUpdated, 0);
    assert.equal(rescanSteady.changed, false);

    // 2. Keep onDiskMissingSummaryId on disk unchanged, delete only its summary row
    {
      const sumDb = new DatabaseSync(summariesDbPath);
      try {
        sumDb
          .prepare("DELETE FROM conversation_summaries WHERE conversation_id = ?")
          .run(onDiskMissingSummaryId);
      } finally {
        sumDb.close();
      }
    }

    const rescanMissingSummary = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(rescanMissingSummary.stats.transcriptsIndexed, 0);
    assert.equal(rescanMissingSummary.stats.runStatusUpdated, 1);
    assert.equal(rescanMissingSummary.changed, true);
    assert.equal(db.getConversationRecord(onDiskMissingSummaryId)?.runStatus, "idle");
    assert.equal(db.getConversationRecord(remoteRunningId)?.runStatus, "running");

    // 3. Delete deletedKilledId from disk and flip its summary row to killed = 1
    fs.rmSync(path.join(brainDir, deletedKilledId), { recursive: true, force: true });
    {
      const sumDb = new DatabaseSync(summariesDbPath);
      try {
        sumDb
          .prepare("UPDATE conversation_summaries SET killed = 1 WHERE conversation_id = ?")
          .run(deletedKilledId);
      } finally {
        sumDb.close();
      }
    }

    const rescanKilled = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(rescanKilled.stats.runStatusUpdated, 1);
    assert.equal(rescanKilled.changed, true);
    assert.equal(db.getConversationRecord(deletedKilledId)?.runStatus, "killed");
    assert.equal(db.getConversationRecord(remoteRunningId)?.runStatus, "running");

    // 4. Corrupt conversation_summaries.db -> activeCorruptCheckId stays running
    fs.writeFileSync(summariesDbPath, "corrupt sqlite header");
    const rescanCorrupt = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(rescanCorrupt.stats.runStatusUpdated, 0);
    assert.equal(db.getConversationRecord(activeCorruptCheckId)?.runStatus, "running");
    assert.equal(db.getConversationRecord(remoteRunningId)?.runStatus, "running");
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("tracks archived and deleted chat lifecycle end-to-end while preserving totals and protecting MCP links", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-lifecycle-"));
  const fakeRoot = path.join(tmpDir, "antigravity");
  const brainDir = path.join(fakeRoot, "brain");
  const annDir = path.join(fakeRoot, "annotations");
  const dataDir = path.join(tmpDir, "data");
  const eventsPath = path.join(dataDir, "events.jsonl");
  fs.mkdirSync(annDir, { recursive: true });
  fs.mkdirSync(dataDir, { recursive: true });

  const makeTranscript = (convId: string, prompt: string) =>
    writeTranscriptJsonl(brainDir, convId, [
      {
        step_index: 0,
        source: "USER_EXPLICIT",
        type: "USER_INPUT",
        status: "DONE",
        created_at: "2026-12-01T15:00:00Z",
        content: `<USER_REQUEST>\n${prompt}\n</USER_REQUEST>`
      },
      {
        step_index: 1,
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: "2026-12-01T15:00:02Z",
        model: "gemini-4-neon",
        input_tokens: 1_000,
        cache_read_tokens: 500,
        output_tokens: 200
      }
    ]);

  const archivedId = "66666666-aaaa-bbbb-cccc-000000000001";
  const deletedId = "66666666-aaaa-bbbb-cccc-000000000002";
  const sideQuestionId = "66666666-aaaa-bbbb-cccc-000000000003";

  makeTranscript(archivedId, "Archive me");
  makeTranscript(deletedId, "Delete me");
  makeTranscript(sideQuestionId, "Side question without summary row");

  const deletedDbPath = createConversationDb(fakeRoot, deletedId, [
    encodeGenMetaStep({
      modelSlug: "gemini-4-neon",
      nonCached: 1_000,
      cached: 500,
      output: 200,
      thinking: 50,
      response: 150,
      liveCtx: 1_500,
      ctxLimit: 512_000
    })
  ]);

  const summariesDbPath = createSummariesDb(fakeRoot, [
    {
      conversationId: archivedId,
      title: "Archived Chat",
      workspaceUris: ["file:///Users/dev/life-proj"],
      status: "CASCADE_RUN_STATUS_IDLE"
    },
    {
      conversationId: deletedId,
      title: "Deleted Chat",
      workspaceUris: ["file:///Users/dev/life-proj"],
      status: "CASCADE_RUN_STATUS_RUNNING"
    }
  ]);

  const db = new TrackerDatabase(dataDir);
  let liveSidebarResult = new Map<
    string,
    { title: string; isCustomTitle: boolean; archived?: boolean }
  >();
  try {
    const appService = createTrackerAppService({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath,
      fetchSidebarTitles: async () => liveSidebarResult
    });

    const scan1 = await appService.rescanAll();
    assert.equal(scan1.stats.transcriptsIndexed, 3);
    db.setProjectOverride(sideQuestionId, "/Users/dev/life-proj");

    const baseProjectTotals = buildProjectDetail(db, "/Users/dev/life-proj")?.summary.tokens;
    assert.ok(baseProjectTotals);
    const baseTotalTokens =
      baseProjectTotals.inputTokens +
      baseProjectTotals.cacheReadTokens +
      baseProjectTotals.outputTokens;
    assert.equal(baseTotalTokens, 3 * 1_700);

    // 1. Archive archivedId via offline annotations/*.pbtxt
    fs.writeFileSync(
      path.join(annDir, `${archivedId}.pbtxt`),
      'title:"Archived Chat" archived:true'
    );
    const scanArchived = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(scanArchived.stats.lifecycleStatusUpdated, 1);
    assert.equal(scanArchived.changed, true);
    assert.equal(db.getConversationRecord(archivedId)?.lifecycleStatus, "archived");
    assert.equal(db.getConversationRecord(sideQuestionId)?.lifecycleStatus, "active");

    // 2. Live ConversationService archived: false overrides stale offline .pbtxt
    liveSidebarResult = new Map([
      [
        archivedId,
        { title: "Archived Chat", isCustomTitle: false, archived: false }
      ]
    ]);
    const scanUnarchived = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(scanUnarchived.stats.lifecycleStatusUpdated, 1);
    assert.equal(db.getConversationRecord(archivedId)?.lifecycleStatus, "active");

    // Re-archive via live ConversationService for MCP verification below
    liveSidebarResult = new Map([
      [
        archivedId,
        { title: "Archived Chat", isCustomTitle: false, archived: true }
      ]
    ]);
    await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(db.getConversationRecord(archivedId)?.lifecycleStatus, "archived");

    // 3. Delete deletedId from brain/, conversations/, and conversation_summaries.db
    fs.rmSync(path.join(brainDir, deletedId), { recursive: true, force: true });
    fs.rmSync(deletedDbPath, { force: true });
    {
      const sumDb = new DatabaseSync(summariesDbPath);
      try {
        sumDb
          .prepare("DELETE FROM conversation_summaries WHERE conversation_id = ?")
          .run(deletedId);
      } finally {
        sumDb.close();
      }
    }

    const scanDeleted = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(scanDeleted.stats.lifecycleStatusUpdated, 1);
    assert.equal(scanDeleted.stats.runStatusUpdated, 1);
    assert.equal(scanDeleted.changed, true);
    assert.equal(db.getConversationRecord(deletedId)?.lifecycleStatus, "deleted");
    assert.equal(db.getConversationRecord(deletedId)?.runStatus, "idle");
    // Ephemeral side-question chat stays active because its brain/ files remain on disk
    assert.equal(db.getConversationRecord(sideQuestionId)?.lifecycleStatus, "active");

    // Totals remain preserved across archived + deleted chats
    const afterTotals = buildProjectDetail(db, "/Users/dev/life-proj")?.summary.tokens;
    assert.ok(afterTotals);
    assert.equal(
      afterTotals.inputTokens + afterTotals.cacheReadTokens + afterTotals.outputTokens,
      baseTotalTokens
    );

    // Steady scan reports no changes
    const scanSteady = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(scanSteady.stats.lifecycleStatusUpdated, 0);
    assert.equal(scanSteady.changed, false);

    // 4. Verify MCP output tags and dead-link protection
    const mcpServer = createTrackerMcpServer({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    const client = new Client({ name: "mcp-lifecycle-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([
      mcpServer.connect(serverTransport),
      client.connect(clientTransport)
    ]);
    const getText = (res: Awaited<ReturnType<typeof client.callTool>>): string =>
      (res.content as Array<{ text?: string }>)?.[0]?.text ?? "";
    try {
      const projText = getText(
        await client.callTool({
          name: "get_project_summary",
          arguments: { projectPath: "/Users/dev/life-proj" }
        })
      );
      assert.match(projText, new RegExp(`\\[Archived\\].*conversation://${archivedId}`));
      assert.match(projText, /\[Deleted\] \*\*Deleted Chat\*\*/);
      assert.doesNotMatch(projText, new RegExp(`conversation://${deletedId}`));

      const deletedDetailText = getText(
        await client.callTool({
          name: "get_chat_analysis",
          arguments: { conversationId: deletedId }
        })
      );
      assert.match(deletedDetailText, /# Chat: \*\*Deleted Chat\*\*.*\[Deleted\]/);
      assert.doesNotMatch(deletedDetailText, new RegExp(`conversation://${deletedId}`));

      const archivedDetailText = getText(
        await client.callTool({
          name: "get_chat_analysis",
          arguments: { conversationId: archivedId }
        })
      );
      assert.match(
        archivedDetailText,
        new RegExp(`# Chat: \\[Archived Chat\\]\\(conversation://${archivedId}\\).*\\[Archived\\]`)
      );
    } finally {
      await client.close();
      await mcpServer.close();
    }

    // 5. Corrupt summaries DB fails open (does not flip active sideQuestionId to deleted)
    fs.writeFileSync(summariesDbPath, "not sqlite");
    const scanCorrupt = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(scanCorrupt.stats.lifecycleStatusUpdated, 0);
    assert.equal(db.getConversationRecord(sideQuestionId)?.lifecycleStatus, "active");

    // 6. Restore summary DB and put deletedId back on disk -> self-heals to active
    fs.rmSync(summariesDbPath, { force: true });
    createSummariesDb(fakeRoot, [
      {
        conversationId: archivedId,
        title: "Archived Chat",
        workspaceUris: ["file:///Users/dev/life-proj"],
        status: "CASCADE_RUN_STATUS_IDLE"
      },
      {
        conversationId: deletedId,
        title: "Deleted Chat",
        workspaceUris: ["file:///Users/dev/life-proj"],
        status: "CASCADE_RUN_STATUS_IDLE"
      }
    ]);
    makeTranscript(deletedId, "Delete me");
    const scanRestored = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(scanRestored.changed, true);
    assert.equal(scanRestored.stats.transcriptsIndexed, 1);
    assert.equal(db.getConversationRecord(deletedId)?.lifecycleStatus, "active");

    // 7. Missing brain/ dir fails open (does not mark chats deleted)
    fs.rmSync(brainDir, { recursive: true, force: true });
    const scanMissingBrain = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(scanMissingBrain.stats.lifecycleStatusUpdated, 0);
    assert.equal(db.getConversationRecord(sideQuestionId)?.lifecycleStatus, "active");
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("derives project lifecycleStatus and isPathMissing safely while preserving totals and MCP tags", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-proj-lifecycle-"));
  const fakeRoot = path.join(tmpDir, "antigravity");
  const brainDir = path.join(fakeRoot, "brain");
  const annDir = path.join(fakeRoot, "annotations");
  const dataDir = path.join(tmpDir, "data");
  const eventsPath = path.join(dataDir, "events.jsonl");
  const deletedFolderProj = path.join(tmpDir, "temp-proj-deleted-dir");
  const archivedProj = path.join(tmpDir, "temp-proj-archived");
  const allChatsDeletedProj = path.join(tmpDir, "temp-proj-chats-deleted");
  const unmountedSynthProj = "/nonexistent-volume-xyz-flight-recorder/repo";
  fs.mkdirSync(annDir, { recursive: true });
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(deletedFolderProj, { recursive: true });
  fs.mkdirSync(archivedProj, { recursive: true });
  fs.mkdirSync(allChatsDeletedProj, { recursive: true });

  const makeTranscript = (convId: string, prompt: string) =>
    writeTranscriptJsonl(brainDir, convId, [
      {
        step_index: 0,
        source: "USER_EXPLICIT",
        type: "USER_INPUT",
        status: "DONE",
        created_at: "2026-12-01T16:00:00Z",
        content: `<USER_REQUEST>\n${prompt}\n</USER_REQUEST>`
      },
      {
        step_index: 1,
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: "2026-12-01T16:00:02Z",
        model: "gemini-4-neon",
        input_tokens: 1_000,
        cache_read_tokens: 0,
        output_tokens: 100
      }
    ]);

  const cFolder = "77777777-aaaa-bbbb-cccc-000000000001";
  const cArch = "77777777-aaaa-bbbb-cccc-000000000002";
  const cChatsDel = "77777777-aaaa-bbbb-cccc-000000000003";
  const cSynth = "77777777-aaaa-bbbb-cccc-000000000004";

  makeTranscript(cFolder, "Folder delete test");
  makeTranscript(cArch, "Archived project test");
  makeTranscript(cChatsDel, "All chats deleted test");
  makeTranscript(cSynth, "Synthetic volume test");

  const summariesDbPath = createSummariesDb(fakeRoot, [
    {
      conversationId: cFolder,
      title: "Folder Chat",
      workspaceUris: [`file://${deletedFolderProj}`],
      status: "CASCADE_RUN_STATUS_IDLE"
    },
    {
      conversationId: cArch,
      title: "Archived Proj Chat",
      workspaceUris: [`file://${archivedProj}`],
      status: "CASCADE_RUN_STATUS_IDLE"
    },
    {
      conversationId: cChatsDel,
      title: "Deleted Proj Chat",
      workspaceUris: [`file://${allChatsDeletedProj}`],
      status: "CASCADE_RUN_STATUS_IDLE"
    },
    {
      conversationId: cSynth,
      title: "Synthetic Volume Chat",
      workspaceUris: [`file://${unmountedSynthProj}`],
      status: "CASCADE_RUN_STATUS_IDLE"
    }
  ]);

  const db = new TrackerDatabase(dataDir);
  try {
    await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    // Explicitly assign project paths because scanner ignores os.tmpdir() paths by default.
    db.setProjectOverride(cFolder, deletedFolderProj);
    db.setProjectOverride(cArch, archivedProj);
    db.setProjectOverride(cChatsDel, allChatsDeletedProj);
    db.setProjectOverride(cSynth, unmountedSynthProj);

    const initial = buildProjectDetail(db, deletedFolderProj);
    assert.ok(initial);
    assert.equal(initial.summary.isPathMissing, false);
    assert.equal(initial.summary.lifecycleStatus, "active");

    // 1. Delete deletedFolderProj from disk -> isPathMissing: true, lifecycleStatus: "deleted"
    fs.rmSync(deletedFolderProj, { recursive: true, force: true });
    // 2. Archive the only chat in archivedProj -> isPathMissing: false, lifecycleStatus: "archived"
    fs.writeFileSync(
      path.join(annDir, `${cArch}.pbtxt`),
      'title:"Archived Proj Chat" archived:true'
    );
    // 3. Delete the only chat in allChatsDeletedProj (keep folder) -> isPathMissing: false, lifecycleStatus: "deleted"
    fs.rmSync(path.join(brainDir, cChatsDel), { recursive: true, force: true });
    {
      const sumDb = new DatabaseSync(summariesDbPath);
      try {
        sumDb
          .prepare("DELETE FROM conversation_summaries WHERE conversation_id = ?")
          .run(cChatsDel);
      } finally {
        sumDb.close();
      }
    }

    await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });

    const dash = buildDashboardData(db);
    assert.equal(dash.totals.chatCount, 4);
    assert.equal(
      dash.totals.tokens.inputTokens +
        dash.totals.tokens.cacheReadTokens +
        dash.totals.tokens.outputTokens,
      4 * 1_100
    );

    const byPath = new Map(dash.projects.map((p) => [p.projectPath, p]));
    assert.equal(byPath.get(deletedFolderProj)?.isPathMissing, true);
    assert.equal(byPath.get(deletedFolderProj)?.lifecycleStatus, "deleted");
    assert.equal(byPath.get(archivedProj)?.isPathMissing, false);
    assert.equal(byPath.get(archivedProj)?.lifecycleStatus, "archived");
    assert.equal(byPath.get(allChatsDeletedProj)?.isPathMissing, false);
    assert.equal(byPath.get(allChatsDeletedProj)?.lifecycleStatus, "deleted");
    // 4. Synthetic unmounted volume outside $HOME fails open
    assert.equal(byPath.get(unmountedSynthProj)?.isPathMissing, false);
    assert.equal(byPath.get(unmountedSynthProj)?.lifecycleStatus, "active");

    const mcpServer = createTrackerMcpServer({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    const client = new Client({ name: "mcp-proj-lifecycle-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([
      mcpServer.connect(serverTransport),
      client.connect(clientTransport)
    ]);
    const getText = (res: Awaited<ReturnType<typeof client.callTool>>): string =>
      (res.content as Array<{ text?: string }>)?.[0]?.text ?? "";
    try {
      const listText = getText(
        await client.callTool({ name: "list_projects", arguments: {} })
      );
      assert.match(listText, /temp-proj-deleted-dir.*\[Deleted\]/);
      assert.match(listText, /temp-proj-archived.*\[Archived\]/);
      assert.match(listText, /temp-proj-chats-deleted.*\[Deleted\]/);

      const delSummaryText = getText(
        await client.callTool({
          name: "get_project_summary",
          arguments: { projectPath: deletedFolderProj }
        })
      );
      assert.match(delSummaryText, /# Project: temp-proj-deleted-dir.*\[Deleted\]/);
      assert.match(delSummaryText, /Project folder no longer exists on disk/);

      const archSummaryText = getText(
        await client.callTool({
          name: "get_project_summary",
          arguments: { projectPath: archivedProj }
        })
      );
      assert.match(archSummaryText, /# Project: temp-proj-archived.*\[Archived\]/);
      assert.doesNotMatch(archSummaryText, /Project folder no longer exists on disk/);
    } finally {
      await client.close();
      await mcpServer.close();
    }
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
