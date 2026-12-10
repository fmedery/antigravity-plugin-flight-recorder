import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  CANONICAL_DATA_DIR_NAME,
  discoverLegacyDataDirs,
  getOsUserDataDir,
  migrateLegacyDataDirIfNeeded,
  resolveAndPrepareDataDir,
  resolveDataDir,
  resolveDataDirWithMeta
} from "../src/server/dataDir.js";
import { TrackerDatabase } from "../src/server/db.js";
import { ingestHookEvents } from "../src/server/hookIngestor.js";

test("getOsUserDataDir resolves macOS, Linux (XDG + relative fallback), and Windows (LOCALAPPDATA + fallback) paths using plugin name", () => {
  assert.equal(CANONICAL_DATA_DIR_NAME, "flight-recorder");

  assert.equal(
    getOsUserDataDir({
      platform: "darwin",
      homeDir: "/Users/alice",
      env: {}
    }),
    "/Users/alice/Library/Application Support/flight-recorder"
  );

  assert.equal(
    getOsUserDataDir({
      platform: "linux",
      homeDir: "/home/alice",
      env: {}
    }),
    "/home/alice/.local/share/flight-recorder"
  );

  assert.equal(
    getOsUserDataDir({
      platform: "linux",
      homeDir: "/home/alice",
      env: { XDG_DATA_HOME: "/custom/data" }
    }),
    "/custom/data/flight-recorder"
  );

  assert.equal(
    getOsUserDataDir({
      platform: "linux",
      homeDir: "/home/alice",
      env: { XDG_DATA_HOME: "relative/path" }
    }),
    "/home/alice/.local/share/flight-recorder"
  );

  assert.equal(
    getOsUserDataDir({
      platform: "linux",
      homeDir: "/home/alice",
      env: { XDG_DATA_HOME: "${XDG_DATA_HOME}" }
    }),
    "/home/alice/.local/share/flight-recorder"
  );

  assert.equal(
    getOsUserDataDir({
      platform: "win32",
      homeDir: "C:\\Users\\Alice",
      env: { LOCALAPPDATA: "C:\\Users\\Alice\\AppData\\Local" }
    }),
    "C:\\Users\\Alice\\AppData\\Local\\flight-recorder"
  );

  assert.equal(
    getOsUserDataDir({
      platform: "win32",
      homeDir: "C:\\Users\\Alice",
      env: { LOCALAPPDATA: "   " }
    }),
    "C:\\Users\\Alice\\AppData\\Local\\flight-recorder"
  );

  assert.equal(
    getOsUserDataDir({
      platform: "win32",
      homeDir: "C:\\Users\\Alice",
      env: { LOCALAPPDATA: "${LOCALAPPDATA}" }
    }),
    "C:\\Users\\Alice\\AppData\\Local\\flight-recorder"
  );
});

