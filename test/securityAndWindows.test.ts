import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import {
  analyzeConversation,
  clearProjectNameCache,
  projectDisplayName
} from "../src/server/analytics.js";
import { createTrackerMcpServer } from "../src/server/tools.js";
import { TrackerDatabase } from "../src/server/db.js";
import { ingestHookEvents } from "../src/server/hookIngestor.js";
import {
  isAbsoluteLocalPath,
  isRemoteFileUri,
  isUncOrDevicePath,
  isUnsafeRemotePath,
  isWindowsPath,
  pathBaseName,
  pathDirName,
  toFileUri,
  unwrapFileUri
} from "../src/shared/paths.js";
import { matchPricingRule } from "../src/shared/pricing.js";
import { sanitizePreviewText } from "../src/shared/redact.js";
import { findProjectRootForPath } from "../src/server/scanner.js";
import {
  clearInstalledPluginsCache,
  computeScopeSkillEfficiency,
  discoverInstalledPlugins,
  resolveToolPluginAndChild
} from "../src/server/skillEfficiency.js";
import { parseTranscriptFile } from "../src/server/transcriptParser.js";
import type { ConversationSummary } from "../src/shared/types.js";
import {
  KPI_HELP_COPY,
  PCT_SCALE_BANDS,
  buildErrorSearchQuery,
  buildErrorTroubleshootingPrompt,
  buildGoogleSearchUrl,
  buildStepErrorPrompt,
  classifyPctStatus,
  describeErrorBadge,
  describePluginWarning,
  explainToolError,
  fmtRelativeAge,
  fmtUsd,
  fmtUsdCompact,
  groupProjectChats,
  summarizeToolError,
  type ErrorBadgeKind
} from "../src/ui/format.js";

test("paths.ts handles Windows drive/UNC paths, percent-encoded file:// URIs with spaces, UTF-8, %3A drive colons, and RFC 8089 toFileUri", () => {
  assert.equal(
    unwrapFileUri("file:///C:/Users/Jane%20Doe/My%20App/src/100%.ts"),
    "C:/Users/Jane Doe/My App/src/100%.ts"
  );
  assert.equal(
    unwrapFileUri("file:///c%3A/Users/Jane%20Doe/caf%C3%A9/100%bad.ts"),
    "c:/Users/Jane Doe/café/100%bad.ts"
  );
  assert.equal(
    isWindowsPath(unwrapFileUri("file:///c%3A/Users/Jane%20Doe/app/a.ts")),
    true
  );
  assert.equal(
    toFileUri(unwrapFileUri("file:///c%3A/Users/Jane%20Doe/caf%C3%A9/a.ts")),
    "file:///c:/Users/Jane%20Doe/caf%C3%A9/a.ts"
  );
  assert.equal(
    unwrapFileUri("file:///Users/jane/My%20App/100%bad.md"),
    "/Users/jane/My App/100%bad.md"
  );
  assert.equal(isWindowsPath("C:\\Users\\Jane\\app"), true);
  assert.equal(isWindowsPath("\\\\server\\share\\repo\\a.ts"), true);
  assert.equal(isAbsoluteLocalPath("D:/work/service/index.ts"), true);
  assert.equal(isAbsoluteLocalPath("relative/file.ts"), false);
  assert.equal(pathBaseName("C:\\Users\\Jane\\My App\\"), "My App");
  assert.equal(pathDirName("C:\\Users\\Jane\\My App\\a.ts"), "C:\\Users\\Jane\\My App");
  assert.equal(
    toFileUri("C:\\Users\\Jane Doe\\My App\\src\\a.ts"),
    "file:///C:/Users/Jane%20Doe/My%20App/src/a.ts"
  );
  assert.equal(
    toFileUri("/Users/jane/My App/src/a.ts"),
    "file:///Users/jane/My%20App/src/a.ts"
  );
});

