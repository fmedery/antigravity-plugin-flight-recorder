import assert from "node:assert/strict";
import test from "node:test";
import {
  analyzeCommand,
  applyAgentTake,
  hasCommandSandboxNotice,
  normalizeForSearch,
  parseCommandResult,
  sanitizeErrorForSearch,
  triageCommandFailure,
  triageToolFailure,
  withAntigravitySearchContext
} from "../src/shared/errorTriage.js";

test("analyzeCommand finds the primary command through wrappers, chains, and pass-through pipes", () => {
  assert.equal(analyzeCommand("grep -rn foo src | head -30").name, "grep");
  assert.equal(analyzeCommand("cd /repo && npm test 2>&1 | tail -20").name, "npm");
  assert.equal(analyzeCommand("FOO=1 npx vitest run").name, "vitest");
  assert.equal(analyzeCommand("python3 -m pytest -q").name, "pytest");
  assert.equal(analyzeCommand("npm test | grep FAIL").name, "grep");
  assert.equal(analyzeCommand("false; echo done").name, "false");
  assert.equal(analyzeCommand('grep "a|b && c" file').name, "grep");
});

test("parseCommandResult splits exit code and output", () => {
  assert.deepEqual(parseCommandResult("Command exited with code 1.\n\nCommand output:\nboom\r\n"), {
    exitCode: 1,
    output: "boom\n"
  });
  assert.deepEqual(parseCommandResult("Command exited with code 0.\n\nNo output from the command."), {
    exitCode: 0,
    output: ""
  });
  assert.equal(parseCommandResult("Showing lines 1-10").exitCode, null);
});

test("triageCommandFailure treats normal non-zero answers as expected, not errors", () => {
  assert.equal(triageCommandFailure("grep -rn x src", 0, "hits"), null);

  const noMatch = triageCommandFailure('grep -rn "isError" test/', 1, "");
  assert.equal(noMatch?.verdict, "expected");
  assert.equal(noMatch?.kind, "no_match");
  assert.equal(noMatch?.searchQuery, null);

  assert.equal(triageCommandFailure("npm test 2>&1 | grep FAIL", 1, "")?.kind, "no_match");
  assert.equal(triageCommandFailure("rg TODO", 1, "")?.verdict, "expected");
  assert.equal(triageCommandFailure("diff a.txt b.txt", 1, "1c1\n< a\n---\n> b")?.kind, "differences");
  assert.equal(triageCommandFailure("git diff --exit-code", 1, "diff --git")?.kind, "differences");
  assert.equal(triageCommandFailure("test -f missing.txt", 1, "")?.kind, "condition_false");
  assert.equal(triageCommandFailure("which jq", 1, "")?.kind, "probe_not_found");

  const grepBroken = triageCommandFailure("grep x nope.txt", 2, "grep: nope.txt: No such file or directory");
  assert.equal(grepBroken?.verdict, "error");
  assert.match(grepBroken?.headline ?? "", /No such file/);
});