test("resolveDataDirWithMeta enforces CLI > FLIGHT_RECORDER_DATA_DIR > OS default and ignores PLUGIN_DATA, ANTIGRAVITY_EXECUTABLE_DATA_DIR, and unexpanded templates", () => {
  assert.deepEqual(
    resolveDataDirWithMeta({
      argv: ["--data-dir=/tmp/cli"],
      env: {
        FLIGHT_RECORDER_DATA_DIR: "/tmp/env",
        PLUGIN_DATA: "/tmp/plugin-data",
        ANTIGRAVITY_EXECUTABLE_DATA_DIR: "/tmp/sidecar-data"
      },
      platform: "darwin",
      homeDir: "/Users/alice"
    }),
    { dataDir: "/tmp/cli", source: "cli" }
  );

  assert.deepEqual(
    resolveDataDirWithMeta({
      argv: ["--data-dir=${PLUGIN_DATA}"],
      env: {
        FLIGHT_RECORDER_DATA_DIR: "/tmp/env-override",
        PLUGIN_DATA: "/tmp/plugin-data"
      },
      platform: "darwin",
      homeDir: "/Users/alice"
    }),
    { dataDir: "/tmp/env-override", source: "env" }
  );

  assert.deepEqual(
    resolveDataDirWithMeta({
      argv: ["--data-dir=${PLUGIN_DATA}"],
      env: {
        FLIGHT_RECORDER_DATA_DIR: "${FLIGHT_RECORDER_DATA_DIR}",
        PLUGIN_DATA: "/Users/alice/.gemini/antigravity/plugin_data/flight-recorder",
        ANTIGRAVITY_EXECUTABLE_DATA_DIR:
          "/Users/alice/.gemini/antigravity/sidecar_data/flight-recorder/dashboard/data"
      },
      platform: "darwin",
      homeDir: "/Users/alice",
      pluginRoot: "/any/custom-clone-folder",
      preferSharedPluginData: true
    }),
    {
      dataDir: "/Users/alice/Library/Application Support/flight-recorder",
      source: "os_default"
    }
  );

  assert.equal(
    resolveDataDir({
      argv: ["--data-dir", "/tmp/space-cli"],
      env: { FLIGHT_RECORDER_DATA_DIR: "/tmp/env" },
      platform: "linux",
      homeDir: "/home/alice"
    }),
    "/tmp/space-cli"
  );

  assert.equal(
    resolveDataDir({
      argv: [],
      env: { PLUGIN_DATA: "/tmp/ignored" },
      platform: "linux",
      homeDir: "/home/alice",
      pluginRoot: "/opt/arbitrary-clone-name",
      preferSharedPluginData: false
    }),
    "/home/alice/.local/share/flight-recorder"
  );
});

