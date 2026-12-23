---
name: flight-recorder
description: Inspect and explain what tasks, tools, skills, plugins, MCP servers, models, and subagents built a project or ran in a chat, including most token-hungry plugins and standalone skills (rolled up without sub-skills or methods), per-model usage percentages, orchestrator model switches, why tokens and cache reads grew, exact Fresh + Output & token shares (on Google AI Plans and Business / Gemini Enterprise) or estimated USD costs (on Pay-as-you-go), and how wall-clock time was spent across steps. Use whenever the user asks about token usage, token-hungry plugins or skills, model mix or switches, cache hit ratio, quota burn, cost, slow steps, project build history, or asks to open Flight Recorder.
license: MIT
compatibility: Requires Node.js >= 22.15.0 (built-in node:sqlite) and read access to local Antigravity transcripts.
---

# Flight Recorder Skill

Use the `flight-recorder_recorder` MCP tools to inspect real transcript and lifecycle-hook telemetry stored in SQLite—never guess token counts, model percentages, costs, or timing from memory.

## When to Open the Interactive Dashboard

Call `open_flight_recorder` when the user wants a visual overview, timeline waterfall, or interactive exploration of projects or chats:

- Call with `{}` to open the default view (all projects or most recent activity).
- Pass `projectPath` to open directly on a specific workspace project.
- Pass `conversationId` to open directly on a specific chat's waterfall, model mix, and token breakdown.

In the **Antigravity App**, include the clickable `sidecar://` pill returned by `open_flight_recorder` in your reply (for example `[Flight Recorder](sidecar://flight-recorder/dashboard/)`) so Antigravity opens or toggles the interactive Sidecar dashboard in the side panel directly. Do **not** emit `sidecar://` links in Antigravity CLI (`agy`) or headless runs.

## Answering Specific Questions in Chat

1. **List tracked projects & global plugin/skill leaderboard**: Call `list_projects` to discover tracked workspaces, live `[Running]` indicators, chat/Swarm counts, per-model usage percentages, total tokens, cache hit ratios, calibrated context health (`% <80% ceiling`, `≥80%` / `≥95%` ceiling alerts, true compaction count), active time, estimated USD (Pay-as-you-go) or exact **Window Share** & **Fresh + Output** (Google AI Plans / Business / Gemini Enterprise), and the global **Most Token-Hungry Plugins & Skills** ranking.
2. **Whole-project audit** ("What plugins/skills built this project?", "Which models or plugins used the most tokens?", "Was Swarm used?"): Call `get_project_summary` with `projectPath` (or `projectName`). Report the exact tasks/chats (including live `[Running]` / `[Killed]` status), Swarm run counts and worker rollups, per-model breakdown (with thinking vs. response token splits when available), calibrated context health, rolled-up **Most Token-Hungry Plugins & Skills**, tools, subagent rollups, files touched, and top drivers.
3. **Single-chat breakdown** ("What happened in this chat?", "When did the orchestrator switch models?", "Break down turn by turn"): Call `get_chat_analysis` with `conversationId` (or `projectPath` to inspect its latest chat). If the chat ran in Swarm mode (`swarmRole`), explicitly note whether it was a Swarm coordinator or Swarm worker, report combined coordinator + worker totals and worker roster roles, and cite turn numbers, per-model breakdown, parent-first plugin/skill share of spend or context tokens & active time, orchestrator model switch steps and triggers, exact `input_tokens`, `cache_read_tokens`, `output_tokens` (including thinking vs. response token breakdown when present), calibrated context ceiling & headroom, cache hit %, live `[Running]` / `[Killed]` status, `.db`-only telemetry notes when no transcript log exists, and active vs. idle time.
4. **Skill & plugin optimization drill-down** ("Which plugin caused 90% of my time and spend?", "Drill into Superpowers sub-skills", "How can I optimize our skills and tools?"): Call `get_skill_optimization` (optionally passing `pluginOrSkill`, `projectPath`, or `conversationId`). Always lead with the **parent plugin or top-level skill** share of spend (Pay-as-you-go) or context tokens (Google AI Plans / Business / Gemini Enterprise) and active time before breaking down its child sub-skills/tools, instruction markdown carry vs. execution output tokens, unused skill loads, duplicate `SKILL.md` reads, and prescriptions.
5. **Root-cause diagnosis** ("Why did this use so many tokens?", "Why was this slow?"): Call `explain_bottlenecks` with `projectPath` or `conversationId`. Present the ranked findings with step indices, direct vs. compounded cache carry tokens, calibrated per-chat context ceiling warnings (`≥80%` warning / `≥95%` critical), true context compactions (`-Xk` reclaimed, distinct from prompt cache TTL or prefix misses), unused or high-overhead skills, tool retry thrash, subagent delegation candidates, cache-miss indicators, model-switch impact, and slowest model/tool durations (including thinking vs. reply output split).

