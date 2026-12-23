import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { TrackerDatabase } from "../src/server/db.js";
import {
  checkForUpdate,
  DEFAULT_AUTO_CACHE_TTL_MS,
  DEFAULT_ERROR_BACKOFF_MS,
  detectInstallMethod,
  REMOTE_MANIFEST_URL,
  REMOTE_RELEASE_URL,
  REPO_URL,
  type UpdateCheckStore
} from "../src/server/updateCheck.js";
import {
  buildGitPullCommand,
  compareSemver,
  parseSemver
} from "../src/shared/updateCheck.js";

test("parseSemver and compareSemver handle standard, v-prefixed, prerelease, and invalid versions", () => {
  assert.deepEqual(parseSemver("0.2.0"), {
    major: 0,
    minor: 2,
    patch: 0,
    prerelease: null
  });
  assert.deepEqual(parseSemver(" v1.10.3-beta.2+build9 "), {
    major: 1,
    minor: 10,
    patch: 3,
    prerelease: "beta.2"
  });
  assert.equal(parseSemver("not-a-version"), null);
  assert.equal(parseSemver("1.2"), null);

  assert.equal(compareSemver("0.2.0", "0.2.0"), 0);
  assert.equal(compareSemver("v0.2.0", "0.2.0"), 0);
  assert.equal(compareSemver("0.2.0", "0.2.1"), -1);
  assert.equal(compareSemver("0.2.0", "0.3.0"), -1);
  assert.equal(compareSemver("0.2.0", "1.0.0"), -1);
  assert.equal(compareSemver("0.3.0", "0.2.9"), 1);
  assert.equal(compareSemver("0.3.0-beta.1", "0.3.0"), -1);
  assert.equal(compareSemver("0.3.0-beta.2", "0.3.0-beta.10"), -1);
  assert.equal(compareSemver("0.3.0", "bad"), null);
});

test("buildGitPullCommand quotes paths safely on POSIX and Windows", () => {
  assert.equal(
    buildGitPullCommand("/Users/dev/.gemini/config/plugins/flight-recorder", "darwin"),
    "git -C /Users/dev/.gemini/config/plugins/flight-recorder pull"
  );
  assert.equal(
    buildGitPullCommand("/Users/my user/flight-recorder", "linux"),
    "git -C '/Users/my user/flight-recorder' pull"
  );
  assert.equal(
    buildGitPullCommand("/Users/o'malley/flight-recorder", "linux"),
    "git -C '/Users/o'\\''malley/flight-recorder' pull"
  );
  assert.equal(
    buildGitPullCommand("C:\\Users\\Alice Smith\\.gemini\\config\\plugins\\flight-recorder", "win32"),
    'git -C "C:\\Users\\Alice Smith\\.gemini\\config\\plugins\\flight-recorder" pull'
  );
});