test("triageCommandFailure explains shell exit codes and extracts real error lines", () => {
  const notFound = triageCommandFailure("jq . x.json", 127, "zsh:1: jq: command not found");
  assert.equal(notFound?.kind, "exit_127");
  assert.equal(notFound?.headline, "Command not found: jq");
  assert.match(notFound?.explanation ?? "", /not installed or not on PATH/);

  const killed = triageCommandFailure("node build.js", 137, "");
  assert.match(killed?.headline ?? "", /^Killed/);
  assert.match(killed?.explanation ?? "", /out of memory/);

  const curl = triageCommandFailure("curl -sf http://localhost:3000", 7, "");
  assert.equal(curl?.headline, "curl: Could not connect to server");

  const ts = triageCommandFailure(
    "npm test",
    2,
    "> tsc -p tsconfig.test.json\n\ntest/a.test.ts:1081:5 - error TS2741: Property 'target' is missing in type '{ message: string; }' but required in type 'ToolErrorSample'.\ntest/a.test.ts:1091:5 - error TS2741: Property 'target' is missing in type '{}'.\n"
  );
  assert.equal(ts?.kind, "typescript");
  assert.match(ts?.headline ?? "", /^TypeScript TS2741: Property 'target' is missing/);
  assert.match(ts?.headline ?? "", /\(\+1 more\)$/);
  assert.equal(ts?.detail, "test/a.test.ts:1081:5");
  assert.equal(
    ts?.searchQuery,
    "TypeScript error TS2741: Property 'target' is missing in type '{ message: string; }' but required in type 'ToolErrorSample'."
  );

  const tests = triageCommandFailure(
    "npm test",
    1,
    "✔ ok one (1ms)\n✖ parses errors (2.5ms)\n✖ handles exit codes (1ms)\nℹ tests 10\nℹ pass 8\nℹ fail 2\n✖ failing tests:\n"
  );
  assert.equal(tests?.kind, "tests_failed");
  assert.equal(tests?.headline, "2 tests failed");
  assert.equal(tests?.detail, "parses errors · handles exit codes");
  assert.equal(tests?.searchQuery, null);

  const npm = triageCommandFailure(
    "npm install",
    1,
    "npm ERR! code ERESOLVE\nnpm ERR! ERESOLVE unable to resolve dependency tree\n"
  );
  assert.equal(npm?.kind, "npm");
  assert.equal(
    npm?.searchQuery,
    "npm ERR! code ERESOLVE ERESOLVE unable to resolve dependency tree"
  );

  const py = triageCommandFailure(
    "python app.py",
    1,
    "Traceback (most recent call last):\n  File \"app.py\", line 1, in <module>\nModuleNotFoundError: No module named 'requests'\n"
  );
  assert.equal(py?.headline, "ModuleNotFoundError: No module named 'requests'");
  assert.equal(py?.searchQuery, "python ModuleNotFoundError: No module named 'requests'");

  const git = triageCommandFailure("git status", 128, "fatal: not a git repository (or any of the parent directories): .git");
  assert.equal(git?.kind, "git");
  assert.equal(
    git?.searchQuery,
    "git fatal: not a git repository (or any of the parent directories): .git"
  );

  const gitSandbox = triageCommandFailure(
    "git checkout -- test/updateCheck.test.ts",
    128,
    "fatal: Unable to create '/Users/frederic/git/antigravity-plugin-tracker/.git/index.lock': Operation not permitted"
  );
  assert.equal(gitSandbox?.kind, "git");
  assert.match(gitSandbox?.explanation ?? "", /Google Antigravity terminal sandbox/);
  assert.equal(
    gitSandbox?.searchQuery,
    "Google Antigravity sandbox git fatal: Unable to create '.git/index.lock': Operation not permitted"
  );

  const rgFullBody =
    "Command exited with code 127.\n\nThere were sandbox errors that may or may not be related to the failure. If you think the failure is because of running in the sandbox, you can run the command again with `BypassSandbox` set to true to request explicit user permission.\n\nCommand output:\nzsh:1: operation not permitted: rg";
  const rgSandbox = triageCommandFailure(
    'rg -n "Search the web"',
    127,
    "zsh:1: operation not permitted: rg",
    { hasSandboxNotice: true, rawBody: rgFullBody }
  );
  assert.match(rgSandbox?.headline ?? "", /operation not permitted/);
  assert.match(rgSandbox?.explanation ?? "", /Google Antigravity terminal sandbox/);
  assert.equal(
    rgSandbox?.searchQuery,
    "Google Antigravity Command exited with code 127. There were sandbox errors that may or may not be related to the failure. If you think the failure is because of running in the sandbox, you can run the command again with `BypassSandbox` set to true to request explicit user permission. Command output: zsh:1: operation not permitted: rg"
  );

  const curlSandbox = triageCommandFailure("curl -sf https://api.github.com", 6, "", {
    hasSandboxNotice: true
  });
  assert.equal(curlSandbox?.headline, "curl: Could not resolve host");
  assert.match(curlSandbox?.explanation ?? "", /Google Antigravity terminal sandbox/);
  assert.equal(
    curlSandbox?.searchQuery,
    "Google Antigravity sandbox curl: Could not resolve host"
  );

  // Incidental macOS sandbox trace on a pure TypeScript error must stay generic.
  const tsWithIncidentalNotice = triageCommandFailure(
    "npm test",
    2,
    "src/a.ts:3:1 - error TS2304: Cannot find name 'foo'.\n",
    { hasSandboxNotice: true, rawBody: rgFullBody }
  );
  assert.equal(
    tsWithIncidentalNotice?.searchQuery,
    "TypeScript error TS2304: Cannot find name 'foo'."
  );

  const vague = triageCommandFailure("./scripts/check.sh", 3, "checking...\nstep 2 done\n");
  assert.equal(vague?.headline, "check.sh exited with code 3");
  assert.equal(vague?.searchQuery, null);
});

