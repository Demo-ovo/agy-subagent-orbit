# AGENTS.md — Repository Instructions for Codex

This repository builds **Subagent Orbit (`subagent-orbit`)**, an Antigravity 2.0 MCP App plugin that renders a **pure-visual, cinema-grade animated telemetry showcase** in the Antigravity side pane (`aux_pane`) and left sidebar (`global`).

## Authoritative Specification

Read **`SPEC.md`** completely before writing any code. Every Antigravity protocol detail, hook payload contract, MCP App SEP-1865 requirement, `transcript.jsonl` parsing rule, external subagent schema (`claude-subagent`, `dsh-subagent`), and motion-design requirement is self-contained inside `SPEC.md`. Do **not** guess Antigravity internals or assume access to external files outside this repo.

## Core Product Philosophy (Non-Negotiable)

1. **Pure Visual Ornament & Motion Showcase ("纯观赏、高级感")**
   - This plugin is **strictly visual**. The user already uses another plugin to inspect call history, prompts, and logs.
   - **DO NOT** build log dumps, prompt/response viewers, JSON inspectors, CRUD forms, draft editors, or chat-dispatch controls.
   - **DO NOT** add `rules/AGENTS.md` or model-prompt bloat. The plugin must remain near-zero token overhead for the host agent.
   - Pour maximal craft into **60fps physics-driven motion graphics, precision optical aesthetics (Observatory / Linear / Apple Spatial HUD — never garish cheap neon), responsive `320px–560px` narrow side-pane composition, smooth idle breathing state, and a built-in Demo Symphony preview mode**.
2. **Unified Built-in + External Subagent Coverage**
   - Visualize BOTH Antigravity built-in subagents (`self`, `research`, `browser`, `image-generator`, custom `agents/*.md`, `define_subagent`, `run_workflow`) AND external MCP subagents (`claude-subagent` / `subagent_claude`, `dsh-subagent` / `subagent_dsh`, plus extensible `adapters.json`).
   - Support **nested multi-level trees** (e.g., `Main Core -> AGY self -> Claude / DSH`).
3. **Cross-Platform Runtime (Developed on Linux, Runs on Windows + macOS + Linux)**
   - Primary end-user target is **Windows 11 + Node.js v24 (ESM)**, with full compatibility on Linux (including this Codex sandbox) and macOS.
   - **Zero native C++ addons** (no `better-sqlite3`, no `node-gyp`). Use pure Node ESM + append-only NDJSON + atomic temp-file JSON writes.
   - Never rely on `bash` / `.sh` scripts in `mcp_config.json` or `hooks.json` — invoke `node` directly.
   - Always use `node:path` + `fileURLToPath` safely for `file://` URIs and Windows/POSIX paths, and explicit `'utf8'` encoding.

## Mandatory Technical Guardrails

1. **`hooks.json` MUST be at the repository/plugin root** (never inside `hooks/hooks.json`).
2. **Lazy MCP unwrapping**: External subagents (`subagent_claude`, `subagent_dsh`) are normally invoked via `call_mcp_tool` (`args.ServerName`, `args.ToolName`, `args.Arguments`). Both `hook-telemetry.mjs` and `transcript-parser.mjs` MUST match both `call_mcp_tool` and direct tool names (`mcp_*`, `subagent_*`).
3. **`PostToolUse` has NO tool result**: Pair hook events with `transcript.jsonl` (and lazy line lookup in `transcript_full.jsonl` when `truncated_fields` is present) to recover child `conversationId`, external `sessionId`, `costUsd`, `turns`, `stopReason`, and nested child transcripts.
4. **Double-encoded `transcript.jsonl` args**: `PLANNER_RESPONSE.tool_calls[].args` values may be JSON-encoded strings (e.g., `"\"foo\""`). Always run a safe recursive unwrapper.
5. **Passive `PreToolUse` safety**: Never emit `{"decision": "allow"}` blindly on dangerous permission modes (`danger-full-access`). Emit `{}` for pure passive observation and always fail-open inside `try/catch` in `<30ms`.
6. **MCP App lifecycle**:
   - Serve `dist/app.html` at `ui://subagent-orbit/app.html` with MIME `text/html;profile=mcp-app`, bundled as ONE self-contained HTML file via Vite + `vite-plugin-singlefile` (zero external CDN requests; default CSP is `default-src 'none'`).
   - Use `@modelcontextprotocol/ext-apps` (`App`, `applyDocumentTheme`, `applyHostStyleVariables`). Register `ontoolinput`, `ontoolresult`, `onhostcontextchanged` **before** `await app.connect()`.
   - `open_subagent_orbit` MUST accept `{}` (all params optional) and keep `CallToolResult` well under 100 KB.
   - No reliance on `localStorage` or `ui/resource-teardown`.

## Required Verification Before Completing

Run and ensure all pass:
1. `npm run build` — produces single self-contained `dist/app.html` (< 1 MiB, zero external URLs).
2. `npm test` / `node scripts/smoke-test.mjs` — verifies:
   - MCP stdio `initialize` -> `tools/list` -> `resources/read` (`text/html;profile=mcp-app`) -> `tools/call` (`open_subagent_orbit` with `{}` and `orbit_get_scene`).
   - Hook script (`scripts/hook-telemetry.mjs`) handling `SessionStart`, `PreToolUse` (built-in + `call_mcp_tool` Claude/DSH), `PostToolUse`, `Stop` in `< 50ms` with valid JSON stdout.
   - Transcript parser handling double-encoded args, `truncated_fields` fallback to `transcript_full.jsonl`, `[claude-subagent]` / `[dsh-subagent]` metadata footers, and recursive nested child conversations.
   - Graceful degradation when `ConversationService` env vars or local binaries are unavailable.
