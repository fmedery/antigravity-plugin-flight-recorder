import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import {
  buildConversationDetail,
  buildDashboardData
} from "../src/server/analytics.js";
import { createTrackerAppService } from "../src/server/appService.js";
import {
  fetchSidebarConversationTitles,
  isLoopbackAddress,
  type SidebarConversationTitle
} from "../src/server/conversationTitles.js";
import { TrackerDatabase } from "../src/server/db.js";
import { runScan } from "../src/server/scanner.js";
import { createTrackerMcpServer } from "../src/server/tools.js";

test("isLoopbackAddress strictly validates loopback HTTP host:port targets", () => {
  assert.equal(isLoopbackAddress("127.0.0.1:50557"), "http://127.0.0.1:50557");
  assert.equal(isLoopbackAddress("localhost:5387"), "http://localhost:5387");
  assert.equal(isLoopbackAddress("LOCALHOST:5387"), "http://localhost:5387");
  assert.equal(isLoopbackAddress("[::1]:5387"), "http://[::1]:5387");
  assert.equal(
    isLoopbackAddress("http://127.0.0.1:5387/"),
    "http://127.0.0.1:5387"
  );

  assert.equal(isLoopbackAddress(""), null);
  assert.equal(isLoopbackAddress("example.com:5387"), null);
  assert.equal(isLoopbackAddress("https://127.0.0.1:5387"), null);
  assert.equal(isLoopbackAddress("127.0.0.1.evil.com:80"), null);
  assert.equal(isLoopbackAddress("127.0.0.1:5387/extra"), null);
  assert.equal(isLoopbackAddress("user@127.0.0.1:5387"), null);
  assert.equal(isLoopbackAddress("127.0.0.1:0"), null);
  assert.equal(isLoopbackAddress("127.0.0.1:65536"), null);
  assert.equal(isLoopbackAddress("127.0.0.1"), null);
  assert.equal(isLoopbackAddress("javascript:alert(1)"), null);
});

test("fetchSidebarConversationTitles paginates loopback ConversationService and fails open", async () => {
  const seenRequests: Array<{
    url: string | undefined;
    headers: http.IncomingHttpHeaders;
    body: Record<string, unknown>;
  }> = [];

  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      const body = (raw ? JSON.parse(raw) : {}) as Record<string, unknown>;
      seenRequests.push({ url: req.url, headers: req.headers, body });

      if (req.headers["x-antigravity-csrf-token"] !== "valid-csrf-tok") {
        res.writeHead(403, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "forbidden" }));
        return;
      }

      if (!body.pageToken) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            conversations: [
              {
                id: "conv-custom",
                annotations: { title: "Custom Sidebar Title\x1b[31m" },
                state: { summary: "Auto summary should lose" }
              },
              {
                id: "conv-auto",
                annotations: { title: "   " },
                state: { summary: "Auto Generated Summary" }
              }
            ],
            nextPageToken: "page-2"
          })
        );
        return;
      }

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          conversations: [
            {
              id: "conv-page2",
              annotations: {},
              state: { summary: "Second Page Chat" }
            }
          ],
          nextPageToken: ""
        })
      );
    });
  });

  await new Promise<void>((resolvePromise) => {
    server.listen(0, "127.0.0.1", () => resolvePromise());
  });

  try {
    const addr = server.address() as { port: number };
    const lsAddress = `127.0.0.1:${addr.port}`;

    const titles = await fetchSidebarConversationTitles({
      lsAddress,
      csrfToken: "valid-csrf-tok",
      pageSize: 50
    });

    assert.equal(seenRequests.length, 2);
    assert.equal(
      seenRequests[0].url,
      "/product.v1.ConversationService/ListConversations"
    );
    assert.equal(seenRequests[0].headers["connect-protocol-version"], "1");
    assert.equal(seenRequests[0].headers["content-type"], "application/json");
    assert.equal(
      seenRequests[0].headers["x-antigravity-csrf-token"],
      "valid-csrf-tok"
    );
    assert.deepEqual(seenRequests[0].body, {
      pageSize: 50,
      includeArchived: true
    });
    assert.deepEqual(seenRequests[1].body, {
      pageSize: 50,
      includeArchived: true,
      pageToken: "page-2"
    });

    assert.deepEqual(titles.get("conv-custom"), {
      title: "Custom Sidebar Title",
      isCustomTitle: true
    });
    assert.deepEqual(titles.get("conv-auto"), {
      title: "Auto Generated Summary",
      isCustomTitle: false
    });
    assert.deepEqual(titles.get("conv-page2"), {
      title: "Second Page Chat",
      isCustomTitle: false
    });

    // Fail open cases: missing CSRF, 403 error, and non-loopback address
    const missingCsrf = await fetchSidebarConversationTitles({
      lsAddress,
      csrfToken: ""
    });
    assert.equal(missingCsrf.size, 0);

    const forbiddenRes = await fetchSidebarConversationTitles({
      lsAddress,
      csrfToken: "wrong-tok"
    });
    assert.equal(forbiddenRes.size, 0);

    const remoteRejected = await fetchSidebarConversationTitles({
      lsAddress: "evil.example.com:50557",
      csrfToken: "valid-csrf-tok"
    });
    assert.equal(remoteRejected.size, 0);
  } finally {
    await new Promise<void>((resolvePromise) => server.close(() => resolvePromise()));
  }
});