test("detectInstallMethod distinguishes git, marketplace markers, and zip installs", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fr-method-test-"));
  try {
    const gitDir = path.join(tmpDir, "git-dir");
    fs.mkdirSync(path.join(gitDir, ".git"), { recursive: true });
    assert.equal(detectInstallMethod(gitDir), "git");

    const catalogIdDir = path.join(tmpDir, "-1870732469773246571");
    fs.mkdirSync(catalogIdDir, { recursive: true });
    assert.equal(detectInstallMethod(catalogIdDir), "marketplace");

    const markerDir = path.join(tmpDir, "mp-marker");
    fs.mkdirSync(markerDir, { recursive: true });
    fs.writeFileSync(path.join(markerDir, ".marketplace"), "partners\n", "utf8");
    assert.equal(detectInstallMethod(markerDir), "marketplace");

    const sourceManifestDir = path.join(tmpDir, "mp-source");
    fs.mkdirSync(sourceManifestDir, { recursive: true });
    fs.writeFileSync(
      path.join(sourceManifestDir, "plugin.json"),
      JSON.stringify({
        name: "flight-recorder",
        version: "0.3.0",
        source: "antigravity-plugins-partners"
      }),
      "utf8"
    );
    assert.equal(detectInstallMethod(sourceManifestDir), "marketplace");

    const zipDir = path.join(tmpDir, "flight-recorder");
    fs.mkdirSync(zipDir, { recursive: true });
    fs.writeFileSync(
      path.join(zipDir, "plugin.json"),
      JSON.stringify({ name: "flight-recorder", version: "0.3.0" }),
      "utf8"
    );
    assert.equal(detectInstallMethod(zipDir), "zip");
    assert.equal(detectInstallMethod(null), "zip");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("checkForUpdate checks GitHub Releases first, falls back to plugin.json on 404/403, and handles marketplace/git/zip/errors", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fr-update-test-"));
  const gitRoot = path.join(tmpDir, "git-install");
  const zipRoot = path.join(tmpDir, "zip-install");
  const mpRoot = path.join(tmpDir, "-1870732469773246571");
  fs.mkdirSync(path.join(gitRoot, ".git"), { recursive: true });
  fs.mkdirSync(zipRoot, { recursive: true });
  fs.mkdirSync(mpRoot, { recursive: true });
  for (const dir of [gitRoot, zipRoot, mpRoot]) {
    fs.writeFileSync(
      path.join(dir, "plugin.json"),
      JSON.stringify({ name: "flight-recorder", version: "0.3.0" }),
      "utf8"
    );
  }

  const mockJsonResponse = (body: unknown, status = 200) =>
    new Response(typeof body === "string" ? body : JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" }
    });

  try {
    // 1. Primary GitHub Release endpoint: up to date
    const upToDate = await checkForUpdate({
      pluginRoot: gitRoot,
      cacheTtlMs: 0,
      fetchImpl: async (url) => {
        assert.equal(String(url), REMOTE_RELEASE_URL);
        return mockJsonResponse({
          tag_name: "v0.3.0",
          html_url: `${REPO_URL}/releases/tag/v0.3.0`,
          draft: false,
          prerelease: false
        });
      }
    });
    assert.equal(upToDate.status, "up_to_date");
    assert.equal(upToDate.currentVersion, "0.3.0");
    assert.equal(upToDate.latestVersion, "0.3.0");
    assert.equal(upToDate.installMethod, "git");
    assert.equal(upToDate.source, "github_release");
    assert.equal(upToDate.releaseUrl, `${REPO_URL}/releases/tag/v0.3.0`);
    assert.ok(upToDate.updateCommand?.startsWith("git -C "));

    // 2. Primary GitHub Release endpoint: update available on marketplace install + untrusted html_url sanitized
    const mpUpdate = await checkForUpdate({
      pluginRoot: mpRoot,
      cacheTtlMs: 0,
      fetchImpl: async () =>
        mockJsonResponse({
          tag_name: "v1.0.0",
          html_url: "https://evil.example.com/phish",
          draft: false,
          prerelease: false
        })
    });
    assert.equal(mpUpdate.status, "update_available");
    assert.equal(mpUpdate.latestVersion, "1.0.0");
    assert.equal(mpUpdate.installMethod, "marketplace");
    assert.equal(mpUpdate.updateCommand, null);
    assert.equal(mpUpdate.releaseUrl, `${REPO_URL}/releases/tag/v1.0.0`);

    // 3. Fallback to raw plugin.json when Releases API returns 404 (no releases yet)
    const calledUrls: string[] = [];
    const fallbackGit = await checkForUpdate({
      pluginRoot: gitRoot,
      platform: "darwin",
      cacheTtlMs: 0,
      fetchImpl: async (url) => {
        const u = String(url);
        calledUrls.push(u);
        if (u === REMOTE_RELEASE_URL) return mockJsonResponse({ message: "Not Found" }, 404);
        assert.equal(u, REMOTE_MANIFEST_URL);
        return mockJsonResponse({ name: "flight-recorder", version: "0.3.1" });
      }
    });
    assert.deepEqual(calledUrls, [REMOTE_RELEASE_URL, REMOTE_MANIFEST_URL]);
    assert.equal(fallbackGit.status, "update_available");
    assert.equal(fallbackGit.latestVersion, "0.3.1");
    assert.equal(fallbackGit.source, "manifest");
    assert.equal(fallbackGit.releaseUrl, REPO_URL);
    assert.equal(
      fallbackGit.updateCommand,
      buildGitPullCommand(gitRoot, "darwin")
    );

    // 4. Fallback on 403 rate limit for ZIP install
    const fallbackZip = await checkForUpdate({
      pluginRoot: zipRoot,
      cacheTtlMs: 0,
      fetchImpl: async (url) => {
        if (String(url) === REMOTE_RELEASE_URL) return mockJsonResponse("rate limited", 403);
        return mockJsonResponse({ name: "flight-recorder", version: "0.4.0" });
      }
    });
    assert.equal(fallbackZip.status, "update_available");
    assert.equal(fallbackZip.installMethod, "zip");
    assert.equal(fallbackZip.updateCommand, null);
    assert.equal(fallbackZip.source, "manifest");

    // 5. HTTP 500 error
    const httpErr = await checkForUpdate({
      pluginRoot: gitRoot,
      cacheTtlMs: 0,
      fetchImpl: async () => mockJsonResponse("Server Error", 500)
    });
    assert.equal(httpErr.status, "error");
    assert.match(httpErr.message ?? "", /HTTP 500/);

    // 6. Network failure
    const netErr = await checkForUpdate({
      pluginRoot: gitRoot,
      cacheTtlMs: 0,
      fetchImpl: async () => {
        throw new TypeError("fetch failed");
      }
    });
    assert.equal(netErr.status, "error");
    assert.match(netErr.message ?? "", /Could not reach GitHub/);

    // 7. Timeout / AbortError
    const timeoutErr = await checkForUpdate({
      pluginRoot: gitRoot,
      cacheTtlMs: 0,
      fetchImpl: async () => {
        const err = new Error("The operation timed out");
        err.name = "TimeoutError";
        throw err;
      }
    });
    assert.equal(timeoutErr.status, "error");
    assert.match(timeoutErr.message ?? "", /timed out/i);

    // 8. Malformed JSON, draft release, wrong plugin name, invalid version
    for (const badRelease of [
      "{not-json",
      { tag_name: "v0.9.0", draft: true },
      { tag_name: "v0.9.0-rc.1", prerelease: true },
      { tag_name: "bad" }
    ]) {
      const badRes = await checkForUpdate({
        pluginRoot: gitRoot,
        cacheTtlMs: 0,
        fetchImpl: async () => mockJsonResponse(badRelease)
      });
      assert.equal(badRes.status, "error");
      assert.match(badRes.message ?? "", /valid version/);
    }

    for (const badManifest of [
      "{not-json",
      { name: "other-plugin", version: "9.9.9" },
      { name: "flight-recorder", version: "bad" }
    ]) {
      const badRes = await checkForUpdate({
        pluginRoot: gitRoot,
        cacheTtlMs: 0,
        fetchImpl: async (url) => {
          if (String(url) === REMOTE_RELEASE_URL) return mockJsonResponse({}, 404);
          return mockJsonResponse(badManifest);
        }
      });
      assert.equal(badRes.status, "error");
      assert.match(badRes.message ?? "", /valid version/);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

function createDbStore(db: TrackerDatabase): UpdateCheckStore {
  return {
    getCache: () => db.getUpdateCheckCache(),
    saveCache: (entry) => db.saveUpdateCheckCache(entry),
    getErrorAtMs: () => db.getUpdateCheckErrorAtMs(),
    saveErrorAtMs: (tsMs) => db.saveUpdateCheckErrorAtMs(tsMs),
    getDismissedVersion: () => db.getDismissedUpdateVersion(),
    saveDismissedVersion: (version) => db.saveDismissedUpdateVersion(version),
    isAutoCheckEnabled: () => db.getAutoUpdateCheckEnabled()
  };
}

test("checkForUpdate persists 24h cache, re-evaluates after upgrade, expires after 24h, backs off on error, coalesces concurrent requests, and respects opt-out and dismissedVersion", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fr-update-store-test-"));
  const pluginRoot = path.join(tmpDir, "flight-recorder");
  const dataDir = path.join(tmpDir, "data");
  fs.mkdirSync(pluginRoot, { recursive: true });
  fs.mkdirSync(dataDir, { recursive: true });

  const writeVersion = (version: string) => {
    fs.writeFileSync(
      path.join(pluginRoot, "plugin.json"),
      JSON.stringify({ name: "flight-recorder", version }),
      "utf8"
    );
  };
  writeVersion("0.12.0");

  const db = new TrackerDatabase(dataDir);
  const store = createDbStore(db);

  const mockRelease = (tagName: string) =>
    new Response(
      JSON.stringify({
        tag_name: tagName,
        html_url: `${REPO_URL}/releases/tag/${tagName}`,
        draft: false,
        prerelease: false
      }),
      {
        status: 200,
        headers: { "content-type": "application/json" }
      }
    );

  try {
    const t0 = 1_766_500_000_000;
    let defaultFetchCalls = 0;

    // 0. Automatic checks default to false (opt-in); force: false skips network, force: true still runs.
    assert.equal(db.getAutoUpdateCheckEnabled(), false);
    const defaultDisabled = await checkForUpdate({
      pluginRoot,
      store,
      nowMs: t0 - 10_000,
      fetchImpl: async () => {
        defaultFetchCalls += 1;
        return mockRelease("v0.13.0");
      }
    });
    assert.equal(defaultFetchCalls, 0);
    assert.equal(defaultDisabled.status, "disabled");
    assert.equal(defaultDisabled.latestVersion, null);
    assert.equal(defaultDisabled.cached, false);

    const manualWhileDefaultOff = await checkForUpdate({
      pluginRoot,
      store,
      force: true,
      nowMs: t0 - 5_000,
      fetchImpl: async () => {
        defaultFetchCalls += 1;
        return mockRelease("v0.13.0");
      }
    });
    assert.equal(defaultFetchCalls, 1);
    assert.equal(manualWhileDefaultOff.status, "update_available");
    assert.equal(manualWhileDefaultOff.latestVersion, "0.13.0");

    // Opt in to automatic daily checks and clear cache before testing caching/expiry/backoff.
    db.saveAutoUpdateCheckEnabled(true);
    assert.equal(db.getAutoUpdateCheckEnabled(), true);
    db.saveUpdateCheckCache(null);

    let fetchCalls = 0;

    // 1. First auto-check hits GitHub and caches in SQLite app_meta for 24h.
    const first = await checkForUpdate({
      pluginRoot,
      store,
      nowMs: t0,
      fetchImpl: async () => {
        fetchCalls += 1;
        return mockRelease("v0.13.0");
      }
    });
    assert.equal(fetchCalls, 1);
    assert.equal(first.status, "update_available");
    assert.equal(first.latestVersion, "0.13.0");
    assert.equal(first.cached, false);
    assert.equal(first.dismissedVersion, null);
    assert.deepEqual(db.getUpdateCheckCache(), {
      checkedAtMs: t0,
      latestVersion: "0.13.0",
      releaseUrl: `${REPO_URL}/releases/tag/v0.13.0`,
      source: "github_release"
    });

    // Dismissed version persists and is returned on subsequent checks.
    db.saveDismissedUpdateVersion("0.13.0");
    assert.equal(db.getDismissedUpdateVersion(), "0.13.0");

    // Second check within 24h uses SQLite cache (no fetch).
    const cachedHit = await checkForUpdate({
      pluginRoot,
      store,
      nowMs: t0 + 60_000,
      fetchImpl: async () => {
        fetchCalls += 1;
        return mockRelease("v0.14.0");
      }
    });
    assert.equal(fetchCalls, 1);
    assert.equal(cachedHit.status, "update_available");
    assert.equal(cachedHit.latestVersion, "0.13.0");
    assert.equal(cachedHit.cached, true);
    assert.equal(cachedHit.checkedAtMs, t0);
    assert.equal(cachedHit.dismissedVersion, "0.13.0");

    // 2. Upgrading plugin.json within 24h immediately flips status to up_to_date without fetching.
    writeVersion("0.13.0");
    const afterUpgrade = await checkForUpdate({
      pluginRoot,
      store,
      nowMs: t0 + 120_000,
      fetchImpl: async () => {
        fetchCalls += 1;
        return mockRelease("v0.14.0");
      }
    });
    assert.equal(fetchCalls, 1);
    assert.equal(afterUpgrade.status, "up_to_date");
    assert.equal(afterUpgrade.currentVersion, "0.13.0");
    assert.equal(afterUpgrade.latestVersion, "0.13.0");
    assert.equal(afterUpgrade.cached, true);

    // 3. Expiry after 24h triggers a fresh fetch.
    const tExpired = t0 + DEFAULT_AUTO_CACHE_TTL_MS + 1;
    const afterExpiry = await checkForUpdate({
      pluginRoot,
      store,
      nowMs: tExpired,
      fetchImpl: async () => {
        fetchCalls += 1;
        return mockRelease("v0.14.0");
      }
    });
    assert.equal(fetchCalls, 2);
    assert.equal(afterExpiry.status, "update_available");
    assert.equal(afterExpiry.latestVersion, "0.14.0");
    assert.equal(afterExpiry.cached, false);

    // 4. force: true bypasses the 24h cache.
    const forced = await checkForUpdate({
      pluginRoot,
      store,
      force: true,
      nowMs: tExpired + 1_000,
      fetchImpl: async () => {
        fetchCalls += 1;
        return mockRelease("v0.14.1");
      }
    });
    assert.equal(fetchCalls, 3);
    assert.equal(forced.status, "update_available");
    assert.equal(forced.latestVersion, "0.14.1");
    assert.equal(forced.cached, false);

    // 5. Auto-check failure triggers 1h backoff; force: true bypasses; retry after 1h clears backoff.
    db.saveUpdateCheckCache(null);
    const tErr = tExpired + 10_000;
    let errFetchCalls = 0;
    const firstErr = await checkForUpdate({
      pluginRoot,
      store,
      nowMs: tErr,
      fetchImpl: async () => {
        errFetchCalls += 1;
        throw new TypeError("offline");
      }
    });
    assert.equal(errFetchCalls, 1);
    assert.equal(firstErr.status, "error");
    assert.equal(firstErr.cached, false);
    assert.equal(db.getUpdateCheckErrorAtMs(), tErr);

    const backedOff = await checkForUpdate({
      pluginRoot,
      store,
      nowMs: tErr + DEFAULT_ERROR_BACKOFF_MS - 1_000,
      fetchImpl: async () => {
        errFetchCalls += 1;
        return mockRelease("v0.15.0");
      }
    });
    assert.equal(errFetchCalls, 1);
    assert.equal(backedOff.status, "error");
    assert.equal(backedOff.cached, true);
    assert.equal(backedOff.checkedAtMs, tErr);

    const forceDuringBackoff = await checkForUpdate({
      pluginRoot,
      store,
      force: true,
      nowMs: tErr + 5_000,
      fetchImpl: async () => {
        errFetchCalls += 1;
        throw new TypeError("still offline");
      }
    });
    assert.equal(errFetchCalls, 2);
    assert.equal(forceDuringBackoff.status, "error");
    assert.equal(forceDuringBackoff.cached, false);

    const afterBackoff = await checkForUpdate({
      pluginRoot,
      store,
      nowMs: tErr + 5_000 + DEFAULT_ERROR_BACKOFF_MS + 1,
      fetchImpl: async () => {
        errFetchCalls += 1;
        return mockRelease("v0.15.0");
      }
    });
    assert.equal(errFetchCalls, 3);
    assert.equal(afterBackoff.status, "update_available");
    assert.equal(afterBackoff.latestVersion, "0.15.0");
    assert.equal(db.getUpdateCheckErrorAtMs(), null);

    // 6. Concurrent checkForUpdate calls coalesce into a single HTTP request.
    db.saveUpdateCheckCache(null);
    let concurrentFetchCalls = 0;
    let releaseFetch!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseFetch = resolve;
    });
    const concurrentFetch: typeof fetch = async () => {
      concurrentFetchCalls += 1;
      await gate;
      return mockRelease("v0.16.0");
    };
    const p1 = checkForUpdate({
      pluginRoot,
      store,
      nowMs: tErr + 100_000_000,
      fetchImpl: concurrentFetch
    });
    const p2 = checkForUpdate({
      pluginRoot,
      store,
      nowMs: tErr + 100_000_000,
      fetchImpl: concurrentFetch
    });
    releaseFetch();
    const [r1, r2] = await Promise.all([p1, p2]);
    assert.equal(concurrentFetchCalls, 1);
    assert.equal(r1.status, "update_available");
    assert.equal(r2.status, "update_available");
    assert.equal(r1.latestVersion, "0.16.0");
    assert.equal(r2.latestVersion, "0.16.0");

    // 7. Turning auto-check back off disables automatic checks (0 fetches) while manual force: true still runs.
    db.saveUpdateCheckCache(null);
    db.saveAutoUpdateCheckEnabled(false);
    assert.equal(db.getAutoUpdateCheckEnabled(), false);
    let optOutFetchCalls = 0;
    const disabledRes = await checkForUpdate({
      pluginRoot,
      store,
      nowMs: tErr + 200_000_000,
      fetchImpl: async () => {
        optOutFetchCalls += 1;
        return mockRelease("v0.17.0");
      }
    });
    assert.equal(optOutFetchCalls, 0);
    assert.equal(disabledRes.status, "disabled");
    assert.equal(disabledRes.latestVersion, null);
    assert.equal(disabledRes.cached, false);

    const manualDuringOptOut = await checkForUpdate({
      pluginRoot,
      store,
      force: true,
      nowMs: tErr + 200_000_001,
      fetchImpl: async () => {
        optOutFetchCalls += 1;
        return mockRelease("v0.17.0");
      }
    });
    assert.equal(optOutFetchCalls, 1);
    assert.equal(manualDuringOptOut.status, "update_available");
    assert.equal(manualDuringOptOut.latestVersion, "0.17.0");

    // 8. Clearing dismissed version works cleanly.
    db.saveDismissedUpdateVersion(null);
    assert.equal(db.getDismissedUpdateVersion(), null);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