test("discoverLegacyDataDirs collects deduplicated legacy plugin_data, sidecar_data, and fallback dirs while excluding targetDir", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-legacy-disc-"));
  try {
    const homeDir = path.join(tmp, "home");
    const targetDir = path.join(homeDir, "Library", "Application Support", "flight-recorder");
    const sidecarExec = path.join(
      tmp,
      "custom-app-data",
      "sidecar_data",
      "flight-recorder",
      "dashboard",
      "data"
    );
    const dirs = discoverLegacyDataDirs({
      env: {
        PLUGIN_DATA: "${PLUGIN_DATA}",
        ANTIGRAVITY_EXECUTABLE_DATA_DIR: sidecarExec
      },
      pluginRoot: path.join(tmp, "plugins", "my-custom-clone"),
      homeDir,
      extraDirs: [path.join(tmp, "extra-legacy"), targetDir],
      excludeDir: targetDir
    });

    assert.equal(dirs.includes(targetDir), false);
    assert.ok(dirs.includes(sidecarExec));
    assert.ok(
      dirs.includes(path.join(tmp, "custom-app-data", "plugin_data", "flight-recorder"))
    );
    assert.ok(
      dirs.includes(path.join(homeDir, ".gemini", "antigravity", "plugin_data", "flight-recorder"))
    );
    assert.ok(
      dirs.includes(
        path.join(homeDir, ".gemini", "antigravity", "plugin_data", "my-custom-clone")
      )
    );
    assert.ok(dirs.includes(path.join(homeDir, ".gemini", "flight-recorder-data")));
    assert.ok(dirs.includes(path.join(tmp, "extra-legacy")));
    assert.equal(new Set(dirs).size, dirs.length);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("migrateLegacyDataDirIfNeeded migrates newest WAL-mode SQLite DB + events.jsonl without mutating legacy files", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-mig-wal-"));
  try {
    const homeDir = path.join(tmp, "home");
    const olderDir = path.join(homeDir, ".gemini", "flight-recorder-data");
    const newerDir = path.join(
      homeDir,
      ".gemini",
      "antigravity",
      "plugin_data",
      "flight-recorder"
    );
    const targetDataDir = path.join(tmp, "target", "flight-recorder");

    const oldDb = new TrackerDatabase(olderDir);
    oldDb.setProjectOverride("conv-old", "/old/proj");
    oldDb.close();
    const pastSec = (Date.now() - 120_000) / 1000;
    fs.utimesSync(path.join(olderDir, "tracker.sqlite"), pastSec, pastSec);

    const newerDb = new TrackerDatabase(newerDir);
    const holder = new TrackerDatabase(newerDir);
    try {
      // Hold an active WAL read snapshot so writes stay in tracker.sqlite-wal across newerDb.close()
      holder.db.exec("BEGIN; SELECT count(*) FROM app_meta;");
      newerDb.db.exec("PRAGMA wal_autocheckpoint = 0;");
      const rules = newerDb.getPricingRules();
      newerDb.savePricingRules([
        ...rules,
        {
          id: "custom-wal-rule",
          pattern: "custom-wal-*",
          label: "Custom WAL Model",
          inputPer1M: 1.25,
          cacheReadPer1M: 0.12,
          outputPer1M: 5.5,
          enabled: true
        }
      ]);
      newerDb.setProjectOverride("conv-wal", "/new/wal-proj");
      newerDb.close();

      const walStat = fs.statSync(path.join(newerDir, "tracker.sqlite-wal"));
      assert.ok(walStat.size > 0, "Expected non-empty tracker.sqlite-wal before migration");

      const legacyEventsPath = path.join(newerDir, "events.jsonl");
      fs.writeFileSync(
        legacyEventsPath,
        [
          JSON.stringify({
            tsMs: 1000,
            hookEventName: "SessionStart",
            conversationId: "conv-wal"
          }),
          JSON.stringify({
            tsMs: 2000,
            hookEventName: "Stop",
            conversationId: "conv-wal"
          })
        ].join("\n") + "\n",
        "utf8"
      );

      const res = migrateLegacyDataDirIfNeeded(targetDataDir, {
        homeDir,
        pluginRoot: path.join(tmp, "plugins", "flight-recorder")
      });
      assert.equal(res.migrated, true);
      assert.equal(res.reason, "migrated");
      assert.equal(res.copiedDb, true);
      assert.equal(res.copiedEvents, true);
      assert.equal(res.sourceDir, newerDir);
    } finally {
      try {
        holder.db.exec("ROLLBACK;");
      } catch {
        // Ignore rollback failures
      }
      holder.close();
    }

    const migratedDb = new TrackerDatabase(targetDataDir);
    try {
      assert.equal(migratedDb.getProjectOverride("conv-wal")?.projectPath, "/new/wal-proj");
      assert.equal(migratedDb.getProjectOverride("conv-old"), null);
      assert.ok(
        migratedDb.getPricingRules().some((r) => r.id === "custom-wal-rule"),
        "Expected uncheckpointed WAL pricing rule in migrated DB"
      );
    } finally {
      migratedDb.close();
    }

    assert.ok(fs.existsSync(path.join(newerDir, "tracker.sqlite")));
    assert.ok(fs.existsSync(path.join(newerDir, "events.jsonl")));
    assert.ok(fs.existsSync(path.join(targetDataDir, "events.jsonl")));

    if (process.platform !== "win32") {
      assert.equal(fs.statSync(targetDataDir).mode & 0o777, 0o700);
      assert.equal(fs.statSync(path.join(targetDataDir, "tracker.sqlite")).mode & 0o777, 0o600);
      assert.equal(fs.statSync(path.join(targetDataDir, "events.jsonl")).mode & 0o777, 0o600);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("migrateLegacyDataDirIfNeeded preserves indexed_files offset and merges newly spooled target events.jsonl without duplicates or data loss", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-mig-events-"));
  try {
    const legacyDir = path.join(tmp, "legacy");
    const targetDataDir = path.join(tmp, "target");
    const legacyEventsPath = path.join(legacyDir, "events.jsonl");
    const targetEventsPath = path.join(targetDataDir, "events.jsonl");

    fs.mkdirSync(legacyDir, { recursive: true });
    fs.writeFileSync(
      legacyEventsPath,
      [
        JSON.stringify({
          tsMs: 1000,
          hookEventName: "SessionStart",
          conversationId: "conv-1"
        }),
        JSON.stringify({
          tsMs: 2000,
          hookEventName: "Stop",
          conversationId: "conv-1"
        })
      ].join("\n") + "\n",
      "utf8"
    );

    const legacyDb = new TrackerDatabase(legacyDir);
    const preIngest = ingestHookEvents(legacyDb, legacyEventsPath);
    assert.equal(preIngest.ingestedCount, 2);
    legacyDb.close();

    // Simulate record-event.mjs spooling a brand-new event into targetDataDir milliseconds before migration
    fs.mkdirSync(targetDataDir, { recursive: true });
    fs.writeFileSync(
      targetEventsPath,
      JSON.stringify({
        tsMs: 3000,
        hookEventName: "SessionStart",
        conversationId: "conv-2"
      }) + "\n",
      "utf8"
    );

    const mig = migrateLegacyDataDirIfNeeded(targetDataDir, {
      legacyCandidateDirs: [legacyDir]
    });
    assert.equal(mig.migrated, true);
    assert.equal(mig.copiedDb, true);
    assert.equal(mig.copiedEvents, true);

    const migratedDb = new TrackerDatabase(targetDataDir);
    try {
      assert.equal(migratedDb.getIndexedFile(legacyEventsPath), null);
      assert.ok(migratedDb.getIndexedFile(targetEventsPath));

      const postIngest = ingestHookEvents(migratedDb, targetEventsPath);
      assert.equal(postIngest.ingestedCount, 1);
      assert.deepEqual(postIngest.touchedConversationIds, ["conv-2"]);

      const row = migratedDb.db
        .prepare("SELECT COUNT(*) AS cnt FROM hook_events")
        .get() as { cnt: number };
      assert.equal(row.cnt, 3);
    } finally {
      migratedDb.close();
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("migrateLegacyDataDirIfNeeded never overwrites an existing target tracker.sqlite", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-mig-existing-"));
  try {
    const legacyDir = path.join(tmp, "legacy");
    const targetDataDir = path.join(tmp, "target");

    const targetDb = new TrackerDatabase(targetDataDir);
    targetDb.setProjectOverride("conv-target", "/target/proj");
    targetDb.close();

    const legacyDb = new TrackerDatabase(legacyDir);
    legacyDb.setProjectOverride("conv-legacy", "/legacy/proj");
    legacyDb.close();

    const res = migrateLegacyDataDirIfNeeded(targetDataDir, {
      legacyCandidateDirs: [legacyDir]
    });
    assert.equal(res.migrated, false);
    assert.equal(res.reason, "already_exists");

    const checkDb = new TrackerDatabase(targetDataDir);
    try {
      assert.equal(checkDb.getProjectOverride("conv-target")?.projectPath, "/target/proj");
      assert.equal(checkDb.getProjectOverride("conv-legacy"), null);
    } finally {
      checkDb.close();
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("migrateLegacyDataDirIfNeeded recovers from stale .migration.lock and fails open on corrupt legacy SQLite", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-mig-lock-corrupt-"));
  try {
    // 1. Stale lock recovery
    const legacyOk = path.join(tmp, "legacy-ok");
    const targetOk = path.join(tmp, "target-ok");
    const okDb = new TrackerDatabase(legacyOk);
    okDb.setProjectOverride("conv-lock", "/lock/proj");
    okDb.close();

    fs.mkdirSync(targetOk, { recursive: true });
    const lockPath = path.join(targetOk, ".migration.lock");
    fs.writeFileSync(lockPath, "stale", "utf8");
    const staleTime = (Date.now() - 60_000) / 1000;
    fs.utimesSync(lockPath, staleTime, staleTime);

    const lockRes = migrateLegacyDataDirIfNeeded(targetOk, {
      legacyCandidateDirs: [legacyOk],
      lockStaleMs: 5_000
    });
    assert.equal(lockRes.migrated, true);
    assert.equal(fs.existsSync(lockPath), false);

    const reopened = new TrackerDatabase(targetOk);
    try {
      assert.equal(reopened.getProjectOverride("conv-lock")?.projectPath, "/lock/proj");
    } finally {
      reopened.close();
    }

    // 2. Corrupt legacy SQLite fails open cleanly
    const legacyBad = path.join(tmp, "legacy-bad");
    const targetBad = path.join(tmp, "target-bad");
    fs.mkdirSync(legacyBad, { recursive: true });
    fs.writeFileSync(path.join(legacyBad, "tracker.sqlite"), "not a valid sqlite database!", "utf8");

    const badRes = migrateLegacyDataDirIfNeeded(targetBad, {
      legacyCandidateDirs: [legacyBad]
    });
    assert.equal(badRes.migrated, false);
    assert.equal(badRes.reason, "error");
    assert.ok(badRes.errorMessage);
    assert.equal(fs.existsSync(path.join(targetBad, "tracker.sqlite")), false);
    assert.equal(fs.existsSync(path.join(targetBad, ".migration.lock")), false);
    const leftover = fs.readdirSync(targetBad).filter((f) => f.startsWith(".migration-stage-"));
    assert.deepEqual(leftover, []);

    const freshDb = new TrackerDatabase(targetBad);
    try {
      assert.ok(fs.existsSync(path.join(targetBad, "tracker.sqlite")));
    } finally {
      freshDb.close();
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("scripts/record-event.mjs matches resolveDataDir OS path, honors FLIGHT_RECORDER_DATA_DIR, and ignores PLUGIN_DATA", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-hook-datadir-"));
  const repoRoot = path.resolve(import.meta.dirname, "..", "..");
  const hookScript = path.join(repoRoot, "scripts", "record-event.mjs");
  const payload = JSON.stringify({
    hookEventName: "SessionStart",
    conversationId: "conv-hook-datadir"
  });

  try {
    const explicitDir = path.join(tmp, "explicit-data");
    const ignoredPluginDir = path.join(tmp, "ignored-plugin-data");
    const explicitRes = spawnSync(process.execPath, [hookScript], {
      input: payload,
      env: {
        ...process.env,
        FLIGHT_RECORDER_DATA_DIR: explicitDir,
        PLUGIN_DATA: ignoredPluginDir
      },
      encoding: "utf8"
    });
    assert.equal(explicitRes.status, 0);
    assert.equal(explicitRes.stdout.trim(), "{}");
    assert.ok(fs.existsSync(path.join(explicitDir, "events.jsonl")));
    assert.equal(fs.existsSync(path.join(ignoredPluginDir, "events.jsonl")), false);

    const isolatedHome = path.join(tmp, "isolated-home");
    const isolatedXdg = path.join(tmp, "isolated-xdg");
    const isolatedLocalAppData = path.join(tmp, "isolated-localappdata");
    fs.mkdirSync(isolatedHome, { recursive: true });

    const childEnv: NodeJS.ProcessEnv = {
      ...process.env,
      HOME: isolatedHome,
      USERPROFILE: isolatedHome,
      XDG_DATA_HOME: isolatedXdg,
      LOCALAPPDATA: isolatedLocalAppData,
      FLIGHT_RECORDER_DATA_DIR: "${FLIGHT_RECORDER_DATA_DIR}",
      PLUGIN_DATA: ignoredPluginDir
    };

    const osDefaultDir = resolveDataDir({
      env: childEnv,
      homeDir: isolatedHome
    });

    const defaultRes = spawnSync(process.execPath, [hookScript], {
      input: payload,
      env: childEnv,
      encoding: "utf8"
    });
    assert.equal(defaultRes.status, 0);
    assert.equal(defaultRes.stdout.trim(), "{}");
    assert.ok(
      fs.existsSync(path.join(osDefaultDir, "events.jsonl")),
      `Expected hook spooler to write events.jsonl inside ${osDefaultDir}`
    );
    assert.equal(fs.existsSync(path.join(ignoredPluginDir, "events.jsonl")), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("mcp_config.json and sidecars/dashboard/sidecar.json decouple storage from PLUGIN_DATA and declare safe sandbox read_write_paths", () => {
  const repoRoot = path.resolve(import.meta.dirname, "..", "..");
  const mcpConfig = JSON.parse(
    fs.readFileSync(path.join(repoRoot, "mcp_config.json"), "utf8")
  ) as {
    mcpServers?: { recorder?: { args?: string[] } };
  };
  const mcpArgs = mcpConfig.mcpServers?.recorder?.args ?? [];
  assert.equal(
    mcpArgs.some((a) => a.includes("PLUGIN_DATA")),
    false,
    "Expected mcp_config.json args not to bind storage to PLUGIN_DATA"
  );

  const sidecarJson = JSON.parse(
    fs.readFileSync(path.join(repoRoot, "sidecars", "dashboard", "sidecar.json"), "utf8")
  ) as {
    args?: string[];
    sandbox?: { read_write_paths?: string[] };
  };
  const sidecarArgs = sidecarJson.args ?? [];
  assert.equal(
    sidecarArgs.some((a) => a.includes("PLUGIN_DATA")),
    false,
    "Expected sidecar.json args not to bind storage to PLUGIN_DATA"
  );

  const rwPaths = sidecarJson.sandbox?.read_write_paths ?? [];
  assert.deepEqual(rwPaths, [
    "${HOME}/Library/Application Support/flight-recorder",
    "${HOME}/.local/share/flight-recorder",
    "${HOME}/AppData/Local/flight-recorder"
  ]);
  for (const p of rwPaths) {
    assert.equal(p.includes(".gemini"), false);
  }
});

test("user data, pricing overrides, and project reassignments survive deleting and re-cloning under a different folder name", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fr-reclone-resilience-"));
  try {
    const homeDir = path.join(tmp, "home");
    const cloneA = path.join(tmp, "plugins", "flight-recorder");
    const cloneB = path.join(tmp, "recloned", "renamed-plugin-clone-b");
    fs.mkdirSync(cloneA, { recursive: true });
    fs.writeFileSync(
      path.join(cloneA, "plugin.json"),
      JSON.stringify({ name: "flight-recorder", version: "0.9.3" }),
      "utf8"
    );

    const env: NodeJS.ProcessEnv = {
      HOME: homeDir,
      USERPROFILE: homeDir,
      XDG_DATA_HOME: path.join(tmp, "xdg-data"),
      LOCALAPPDATA: path.join(tmp, "local-app-data")
    };

    const dataDirA = resolveAndPrepareDataDir({
      pluginRoot: cloneA,
      env,
      homeDir
    });
    const dbA = new TrackerDatabase(dataDirA);
    try {
      dbA.savePricingRules([
        ...dbA.getPricingRules(),
        {
          id: "resilience-custom-model",
          pattern: "resilience-*",
          label: "Resilience Model",
          inputPer1M: 2.5,
          cacheReadPer1M: 0.25,
          outputPer1M: 10.0,
          enabled: true
        }
      ]);
      dbA.setProjectOverride("conv-resilience", "/work/preserved-project");
    } finally {
      dbA.close();
    }

    // Delete the original cloned plugin directory completely
    fs.rmSync(cloneA, { recursive: true, force: true });
    assert.equal(fs.existsSync(cloneA), false);

    // Re-clone into a differently named folder
    fs.mkdirSync(cloneB, { recursive: true });
    fs.writeFileSync(
      path.join(cloneB, "plugin.json"),
      JSON.stringify({ name: "flight-recorder", version: "0.9.3" }),
      "utf8"
    );

    const dataDirB = resolveAndPrepareDataDir({
      pluginRoot: cloneB,
      env,
      homeDir
    });
    assert.equal(dataDirB, dataDirA);
    assert.equal(dataDirB.includes("renamed-plugin-clone-b"), false);

    const dbB = new TrackerDatabase(dataDirB);
    try {
      assert.equal(
        dbB.getProjectOverride("conv-resilience")?.projectPath,
        "/work/preserved-project"
      );
      assert.ok(
        dbB.getPricingRules().some((r) => r.id === "resilience-custom-model"),
        "Expected custom pricing rule to survive plugin folder deletion and re-clone"
      );
    } finally {
      dbB.close();
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