test("triageToolFailure preserves full error messages with Google Antigravity context", () => {
  const plan = triageToolFailure(
    "write_file",
    "Encountered error in step execution: tool call denied by pre-tool hook: Plan mode is on, and write_file changes the workspace. Plan mode is read-only."
  );
  assert.equal(plan.internal, true);
  assert.equal(
    plan.searchQuery,
    "Google Antigravity tool call denied by pre-tool hook: Plan mode is on, and write_file changes the workspace. Plan mode is read-only."
  );
  assert.equal(plan.headline, "Blocked by hook: Plan mode is on, and write_file changes the workspace.");

  const hook = triageToolFailure(
    "run_command",
    "tool call denied by pre-tool hook: forbidden command in production repo"
  );
  assert.equal(hook.internal, true);
  assert.equal(
    hook.searchQuery,
    "Google Antigravity tool call denied by pre-tool hook: forbidden command in production repo"
  );

  const sandboxTool = triageToolFailure(
    "write_file",
    "Error: EPERM: operation not permitted, open '/etc/hosts'"
  );
  assert.equal(sandboxTool.internal, true);
  assert.equal(
    sandboxTool.searchQuery,
    "Google Antigravity sandbox write_file Error: EPERM: operation not permitted, open '/etc/hosts'"
  );

  const editMismatch = triageToolFailure(
    "edit_file",
    "Target string not found in file contents"
  );
  assert.equal(editMismatch.internal, true);
  assert.equal(editMismatch.searchQuery, null);

  const mcp = triageToolFailure(
    "mcp_github_create_issue",
    '{"content":[{"type":"text","text":"HttpError: Bad credentials. Check your token."}],"isError":true}'
  );
  assert.equal(mcp.headline, "HttpError: Bad credentials.");
  assert.equal(
    mcp.searchQuery,
    "Google Antigravity MCP github HttpError: Bad credentials. Check your token."
  );

  const lazyMcp = triageToolFailure(
    "call_mcp_tool",
    "HTTP 401 Unauthorized: token expired",
    { mcpServer: "stitch" }
  );
  assert.equal(
    lazyMcp.searchQuery,
    "Google Antigravity MCP stitch HTTP 401 Unauthorized: token expired"
  );

  const quota = triageToolFailure(
    "invoke_subagent",
    "429 resource_exhausted: model quota exceeded"
  );
  assert.equal(
    quota.searchQuery,
    "Google Antigravity invoke_subagent 429 resource_exhausted: model quota exceeded"
  );

  const missingFile = triageToolFailure(
    "read_file",
    "ENOENT: no such file or directory, open '/Users/me/repo/missing.ts'"
  );
  assert.equal(missingFile.searchQuery, null);

  assert.equal(
    sanitizeErrorForSearch(
      "fatal: Unable to create '/Users/frederic/git/repo/.git/index.lock': Operation not permitted token=sk-ant-abcdefghijklmnop12"
    ),
    "fatal: Unable to create '.git/index.lock': Operation not permitted token="
  );

  assert.equal(
    hasCommandSandboxNotice(
      "Command exited with code 128.\n\nThere were sandbox errors that may or may not be related to the failure.\n\nCommand output:\nfatal: boom"
    ),
    true
  );
  assert.equal(
    hasCommandSandboxNotice("Command exited with code 1.\n\nCommand output:\nsandbox word in output only"),
    false
  );
  assert.equal(
    withAntigravitySearchContext("Antigravity sidecar failed"),
    "Google Antigravity sidecar failed"
  );
});

test("applyAgentTake downgrades failures the agent called expected", () => {
  const failing = triageCommandFailure("npm test", 1, "ℹ fail 1\n✖ new feature works (1ms)\n")!;
  assert.equal(applyAgentTake(failing, "The test fails as expected. Now implementing the fix.").verdict, "expected");
  assert.equal(applyAgentTake(failing, "Hmm, an unrelated test broke.").verdict, "error");
  assert.equal(applyAgentTake(failing, null).verdict, "error");

  const killed = triageCommandFailure("node x.js", 137, "")!;
  assert.equal(applyAgentTake(killed, "As expected").verdict, "error");
});

test("normalizeForSearch strips paths, quoted literals, positions and secrets", () => {
  assert.equal(
    normalizeForSearch("Cannot find module '/Users/me/app/x.js' at src/index.ts:10:4 token=sk-ant-abcdefghijklmnop12"),
    "Cannot find module at token="
  );
});

test("grep at the end of a pipeline is not 'no match' when earlier stages printed errors", () => {
  const broken = triageCommandFailure(
    "ps -axo pid,command | grep -i flight | grep -v grep",
    1,
    "zsh:1: operation not permitted: ps"
  );
  assert.equal(broken?.verdict, "error");
  assert.match(broken?.headline ?? "", /operation not permitted/);
});