test("Windows AGY project inference, transcript path extraction, .exe/.cmd plugin CLIs, and KPI help copy work cleanly", async () => {
  const existing = new Set([
    "D:\\work\\service\\package.json",
    "C:\\Users\\Jane Doe\\My App\\.git"
  ]);
  const existsFn = (p: string) =>
    existing.has(p) || existing.has(p.replace(/\//g, "\\"));

  assert.equal(
    findProjectRootForPath("d:\\work\\service\\src\\index.ts", {
      existsFn: (p) => p.toLowerCase().replace(/\//g, "\\") === "d:\\work\\service\\package.json",
      isFileFn: () => false,
      homeDir: "C:\\Users\\Jane Doe"
    }),
    "d:\\work\\service"
  );
  assert.equal(
    findProjectRootForPath("C:\\Users\\Jane Doe\\My App\\src\\a.ts", {
      existsFn,
      isFileFn: () => false,
      homeDir: "C:\\Users\\Jane Doe"
    }),
    "C:\\Users\\Jane Doe\\My App"
  );
  assert.equal(
    findProjectRootForPath("c:\\windows\\system32\\cmd.exe", {
      existsFn: () => true,
      isFileFn: () => true,
      homeDir: "C:\\Users\\Jane Doe"
    }),
    null
  );
  assert.equal(
    findProjectRootForPath("C:\\Users\\Jane Doe\\AppData\\Local\\Temp\\scratch.ts", {
      existsFn: () => true,
      isFileFn: () => true,
      homeDir: "C:\\Users\\Jane Doe"
    }),
    null
  );

  // Verify every top KPI card help tooltip has both meaning and impact text
  for (const key of [
    "projects",
    "chatsSubagents",
    "totalTokens",
    "cacheHitRatio",
    "tokensAndCache",
    "activeAgentTime",
    "userWaitIdle",
    "contextHealth",
    "estCost"
  ] as const) {
    assert.ok(KPI_HELP_COPY[key].meaning.length > 20, `Missing meaning for ${key}`);
    assert.ok(KPI_HELP_COPY[key].impact.length > 20, `Missing impact for ${key}`);
  }
  assert.match(KPI_HELP_COPY.totalTokens.meaning, /non-overlapping/i);
  assert.match(KPI_HELP_COPY.totalTokens.meaning, /cache/i);
  assert.match(KPI_HELP_COPY.totalTokens.meaning, /output/i);
  assert.match(KPI_HELP_COPY.cacheHitRatio.meaning, /output.*excluded/i);
  assert.match(KPI_HELP_COPY.cacheHitRatio.impact, /75[–-]90%/);
  assert.match(KPI_HELP_COPY.cacheHitRatio.impact, /TTL|compaction/i);
  assert.match(KPI_HELP_COPY.contextHealth.meaning, /128k–840k/);
  assert.match(KPI_HELP_COPY.contextHealth.meaning, /% <80%/);
  assert.match(KPI_HELP_COPY.contextHealth.meaning, /live window counter/i);
  assert.match(KPI_HELP_COPY.contextHealth.impact, /compaction/i);
  assert.equal(KPI_HELP_COPY.contextHealth.legend?.title, "Under-80% ceiling color scale");
  assert.match(KPI_HELP_COPY.tokensAndCache.meaning, /live window counter/i);
  assert.match(KPI_HELP_COPY.tokensAndCache.impact, /128k–840k/);

  // Rounding-consistent thresholds for Context Health (% <200k)
  assert.deepEqual(classifyPctStatus("contextHealth", 0.85), {
    pct: 85,
    tone: "success",
    glyph: "●",
    label: "Healthy",
    colorLabel: "Green"
  });
  assert.equal(classifyPctStatus("contextHealth", 0.845).tone, "success"); // rounds to 85%
  assert.equal(classifyPctStatus("contextHealth", 0.844).tone, "warning"); // rounds to 84%
  assert.equal(classifyPctStatus("contextHealth", 0.67).tone, "warning");
  assert.equal(classifyPctStatus("contextHealth", 0.595).tone, "warning"); // rounds to 60%
  assert.equal(classifyPctStatus("contextHealth", 0.594).tone, "danger"); // rounds to 59%

  // Rounding-consistent thresholds for Cache Hit (%)
  assert.deepEqual(classifyPctStatus("cacheHit", 0.91), {
    pct: 91,
    tone: "success",
    glyph: "●",
    label: "Healthy",
    colorLabel: "Green"
  });
  assert.equal(classifyPctStatus("cacheHit", 0.795).tone, "success"); // rounds to 80%
  assert.equal(classifyPctStatus("cacheHit", 0.794).tone, "warning"); // rounds to 79%
  assert.equal(classifyPctStatus("cacheHit", 0.595).tone, "warning"); // rounds to 60%
  assert.equal(classifyPctStatus("cacheHit", 0.594).tone, "danger"); // rounds to 59%

  // Non-finite and out-of-range ratios clamp cleanly to 0..100
  assert.equal(classifyPctStatus("cacheHit", Number.NaN).pct, 0);
  assert.equal(classifyPctStatus("cacheHit", Number.NaN).tone, "danger");
  assert.equal(classifyPctStatus("contextHealth", -0.2).pct, 0);
  assert.equal(classifyPctStatus("contextHealth", 1.4).pct, 100);
  assert.equal(classifyPctStatus("contextHealth", 1.4).tone, "success");

  // Legend metadata wired on Total Tokens, Cache Hit, Tokens & Cache, and Context Health
  assert.equal(PCT_SCALE_BANDS.contextHealth.length, 3);
  assert.equal(PCT_SCALE_BANDS.cacheHit.length, 3);
  assert.equal(KPI_HELP_COPY.totalTokens.legend?.bands, PCT_SCALE_BANDS.cacheHit);
  assert.match(KPI_HELP_COPY.totalTokens.meaning, /cache hit/i);
  assert.equal(KPI_HELP_COPY.cacheHitRatio.legend?.bands, PCT_SCALE_BANDS.cacheHit);
  assert.equal(KPI_HELP_COPY.tokensAndCache.legend?.bands, PCT_SCALE_BANDS.cacheHit);
  assert.equal(KPI_HELP_COPY.contextHealth.legend?.bands, PCT_SCALE_BANDS.contextHealth);

  // Windows plugin CLI (.exe / .cmd) + multi-dir builtin discovery + Windows transcript paths
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-win-test-"));
  try {
    const userPlug = path.join(tmp, "user-plugins", "gcloud-tools");
    const builtinPlug = path.join(tmp, "builtin-plugins", "agy-builtin");
    fs.mkdirSync(path.join(userPlug, "bin"), { recursive: true });
    fs.mkdirSync(path.join(builtinPlug, "skills", "agy-helper"), { recursive: true });
    fs.writeFileSync(
      path.join(userPlug, "plugin.json"),
      JSON.stringify({ name: "gcloud-tools", displayName: "GCloud Tools" })
    );
    fs.writeFileSync(path.join(userPlug, "bin", "gcloud-tools.cmd"), "@echo off\r\n");
    fs.writeFileSync(
      path.join(builtinPlug, "plugin.json"),
      JSON.stringify({ name: "agy-builtin", displayName: "AGY Builtin" })
    );
    fs.writeFileSync(
      path.join(builtinPlug, "skills", "agy-helper", "SKILL.md"),
      "---\nname: agy-helper\n---\nHelper."
    );

    clearInstalledPluginsCache();
    const reg = discoverInstalledPlugins([
      path.join(tmp, "user-plugins"),
      path.join(tmp, "builtin-plugins")
    ]);

    const cmdHit = resolveToolPluginAndChild(
      {
        category: "command",
        toolName: "run_command",
        mcpServer: null,
        skillName: null,
        skillPlugin: null,
        targetPath: null,
        argsPreview: "gcloud-tools.cmd projects list"
      },
      reg
    );
    assert.equal(cmdHit?.parentName, "GCloud Tools");
    assert.equal(cmdHit?.childKind, "CLI");

    const winScriptHit = resolveToolPluginAndChild(
      {
        category: "command",
        toolName: "run_command",
        mcpServer: null,
        skillName: null,
        skillPlugin: null,
        targetPath: null,
        argsPreview:
          'node "C:\\Users\\Jane\\.gemini\\config\\plugins\\gcloud-tools\\scripts\\deploy.mjs"'
      },
      reg
    );
    assert.equal(winScriptHit?.parentName, "GCloud Tools");

    const builtinHit = resolveToolPluginAndChild(
      {
        category: "skill",
        toolName: "read_file",
        mcpServer: null,
        skillName: "agy-helper",
        skillPlugin: "agy-builtin",
        targetPath:
          "C:\\Users\\Jane\\.gemini\\antigravity\\builtin\\plugins\\agy-builtin\\skills\\agy-helper\\SKILL.md",
        argsPreview: ""
      },
      reg
    );
    assert.equal(builtinHit?.parentName, "AGY Builtin");

    const tFile = path.join(tmp, "win-transcript.jsonl");
    fs.writeFileSync(
      tFile,
      [
        JSON.stringify({
          step_index: 0,
          type: "USER_INPUT",
          created_at: "2026-11-23T12:00:00Z",
          content: "<USER_REQUEST>Check Windows file</USER_REQUEST>"
        }),
        JSON.stringify({
          step_index: 1,
          type: "PLANNER_RESPONSE",
          created_at: "2026-11-23T12:00:01Z",
          model: "gemini-2.5-pro",
          input_tokens: 100,
          cache_read_tokens: 0,
          output_tokens: 20,
          tool_calls: [
            {
              id: "w1",
              name: "read_file",
              args: { Path: "file:///C:/Users/Jane%20Doe/My%20App/src/main.ts" }
            }
          ]
        }),
        JSON.stringify({
          step_index: 2,
          type: "GENERIC",
          created_at: "2026-11-23T12:00:02Z",
          content: "console.log('hi');"
        })
      ].join("\n") + "\n"
    );
    const parsed = await parseTranscriptFile(tFile, "win-conv");
    assert.equal(parsed.toolCalls[0].targetPath, "C:/Users/Jane Doe/My App/src/main.ts");
    assert.ok(parsed.candidatePaths.includes("C:/Users/Jane Doe/My App/src/main.ts"));
  } finally {
    clearInstalledPluginsCache();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("sanitizePreviewText, scripts/record-event.mjs, POSIX 0600 permissions, ReDoS guard, and chunked hook ingestion protect local data", () => {
  const dirty =
    "\u001b[31mError\u001b[0m \u001b]52;c;c2VjcmV0\u0007 GITHUB_TOKEN=ghp_1234567890abcdefghijklmnopqrstuv " +
    "Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl " +
    "key=AIzaSyA123456789012345678901234567890 url=https://admin:s3cr3t@example.com/repo.git " +
    "outputTokens=500 model=gemini-4-hydrogen";
  const cleaned = sanitizePreviewText(dirty, 500);

  assert.equal(cleaned.includes("\u001b"), false);
  assert.equal(cleaned.includes("ghp_1234"), false);
  assert.equal(cleaned.includes("eyJhbGci"), false);
  assert.equal(cleaned.includes("AIzaSyA"), false);
  assert.equal(cleaned.includes("s3cr3t"), false);
  assert.ok(cleaned.includes("[REDACTED]"));
  assert.ok(cleaned.includes("outputTokens=500 model=gemini-4-hydrogen"));

  // ReDoS guard: pathological glob pattern must evaluate in < 25ms
  const tStart = performance.now();
  const matched = matchPricingRule("a".repeat(80) + "!", [
    {
      id: "evil",
      pattern: "a*a*a*a*a*a*a*a*a*b",
      label: "Evil",
      inputPer1M: 1,
      cacheReadPer1M: 0.1,
      outputPer1M: 2,
      enabled: true
    }
  ]);
  assert.equal(matched, null);
  assert.ok(performance.now() - tStart < 25, "Expected ReDoS-safe glob evaluation < 25ms");

  // Node hook spooler fail-open, secret redaction, POSIX 0700/0600 permissions, and chunked mid-line ingestion
  const tmpDir = path.join(os.tmpdir(), `fr-sec-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const hookScript = path.resolve(import.meta.dirname, "..", "..", "scripts", "record-event.mjs");
  try {
    // 1. Malformed JSON stdin fails open with {} and exit 0
    const badRes = spawnSync(process.execPath, [hookScript], {
      input: "{not valid json",
      env: { ...process.env, FLIGHT_RECORDER_DATA_DIR: tmpDir },
      encoding: "utf8"
    });
    assert.equal(badRes.status, 0);
    assert.equal(badRes.stdout.trim(), "{}");

    // 2. Secret-bearing hook payloads get redacted and written with private modes
    for (let i = 0; i < 4; i++) {
      const okRes = spawnSync(process.execPath, [hookScript], {
        input: JSON.stringify({
          hookEventName: "PostToolUse",
          conversationId: `conv-sec-${i}`,
          lastUserInput: "Deploy with OPENAI_API_KEY=sk-proj-1234567890abcdefghijklmnop",
          toolCall: {
            id: `tc-${i}`,
            name: "run_command",
            args: {
              CommandLine: "OPENAI_API_KEY=sk-proj-1234567890abcdefghijklmnop npm run deploy"
            }
          }
        }),
        env: { ...process.env, FLIGHT_RECORDER_DATA_DIR: tmpDir },
        encoding: "utf8"
      });
      assert.equal(okRes.status, 0);
      assert.equal(okRes.stdout.trim(), "{}");
    }

    const eventsPath = path.join(tmpDir, "events.jsonl");
    const eventsRaw = fs.readFileSync(eventsPath, "utf8");
    assert.equal(eventsRaw.includes("sk-proj-1234"), false);
    assert.ok(eventsRaw.includes("[REDACTED]"));

    const db = new TrackerDatabase(tmpDir);
    try {
      if (process.platform !== "win32") {
        const dirMode = fs.statSync(tmpDir).mode & 0o777;
        const eventsMode = fs.statSync(eventsPath).mode & 0o777;
        const dbMode = fs.statSync(db.dbPath).mode & 0o777;
        assert.equal(dirMode, 0o700);
        assert.equal(eventsMode, 0o600);
        assert.equal(dbMode, 0o600);
      }

      // 3. Chunked mid-line ingestion (maxChunkBytes = 210 cuts across JSONL lines)
      let totalIngested = 0;
      const touchedAll = new Set<string>();
      for (let pass = 0; pass < 10; pass++) {
        const r = ingestHookEvents(db, eventsPath, { maxChunkBytes: 210 });
        if (r.ingestedCount === 0) break;
        totalIngested += r.ingestedCount;
        for (const id of r.touchedConversationIds) touchedAll.add(id);
      }
      assert.equal(totalIngested, 4);
      assert.equal(touchedAll.size, 4);
    } finally {
      db.close();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("zero-install dist/server/index.js runs outside repo with zero node_modules and passes public manifest/docs contracts", async () => {
  const repoRoot = path.resolve(import.meta.dirname, "..", "..");
  const serverBundlePath = path.join(repoRoot, "dist", "server", "index.js");
  const uiBundlePath = path.join(repoRoot, "dist", "ui", "index.html");

  assert.ok(fs.existsSync(serverBundlePath), "Expected dist/server/index.js");
  assert.ok(fs.existsSync(uiBundlePath), "Expected dist/ui/index.html");

  // 1. Verify dist/server/index.js has zero bare third-party ESM imports (only node:* built-ins)
  const serverCode = fs.readFileSync(serverBundlePath, "utf8");
  assert.equal(
    /^\s*import\s+.*["']@modelcontextprotocol\//m.test(serverCode),
    false,
    "Expected @modelcontextprotocol/sdk to be bundled into dist/server/index.js"
  );

  // 2. Copy dist/ into an isolated temp folder with ZERO node_modules and talk over MCP stdio
  const isolatedRoot = fs.mkdtempSync(path.join(os.tmpdir(), "fr-zero-deps-"));
  const isolatedDistServer = path.join(isolatedRoot, "dist", "server");
  const isolatedDistUi = path.join(isolatedRoot, "dist", "ui");
  const isolatedData = path.join(isolatedRoot, "data");
  fs.mkdirSync(isolatedDistServer, { recursive: true });
  fs.mkdirSync(isolatedDistUi, { recursive: true });
  fs.mkdirSync(isolatedData, { recursive: true });
  fs.copyFileSync(serverBundlePath, path.join(isolatedDistServer, "index.js"));
  fs.copyFileSync(uiBundlePath, path.join(isolatedDistUi, "index.html"));

  const stderrChunks: string[] = [];
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      path.join(isolatedDistServer, "index.js"),
      `--data-dir=${isolatedData}`
    ],
    cwd: isolatedRoot,
    stderr: "pipe"
  });
  transport.stderr?.on("data", (chunk: Buffer | string) => {
    stderrChunks.push(String(chunk));
  });

  const client = new Client({ name: "zero-deps-test", version: "1.0.0" });
  try {
    await client.connect(transport);
    const toolsList = await client.listTools();
    const toolNames = new Set(toolsList.tools.map((t) => t.name));

    for (const expectedTool of [
      "open_flight_recorder",
      "list_projects",
      "get_project_summary",
      "get_chat_analysis",
      "explain_bottlenecks",
      "get_skill_optimization"
    ]) {
      assert.ok(toolNames.has(expectedTool), `Missing MCP tool ${expectedTool}`);
    }

    const optRes = await client.callTool({
      name: "get_skill_optimization",
      arguments: {}
    });
    assert.equal(Boolean(optRes.isError), false);

    const stderrText = stderrChunks.join("");
    assert.equal(
      stderrText.includes("ExperimentalWarning"),
      false,
      `Expected clean stderr without ExperimentalWarning, got: ${stderrText}`
    );

    // 3. Manifest, hooks, skill, and public documentation contracts
    const allowedPluginKeys = new Set([
      "$schema",
      "name",
      "displayName",
      "version",
      "description",
      "logo",
      "suggestedPrompts",
      "skills",
      "author",
      "homepage",
      "repository",
      "license",
      "keywords",
      "extensions",
      "disabled"
    ]);
    const pluginJson = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "plugin.json"), "utf8")
    ) as Record<string, unknown>;
    for (const key of Object.keys(pluginJson)) {
      assert.ok(allowedPluginKeys.has(key), `Unsupported plugin.json key: ${key}`);
    }
    assert.ok(
      typeof pluginJson.description === "string" &&
        pluginJson.description.length >= 40 &&
        pluginJson.description.length <= 160,
      `Expected Marketplace description length <= 160 chars, got ${String(pluginJson.description ?? "").length}`
    );
    assert.equal(
      pluginJson.repository,
      "https://github.com/fmedery/antigravity-plugin-flight-recorder"
    );
    assert.ok(
      typeof pluginJson.logo === "string" &&
        fs.existsSync(path.join(repoRoot, pluginJson.logo))
    );
    assert.ok(
      Array.isArray(pluginJson.suggestedPrompts) &&
        pluginJson.suggestedPrompts.length <= 3
    );

    const hooksJson = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "hooks.json"), "utf8")
    ) as Record<string, Record<string, unknown>>;
    const hookSuite = hooksJson["flight-recorder-telemetry"];
    assert.ok(hookSuite);
    assert.equal("PreToolUse" in hookSuite, false, "Hooks must remain strictly passive");
    assert.equal(
      fs.existsSync(path.join(repoRoot, "hooks", "record_event.py")),
      false,
      "Legacy Python hook must be removed"
    );
    assert.equal(
      fs.existsSync(path.join(repoRoot, "scripts", "record-event.mjs")),
      true
    );

    for (const requiredDoc of ["LICENSE", "SECURITY.md", ".gitattributes", "README.md"]) {
      assert.ok(
        fs.existsSync(path.join(repoRoot, requiredDoc)),
        `Missing required public repo file: ${requiredDoc}`
      );
    }

    const readme = fs.readFileSync(path.join(repoRoot, "README.md"), "utf8");
    assert.match(readme, /fmedery\/antigravity-plugin-flight-recorder/);
    assert.match(readme, /PowerShell/i);
    assert.match(readme, /LOCALAPPDATA/);
    assert.match(readme, /sync-remote\.mjs/);
    assert.match(readme, /--install-automation/);

    // 4. Server version, lockfile parity, exact dist/ markers, & plain .mjs script syntax checks
    const expectedPluginVersion = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "plugin.json"), "utf8")
    ).version;
    const pkgJson = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "package.json"), "utf8")
    );
    const lockJson = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "package-lock.json"), "utf8")
    );
    assert.equal(pkgJson.version, expectedPluginVersion);
    assert.equal(pkgJson.name, pluginJson.name);
    assert.equal(lockJson.version, expectedPluginVersion);
    assert.equal(lockJson.name, pluginJson.name);
    assert.equal(lockJson.packages?.[""]?.version, expectedPluginVersion);
    assert.equal(lockJson.packages?.[""]?.name, pluginJson.name);
    assert.equal(client.getServerVersion()?.version, expectedPluginVersion);
    assert.ok(
      serverCode.includes(`/* flight-recorder v${expectedPluginVersion} */`),
      `Expected dist/server/index.js banner to match v${expectedPluginVersion}`
    );
    const sidecarBundlePath = path.join(repoRoot, "dist", "server", "sidecar.js");
    assert.ok(fs.existsSync(sidecarBundlePath), "Expected dist/server/sidecar.js");
    const sidecarCode = fs.readFileSync(sidecarBundlePath, "utf8");
    assert.ok(
      sidecarCode.includes(`/* flight-recorder v${expectedPluginVersion} */`),
      `Expected dist/server/sidecar.js banner to match v${expectedPluginVersion}`
    );
    assert.equal(
      /^\s*import\s+.*["']@modelcontextprotocol\//m.test(sidecarCode),
      false,
      "Expected dist/server/sidecar.js to have zero @modelcontextprotocol imports"
    );

    const sidecarJson = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "sidecars", "dashboard", "sidecar.json"), "utf8")
    ) as {
      command?: string;
      has_web_ui?: boolean;
      ui_config?: { views?: Array<{ entrypoint?: string; path?: string }> };
    };
    assert.equal(sidecarJson.command, "node");
    assert.equal(sidecarJson.has_web_ui, true);
    assert.ok(
      sidecarJson.ui_config?.views?.some(
        (v) => v.entrypoint === "SIDECAR_UI_ENTRYPOINT_AUX_PANE"
      ),
      "Expected sidecar.json to declare SIDECAR_UI_ENTRYPOINT_AUX_PANE"
    );
    assert.ok(
      sidecarJson.ui_config?.views?.some(
        (v) => v.entrypoint === "SIDECAR_UI_ENTRYPOINT_SIDEBAR"
      ),
      "Expected sidecar.json to declare SIDECAR_UI_ENTRYPOINT_SIDEBAR"
    );

    for (const mjsRel of [
      "scripts/install-plugin.mjs",
      "scripts/build-server.mjs",
      "scripts/version-utils.mjs",
      "scripts/check-version.mjs",
      "scripts/bump-version.mjs",
      "scripts/extract-changelog.mjs",
      "scripts/release.mjs",
      "scripts/record-event.mjs",
      "sidecars/dashboard/run.mjs"
    ]) {
      const chk = spawnSync(process.execPath, ["--check", path.join(repoRoot, mjsRel)], {
        encoding: "utf8"
      });
      assert.equal(
        chk.status,
        0,
        `Expected valid JS syntax in ${mjsRel}, got: ${chk.stderr}`
      );
    }

    // 5. KpiHelpTip explicit CSS anchor + toggletip ARIA/popover check + Overview tab markers in UI bundle
    const uiHtml = fs.readFileSync(uiBundlePath, "utf8");
    assert.match(uiHtml, /positionAnchor/);
    assert.match(uiHtml, /aria-expanded/);
    assert.match(uiHtml, /popoverTargetAction/);
    assert.match(uiHtml, /Impact for you:/);
    assert.equal(uiHtml.includes("aria-describedby"), false);
    assert.match(uiHtml, /Recent Chats/);
    assert.match(uiHtml, /Conversation Timeline/);
    assert.match(uiHtml, /Tokens & Models/);
    assert.match(uiHtml, /Plugins & Tools/);
    assert.match(uiHtml, /wf-turn-row/);
    assert.equal(uiHtml.includes("Top Issues"), false);
    assert.equal(uiHtml.includes("diag-summary-btn"), false);
    assert.equal(uiHtml.includes("diag-expanded-body"), false);
    assert.equal(/Why (?:&|&amp;) Bottlenecks/.test(uiHtml), false);
    assert.match(uiHtml, /Possible remediation:/);
    assert.match(uiHtml, /tablist/);
    assert.match(uiHtml, /diag-guidance/);
    assert.match(uiHtml, /badge-btn/);
    assert.match(uiHtml, /err-sample-list/);
    assert.match(uiHtml, /What to do:/);
    assert.match(uiHtml, /Troubleshoot/);
    assert.match(uiHtml, /\/api\/check-update/);
    assert.match(uiHtml, /\/api\/dismiss-update/);
    assert.match(uiHtml, /\/api\/update-preferences/);
    assert.match(uiHtml, /\/api\/open-remotes-dir/);
    assert.match(uiHtml, /Check for updates automatically/);
    assert.match(uiHtml, /btn-update-available/);
    assert.match(uiHtml, /update-dot/);
    assert.match(uiHtml, /update-mode-pill/);
    assert.match(uiHtml, /Manual only/);
    assert.match(uiHtml, /Auto \(daily\)/);
    assert.match(uiHtml, /app-version/);
    assert.equal(
      uiHtml.includes("@modelcontextprotocol/ext-apps"),
      false,
      "Expected pure UI Sidecar bundle to omit @modelcontextprotocol/ext-apps"
    );
    assert.ok(
      uiHtml.includes(
        `<meta name="flight-recorder-version" content="${String(pluginJson.version)}"`
      ),
      `Expected UI bundle meta tag to match version ${pluginJson.version}`
    );
    assert.doesNotMatch(uiHtml, /Copy Optimization Prompt|Optimize With Agent/);
    assert.match(uiHtml, /time-range-toolbar/);
    assert.match(uiHtml, /aria-pressed/);
    assert.match(uiHtml, /focusgroup/);
    assert.match(uiHtml, /All time/);
    assert.match(uiHtml, /Price sources:/);
    assert.match(uiHtml, /badge-source-builtin/);
    assert.match(uiHtml, /kpi-status-pill/);
    assert.match(uiHtml, /kpi-scale-legend/);
    assert.match(uiHtml, /forced-colors/);
    assert.match(uiHtml, /Under-80% ceiling color scale/);
    assert.match(uiHtml, /Cache hit color scale/);
    assert.match(uiHtml, /High risk/);
    assert.match(uiHtml, /Prompt Cache Hit/);
    assert.match(uiHtml, /Show color scale/);
    assert.match(uiHtml, /stayed under 80% of calibrated ceiling/);
    assert.match(uiHtml, /\.badge\.kpi-status-pill\b/);
    assert.match(uiHtml, /\.badge\.kpi-status-pop-badge\b/);
    const baseBadgeIdx = uiHtml.indexOf(".badge{");
    const statusPillIdx = uiHtml.indexOf(".badge.kpi-status-pill{");
    assert.ok(
      baseBadgeIdx > -1 && statusPillIdx > baseBadgeIdx,
      "Expected .badge.kpi-status-pill rule to appear after .badge in bundled CSS"
    );
  } finally {
    await client.close().catch(() => {});
    fs.rmSync(isolatedRoot, { recursive: true, force: true });
  }
});

test("Windows backslash SKILL.md paths, JSON/custom *_TOKEN redaction, SQLite v6 upgrade, and Windows MCP projectPath lookup work end-to-end", async () => {
  // 1. JSON keys + arbitrary *_TOKEN / *_SECRET_* redaction without touching numeric outputTokens
  const jsonDirty = JSON.stringify({
    apiKey: "custom_secret_abc123",
    password: "hunter2password",
    env: "CLOUDFLARE_TOKEN=cf_tok_987654321 JWT_SECRET_V2=s3cr3t_val",
    outputTokens: 500,
    hasTokenTelemetry: true
  });
  const redactedJson = sanitizePreviewText(jsonDirty, 500);
  assert.equal(redactedJson.includes("custom_secret_abc123"), false);
  assert.equal(redactedJson.includes("hunter2password"), false);
  assert.equal(redactedJson.includes("cf_tok_987654321"), false);
  assert.equal(redactedJson.includes("s3cr3t_val"), false);
  assert.ok(redactedJson.includes('"outputTokens":500'));
  assert.ok(redactedJson.includes('"hasTokenTelemetry":true'));

  // 2. Native Windows backslash SKILL.md path parsed by parseTranscriptFile + duplicate read detection
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-win-skill-"));
  try {
    const tPath = path.join(tmp, "win-skill.jsonl");
    const winSkillPath =
      "C:\\Users\\Jane\\.gemini\\config\\plugins\\superpowers\\skills\\brainstorming\\SKILL.md";
    fs.writeFileSync(
      tPath,
      [
        JSON.stringify({
          step_index: 0,
          type: "USER_INPUT",
          created_at: "2026-11-23T12:00:00Z",
          content: "<USER_REQUEST>Design feature</USER_REQUEST>"
        }),
        JSON.stringify({
          step_index: 1,
          type: "PLANNER_RESPONSE",
          created_at: "2026-11-23T12:00:01Z",
          model: "gemini-2.5-pro",
          input_tokens: 1000,
          cache_read_tokens: 0,
          output_tokens: 100,
          tool_calls: [
            { id: "sk1", name: "read_file", args: { Path: winSkillPath } },
            {
              id: "sk2",
              name: "read_file",
              args: { Path: winSkillPath.replace(/\\/g, "/").toLowerCase() }
            }
          ]
        }),
        JSON.stringify({
          step_index: 2,
          type: "GENERIC",
          created_at: "2026-11-23T12:00:02Z",
          content: "---\nname: brainstorming\n---\n# Brainstorming"
        }),
        JSON.stringify({
          step_index: 3,
          type: "GENERIC",
          created_at: "2026-11-23T12:00:03Z",
          content: "---\nname: brainstorming\n---\n# Brainstorming"
        })
      ].join("\n") + "\n"
    );

    const parsed = await parseTranscriptFile(tPath, "win-skill-conv");
    assert.equal(parsed.toolCalls[0].category, "skill");
    assert.equal(parsed.toolCalls[0].skillName, "brainstorming");
    assert.equal(parsed.toolCalls[0].skillPlugin, "superpowers");

    const eff = computeScopeSkillEfficiency(
      [
        {
          conversationId: "win-skill-conv",
          parentConversationId: null,
          activeMs: 5_000,
          hasTokenTelemetry: true,
          filesTouched: [],
          plannerSteps: parsed.plannerSteps.map((s) => ({
            ...s,
            completedAtMs: s.createdAtMs + 2_000,
            modelDurationMs: 2_000,
            cacheHitRatio: 0,
            isCacheMiss: false,
            cacheMissCause: null,
            attributedSummary: ""
          })),
          toolCalls: parsed.toolCalls.map((tc, idx) => ({
            ...tc,
            id: idx + 1,
            attributedInputTokens: 500,
            compoundedCacheTokens: 500
          }))
        }
      ],
      []
    );
    assert.equal(eff.pluginSkillMetrics[0]?.children[0]?.duplicateReads, 1);

    // 3. SQLite PRAGMA user_version === 9 + Windows case/slash/URI MCP projectPath lookup
    const db = new TrackerDatabase(path.join(tmp, "db"));
    try {
      const ver = db.db.prepare("PRAGMA user_version").get() as {
        user_version: number;
      };
      assert.equal(ver.user_version, 9);

      db.upsertConversation(
        analyzeConversation(
          {
            conversationId: "win-proj-conv",
            transcriptPath: "D:\\brain\\win-proj-conv.jsonl",
            title: "Win App Chat",
            hasTokenTelemetry: true,
            startedAtMs: 1000,
            endedAtMs: 5000,
            models: ["gemini-2.5-pro"],
            slashCommands: [],
            candidatePaths: [],
            turns: [
              {
                turnIndex: 0,
                stepIndex: 0,
                createdAtMs: 1000,
                promptText: "Hi",
                promptPreview: "Hi",
                promptBytes: 2,
                slashCommand: null
              }
            ],
            plannerSteps: [],
            toolCalls: []
          },
          [],
          {
            surface: "antigravity",
            projectPath: "D:\\work\\service",
            projectSource: "hook",
            parentConversationId: null,
            subagentRole: null,
            subagentType: null
          }
        )
      );

      const mcpSrv = createTrackerMcpServer({
        db,
        dataDir: path.join(tmp, "db"),
        uiHtmlPath: path.join(tmp, "missing.html"),
        brainRoots: []
      });
      const mcpCli = new Client({ name: "win-lookup", version: "1.0.0" });
      const [cTrans, sTrans] = InMemoryTransport.createLinkedPair();
      await Promise.all([mcpSrv.connect(sTrans), mcpCli.connect(cTrans)]);
      try {
        const sumRes = await mcpCli.callTool({
          name: "get_project_summary",
          arguments: { projectPath: "file:///d:/work/service" }
        });
        const sumTxt =
          Array.isArray(sumRes.content) && sumRes.content[0]?.type === "text"
            ? (sumRes.content[0].text ?? "")
            : "";
        assert.match(sumTxt, /D:\\work\\service/);

        const chatRes = await mcpCli.callTool({
          name: "get_chat_analysis",
          arguments: { projectPath: "d:/work/service" }
        });
        const chatTxt =
          Array.isArray(chatRes.content) && chatRes.content[0]?.type === "text"
            ? (chatRes.content[0].text ?? "")
            : "";
        assert.match(chatTxt, /Win App Chat/);
      } finally {
        await mcpCli.close();
        await mcpSrv.close();
      }
    } finally {
      db.close();
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("groupProjectChats nests multi-hop subagents safely", () => {
  const makeChat = (
    id: string,
    endedAtMs: number,
    parentConversationId: string | null = null
  ): ConversationSummary => ({
    conversationId: id,
    title: `Chat ${id}`,
    surface: "antigravity",
    projectPath: "/repo/app",
    projectName: "app",
    projectSource: "hook",
    parentConversationId,
    subagentRole: parentConversationId ? "Worker" : null,
    subagentType: parentConversationId ? "self" : null,
    startedAtMs: Math.max(0, endedAtMs - 1000),
    endedAtMs,
    terminationReason: null,
    models: ["gemini-2.5-pro"],
    modelBreakdown: [],
    slashCommands: [],
    turnCount: 1,
    stepCount: 1,
    toolCallCount: 0,
    errorCount: 0,
    skillsUsed: [],
    topPluginsSkills: [],
    tokens: {
      inputTokens: 100,
      cacheReadTokens: 0,
      outputTokens: 20,
      peakContextTokens: 100,
      cacheHitRatio: 0,
      hasTokenTelemetry: true,
      estimatedCostUsd: 0.01,
      cacheSavingsUsd: 0,
      unpricedModels: []
    },
    time: {
      activeMs: 1000,
      modelMs: 800,
      toolWallMs: 200,
      toolSumMs: 200,
      parallelismFactor: 1,
      subagentMs: 0,
      userIdleMs: 0,
      wallClockMs: 1000
    },
    hasLiveHooks: false
  });

  const chats: ConversationSummary[] = [
    makeChat("root-a", 1000, null),
    makeChat("sub-a1", 2000, "root-a"),
    makeChat("sub-a2-grandchild", 5000, "sub-a1"),
    makeChat("root-b", 3000, null),
    makeChat("orphan-sub", 4000, "outside-project-parent"),
    makeChat("cyc-1", 1500, "cyc-2"),
    makeChat("cyc-2", 1200, "cyc-1")
  ];

  const grouped = groupProjectChats(chats);
  assert.deepEqual(
    grouped.map((g) => g.root.conversationId),
    ["root-a", "orphan-sub", "root-b", "cyc-1", "cyc-2"]
  );
  assert.equal(grouped[0].lastActivityMs, 5000);
  assert.deepEqual(
    grouped[0].subagents.map((s) => s.conversationId),
    ["sub-a2-grandchild", "sub-a1"]
  );
  assert.equal(grouped[1].subagents.length, 0);
});

test("describePluginWarning covers all plugin warning types and fallback", () => {
  for (const warn of [
    "Unused load",
    "Duplicate read",
    "High markdown carry",
    "Custom warning"
  ]) {
    const pw = describePluginWarning(warn);
    assert.ok(pw.meaning.length > 20, `Missing plugin warning meaning for ${warn}`);
    assert.ok(
      pw.remediation.length > 20,
      `Missing plugin warning remediation for ${warn}`
    );
    assert.equal(pw.meaning.includes("`"), false);
    assert.equal(pw.remediation.includes("`"), false);
  }
});

test("describeErrorBadge and buildErrorTroubleshootingPrompt cover all kinds, root-cause remediation hints, and prompt formatting", () => {
  const kinds: ErrorBadgeKind[] = [
    "Plugin",
    "Skill",
    "SubSkill",
    "CLI",
    "MCP",
    "Reference",
    "Tool",
    "Subagent"
  ];

  for (const kind of kinds) {
    const g = describeErrorBadge(kind, 2, `item-${kind}`);
    assert.ok(g.summary.length > 10, `Missing summary for ${kind}`);
    assert.ok(g.meaning.length > 20, `Missing meaning for ${kind}`);
    assert.ok(g.remediation.length > 20, `Missing remediation for ${kind}`);
    assert.equal(g.summary.includes("`"), false);
    assert.equal(g.meaning.includes("`"), false);
    assert.equal(g.remediation.includes("`"), false);
  }

  const missingSkillRef = describeErrorBadge("SubSkill", 1, "test-driven-development", [
    {
      message: "ENOENT: no such file or directory, open '.../writing-good-tests.md'",
      toolName: "read_file",
      target: "test-driven-development/writing-good-tests.md",
      count: 1
    }
  ]);
  assert.match(missingSkillRef.meaning, /SKILL\.md or reference files/i);
  assert.match(missingSkillRef.remediation, /missing or renamed file path/i);

  const authMcp = describeErrorBadge("MCP", 1, "gmail_search", [
    {
      message: "HTTP 401 Unauthorized: token expired",
      toolName: "gmail_search",
      target: "gmail/gmail_search",
      count: 1
    }
  ]);
  assert.match(authMcp.remediation, /Plugins Manager|credentials|Authentication/i);

  const missingCmdCli = describeErrorBadge("CLI", 1, "task-start", [
    {
      message: "bash: task-start: command not found",
      toolName: "run_command",
      target: "task-start plan.md",
      count: 1
    }
  ]);
  assert.match(missingCmdCli.remediation, /missing from PATH|CLI binary/i);

  const timeoutTool = describeErrorBadge("Tool", 1, "run_command", [
    {
      message: "Error: connect ECONNREFUSED 127.0.0.1:3000",
      toolName: "run_command",
      target: "curl http://localhost:3000",
      count: 1
    }
  ]);
  assert.match(timeoutTool.remediation, /timed out|refused the connection/i);

  const prompt = buildErrorTroubleshootingPrompt({
    name: "task-start",
    kind: "CLI",
    parentName: "Superpowers",
    errorCount: 2,
    scopeLabel: 'project "musiclab"',
    targetPaths: ["/plugins/superpowers/skills/executing-plans/scripts/task-start"],
    samples: [
      {
        message: "Command exited with code 1. Plan file locked",
        toolName: "run_command",
        target: "bash .../task-start plan.md 1",
        count: 2,
        conversationId: "c1",
        conversationTitle: "Build synth",
        stepIndex: 14
      }
    ]
  });
  assert.match(prompt, /CLI "task-start" under Superpowers/);
  assert.match(prompt, /2 recorded errors/);
  assert.match(prompt, /Command exited with code 1\. Plan file locked/);
  assert.match(prompt, /Build synth/);
  assert.match(prompt, /step 14/);
  assert.match(prompt, /task-start/);

  const planModeBadge = describeErrorBadge("Tool", 1, "write_file", [
    {
      message:
        "Encountered error in step execution: tool call denied by pre-tool hook: Plan mode is on, and write_file changes the workspace.",
      toolName: "write_file",
      target: null,
      count: 1
    }
  ]);
  assert.match(planModeBadge.remediation, /Plan mode is read-only/i);

  const sandboxBadge = describeErrorBadge("Tool", 1, "run_command", [
    {
      message: "Operation not permitted while running in sandbox",
      toolName: "run_command",
      target: null,
      count: 1
    }
  ]);
  assert.match(sandboxBadge.remediation, /sandbox/i);

  const rateLimitBadge = describeErrorBadge("MCP", 1, "api_call", [
    {
      message: "HTTP 429 Too Many Requests: quota exceeded",
      toolName: "api_call",
      target: null,
      count: 1
    }
  ]);
  assert.match(rateLimitBadge.remediation, /rate limiting|quota/i);
});

test("explainToolError, buildErrorSearchQuery, buildGoogleSearchUrl, and buildStepErrorPrompt handle Antigravity and generic tool errors", () => {
  const planErr =
    "Encountered error in step execution: tool call denied by pre-tool hook: Plan mode is on, and write_file changes the workspace. Plan mode is read-only: finish the plan and call e...";
  const planExp = explainToolError(planErr, "write_file");
  assert.ok(planExp);
  assert.equal(planExp.title, "Blocked by Plan Mode");
  assert.equal(planExp.isAntigravityInternal, true);
  assert.equal(planExp.explanation.includes("`"), false);

  const hookExp = explainToolError(
    "tool call denied by pre-tool hook: forbidden command",
    "run_command"
  );
  assert.equal(hookExp?.title, "Blocked by pre-tool hook");
  assert.equal(hookExp?.isAntigravityInternal, true);

  const sandboxExp = explainToolError(
    "Error: EPERM: operation not permitted, open '/etc/hosts'",
    "write_file"
  );
  assert.equal(sandboxExp?.title, "Blocked by sandbox");
  assert.equal(sandboxExp?.isAntigravityInternal, true);

  const editExp = explainToolError(
    "Target string not found in file contents",
    "edit_file"
  );
  assert.equal(editExp?.title, "Edit target mismatch");

  const cliExp = explainToolError("bash: jq: command not found", "run_command");
  assert.equal(cliExp?.title, "Missing command or invalid flag");

  const authExp = explainToolError("HTTP 401 Unauthorized: token expired");
  assert.equal(authExp?.title, "Authentication or permission denied");

  const enoentExp = explainToolError("ENOENT: no such file or directory");
  assert.equal(enoentExp?.title, "File or path not found");

  const timeoutExp = explainToolError("MCP transport closed unexpectedly");
  assert.equal(timeoutExp?.title, "Connection or timeout error");

  const rateExp = explainToolError("429 resource_exhausted: rate limit hit");
  assert.equal(rateExp?.title, "Rate limit or quota reached");

  const exitExp = explainToolError("Command exited with code 2");
  assert.equal(exitExp?.title, "Command exited with non-zero status");

  assert.equal(explainToolError("Completely unrecognized custom failure"), null);

  const cleanedPlanQuery = buildErrorSearchQuery(planErr, {
    toolName: "write_file",
    includeAntigravityContext: true
  });
  assert.ok(cleanedPlanQuery.startsWith("Google Antigravity "));
  assert.equal(/Encountered error in step execution/i.test(cleanedPlanQuery), false);
  assert.equal(cleanedPlanQuery.endsWith("call e"), false);
  assert.equal(cleanedPlanQuery.includes("..."), false);

  const noisyQuery = buildErrorSearchQuery(
    "Error: Encountered error in tool execution: failed reading /Users/alice/repo/file.ts and C:\\Users\\bob\\app.ts id 69e83bf9-8deb-40af-9cb2-1f09a2dae9b4 API_KEY=supersecret12345 sk-ant-abcdefghijklmnop",
    { toolName: "custom_mcp_tool" }
  );
  assert.ok(noisyQuery.startsWith("custom_mcp_tool "));
  assert.equal(noisyQuery.includes("/Users/alice"), false);
  assert.equal(noisyQuery.includes("C:\\Users\\bob"), false);
  assert.equal(noisyQuery.includes("69e83bf9-8deb-40af-9cb2-1f09a2dae9b4"), false);
  assert.equal(noisyQuery.includes("supersecret12345"), false);
  assert.equal(noisyQuery.includes("sk-ant-abcdefghijklmnop"), false);
  assert.equal(noisyQuery.includes("[REDACTED]"), false);

  const fallbackQuery = buildErrorSearchQuery(
    "Error: /Users/alice/only-path.ts 69e83bf9-8deb-40af-9cb2-1f09a2dae9b4",
    { toolName: "read_file" }
  );
  assert.equal(fallbackQuery, "read_file error");

  const searchUrl = buildGoogleSearchUrl(cleanedPlanQuery);
  assert.equal(
    searchUrl,
    `https://www.google.com/search?q=${encodeURIComponent(cleanedPlanQuery)}`
  );

  const stepPrompt = buildStepErrorPrompt({
    stepIndex: 76,
    toolName: "write_file",
    errorText: planErr,
    argsPreview: "Path: implementation_plan.md",
    conversationTitle: "Fix login",
    conversationId: "69e83bf9-8deb-40af-9cb2-1f09a2dae9b4"
  });
  assert.match(stepPrompt, /Step 76 \(write_file\)/);
  assert.match(stepPrompt, /Fix login/);
  assert.match(stepPrompt, /69e83bf9/);
  assert.match(stepPrompt, /Path: implementation_plan\.md/);
  assert.match(stepPrompt, /Plan mode is on/);
});

test("summarizeToolError produces a short headline and detail for common tool failures", () => {
  const exit = summarizeToolError(
    "Command exited with code 1. Command output: FAIL test/a.test.ts 3 tests failed"
  );
  assert.equal(exit.headline, "Command failed (exit code 1)");
  assert.equal(exit.detail, "FAIL test/a.test.ts 3 tests failed");

  const hook = summarizeToolError(
    "Encountered error in step execution: tool call denied by pre-tool hook: Plan mode is on, and write_file changes the workspace. Plan mode is read-only: finish the plan and call e..."
  );
  assert.equal(
    hook.headline,
    "Blocked by hook: Plan mode is on, and write_file changes the workspace."
  );
  assert.match(hook.detail ?? "", /^Plan mode is read-only/);

  const sentence = summarizeToolError("ENOENT: no such file or directory. open '/tmp/x'");
  assert.equal(sentence.headline, "ENOENT: no such file or directory.");
  assert.equal(sentence.detail, "open '/tmp/x'");

  assert.deepEqual(summarizeToolError(""), {
    headline: "Tool returned an error",
    detail: null
  });

  const long = summarizeToolError("x ".repeat(200));
  assert.ok(long.headline.length <= 122);
  assert.ok(long.headline.endsWith("…"));
});

test("fmtUsdCompact omits est. suffix while fmtUsd preserves prose estimate wording", () => {
  assert.equal(fmtUsdCompact(null), "Unpriced");
  assert.equal(fmtUsdCompact(Number.NaN), "Unpriced");
  assert.equal(fmtUsdCompact(0), "$0.00");
  assert.equal(fmtUsdCompact(0.0042), "$0.0042");
  assert.equal(fmtUsdCompact(9.28), "$9.28");
  assert.equal(fmtUsd(9.28), "$9.28 est.");
});

test("fmtRelativeAge formats recent scan timestamps clearly", () => {
  const now = 1_795_000_000_000;
  assert.equal(fmtRelativeAge(null, now), "");
  assert.equal(fmtRelativeAge(0, now), "");
  assert.equal(fmtRelativeAge(now - 3_000, now), "just now");
  assert.equal(fmtRelativeAge(now - 25_000, now), "25s ago");
  assert.equal(fmtRelativeAge(now - 5 * 60_000, now), "5m ago");
  assert.equal(fmtRelativeAge(now - 2 * 3_600_000, now), "2h ago");
  assert.notEqual(fmtRelativeAge(now - 48 * 3_600_000, now), "—");
});

test("top KPI cards render percentage status pills, remove single-chat 256k red overrides, and guard empty/zero-input telemetry", async () => {
  const repoRoot = path.resolve(import.meta.dirname, "..", "..");
  const rootReq = createRequire(path.join(repoRoot, "package.json"));
  let esbuild: {
    build: (opts: Record<string, unknown>) => Promise<unknown>;
  };
  try {
    esbuild = rootReq("esbuild");
  } catch {
    const viteReq = createRequire(rootReq.resolve("vite/package.json"));
    esbuild = viteReq("esbuild");
  }

  const tmpBase = path.join(repoRoot, "dist-test");
  fs.mkdirSync(tmpBase, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(tmpBase, "fr-ui-render-test-"));
  const outFile = path.join(tmpDir, "ui-views.mjs");
  try {
    await esbuild.build({
      stdin: {
        contents: [
          'export { AllProjectsView, ProjectDetailView } from "./src/ui/components/ProjectOverview.tsx";',
          'export { ChatDetailView } from "./src/ui/components/ChatDetail.tsx";'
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
    };

    const noop = () => {};
    const noopAsync = async () => {};
    const baseTime = {
      activeMs: 60_000,
      modelMs: 40_000,
      toolWallMs: 20_000,
      toolSumMs: 20_000,
      userIdleMs: 5_000,
      subagentMs: 0
    };
    const makeTokens = (overrides: Record<string, unknown> = {}) => ({
      inputTokens: 10_000,
      cacheReadTokens: 90_000,
      outputTokens: 5_000,
      peakContextTokens: 120_000,
      cacheHitRatio: 0.9,
      hasTokenTelemetry: true,
      estimatedCostUsd: 0.25,
      cacheSavingsUsd: 0.4,
      unpricedModels: [],
      ...overrides
    });
    const makeDashboard = (totalsOverrides: Record<string, unknown>) => ({
      generatedAtMs: 1_795_000_000_000,
      totals: {
        projectCount: 1,
        chatCount: 10,
        subagentCount: 0,
        swarmCount: 0,
        tokens: makeTokens(),
        time: baseTime,
        contextHealth: {
          measuredChatCount: 10,
          avgPeakContextTokens: 140_000,
          maxPeakContextTokens: 270_000,
          avgPeakFillRatio: 0.55,
          under80PctCount: 9,
          under80PctRatio: 0.9,
          warning80PctChats: 2,
          critical95PctChats: 1,
          compactionEventCount: 3
        },
        ...totalsOverrides
      },
      projects: [],
      recentChats: [],
      globalSkills: [],
      globalPluginsSkills: [],
      globalTools: [],
      globalModelBreakdown: [],
      pricingRules: []
    });

    // 1. Review Focus #4: 90% <80% with warning/critical/compactions must render Green (badge-success),
    //    NOT Red, while keeping "2 ≥80% · 1 ≥95% · 3 compactions" visible.
    const highHealthHtml = renderToStaticMarkup(
      React.createElement(ui.AllProjectsView, {
        dashboard: makeDashboard({}),
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.match(
      highHealthHtml,
      /badge badge-success kpi-status-pill"[^>]*aria-label="90% &lt;80% — Healthy \(Green\)/
    );
    assert.doesNotMatch(
      highHealthHtml,
      /badge-danger kpi-status-pill"[^>]*90% &lt;80%/
    );
    assert.match(highHealthHtml, /2 ≥80% · 1 ≥95% · 3 compactions/);
    assert.match(
      highHealthHtml,
      /badge badge-success kpi-status-pill"[^>]*aria-label="90% cache hit — Healthy \(Green\)/
    );

    // 2. Review Focus #3: AllProjectsView with 0 sessions renders "No sessions in range" and no pill.
    const emptyDashHtml = renderToStaticMarkup(
      React.createElement(ui.AllProjectsView, {
        dashboard: makeDashboard({
          projectCount: 0,
          chatCount: 0,
          subagentCount: 0,
          tokens: makeTokens({
            inputTokens: 0,
            cacheReadTokens: 0,
            outputTokens: 0,
            cacheHitRatio: 0,
            hasTokenTelemetry: false
          }),
          contextHealth: {
            measuredChatCount: 0,
            avgPeakContextTokens: 0,
            maxPeakContextTokens: 0,
            avgPeakFillRatio: 0,
            under80PctCount: 0,
            under80PctRatio: 0,
            warning80PctChats: 0,
            critical95PctChats: 0,
            compactionEventCount: 0
          }
        }),
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.equal(emptyDashHtml.includes("kpi-status-pill"), false);
    assert.equal(emptyDashHtml.includes("0% cache hit"), false);
    assert.match(emptyDashHtml, /No sessions in range/);

    // 3. Zero-input telemetry session in AllProjectsView renders "No input tokens" (not "No token telemetry").
    const zeroInputDashHtml = renderToStaticMarkup(
      React.createElement(ui.AllProjectsView, {
        dashboard: makeDashboard({
          tokens: makeTokens({
            inputTokens: 0,
            cacheReadTokens: 0,
            outputTokens: 120,
            cacheHitRatio: 0,
            hasTokenTelemetry: true
          }),
          contextHealth: {
            measuredChatCount: 0,
            avgPeakContextTokens: 0,
            maxPeakContextTokens: 0,
            avgPeakFillRatio: 0,
            under80PctCount: 0,
            under80PctRatio: 0,
            warning80PctChats: 0,
            critical95PctChats: 0,
            compactionEventCount: 0
          }
        }),
        onSelectProject: noop,
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.equal(zeroInputDashHtml.includes("kpi-status-pill"), false);
    assert.match(zeroInputDashHtml, /No input tokens/);
    assert.equal(zeroInputDashHtml.includes("No token telemetry"), false);

    // 4. ProjectDetailView with 0 chats renders "—" (not "N/A (legacy)") and "No sessions in range".
    const makeProjectDetail = (
      tokenOverrides: Record<string, unknown>,
      chats: unknown[]
    ) => ({
      summary: {
        projectPath: "/tmp/demo",
        projectName: "demo",
        chatCount: chats.length,
        subagentCount: 0,
        swarmCount: 0,
        errorCount: 0,
        firstActivityMs: 0,
        lastActivityMs: 0,
        tokens: makeTokens(tokenOverrides),
        time: baseTime,
        contextHealth: {
          measuredChatCount: 0,
          avgPeakContextTokens: 0,
          maxPeakContextTokens: 0,
          avgPeakFillRatio: 0,
          under80PctCount: 0,
          under80PctRatio: 0,
          warning80PctChats: 0,
          critical95PctChats: 0,
          compactionEventCount: 0
        },
        models: [],
        modelBreakdown: [],
        topPluginsSkills: [],
        topSkills: [],
        topTools: []
      },
      chats,
      skillToolMetrics: [],
      pluginSkillMetrics: [],
      filesTouched: [],
      diagnostics: [],
      periodComparison: null
    });

    const emptyProjHtml = renderToStaticMarkup(
      React.createElement(ui.ProjectDetailView, {
        detail: makeProjectDetail(
          {
            inputTokens: 0,
            cacheReadTokens: 0,
            outputTokens: 0,
            cacheHitRatio: 0,
            hasTokenTelemetry: false
          },
          []
        ),
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.equal(emptyProjHtml.includes("kpi-status-pill"), false);
    assert.equal(emptyProjHtml.includes("N/A (legacy)"), false);
    assert.match(emptyProjHtml, /No sessions in range/);

    // 5. ProjectDetailView with hasTokenTelemetry=true and 0 input+cache tokens renders "No input tokens".
    const makeChatSummary = (
      id: string,
      title: string,
      tokenOverrides: Record<string, unknown>
    ) => ({
      conversationId: id,
      title,
      surface: "antigravity",
      projectPath: "/tmp/demo",
      projectName: "demo",
      projectSource: "hook",
      parentConversationId: null,
      subagentRole: null,
      subagentType: null,
      startedAtMs: 1_795_000_000_000,
      endedAtMs: 1_795_000_010_000,
      terminationReason: null,
      models: [],
      modelBreakdown: [],
      slashCommands: [],
      turnCount: 1,
      stepCount: 1,
      toolCallCount: 0,
      errorCount: 0,
      skillsUsed: [],
      topPluginsSkills: [],
      tokens: makeTokens(tokenOverrides),
      time: baseTime,
      hasLiveHooks: false
    });

    const zeroInputProjHtml = renderToStaticMarkup(
      React.createElement(ui.ProjectDetailView, {
        detail: makeProjectDetail(
          {
            inputTokens: 0,
            cacheReadTokens: 0,
            outputTokens: 120,
            cacheHitRatio: 0,
            hasTokenTelemetry: true
          },
          [
            makeChatSummary("c-zero", "Zero input chat", {
              inputTokens: 0,
              cacheReadTokens: 0,
              outputTokens: 120,
              cacheHitRatio: 0,
              hasTokenTelemetry: true
            })
          ]
        ),
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.equal(zeroInputProjHtml.includes("kpi-status-pill"), false);
    assert.match(zeroInputProjHtml, /No input tokens/);
    assert.equal(
      zeroInputProjHtml.includes("Legacy transcripts without token counters"),
      false
    );

    // 6. ChatDetailView renders Watch (Yellow) pill for 75% cache hit and "No input tokens" for 0 input+cache.
    const makeChatDetail = (tokenOverrides: Record<string, unknown>) => ({
      summary: makeChatSummary("c-chat", "Demo chat", tokenOverrides),
      subagents: [],
      turns: [],
      plannerSteps: [],
      toolCalls: [],
      skillToolMetrics: [],
      pluginSkillMetrics: [],
      filesTouched: [],
      diagnostics: [],
      modelSwitches: []
    });

    const watchChatHtml = renderToStaticMarkup(
      React.createElement(ui.ChatDetailView, {
        detail: makeChatDetail({
          inputTokens: 500,
          cacheReadTokens: 1_500,
          outputTokens: 200,
          cacheHitRatio: 0.75,
          hasTokenTelemetry: true
        }),
        knownProjects: [],
        canSendMessage: false,
        onAssignProject: noopAsync,
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.match(
      watchChatHtml,
      /badge badge-warning kpi-status-pill"[^>]*aria-label="75% cache — Watch \(Yellow\)/
    );

    const zeroInputChatHtml = renderToStaticMarkup(
      React.createElement(ui.ChatDetailView, {
        detail: makeChatDetail({
          inputTokens: 0,
          cacheReadTokens: 0,
          outputTokens: 200,
          cacheHitRatio: 0,
          hasTokenTelemetry: true
        }),
        knownProjects: [],
        canSendMessage: false,
        onAssignProject: noopAsync,
        onSelectChat: noop,
        onOpenSettings: noop
      })
    );
    assert.equal(zeroInputChatHtml.includes("kpi-status-pill"), false);
    assert.match(zeroInputChatHtml, /No input tokens/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("UNC, device, and remote file:// paths are blocked across paths.ts, scanner, transcriptParser, analytics, skillEfficiency, and hostBridge", async () => {
  const uncAndRemotePaths = [
    "\\\\attacker\\share\\repo\\a.ts",
    "//attacker/share/repo/a.ts",
    "\\\\?\\UNC\\attacker\\share\\a.ts",
    "\\\\.\\pipe\\evil",
    "file://attacker/share/repo/a.ts",
    "file:////attacker/share/repo/a.ts",
    "file://localhost//attacker/share/repo/a.ts",
    "file:///%2fattacker/share/a.ts",
    "file://localhost/%5C%5Cattacker/share/a.ts"
  ];

  // 1. paths.ts helpers reject all UNC/device/remote file:// inputs while preserving local URIs & paths
  assert.equal(isUncOrDevicePath("\\\\attacker\\share\\repo\\a.ts"), true);
  assert.equal(isUncOrDevicePath("//attacker/share/repo/a.ts"), true);
  assert.equal(isUncOrDevicePath("\\\\?\\UNC\\attacker\\share\\a.ts"), true);
  assert.equal(isUncOrDevicePath("\\\\.\\pipe\\evil"), true);
  assert.equal(isUncOrDevicePath("/Users/jane/a.ts"), false);
  assert.equal(isUncOrDevicePath("C:\\Users\\Jane\\a.ts"), false);

  assert.equal(isRemoteFileUri("file:///Users/jane/a.ts"), false);
  assert.equal(isRemoteFileUri("file:///C:/Users/Jane/a.ts"), false);
  assert.equal(isRemoteFileUri("file://localhost/Users/jane/a.ts"), false);
  assert.equal(isRemoteFileUri("file://C:/Users/Jane/a.ts"), false);
  assert.equal(isRemoteFileUri("file://c%3A/Users/Jane/a.ts"), false);
  assert.equal(isRemoteFileUri("file://attacker/share/a.ts"), true);
  assert.equal(isRemoteFileUri("file:////attacker/share/a.ts"), true);
  assert.equal(isRemoteFileUri("file://localhost//attacker/share/a.ts"), true);
  assert.equal(isRemoteFileUri("file:///%2fattacker/share/a.ts"), true);

  for (const p of uncAndRemotePaths) {
    assert.equal(isUnsafeRemotePath(p), true, `Expected unsafe remote path: ${p}`);
    assert.equal(isAbsoluteLocalPath(p), false, `Expected non-local path: ${p}`);
    assert.equal(toFileUri(p), "", `Expected empty toFileUri for: ${p}`);
    if (/^file:\/\//i.test(p)) {
      assert.equal(unwrapFileUri(p), "", `Expected empty unwrapFileUri for: ${p}`);
    }
  }
  assert.equal(isUnsafeRemotePath("file:///Users/jane/a.ts"), false);
  assert.equal(isUnsafeRemotePath("file://localhost/C:/Users/Jane/a.ts"), false);
  assert.equal(isUnsafeRemotePath("C:\\Users\\Jane\\a.ts"), false);

  // 2. findProjectRootForPath never invokes existsFn or isFileFn on UNC/device/remote URIs
  let fsCallCount = 0;
  const spyExists = () => {
    fsCallCount += 1;
    return true;
  };
  const spyIsFile = () => {
    fsCallCount += 1;
    return true;
  };
  for (const p of uncAndRemotePaths) {
    assert.equal(
      findProjectRootForPath(p, {
        existsFn: spyExists,
        isFileFn: spyIsFile,
        homeDir: "C:\\Users\\Jane"
      }),
      null,
      `Expected null project root for: ${p}`
    );
  }
  assert.equal(fsCallCount, 0, "Expected zero fs probes on UNC/remote candidate paths");

  // 3. parseTranscriptFile + analyzeConversation exclude UNC/remote file:// tool args
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-unc-test-"));
  try {
    const tPath = path.join(tmp, "unc-transcript.jsonl");
    const localFile = "file:///C:/Users/Jane%20Doe/My%20App/src/index.ts";
    fs.writeFileSync(
      tPath,
      [
        JSON.stringify({
          step_index: 0,
          type: "USER_INPUT",
          created_at: "2026-11-23T12:00:00Z",
          content: "<USER_REQUEST>Inspect paths</USER_REQUEST>"
        }),
        JSON.stringify({
          step_index: 1,
          type: "PLANNER_RESPONSE",
          created_at: "2026-11-23T12:00:01Z",
          model: "gemini-2.5-pro",
          input_tokens: 100,
          cache_read_tokens: 0,
          output_tokens: 20,
          tool_calls: [
            { id: "u1", name: "read_file", args: { Path: "\\\\attacker\\share\\secret.txt" } },
            { id: "u2", name: "read_file", args: { Path: "//attacker/share/secret.txt" } },
            { id: "u3", name: "read_file", args: { uri: "file://attacker/share/secret.txt" } },
            { id: "u4", name: "read_file", args: { uri: "file:////attacker/share/secret.txt" } },
            { id: "u5", name: "read_file", args: { uri: "file://localhost//attacker/share/secret.txt" } },
            { id: "l1", name: "read_file", args: { Path: localFile } }
          ]
        })
      ].join("\n") + "\n"
    );

    const parsed = await parseTranscriptFile(tPath, "unc-conv");
    assert.deepEqual(parsed.candidatePaths, ["C:/Users/Jane Doe/My App/src/index.ts"]);
    assert.equal(parsed.toolCalls.slice(0, 5).every((tc) => tc.targetPath === null), true);
    assert.equal(parsed.toolCalls[5]?.targetPath, "C:/Users/Jane Doe/My App/src/index.ts");

    const analyzed = analyzeConversation(parsed, [], {
      surface: "antigravity",
      projectPath: "C:/Users/Jane Doe/My App",
      projectSource: "hook",
      parentConversationId: null,
      subagentRole: null,
      subagentType: null
    });
    assert.deepEqual(
      analyzed.filesTouched.map((f) => f.path),
      ["C:/Users/Jane Doe/My App/src/index.ts"]
    );

    // 4. projectDisplayName & discoverInstalledPlugins ignore UNC/remote project paths
    clearProjectNameCache();
    assert.equal(projectDisplayName("\\\\attacker\\share\\my-repo"), "my-repo");
    assert.equal(projectDisplayName("//attacker/share/my-repo"), "my-repo");
    assert.equal(projectDisplayName("file://attacker/share/my-repo"), "my-repo");

    clearInstalledPluginsCache();
    const remoteReg = discoverInstalledPlugins(
      [
        "\\\\attacker\\share\\plugins",
        "//attacker/share/plugins",
        "file://attacker/share/plugins"
      ],
      { projectPath: "\\\\attacker\\share\\my-repo" }
    );
    assert.equal(remoteReg.byId.size, 0);

    // 5. hostBridge.openFileInAuxPane rejects UNC, remote file://, relative, and control-char paths
    const repoRoot = path.resolve(import.meta.dirname, "..", "..");
    const rootReq = createRequire(path.join(repoRoot, "package.json"));
    let esbuild: {
      build: (opts: Record<string, unknown>) => Promise<unknown>;
    };
    try {
      esbuild = rootReq("esbuild");
    } catch {
      const viteReq = createRequire(rootReq.resolve("vite/package.json"));
      esbuild = viteReq("esbuild");
    }
    const bridgeOut = path.join(tmp, "hostBridge.mjs");
    await esbuild.build({
      entryPoints: [path.join(repoRoot, "src", "ui", "hostBridge.ts")],
      outfile: bridgeOut,
      bundle: true,
      platform: "node",
      format: "esm"
    });
    const { createHostBridge } = (await import(pathToFileURL(bridgeOut).href)) as {
      createHostBridge: () => {
        openFileInAuxPane: (p: string) => Promise<{ ok: boolean; reason?: string }>;
      };
    };

    const openedCalls: Array<Record<string, unknown>> = [];
    const prevWindow = (globalThis as Record<string, unknown>).window;
    (globalThis as Record<string, unknown>).window = {
      sidecar: {
        ui: {
          toggleAuxPane: (req: Record<string, unknown>) => {
            openedCalls.push(req);
          }
        }
      }
    };
    try {
      const bridge = createHostBridge();
      for (const bad of [
        ...uncAndRemotePaths,
        "",
        "relative/file.ts",
        "/Users/jane/a.ts\u0000",
        "file:///tmp/bad%1bpath"
      ]) {
        const res = await bridge.openFileInAuxPane(bad);
        assert.equal(res.ok, false, `Expected hostBridge to reject: ${bad}`);
      }
      assert.equal(openedCalls.length, 0);

      const okPosix = await bridge.openFileInAuxPane("/Users/jane/My App/a.ts");
      assert.equal(okPosix.ok, true);
      const okWin = await bridge.openFileInAuxPane("C:\\Users\\Jane\\a.ts");
      assert.equal(okWin.ok, true);
      assert.deepEqual(openedCalls, [
        { tabType: "fileView", uri: "file:///Users/jane/My%20App/a.ts" },
        { tabType: "fileView", uri: "file:///C:/Users/Jane/a.ts" }
      ]);
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        (globalThis as Record<string, unknown>).window = prevWindow;
      }
    }
  } finally {
    clearProjectNameCache();
    clearInstalledPluginsCache();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
