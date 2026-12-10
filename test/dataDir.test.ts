import assert from "node:assert/strict";
import test from "node:test";
import {
  CANONICAL_DATA_DIR_NAME,
  getOsUserDataDir,
  resolveDataDir,
  resolveDataDirWithMeta
} from "../src/server/dataDir.js";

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
