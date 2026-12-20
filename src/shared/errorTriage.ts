/**
 * Error triage: turns a raw tool result into a verdict ("error" vs "expected"),
 * a short headline, the most relevant output line, a plain-language
 * explanation, and (only when useful) a clean web-search query.
 *
 * Shared by the server (computed once at index time, with the full tool
 * output) and the UI/tests.
 */
import { redactSecrets } from "./redact.js";

export type ErrorVerdict = "error" | "expected";

export interface ErrorTriage {
  verdict: ErrorVerdict;
  /** Category, e.g. "no_match", "tests_failed", "typescript", "exit_137", "internal_plan_mode". */
  kind: string;
  /** Short human-readable statement of what happened. */
  headline: string;
  /** Most relevant supporting line(s) from the output, if any. */
  detail: string | null;
  /** Plain-language meaning of this kind of result, if known. */
  explanation: string | null;
  /** Clean web-search query when the error has a searchable signature; otherwise null. */
  searchQuery: string | null;
  /** True for Antigravity-internal blocks (Plan Mode, hooks, sandbox, edit mismatch). */
  internal?: boolean;
}

export interface ToolErrorExplanation {
  title: string;
  explanation: string;
  isAntigravityInternal?: boolean;
}

export function explainToolError(
  errorText: string,
  _toolName?: string
): ToolErrorExplanation | null {
  const combined = (errorText || "").trim();
  if (!combined) return null;

  if (/plan mode is on|plan mode is read-only|exit_plan_mode/i.test(combined)) {
    return {
      title: "Blocked by Plan Mode",
      explanation:
        "Plan mode is read-only, so file-editing and mutating tool calls are denied until the plan is finished and exit_plan_mode is called. Usually benign if the agent recovered on the next step.",
      isAntigravityInternal: true
    };
  }
  if (/denied by pre-tool hook|blocked by .*hook|pre_tool_use/i.test(combined)) {
    return {
      title: "Blocked by pre-tool hook",
      explanation:
        "A configured pre-tool hook rejected this tool call based on workspace policy or safety rules. Check the hook message for which rule triggered.",
      isAntigravityInternal: true
    };
  }
  if (
    /\bsandbox\b|operation not permitted|read-only file system|bypasssandbox|network access.*disabled/i.test(
      combined
    )
  ) {
    return {
      title: "Blocked by sandbox",
      explanation:
        "The command hit a terminal sandbox filesystem or network boundary. Retry with BypassSandbox or adjust sandbox permissions if the access is intended.",
      isAntigravityInternal: true
    };
  }
  if (
    /target.*not found|could not find.*target|no match found|multiple occurrences|file has been modified|whitespace mismatch/i.test(
      combined
    )
  ) {
    return {
      title: "Edit target mismatch",
      explanation:
        "The edit target text did not uniquely match the current file contents. Usually a harmless one-off that self-recovers after re-reading the file.",
      isAntigravityInternal: true
    };
  }
  if (
    /\b(?:command not found|not recognized as|unknown option|unknown flag|unrecognized option|invalid argument|usage:)\b/i.test(
      combined
    )
  ) {
    return {
      title: "Missing command or invalid flag",
      explanation:
        "A CLI binary is missing from PATH or was invoked with an unrecognized flag or subcommand. Verify the tool is installed and check whether skill instructions pass outdated CLI flags."
    };
  }
  if (
    /\b(?:401|403|unauthorized|unauthenticated|forbidden|sign in|login|token expired|permission denied|eacces|eperm)\b/i.test(
      combined
    )
  ) {
    return {
      title: "Authentication or permission denied",
      explanation:
        "Authentication or permissions blocked the call. Reconnect the plugin account in Plugins Manager, refresh expired credentials, or verify file and sandbox permissions."
    };
  }
  if (
    /\b(?:enoent|no such file|does not exist|not found|cannot find)\b/i.test(
      combined
    )
  ) {
    return {
      title: "File or path not found",
      explanation:
        "The referenced file, directory, or resource path does not exist. Ignore if it was a guessed path that recovered on the next step; fix broken references if it recurs."
    };
  }
  if (
    /\b(?:timeout|timed out|econnrefused|enotfound|socket hang up|502|503|network|mcp.*closed|transport closed)\b/i.test(
      combined
    )
  ) {
    return {
      title: "Connection or timeout error",
      explanation:
        "A network request, local server, or MCP backend timed out or refused the connection. Verify the target service is running and reachable."
    };
  }
  if (
    /\b(?:429|rate limit|too many requests|quota exceeded|resource_exhausted)\b/i.test(
      combined
    )
  ) {
    return {
      title: "Rate limit or quota reached",
      explanation:
        "The upstream API or model rejected the request due to rate limiting or quota exhaustion. Wait briefly before retrying or switch models/accounts."
    };
  }
  if (/Command exited with code [1-9]\d*/i.test(combined)) {
    return {
      title: "Command exited with non-zero status",
      explanation:
        "The shell command returned a non-zero exit code. Often expected during TDD test runs or validation checks; inspect the output if it did not self-recover."
    };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const sliced = t.slice(0, max);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${(lastSpace > max * 0.5 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function lines(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

/** Removes quoted literals, paths, line/col numbers and ids so a message is searchable. */
export function normalizeForSearch(message: string): string {
  return redactSecrets(message)
    .replace(/\[REDACTED\]/g, " ")
    .replace(/'[^']{0,200}'|"[^"]{0,200}"|`[^`]{0,200}`/g, " ")
    .replace(/(?:[A-Za-z]:)?[\w.@~+-]*(?:[\\/][\w.@~+-]+)+[\\/]?(?::\d+)*/g, " ")
    .replace(/\b[\w.-]+\.(?:ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|rb|json|md|css|html)\b/g, " ")
    .replace(/\(\d+,\d+\)|:\d+:\d+|:\d+\b/g, " ")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, " ")
    .replace(/\b0x[0-9a-f]+\b/gi, " ")
    .replace(/[{}[\]()<>;,]+/g, " ")
    .replace(/[.:!?]+(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildQuery(prefix: string, message: string): string | null {
  const body = normalizeForSearch(message);
  if (body.split(" ").filter((w) => /[a-z]{2,}/i.test(w)).length < 2) return null;
  return clip(`${prefix} ${body}`.trim(), 120).replace(/…$/, "");
}

/** Looks like a recognizable, web-searchable error signature (error code or error class). */
function looksSearchable(line: string): boolean {
  return (
    /\b(?:E[A-Z]{3,}[A-Z0-9_]*|ERR_[A-Z0-9_]+|[A-Z]{2,5}-?\d{3,5}|[A-Z][a-zA-Z]+(?:Error|Exception))\b/.test(
      line
    ) || /^(?:fatal|panic|error):/i.test(line)
  );
}

// ---------------------------------------------------------------------------
// Command-line analysis
// ---------------------------------------------------------------------------

export interface CommandInfo {
  /** Basename of the primary command, e.g. "grep", "npm", "node". */
  name: string;
  /** Arguments of the primary command (quoted strings replaced by placeholders). */
  args: string[];
  /** Name of the last pipeline stage, e.g. "head" in "grep x | head". */
  lastStageName: string;
}

const WRAPPERS = new Set(["sudo", "time", "env", "nohup", "exec", "npx", "bunx", "pnpx", "xargs"]);
const PASS_THROUGH = new Set([
  "head", "tail", "tee", "sort", "uniq", "wc", "cat", "less", "more", "cut",
  "tr", "column", "fold", "nl", "sed", "awk", "jq"
]);

function stageWords(stage: string): { name: string; args: string[] } {
  const words = stage
    .replace(/\d*>&\d+|\d*>>?\s*\S+|<\s*\S+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  while (words.length > 0) {
    const w = words[0];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w) || WRAPPERS.has(w)) {
      words.shift();
      continue;
    }
    if ((w === "uv" || w === "poetry" || w === "pipenv") && words[1] === "run") {
      words.splice(0, 2);
      continue;
    }
    if ((w === "pnpm" || w === "yarn") && words[1] === "exec") {
      words.splice(0, 2);
      continue;
    }
    if (/^python[\d.]*$/.test(w) && words[1] === "-m" && words[2]) {
      words.splice(0, 2);
      continue;
    }
    break;
  }
  const head = words[0] ?? "";
  const name = head.split(/[\\/]/).pop() ?? head;
  return { name, args: words.slice(1) };
}

export function analyzeCommand(commandLine: string): CommandInfo {
  const masked = (commandLine || "")
    .replace(/'[^']*'/g, "'Q'")
    .replace(/"(?:\\.|[^"\\])*"/g, '"Q"');
  const segments = masked
    .split(/&&|\|\||;|\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  // `false; echo done` style chains: ignore trailing commands that never fail.
  let segment = segments[segments.length - 1] ?? "";
  for (let i = segments.length - 1; i > 0; i--) {
    const { name } = stageWords(segments[i].split("|")[0]);
    if (["echo", "printf", "true", ":"].includes(name)) segment = segments[i - 1];
    else break;
  }
  const stages = segment.split("|").map((s) => s.trim()).filter(Boolean);
  const first = stageWords(stages[0] ?? "");
  const last = stageWords(stages[stages.length - 1] ?? "");
  const primary =
    stages.length > 1 && PASS_THROUGH.has(last.name) ? first : last;
  return { name: primary.name, args: primary.args, lastStageName: last.name };
}

const GREP_FAMILY = new Set(["grep", "egrep", "fgrep", "zgrep", "rg", "ag", "ack"]);

function isGrep(cmd: CommandInfo): boolean {
  return GREP_FAMILY.has(cmd.name) || (cmd.name === "git" && cmd.args[0] === "grep");
}

function isTestCommand(cmd: CommandInfo): boolean {
  const [a0 = "", a1 = ""] = cmd.args;
  switch (cmd.name) {
    case "npm":
    case "yarn":
    case "pnpm":
    case "bun":
      return a0 === "test" || a0 === "t" || (a0 === "run" && /^test/.test(a1)) || /^test:/.test(a0);
    case "node":
    case "deno":
      return cmd.args.includes("--test") || a0 === "test";
    case "go":
    case "cargo":
    case "dotnet":
    case "mvn":
    case "gradle":
    case "gradlew":
    case "./gradlew":
    case "make":
      return /^(?:test|nextest|verify|check)$/.test(a0);
    case "jest":
    case "vitest":
    case "mocha":
    case "ava":
    case "tap":
    case "pytest":
    case "py.test":
    case "unittest":
    case "rspec":
    case "phpunit":
    case "ctest":
      return true;
    case "playwright":
      return a0 === "test";
    default:
      return false;
  }
}

/** Splits a run_command result body into its exit code and command output. */
export function parseCommandResult(body: string): { exitCode: number | null; output: string } {
  const text = (body || "").replace(/\r\n?/g, "\n").trimStart();
  const m = text.match(/^Command exited with code (\d+)/);
  if (!m) return { exitCode: null, output: text };
  const idx = text.search(/Command output:\s*\n?/);
  const output = idx >= 0 ? text.slice(idx).replace(/^Command output:\s*\n?/, "") : "";
  return { exitCode: Number(m[1]), output };
}

// ---------------------------------------------------------------------------
// Output signal extractors
// ---------------------------------------------------------------------------

interface Extracted {
  kind: string;
  headline: string;
  detail: string | null;
  explanation: string | null;
  searchQuery: string | null;
}

function extractTypeScript(output: string): Extracted | null {
  const re = /^(.*?)(?:\s*[-:]\s*)?error (TS\d+):\s*(.+)$/gm;
  const hits: Array<{ loc: string; code: string; msg: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(output)) && hits.length < 50) {
    hits.push({ loc: m[1].trim(), code: m[2], msg: m[3].trim() });
  }
  if (hits.length === 0) return null;
  const h = hits[0];
  const more = hits.length > 1 ? ` (+${hits.length - 1} more)` : "";
  return {
    kind: "typescript",
    headline: `TypeScript ${h.code}: ${clip(h.msg, 130)}${more}`,
    detail: h.loc ? clip(h.loc, 160) : null,
    explanation:
      "The TypeScript compiler found type errors, so the build or test run stopped before running anything.",
    searchQuery: buildQuery(`TypeScript ${h.code}`, h.msg)
  };
}

function extractEslint(output: string): Extracted | null {
  const m = output.match(/^\s*\d+:\d+\s+error\s+(.+?)\s{2,}(@?[\w/-]+)\s*$/m);
  if (!m) return null;
  const total = output.match(/✖\s*(\d+)\s+problems?/);
  return {
    kind: "eslint",
    headline: `ESLint ${m[2]}: ${clip(m[1], 120)}`,
    detail: total ? `${total[1]} problem(s) reported` : null,
    explanation: "The linter reported rule violations and exited with a failure code.",
    searchQuery: `eslint ${m[2]}`
  };
}

function extractNpm(output: string): Extracted | null {
  const code = output.match(/npm (?:ERR!|error) code (\S+)/);
  if (!code) return null;
  const msg = lines(output)
    .map((l) => l.match(/^npm (?:ERR!|error) (?!code\b)(.+)$/)?.[1]?.trim())
    .find((l): l is string => Boolean(l && /[a-z]{3,}/i.test(l)));
  return {
    kind: "npm",
    headline: `npm error ${code[1]}${msg ? `: ${clip(msg, 120)}` : ""}`,
    detail: null,
    explanation: null,
    searchQuery: buildQuery(`npm ${code[1]}`, msg ?? "") ?? `npm error ${code[1]}`
  };
}

function extractPython(output: string): Extracted | null {
  if (!/Traceback \(most recent call last\)/.test(output)) return null;
  const all = lines(output).filter((l) =>
    /^[A-Za-z_][\w.]*(?:Error|Exception|Exit|Interrupt|Warning)\b(?::|$)/.test(l)
  );
  const last = all[all.length - 1];
  if (!last) return null;
  const [cls, ...rest] = last.split(":");
  const msg = rest.join(":").trim();
  return {
    kind: "python",
    headline: clip(last, 150),
    detail: null,
    explanation: null,
    searchQuery: buildQuery(`python ${cls}`, msg) ?? `python ${cls}`
  };
}

function extractNode(output: string): Extracted | null {
  const m = output.match(
    /^(?:Uncaught\s+)?((?:[A-Z][a-zA-Z]*)?Error)(?: \[([A-Z0-9_]+)\])?:\s*(.+)$/m
  );
  if (!m) return null;
  const code = m[2] ?? output.match(/code:\s*'([A-Z0-9_]{4,})'/)?.[1] ?? null;
  return {
    kind: "runtime_error",
    headline: clip(`${m[1]}${code ? ` [${code}]` : ""}: ${m[3]}`, 150),
    detail: null,
    explanation: null,
    searchQuery: code
      ? buildQuery(`node ${code}`, m[3]) ?? `node ${code}`
      : buildQuery(m[1], m[3])
  };
}

function extractGit(output: string): Extracted | null {
  const m = output.match(/^(fatal|error):\s*(.+)$/m);
  if (!m) return null;
  return {
    kind: "git",
    headline: `git ${m[1]}: ${clip(m[2], 130)}`,
    detail: null,
    explanation: null,
    searchQuery: buildQuery(`git ${m[1]}`, m[2])
  };
}

const NODE_TEST_NAME = /^✖ (?!failing tests:)(.+?)(?: \([\d.]+m?s\))?$/;
const JEST_TEST_NAME = /^✕ (.+?)(?: \(\d+ ?m?s\))?$/;
const PYTEST_NAME = /^FAILED (\S+)/;
const GO_TEST_NAME = /^--- FAIL: (\S+)/;

function extractTestFailures(output: string): Extracted | null {
  const count =
    output.match(/^ℹ fail (\d+)/m)?.[1] ??
    output.match(/Tests:\s+(\d+) failed/)?.[1] ??
    output.match(/Tests\s+(\d+) failed/)?.[1] ??
    output.match(/=+ .*?\b(\d+) failed/)?.[1] ??
    output.match(/^\s*(\d+) failing\b/m)?.[1] ??
    output.match(/test result: FAILED\. \d+ passed; (\d+) failed/)?.[1] ??
    null;
  const names: string[] = [];
  for (const l of lines(output)) {
    const name =
      l.match(NODE_TEST_NAME)?.[1] ??
      l.match(JEST_TEST_NAME)?.[1] ??
      l.match(PYTEST_NAME)?.[1] ??
      l.match(GO_TEST_NAME)?.[1];
    if (name && !names.includes(name)) names.push(name);
    if (names.length >= 3) break;
  }
  if (count === null && names.length === 0) return null;
  const n = count !== null ? Number(count) : names.length;
  if (count !== null && n === 0) return null;
  return {
    kind: "tests_failed",
    headline: `${n} test${n === 1 ? "" : "s"} failed`,
    detail: names.length > 0 ? clip(names.join(" · "), 220) : null,
    explanation:
      "The test run finished but some tests failed. During test-driven development this is often deliberate (the test is written before the fix); check whether a later run passes.",
    searchQuery: null
  };
}

const SIGNAL_LINE =
  /\b(?:error|errors|fatal|failed|failure|exception|panic|denied|not permitted|permission|cannot|could not|couldn't|unable to|not found|no such file|traceback|invalid)\b/i;
const NOT_A_SIGNAL = /\b0 (?:errors?|failures?|failed)\b|\bno errors?\b|^\s*#|^\d+:\s/i;

function extractGeneric(output: string, cmdName: string): Extracted | null {
  const signal = lines(output).find((l) => SIGNAL_LINE.test(l) && !NOT_A_SIGNAL.test(l));
  if (!signal) return null;
  return {
    kind: "command_failed",
    headline: clip(signal, 150),
    detail: null,
    explanation: null,
    searchQuery: looksSearchable(signal) ? buildQuery(cmdName, signal) : null
  };
}

// ---------------------------------------------------------------------------
// Exit-code meanings
// ---------------------------------------------------------------------------

const SHELL_EXIT: Record<number, { headline: string; explanation: string }> = {
  124: {
    headline: "Timed out",
    explanation: "The command was stopped because it ran longer than its time limit."
  },
  126: {
    headline: "Not executable (permission denied)",
    explanation: "The file exists but could not be executed — usually a missing execute permission."
  },
  127: {
    headline: "Command not found",
    explanation: "The shell could not find this program. It is not installed or not on PATH in this environment."
  },
  130: {
    headline: "Interrupted",
    explanation: "The command was cancelled (Ctrl-C / SIGINT) before it finished."
  },
  137: {
    headline: "Killed",
    explanation: "The process was force-killed (SIGKILL), most often because it ran out of memory or was stopped externally."
  },
  139: {
    headline: "Crashed (segmentation fault)",
    explanation: "The program crashed on an invalid memory access."
  },
  143: {
    headline: "Terminated",
    explanation: "The process was asked to stop (SIGTERM), e.g. by a timeout or cancellation."
  }
};

const CURL_EXIT: Record<number, string> = {
  6: "Could not resolve host",
  7: "Could not connect to server",
  22: "Server returned an HTTP error (4xx/5xx)",
  28: "Request timed out",
  35: "TLS/SSL handshake failed",
  52: "Server sent an empty reply",
  56: "Connection was reset",
  60: "TLS certificate could not be verified"
};

// ---------------------------------------------------------------------------
// Public triage entry points
// ---------------------------------------------------------------------------

function expected(kind: string, headline: string, explanation: string, detail: string | null = null): ErrorTriage {
  return { verdict: "expected", kind, headline, detail, explanation, searchQuery: null };
}

/** Triage for a shell command that exited with a non-zero code. Returns null for exit code 0. */
export function triageCommandFailure(
  commandLine: string,
  exitCode: number,
  output: string
): ErrorTriage | null {
  if (exitCode === 0) return null;
  const cmd = analyzeCommand(commandLine);
  const out = (output || "").replace(/\r\n?/g, "\n");
  const hasOutput = out.trim().length > 0;
  const name = cmd.name || "command";

  // 1. Commands whose non-zero exit is a normal answer, not a failure.
  //    Any error-looking output (e.g. from an earlier pipeline stage) disqualifies this.
  const outputLooksBroken = lines(out).some((l) => SIGNAL_LINE.test(l) && !NOT_A_SIGNAL.test(l));
  if (exitCode === 1 && !outputLooksBroken) {
    if (isGrep(cmd) || (GREP_FAMILY.has(cmd.lastStageName) && !hasOutput)) {
      return expected(
        "no_match",
        "No matches found",
        `${GREP_FAMILY.has(cmd.lastStageName) ? cmd.lastStageName : name} exits with code 1 when nothing matches the pattern. This is a normal result, not a failure.`
      );
    }
    if (
      ["diff", "cmp", "colordiff"].includes(name) ||
      (name === "git" && cmd.args[0] === "diff" && cmd.args.some((a) => a === "--exit-code" || a === "--quiet"))
    ) {
      return expected(
        "differences",
        "Differences found",
        `${name === "git" ? "git diff" : name} exits with code 1 when the inputs differ. This is a normal result, not a failure.`
      );
    }
    if (["test", "[", "[["].includes(name)) {
      return expected("condition_false", "Condition was false", "A shell test evaluated to false. This is a normal result, not a failure.");
    }
    if (["which", "pgrep", "pidof", "hash", "type"].includes(name) || (name === "command" && /^-[vV]$/.test(cmd.args[0] ?? ""))) {
      return expected(
        "probe_not_found",
        "Not found (availability check)",
        "The agent was checking whether something exists or is running, and it was not. This is a normal answer to the check."
      );
    }
  }

  // 2. Shell-level / signal exit codes.
  const shell = SHELL_EXIT[exitCode];
  if (shell) {
    const missing = exitCode === 127 ? out.match(/(\S+): (?:command )?not found/)?.[1] : null;
    return {
      verdict: "error",
      kind: `exit_${exitCode}`,
      headline: missing ? `Command not found: ${missing}` : `${shell.headline} (${name})`,
      detail: null,
      explanation: shell.explanation,
      searchQuery: null
    };
  }

  // 3. Known tools with recognizable output.
  if (name === "curl" && CURL_EXIT[exitCode]) {
    return {
      verdict: "error",
      kind: "curl",
      headline: `curl: ${CURL_EXIT[exitCode]}`,
      detail: null,
      explanation: null,
      searchQuery: null
    };
  }

  const extracted =
    extractTypeScript(out) ??
    (isTestCommand(cmd) ? extractTestFailures(out) : null) ??
    extractEslint(out) ??
    extractNpm(out) ??
    extractPython(out) ??
    (name === "git" ? extractGit(out) : null) ??
    extractNode(out) ??
    extractGeneric(out, name);

  if (extracted) {
    return { verdict: "error", ...extracted };
  }

  const tail = lines(out).slice(-2).join(" · ");
  return {
    verdict: "error",
    kind: "command_failed",
    headline: `${name} exited with code ${exitCode}`,
    detail: tail ? clip(tail, 200) : null,
    explanation: null,
    searchQuery: null
  };
}

function sentenceHead(text: string): { headline: string; rest: string } {
  const m = text.match(/^(.{8,160}?[.!?])(?:\s|$)/);
  if (m) return { headline: m[1], rest: text.slice(m[1].length).trim() };
  return { headline: clip(text, 150), rest: "" };
}

/** Extracts the human message from an MCP-style JSON error result, if the body is one. */
function mcpErrorText(body: string): string | null {
  const t = body.trim();
  if (!t.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(t) as { content?: Array<{ text?: unknown }> };
    const text = (parsed.content ?? [])
      .map((c) => (typeof c?.text === "string" ? c.text : ""))
      .join(" ")
      .trim();
    return text || null;
  } catch {
    return null;
  }
}

/** Triage for a tool call that failed without a shell exit code (status ERROR, MCP isError, denied, …). */
export function triageToolFailure(toolName: string, body: string): ErrorTriage {
  let text = (mcpErrorText(body) ?? body ?? "").replace(/\s+/g, " ").trim();
  let prev = "";
  while (text !== prev) {
    prev = text;
    text = text.replace(/^encountered error in (?:step|tool) execution\s*:\s*/i, "").trim();
  }
  if (!text) {
    return {
      verdict: "error",
      kind: "tool_error",
      headline: "Tool returned an error",
      detail: null,
      explanation: null,
      searchQuery: null
    };
  }

  const known = explainToolError(text, toolName);
  const hook = text.match(/^tool call denied by pre-tool hook\s*:\s*/i);
  const body2 = hook ? text.slice(hook[0].length) : text;
  const { headline, rest } = sentenceHead(body2);

  if (known?.isAntigravityInternal) {
    return {
      verdict: "error",
      kind: `internal_${known.title.toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, "")}`,
      headline: hook ? `Blocked by hook: ${headline}` : headline,
      detail: rest ? clip(rest, 220) : null,
      explanation: known.explanation,
      searchQuery: null,
      internal: true
    };
  }

  const prefix = toolName.startsWith("mcp_") ? toolName.replace(/^mcp_/, "").split("_")[0] : toolName;
  return {
    verdict: "error",
    kind: "tool_error",
    headline,
    detail: rest ? clip(rest, 220) : null,
    explanation: known?.explanation ?? null,
    searchQuery: looksSearchable(text) ? buildQuery(prefix, headline) : null
  };
}

const EXPECTED_FAILURE_TAKE =
  /\b(?:as expected|fails? as expected|expected (?:to )?fail(?:ure|ing|s)?|(?:this|that|the) (?:failure|error) is expected|red phase|failing test first|tests? (?:should|to) fail first)\b/i;

/**
 * Downgrades a test/command failure to "expected" when the agent's very next
 * message says so (e.g. "the test fails as expected" during TDD).
 */
export function applyAgentTake(triage: ErrorTriage, agentTake: string | null): ErrorTriage {
  if (
    !agentTake ||
    triage.verdict !== "error" ||
    !["tests_failed", "command_failed"].includes(triage.kind) ||
    !EXPECTED_FAILURE_TAKE.test(agentTake)
  ) {
    return triage;
  }
  return {
    ...triage,
    verdict: "expected",
    explanation:
      "The agent's next message says this failure was expected (for example, a test written before the fix)."
  };
}
