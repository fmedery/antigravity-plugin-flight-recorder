import assert from "node:assert/strict";
import test from "node:test";
import {
  analyzeCommand,
  applyAgentTake,
  normalizeForSearch,
  parseCommandResult,
  triageCommandFailure,
  triageToolFailure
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
  assert.equal(ts?.searchQuery, "TypeScript TS2741 Property is missing in type but required in type");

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
  assert.match(npm?.searchQuery ?? "", /^npm ERESOLVE/);

  const py = triageCommandFailure(
    "python app.py",
    1,
    "Traceback (most recent call last):\n  File \"app.py\", line 1, in <module>\nModuleNotFoundError: No module named 'requests'\n"
  );
  assert.equal(py?.headline, "ModuleNotFoundError: No module named 'requests'");
  assert.equal(py?.searchQuery, "python ModuleNotFoundError No module named");

  const git = triageCommandFailure("git status", 128, "fatal: not a git repository (or any of the parent directories): .git");
  assert.equal(git?.kind, "git");
  assert.match(git?.searchQuery ?? "", /^git fatal not a git repository/);

  const vague = triageCommandFailure("./scripts/check.sh", 3, "checking...\nstep 2 done\n");
  assert.equal(vague?.headline, "check.sh exited with code 3");
  assert.equal(vague?.searchQuery, null);
});

test("triageToolFailure flags Antigravity-internal blocks without web search", () => {
  const plan = triageToolFailure(
    "write_file",
    "Encountered error in step execution: tool call denied by pre-tool hook: Plan mode is on, and write_file changes the workspace. Plan mode is read-only."
  );
  assert.equal(plan.internal, true);
  assert.equal(plan.searchQuery, null);
  assert.equal(plan.headline, "Blocked by hook: Plan mode is on, and write_file changes the workspace.");

  const mcp = triageToolFailure(
    "mcp_github_create_issue",
    '{"content":[{"type":"text","text":"HttpError: Bad credentials. Check your token."}],"isError":true}'
  );
  assert.equal(mcp.headline, "HttpError: Bad credentials.");
  assert.match(mcp.searchQuery ?? "", /^github HttpError Bad credentials/);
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