## Setting Up Remote SSH Auto-Sync (Antigravity Automation)

Remote host auto-sync over SSH works for any remote Linux host running Antigravity (whether used via **Remote Control** / `agy` CLI or **Connect to SSH Host…**), and requires passwordless SSH key login (`ssh-agent`, verifiable via `ssh -o BatchMode=yes <target> true`). `sync-remote.mjs` tests passwordless login upfront and never prompts for passwords—if key auth or host-key trust is missing, it stops gracefully with an explanation.

When the user asks to set up remote SSH syncing or clicks **Set Up Automation in Chat** in Flight Recorder:

1. Call `open_flight_recorder` (if not already called) to read the dynamic `syncScriptPath`, `dataDir`, and `savedRemoteHosts` from `structuredContent` — **never hardcode** OS-specific paths, home directories, or Node binary paths.
2. If `savedRemoteHosts` is empty, ask the user for their SSH target(s) (for example `ubuntu@10.0.0.5` or an alias from `~/.ssh/config`), or let them add hosts in **Flight Recorder → Remotes**. If they provide target(s) in chat, save them with `node "<syncScriptPath>" <target> --mode raw --save`.
3. Create the **disabled** native Antigravity scheduled Automation by running `node "<syncScriptPath>" --install-automation` (optionally passing `--schedule "<cron>"` and `--timezone "<IANA>"` if the user requested a custom cadence or timezone). The script dynamically resolves the stable `node` binary, absolute script path, host IANA timezone, and OS data directory across macOS, Linux, and Windows, and writes `~/.gemini/config/sidecars/flight-recorder-remote-sync/sidecar.json` without modifying `config.json`.
4. Never edit `config.json` or auto-enable the automation. Emit `<automation-card sidecar-id="flight-recorder-remote-sync"></automation-card>` on its own line so the user can enable it and test with **Run Now** directly from chat or Antigravity's **Automations** dashboard.

## Grounding & Accuracy Rules

- **Report rolled-up plugin and standalone skill names**: When reporting the most token-hungry plugins or skills, roll plugin sub-skills (e.g., Superpowers skills), plugin CLIs, and plugin/MCP server methods up to the top-level plugin display name—never list internal sub-skill or method names.

- **Cite exact evidence**: Mention the step index, tool/skill name, byte size, and exact token/duration numbers returned by the tools.
- **Keep active time vs. idle time separate**: Clearly distinguish active agent execution (`model` + `tool wall` + `subagent`/`worker`) from user wait/idle gaps between turns and Swarm board parking (`swarm_wait`).
- **Honor the active billing plan & be transparent about pricing**:
  - When `billingPlan` is `"google_ai"` (**Individual / Google AI Plans**) or `"enterprise"` (**Business / Gemini Enterprise**), report **Fresh + Output** and exact token shares (`Window Share`, `Project Share`, `Context Share`) with USD hidden—do **not** invent dollar estimates or warn about `Unpriced` models.
  - When `billingPlan` is `"payg"` (**Pay-as-you-go / API**), if `unpricedModels` is non-empty or `estimatedCostUsd` is `null`, state which model(s) are `Unpriced` and tell the user they can set per-1M rates in Flight Recorder's **Pricing** modal—never invent a dollar figure for an unpriced model.