test("runScan and rescanAll sync sidebar titles, preserve firstPromptPreview, and keep subagents untouched", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fr-titles-int-"));
  const brainDir = path.join(tmpDir, "brain");
  const dataDir = path.join(tmpDir, "data");
  const eventsPath = path.join(dataDir, "events.jsonl");

  const rootId = "11111111-2222-3333-4444-555555555555";
  const childId = "22222222-3333-4444-5555-666666666666";
  const fallbackId = "33333333-4444-5555-6666-777777777777";

  for (const [convId, lines] of [
    [
      rootId,
      [
        {
          step_index: 0,
          source: "USER_EXPLICIT",
          type: "USER_INPUT",
          status: "DONE",
          created_at: "2026-11-28T10:00:00Z",
          content:
            "<USER_REQUEST>\nhow hard would it be to add [track] preview?\n</USER_REQUEST>"
        },
        {
          step_index: 1,
          source: "MODEL",
          type: "PLANNER_RESPONSE",
          status: "DONE",
          created_at: "2026-11-28T10:00:01Z",
          model: "gemini-4-neon",
          input_tokens: 4000,
          cache_read_tokens: 1000,
          output_tokens: 200,
          tool_calls: [
            {
              id: "sub-1",
              name: "invoke_subagent",
              args: { TypeName: "research", Role: "UI Researcher" }
            }
          ]
        },
        {
          step_index: 2,
          source: "MODEL",
          type: "GENERIC",
          status: "DONE",
          created_at: "2026-11-28T10:00:02Z",
          content: `Created At: 2026-11-28T10:00:02Z\nCompleted At: 2026-11-28T10:00:04Z\nLaunched ${childId}`
        }
      ]
    ],
    [
      childId,
      [
        {
          step_index: 0,
          source: "USER_EXPLICIT",
          type: "USER_INPUT",
          status: "DONE",
          created_at: "2026-11-28T10:00:02Z",
          content: "<USER_REQUEST>\nInspect UI files\n</USER_REQUEST>"
        },
        {
          step_index: 1,
          source: "MODEL",
          type: "PLANNER_RESPONSE",
          status: "DONE",
          created_at: "2026-11-28T10:00:03Z",
          model: "gemini-4-neon",
          input_tokens: 1000,
          cache_read_tokens: 0,
          output_tokens: 100,
          content: "Inspected."
        }
      ]
    ],
    [
      fallbackId,
      [
        {
          step_index: 0,
          source: "USER_EXPLICIT",
          type: "USER_INPUT",
          status: "DONE",
          created_at: "2026-11-28T09:00:00Z",
          content: "<USER_REQUEST>\nPrompt fallback chat\n</USER_REQUEST>"
        },
        {
          step_index: 1,
          source: "MODEL",
          type: "PLANNER_RESPONSE",
          status: "DONE",
          created_at: "2026-11-28T09:00:01Z",
          model: "gemini-4-neon",
          input_tokens: 500,
          cache_read_tokens: 0,
          output_tokens: 50,
          content: "Ok."
        }
      ]
    ]
  ] as const) {
    const logDir = path.join(brainDir, convId, ".system_generated", "logs");
    fs.mkdirSync(logDir, { recursive: true });
    fs.writeFileSync(
      path.join(logDir, "transcript_full.jsonl"),
      lines.map((l) => JSON.stringify(l)).join("\n") + "\n",
      "utf8"
    );
  }

  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(
    eventsPath,
    [rootId, fallbackId]
      .map((cid) =>
        JSON.stringify({
          tsMs: Date.parse("2026-11-28T10:00:00Z"),
          hookEventName: "SessionStart",
          conversationId: cid,
          workspacePaths: ["/Users/dev/musiclab"]
        })
      )
      .join("\n") + "\n",
    "utf8"
  );

  let sidebarTitleMap = new Map<string, SidebarConversationTitle>([
    [rootId, { title: "Adding Track Preview [UI]", isCustomTitle: true }],
    [childId, { title: "Should Not Clobber Child", isCustomTitle: false }]
  ]);

  const db = new TrackerDatabase(dataDir);
  try {
    const initialStats = await runScan({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath,
      fetchSidebarTitles: async () => sidebarTitleMap
    });
    assert.equal(initialStats.transcriptsIndexed, 3);

    const dash1 = buildDashboardData(db);
    const root1 = dash1.recentChats.find((c) => c.conversationId === rootId);
    assert.ok(root1);
    assert.equal(root1.title, "Adding Track Preview [UI]");
    assert.equal(root1.titleSource, "sidebar");
    assert.equal(
      root1.firstPromptPreview,
      "how hard would it be to add [track] preview?"
    );

    const fallback1 = dash1.recentChats.find(
      (c) => c.conversationId === fallbackId
    );
    assert.ok(fallback1);
    assert.equal(fallback1.title, "Prompt fallback chat");
    assert.equal(fallback1.titleSource, "prompt");

    const detail1 = buildConversationDetail(db, rootId);
    assert.ok(detail1);
    assert.equal(detail1.subagents.length, 1);
    assert.notEqual(
      detail1.subagents[0].title,
      "Should Not Clobber Child",
      "Child subagent title must not be overwritten by sidebar title sync"
    );

    // Second rescan via AppService with unchanged transcript file but renamed sidebar chat
    sidebarTitleMap = new Map<string, SidebarConversationTitle>([
      [rootId, { title: "Track Preview Modal Refactor", isCustomTitle: true }],
      [childId, { title: "Should Not Clobber Child", isCustomTitle: false }]
    ]);
    const appService = createTrackerAppService({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath,
      fetchSidebarTitles: async () => sidebarTitleMap
    });
    const rescanRes = await appService.rescanAll({ onlyIfChanged: true });
    assert.equal(rescanRes.stats.transcriptsIndexed, 0);
    assert.equal(rescanRes.stats.titlesUpdated, 1);
    assert.equal(rescanRes.changed, true);
    assert.ok(rescanRes.dashboard);

    const renamedRoot = rescanRes.dashboard.recentChats.find(
      (c) => c.conversationId === rootId
    );
    assert.ok(renamedRoot);
    assert.equal(renamedRoot.title, "Track Preview Modal Refactor");
    assert.equal(renamedRoot.titleSource, "sidebar");
    assert.equal(
      renamedRoot.firstPromptPreview,
      "how hard would it be to add [track] preview?"
    );

    // MCP tools include native conversation:// links with escaped brackets
    const mcpServer = createTrackerMcpServer({
      db,
      dataDir,
      brainRoots: [{ surface: "antigravity", dir: brainDir }],
      eventsPath
    });
    const client = new Client({ name: "titles-mcp-test", version: "1.0.0" });
    const [cTrans, sTrans] = InMemoryTransport.createLinkedPair();
    await Promise.all([mcpServer.connect(sTrans), client.connect(cTrans)]);
    try {
      const projRes = await client.callTool({
        name: "get_project_summary",
        arguments: { projectPath: "/Users/dev/musiclab" }
      });
      const projText = ((projRes.content as Array<{ text?: string }>)?.[0]?.text ?? "");
      assert.match(
        projText,
        new RegExp(
          `\\[Track Preview Modal Refactor\\]\\(conversation://${rootId}\\)`
        )
      );

      const chatRes = await client.callTool({
        name: "get_chat_analysis",
        arguments: { conversationId: rootId }
      });
      const chatText = ((chatRes.content as Array<{ text?: string }>)?.[0]?.text ?? "");
      assert.match(
        chatText,
        new RegExp(
          `# Chat: \\[Track Preview Modal Refactor\\]\\(conversation://${rootId}\\)`
        )
      );
    } finally {
      await client.close();
      await mcpServer.close();
    }
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("UI components render Open chat controls, First prompt subtitle, and zero emoji", async () => {
  const repoRoot = path.resolve(import.meta.dirname, "..", "..");
  const touchedSources = [
    "src/server/conversationTitles.ts",
    "src/server/tools.ts",
    "src/ui/hostBridge.ts",
    "src/ui/App.tsx",
    "src/ui/components/OpenChatIcon.tsx",
    "src/ui/components/ProjectOverview.tsx",
    "src/ui/components/ChatDetail.tsx",
    "src/ui/styles.css"
  ];
  for (const rel of touchedSources) {
    const text = fs.readFileSync(path.join(repoRoot, rel), "utf8");
    assert.equal(
      /\p{Extended_Pictographic}/u.test(text),
      false,
      `Expected zero emoji in ${rel}`
    );
  }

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
  const tmpDir = fs.mkdtempSync(path.join(tmpBase, "fr-titles-ssr-"));
  try {
    const outFile = path.join(tmpDir, "ui-bundle.mjs");

    await esbuild.build({
      stdin: {
        contents: [
          'export { AllProjectsView, ProjectDetailView } from "./src/ui/components/ProjectOverview.tsx";',
          'export { ChatDetailView } from "./src/ui/components/ChatDetail.tsx";',
          'export { createHostBridge } from "./src/ui/hostBridge.ts";'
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
      ProjectDetailView: React.ComponentType<Record<string, unknown>>;
      ChatDetailView: React.ComponentType<Record<string, unknown>>;
      createHostBridge: () => {
        connect: (h: Record<string, unknown>) => Promise<{
          canMessage: boolean;
          canOpenFile: boolean;
          canOpenConversation: boolean;
        }>;
        openConversation: (
          id: string
        ) => Promise<{ ok: boolean; reason?: string }>;
        dispose: () => void;
      };
    };

    const noop = () => {};
    const noopAsync = async () => {};
    const sampleChat = {
      conversationId: "conv-ssr-1",
      title: "Playlist Playback Flow",
      titleSource: "sidebar",
      firstPromptPreview: "the flow to start playing is strange...",
      surface: "antigravity",
      projectPath: "/Users/dev/musiclab",
      projectName: "musiclab",
      projectSource: "hook",
      parentConversationId: null,
      subagentRole: null,
      subagentType: null,
      startedAtMs: 1_795_000_000_000,
      endedAtMs: 1_795_000_060_000,
      terminationReason: null,
      models: ["gemini-4-neon"],
      modelBreakdown: [],
      slashCommands: [],
      turnCount: 4,
      stepCount: 8,
      toolCallCount: 6,
      errorCount: 0,
      skillsUsed: [],
      topPluginsSkills: [],
      tokens: {
        inputTokens: 1000,
        cacheReadTokens: 9000,
        outputTokens: 500,
        peakContextTokens: 12_000,
        cacheHitRatio: 0.9,
        hasTokenTelemetry: true,
        estimatedCostUsd: 0.05,
        cacheSavingsUsd: 0.1,
        unpricedModels: []
      },
      time: {
        activeMs: 60_000,
        modelMs: 40_000,
        toolWallMs: 20_000,
        toolSumMs: 20_000,
        parallelismFactor: 1,
        subagentMs: 0,
        userIdleMs: 0,
        wallClockMs: 60_000
      },
      hasLiveHooks: true
    };

    const projHtml = renderToStaticMarkup(
      React.createElement(ui.ProjectDetailView, {
        detail: {
          summary: {
            projectPath: "/Users/dev/musiclab",
            projectName: "musiclab",
            chatCount: 1,
            subagentCount: 0,
            swarmCount: 0,
            firstActivityMs: 1_795_000_000_000,
            lastActivityMs: 1_795_000_060_000,
            models: ["gemini-4-neon"],
            modelBreakdown: [],
            topSkills: [],
            topPluginsSkills: [],
            topTools: [],
            mcpServers: [],
            slashCommands: [],
            tokens: sampleChat.tokens,
            time: sampleChat.time,
            contextHealth: {
              measuredChatCount: 1,
              avgPeakContextTokens: 12_000,
              maxPeakContextTokens: 12_000,
              under200kCount: 1,
              under200kRatio: 1,
              cliff200kChats: 0,
              compaction256kChats: 0,
              compactionEventCount: 0
            },
            errorCount: 0
          },
          chats: [sampleChat],
          skillToolMetrics: [],
          pluginSkillMetrics: [],
          filesTouched: [],
          diagnostics: [],
          timeRange: {
            preset: "all",
            sinceMs: null,
            untilMs: 1_795_000_060_000,
            firstActivityMs: 1_795_000_000_000,
            lastActivityMs: 1_795_000_060_000
          },
          periodComparison: null
        },
        onSelectChat: noop,
        onOpenConversation: noop,
        onOpenSettings: noop
      })
    );

    assert.match(projHtml, /Playlist Playback Flow/);
    assert.match(projHtml, /class="chat-jump-btn"/);
    assert.match(projHtml, /<svg\b[^>]*aria-hidden="true"/);
    assert.equal(/\p{Extended_Pictographic}/u.test(projHtml), false);

    const chatHtml = renderToStaticMarkup(
      React.createElement(ui.ChatDetailView, {
        detail: {
          summary: sampleChat,
          turns: [],
          plannerSteps: [],
          modelSwitches: [],
          toolCalls: [],
          skillToolMetrics: [],
          pluginSkillMetrics: [],
          filesTouched: [],
          diagnostics: [],
          subagents: []
        },
        knownProjects: ["/Users/dev/musiclab"],
        canSendMessage: false,
        onAssignProject: noopAsync,
        onSelectChat: noop,
        onOpenConversation: noop,
        onOpenSettings: noop
      })
    );

    assert.match(chatHtml, /Playlist Playback Flow/);
    assert.match(
      chatHtml,
      /First prompt: the flow to start playing is strange\.\.\./
    );
    assert.match(chatHtml, /class="btn btn-sm chat-open-btn"/);
    assert.match(chatHtml, />Open chat</);
    assert.equal(/\p{Extended_Pictographic}/u.test(chatHtml), false);

    // Verify HostBridge exposes canOpenConversation & forwards to window.sidecar.ui.toggleConversation
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const prevDoc = (globalThis as Record<string, unknown>).document;
    const toggledIds: string[] = [];
    try {
      (globalThis as Record<string, unknown>).document = {
        documentElement: {
          getAttribute: () => "dark",
          setAttribute: () => {}
        }
      };
      (globalThis as Record<string, unknown>).window = {
        location: { search: "" },
        addEventListener: () => {},
        removeEventListener: () => {},
        sidecar: {
          conversationId: "conv-active",
          ui: {
            toggleConversation: (id: string) => {
              toggledIds.push(id);
            }
          }
        }
      };
      const bridge = ui.createHostBridge();
      const caps = await bridge.connect({});
      assert.equal(caps.canOpenConversation, true);
      const okRes = await bridge.openConversation("  conv-target-123  ");
      assert.deepEqual(okRes, { ok: true });
      assert.deepEqual(toggledIds, ["conv-target-123"]);
      const emptyRes = await bridge.openConversation("   ");
      assert.equal(emptyRes.ok, false);
      bridge.dispose();
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        (globalThis as Record<string, unknown>).window = prevWindow;
      }
      if (prevDoc === undefined) {
        delete (globalThis as Record<string, unknown>).document;
      } else {
        (globalThis as Record<string, unknown>).document = prevDoc;
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
