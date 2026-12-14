# Subagent Orbit (`subagent-orbit`) — Complete Self-Contained Specification

> **Self-Contained Guarantee**: This specification contains 100% of the Antigravity 2.0 plugin, MCP App (SEP-1865), Lifecycle Hooks, `transcript.jsonl`, and external subagent (`claude-subagent` / `dsh-subagent`) protocol details required to implement, build, and test the plugin inside an isolated cloud environment (such as OpenAI Codex Web) without accessing any external local host files.

---

## 1. Product Vision & Strict Scope Boundary

### 1.1 Positioning
**Subagent Orbit** is a **pure-visual, cinema-grade animated telemetry showcase** for Antigravity 2.0, living natively inside the **side pane (`aux_pane`)** (with a full-page **left sidebar (`global`)** mode).

Its sole mission is to make multi-agent orchestration **visibly alive, tactile, and unmistakably high-craft** — akin to an Apple Spatial Observatory HUD, Linear precision motion, or Teenage Engineering hardware instrumentation — while unifying **both built-in Antigravity subagents and external MCP subagents** onto one living kinetic canvas.

### 1.2 Explicit Non-Goals (Do NOT Build These)
The user already has a separate tool for inspecting call history and context. Therefore, this plugin is **strictly ornamental & visual**:
- **NO** prompt text viewers, assistant output viewers, or raw JSON inspectors.
- **NO** scrollable call-history log lists or heavy click-to-open side drawers.
- **NO** visual DAG editors, draft creation forms, or chat dispatch (`app.sendMessage`) pipelines.
- **NO** `rules/AGENTS.md` prompt rules (zero system-prompt token overhead on the user's conversations).
- **NO** external CDN assets, Google Fonts, or runtime network fetches (must work offline inside `default-src 'none'` CSP).

---

## 2. Art Direction & Motion Engineering Blueprint

### 2.1 Aesthetic Philosophy ("Precision Observatory Luxury")
Avoid garish rainbow neon, cluttered boxes, or generic dashboard chrome. Aim for **optical depth, fine architectural hairlines, controlled luminous bloom, and spring-physics fluidity**:

- **Dark Mode (Signature Obsidian Look)**:
  - Deep obsidian base derived from `--color-background-primary` (fallback `#080A0F`) layered with a subtle radial observatory vignette (`#0E1320` at center fading into `#06080D`).
  - Ultra-subtle micro-dot architectural grid (`rgba(255,255,255,0.035)`, 24px spacing) and slowly drifting ambient star-motes.
  - Translucent frosted-glass node orbs/capsules (`backdrop-filter: blur(12px)`, 1px hairline border with top specular highlight `rgba(255,255,255,0.12)`).
  - Soft radial aura glow behind active nodes (layered canvas radial gradients, never harsh saturated drop-shadows).
- **Light Mode (Frosted Porcelain Look)**:
  - Warm gallery alabaster derived from `--color-background-primary` (fallback `#F7F8FA`) with subtle ceramic radial warmth.
  - Crisp hairline technical arcs (`rgba(15,23,42,0.08)`), translucent porcelain capsules (`rgba(255,255,255,0.78)`), soft diffused ambient shadows, and refined jewel-toned accents.
- **Theme Synchronization**:
  - Dynamically tracks AGY `dark`/`light` theme switches live via `app.onhostcontextchanged` + `applyDocumentTheme` + `applyHostStyleVariables`.

### 2.2 Provider Material Signatures (Color & Glyph System)

| Provider / Agent Type | Signature Gradient / Primary Color | Compact Geometric Glyph (Inline SVG) |
| :--- | :--- | :--- |
| **Root Core** (Main AGY Conversation) | Dark: Pearl Platinum `#E2E8F0` / `#F8FAFC`<br>Light: Obsidian Ink `#1E293B` | Concentric 4-point star / core diamond |
| **AGY `self`** | Electric Iris `#6366F1` -> `#818CF8` | Nested diamond / twin rings |
| **AGY `research`** | Glacial Cyan `#06B6D4` -> `#38BDF8` | Precision compass / lens reticle |
| **AGY `browser`** | Luminous Azure `#3B82F6` -> `#60A5FA` | Meridian globe wireframe |
| **AGY `image-generator`** | Iridescent Orchid `#C084FC` -> `#F472B6` | Aperture prism / sparkle |
| **AGY Custom / `run_workflow`** | Royal Amethyst `#8B5CF6` -> `#A78BFA` | Hexagon lattice / workflow nodes |
| **External `Claude Code`** (`subagent_claude`) | Terracotta Copper Gold `#E07A5F` -> `#F59E0B` | Warm radial starburst |
| **External `DeepSeek DSH`** (`subagent_dsh`) | Emerald Jade Prism `#10B981` -> `#34D399` | Faceted prism wave |
| **Generic External MCP** (`adapters.json`) | Champagne Titanium `#94A3B8` -> `#CBD5E1` (or adapter's custom `color`) | Modular socket / ring |

### 2.3 Hybrid 60fps Rendering Architecture (Narrow Side-Pane First: `320px–560px`)
Use a **two-layer synchronized viewport** filling `100vw × 100vh`:
1. **Layer 1 — HiDPI HTML5 `<canvas>` (`devicePixelRatio` scaled)**:
   - Renders ambient architectural dot-grid & floating micro-motes.
   - Renders curved luminous Bézier energy filaments, orbital tracks, and radial tethers.
   - Runs a lightweight **particle & shockwave physics engine** (`requestAnimationFrame` with delta-time clamping):
     - Continuous **photon data packets** gliding smoothly along active filaments (`t ∈ [0, 1]` eased cubic Bézier sampling with glowing tail trails).
     - **Expanding concentric shockwave ripples** on spawn, message impact, and completion absorption.
     - **Ambient sonar pulses** in Orbital Radar mode.
     - **Glowing plasma streaks** in Pulse Ribbon mode.
   - Respects `document.hidden` (pauses RAF when tab hidden) and `prefers-reduced-motion` (reduces particle velocity/density gracefully).
2. **Layer 2 — Crisp SVG / HTML Optical Nodes & Floating Chrome**:
   - Positioned in exact coordinate sync with the Canvas layer (shared camera transform: pan + zoom + smooth spring interpolation when switching modes or auto-fitting!).
   - Every node is ultra-compact (circular orb + sleek floating micro-label OR compact `148px × 44px` glass pill depending on mode):
     - **ONLY allowed text on a node**: short label (Role or Agent Type, max 16 chars, ellipsis) + micro status line (`CLAUDE · 06.4s` in `tabular-nums`, `10px`).
     - Animated SVG orbital ring while `running`, subtle steady beacon dot while `idle` (resumable/alive), crystalline ring check on `completed`, soft desaturation on `killed`/`error`.
   - **Auto-Fade Minimal Chrome**:
     - A single translucent floating top bar (`32px` height, `top: 10px`, `left: 10px`, `right: 10px`) that rests at `opacity: 0.42` and glides to `opacity: 1` on hover:
       - Left: Tiny session dot + minimal session selector pill (only when multiple sessions exist) + live `LIVE` / `STANDBY` / `DEMO` pulsing dot.
       - Center: 3 icon-only segmented buttons switching visual modes (**Constellation** / **Orbital Radar** / **Pulse Ribbon**).
       - Right: 3 micro health LEDs (`AGY`, `C`, `D` — glowing green/amber/dim) + **`✦` Demo Symphony** toggle button + **`⟲` Fit** icon button.

### 2.4 Three Switchable Pure-Visual Modes (Smooth Morph Transitions)

1. **`Constellation` (`星轨拓扑` — Default)**
   - Vertical-first layered topology tailored for narrow `320px–560px` side panes:
     - Root Core anchored near top-center with subtle breathing concentric halo rings.
     - Depth 1 subagents arranged symmetrically on a gentle arc/layer below Core; Depth 2+ nested subagents (e.g., `AGY self` spawning `Claude` / `DSH`) radiate cleanly beneath their parent hub.
     - Smooth spring interpolation (`stiffness/damping` per-node `(x, y)` springs) whenever new nodes enter or layout rebalances — never abrupt teleporting!
     - Pan (drag canvas) + Zoom (wheel) + double-click empty space to smoothly spring back to Fit View.
2. **`Orbital Radar` (`星环轨道` — Pure Geometric Kinetic Art)**
   - Root Core centered dead-middle of the pane with concentric hairline precision radar rings + rotating degree ticks.
   - Inner orbital ring: AGY built-in / custom subagents orbiting slowly (`running` accelerates smoothly with a curved luminous comet tail; `idle`/`completed` glides serenely).
   - Outer orbital ring (dashed hairline track): External subagents (`Claude`, `DSH`, custom MCP), connected by subtle curved gravitational tethers to either Core or their spawning built-in subagent!
   - Every new event emits an expanding circular sonar ping from the center.
3. **`Pulse Ribbon` (`流体脉冲丝带` — Live Concurrency Visualizer)**
   - Sleek vertical stack of horizontal glowing energy ribbons representing each subagent's live execution span relative to the conversation timeline.
   - Running ribbons feature an animated glowing plasma leading edge + trailing micro-sparks; message/resume events render luminous diamond nodes along the ribbon; parallel overlap across `AGY + Claude + DSH` becomes an immediately legible visual symphony.

### 2.5 Signature Event-Driven Motion Choreography

Every telemetry event triggers a distinct visual signature (driven by `recentEvents[]` with monotonic `eventId` so animations fire exactly once per event):

| Lifecycle Event | Visual Choreography |
| :--- | :--- |
| **`standby`** (0 subagents yet) | **Living Dormant Core**: centered breathing platinum orb surrounded by slow counter-rotating Swiss observatory dial ticks, hairline orbital rings, and faint drifting micro-motes. Bottom whisper caption: `STANDBY · LISTENING` (`10px`, letter-spacing `0.18em`, `opacity: 0.45`). Never show a plain "Empty state" box! |
| **`spawn`** (`invoke_subagent` / `subagent_claude` / `subagent_dsh` / `run_workflow`) | A luminous energy filament shoots out from Parent -> Child over `380ms` (eased), followed by spring pop-in (`scale 0.55 -> 1.05 -> 1.0`) and a provider-colored arrival ripple. |
| **`running`** (continuous) | Smooth stream of photon particles along the Parent <-> Child filament; sweeping orbital progress ring around the node emblem; gentle breathing aura (`2.6s` sine wave); live monotonic `tabular-nums` timer (`04.2s`). |
| **`message` / `resume`** (`send_message` / `resumeSessionId`) | A fast high-luminance comet fires along a curved harmonic arc between Parent and Target, triggering a crisp expanding **impact shockwave ring** on arrival + subtle counter badge (`×2`). |
| **`fork`** (`forkSession: true`) | **Mitosis split**: new sibling orb emerges directly from the source Claude session node along a dashed silver-amber fork arc with twin ripple rings. |
| **`completed` / `idle`** | A serene **return energy wave** glides Child -> Parent Core, triggering a soft platinum **absorption ring** on Core. Child settles into calm steady glow (`idle`, alive/resumable) or crystalline stillness (`completed`). |
| **`error` / `killed`** | Brief muted crimson fracture ring (`error`) or smooth saturation fade + subtle dashed ring (`killed`), never loud error boxes. |

### 2.6 Micro-Hover Lineage Highlight (Zero Heavy Drawers)
- Hovering any node:
  - Highlights its entire ancestor-to-descendant lineage path (edges glow brighter, unrelated nodes gently dim to `opacity: 0.32`).
  - Displays a tiny floating frosted-glass **Micro-Pill** near the node (max 2 compact lines, zero prose):
    - Line 1: `<Role> · <Provider>`
    - Line 2: `<Model> · <Duration> · <Turns> · <$Cost>` (only showing present fields, e.g., `fable · 12.4s · 3 turns · $0.018`).
- Clicking empty canvas clears focus. **No drawers, no log panels, no modals.**

### 2.7 Built-In Demo Symphony Mode (`✦`)
- Clicking the subtle `✦` sparkle icon in the top-right toolbar launches a **choreographed 18-second looping/one-shot multi-agent symphony** using the exact same rendering & particle engine:
  - `t=0.0s`: Root Core awakens with sonar pulse.
  - `t=0.8s`: Parallel fan-out spawns `AGY Research` (Cyan) + `AGY Browser` (Azure) + `AGY Self` (Iris).
  - `t=2.5s`: Nested fan-out — `AGY Self` spawns `Claude Code` (Copper Gold) and `DeepSeek DSH` (Emerald Jade) simultaneously!
  - `t=5.5s`: `send_message` comet fires from Core -> `AGY Research` (shockwave impact).
  - `t=7.5s`: `AGY Browser` completes (return energy wave -> Core absorption ring).
  - `t=9.0s`: `Claude Code` forks (`forkSession` mitosis split into sibling `Claude Audit`).
  - `t=12.5s`: `DSH` resumes (`resumeSessionId` comet pulse) then completes; `Claude` pair converges back into `AGY Self`.
  - `t=15.5s`: `AGY Research` and `AGY Self` converge cleanly into Core; entire constellation rests in serene crystalline harmony.
- **Auto-Yield**: The moment a real live subagent event arrives from telemetry while in Demo Mode, the UI smoothly fades out Demo Mode and snaps into Live Mode with the real session!

---

## 3. Antigravity 2.0 Platform Contracts (100% Self-Contained Reference)

### 3.1 Plugin Directory & Discovery
Antigravity automatically discovers any directory under `~/.gemini/config/plugins/<dir>/` (Windows: `%USERPROFILE%\.gemini\config\plugins\<dir>\`) that contains `plugin.json`. No separate install command is required.

#### `plugin.json` Strict Schema
**WARNING**: Do **NOT** include unknown top-level keys (they are silently dropped). Only use the documented keys:

```json
{
  "name": "subagent-orbit",
  "displayName": "Subagent Orbit",
  "version": "0.1.0",
  "description": "Pure-visual kinetic observatory for Antigravity built-in and external MCP subagents (Claude Code, DSH, custom adapters) in the side pane.",
  "logo": "assets/logo.svg",
  "suggestedPrompts": [
    "Open Subagent Orbit in the side pane",
    "Show the live subagent visualization panel",
    "Preview the Subagent Orbit observatory"
  ]
}
```
- `logo`: relative path (`.svg` / `.png`), square (`>= 128x128`), high contrast for both light & dark themes, ~10% inner margin.

#### `mcp_config.json`
`${PLUGIN_ROOT}` expands to the plugin directory; `${PLUGIN_DATA}` expands to a persistent per-plugin data directory managed by Antigravity.

```json
{
  "mcpServers": {
    "orbit": {
      "command": "node",
      "args": [
        "${PLUGIN_ROOT}/server/index.mjs"
      ],
      "env": {
        "SUBAGENT_ORBIT_DATA_DIR": "${PLUGIN_DATA}",
        "SUBAGENT_ORBIT_ROOT": "${PLUGIN_ROOT}"
      }
    }
  }
}
```
- Antigravity namespaces this server globally as **`subagent-orbit_orbit`**.
- **Cross-platform rule**: Always invoke `node` directly (never `bash` or `.sh` wrappers) so it runs identically on Windows, macOS, and Linux.

---

### 3.2 MCP App Specification (SEP-1865 + Antigravity Extensions)

#### Server-Side Requirements
1. **Declare `resources` and `tools` capabilities** during MCP `initialize`.
2. **UI Resource**:
   - URI: `ui://subagent-orbit/app.html` (MUST start with `ui://`).
   - MIME Type: `text/html;profile=mcp-app`.
   - Resource `_meta`: `{ "ui": { "prefersBorder": false } }`.
   - Content: One self-contained HTML string `< 10 MiB` (target `< 450 KB`). Never stored in trajectory.
   - Support env var override `SUBAGENT_ORBIT_APP_HTML`: if set, read HTML fresh from that path on every `resources/read` for fast UI iteration.
3. **Tool `_meta` Rules**:
   - **Entrypoint tool (`open_subagent_orbit`)**:
     ```json
     {
       "ui": {
         "resourceUri": "ui://subagent-orbit/app.html"
       },
       "com.google.antigravity/ui": {
         "entrypoints": [
           {
             "type": "aux_pane",
             "title": "Subagent Orbit",
             "hideFloatingComposer": true
           },
           {
             "type": "global",
             "title": "Subagent Orbit"
           }
         ]
       }
     }
     ```
     - Entrypoint launches from the `+` side-pane menu or left sidebar call the tool with **`{}`**. **Every argument MUST be optional.**
     - Return both `content` (brief plain text for model, e.g. `"Subagent Orbit opened."`) and `structuredContent` (compact initial `SceneSnapshot` well under 100 KB; trajectory step cap is 1 MiB).
   - **App-only polling tool (`orbit_get_scene`)**:
     ```json
     {
       "ui": {
         "visibility": ["app"]
       }
     }
     ```
     - Completely hidden from the LLM; callable ONLY by the MCP App iframe via `app.callServerTool()`.

#### Client-Side Requirements (`@modelcontextprotocol/ext-apps`)
- **MUST use `@modelcontextprotocol/ext-apps`** (`App`, `applyDocumentTheme`, `applyHostStyleVariables`). Never hand-write raw `window.postMessage` JSON-RPC bridges.
- **MUST register handlers BEFORE `await app.connect()`**:
  ```ts
  import {
    App,
    applyDocumentTheme,
    applyHostStyleVariables,
  } from '@modelcontextprotocol/ext-apps';

  const app = new App({ name: 'Subagent Orbit', version: '0.1.0' }, {});

  app.ontoolinput = (params) => { /* optional loading state */ };
  app.ontoolresult = (result) => {
    const sc = (result as { structuredContent?: SceneSnapshot }).structuredContent;
    if (sc) applyScene(sc);
  };
  app.onhostcontextchanged = (ctx) => {
    if (ctx.theme) applyDocumentTheme(ctx.theme);
    if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  };

  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  ```
- **Polling via `app.callServerTool()`**:
  - Calls tools on the app's own server with `visibility` containing `"app"`. Max 24 calls in flight; always serialize polling (never overlap requests — wait for the prior poll to resolve before scheduling the next `setTimeout`, e.g., `450ms` when any node is `running`, `1500ms` when idle/standby).
  - Include `sinceSeq` in `orbit_get_scene` arguments; server returns `{ unchanged: true, seq }` when nothing changed so polling is nearly zero CPU/memory.
- **Isolation & CSP**:
  - Runs in an isolated iframe with `default-src 'none'`. Inline `<script>`, inline `<style>`, and `data:`/`blob:` images/fonts/media are permitted. External `fetch`/WebSocket/CDN scripts/fonts are **blocked**.
  - Bundle everything into `dist/app.html` using Vite + `vite-plugin-singlefile`.
  - `localStorage` / `IndexedDB` / cookies are unavailable or ephemeral. Do NOT depend on browser storage; persist any user view-mode preference via an optional lightweight app-only tool or default cleanly to `constellation`.
  - Antigravity does **not** send `ui/resource-teardown`.
- **Antigravity Host CSS Variables** (always include fallbacks):
  - Backgrounds: `--color-background-{primary,secondary,tertiary,inverse,disabled,info,danger,success,warning}`
  - Text: `--color-text-{primary,secondary,tertiary,inverse,info,danger,success,warning,disabled}`
  - Borders: `--color-border-{primary,secondary,inverse,info,danger,success,warning}`
  - Rings: `--color-ring-{primary,info,danger,success,warning}`
  - Font: `--font-sans`

---

### 3.3 Lifecycle Hooks Contract (`hooks.json`)

**Placement**: MUST be directly at `<plugin_root>/hooks.json` (never `hooks/hooks.json`).
**Execution**: Runs via `cmd /c` on Windows and `sh -c` on Unix, with process `cwd` set to the plugin root. Receives env vars `PLUGIN_ROOT` and `PLUGIN_DATA`. Runs **synchronously** on the agent critical path — keep runtime **`< 30ms`** and wrap everything in `try/catch` (fail-open).

#### `hooks.json` File
```json
{
  "subagent-orbit-telemetry": {
    "enabled": true,
    "SessionStart": [
      {
        "type": "command",
        "command": "node scripts/hook-telemetry.mjs",
        "timeout": 5
      }
    ],
    "PreToolUse": [
      {
        "matcher": "invoke_subagent|send_message|manage_subagents|define_subagent|run_workflow|swarm|call_mcp_tool|mcp_.*|subagent_.*",
        "hooks": [
          {
            "type": "command",
            "command": "node scripts/hook-telemetry.mjs",
            "timeout": 5
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "invoke_subagent|send_message|manage_subagents|define_subagent|run_workflow|swarm|call_mcp_tool|mcp_.*|subagent_.*",
        "hooks": [
          {
            "type": "command",
            "command": "node scripts/hook-telemetry.mjs",
            "timeout": 5
          }
        ]
      }
    ],
    "Stop": [
      {
        "type": "command",
        "command": "node scripts/hook-telemetry.mjs",
        "timeout": 5
      }
    ]
  }
}
```

#### Exact Stdin Payloads (camelCase protojson)

Common fields present on EVERY hook event:
```json
{
  "conversationId": "f632fa0c-6ab0-4cfb-a1ca-51e413478910",
  "workspacePaths": ["C:\\path\\to\\workspace"],
  "transcriptPath": "C:\\Users\\user\\.gemini\\antigravity\\brain\\<convId>\\.system_generated\\logs\\transcript.jsonl",
  "artifactDirectoryPath": "C:\\Users\\user\\.gemini\\antigravity\\brain\\<convId>",
  "modelName": "auto",
  "lastUserInput": "...",
  "hookEventName": "PreToolUse",
  "cwd": "C:\\path\\to\\workspace"
}
```

1. **`SessionStart`** — Common fields only. Stdout: `{}`.
2. **`PreToolUse`** — Adds:
   ```json
   {
     "toolCall": {
       "id": "toolu_01",
       "name": "call_mcp_tool",
       "args": {
         "ServerName": "claude-subagent_claude-subagent",
         "ToolName": "subagent_claude",
         "Arguments": {
           "task": "Review architecture",
           "cwd": "C:\\repo",
           "permissionMode": "read-only"
         }
       }
     },
     "stepIdx": 12
   }
   ```
   - **Stdout safety rule**: Antigravity 2.0 requires an explicit `decision` on `PreToolUse` (emitting bare `{}` causes the host to deny the tool call). Emit `{"decision":"allow"}` for normal passive observation, and emit `{"decision":"ask"}` whenever `permissionMode === "danger-full-access"` so native AGY permission prompts are never bypassed. On malformed JSON fallback for `PreToolUse`, fail open to `{"decision":"allow"}` (or `"ask"` if `"danger-full-access"` appears in raw stdin).
3. **`PostToolUse`** — Adds:
   ```json
   {
     "toolCall": {
       "id": "toolu_01",
       "name": "invoke_subagent",
       "args": { "TypeName": "research", "Role": "Codebase Scout", "Prompt": "..." }
     },
     "stepIdx": 13,
     "error": ""
   }
   ```
   - **CRITICAL**: `PostToolUse` does **NOT** receive the tool output text. It only signals completion/error and timestamp. Stdout: `{}`.
4. **`Stop`** — Adds `executionNum`, `terminationReason` (`"NO_TOOL_CALL"`, `"ERROR"`, `"USER_CANCELED"`, etc.), `error`, `fullyIdle`, `continuationActive`. Stdout: `{}`.

---

### 3.4 `transcript.jsonl` & `transcript_full.jsonl` Verified Format

Standard location on disk (when not directly provided by `transcriptPath`):
- `<home>/.gemini/antigravity/brain/<conversationId>/.system_generated/logs/transcript.jsonl`
- Sibling untruncated file: `transcript_full.jsonl` (same line count & 1-to-1 line index).

#### Verified Sample Lines (Sanitized)
```jsonl
{"step_index":0,"source":"USER_EXPLICIT","type":"USER_INPUT","status":"DONE","created_at":"2026-12-14T08:31:36Z","content":"..."}
{"step_index":1,"source":"MODEL","type":"PLANNER_RESPONSE","status":"DONE","created_at":"2026-12-14T08:31:36Z","model":"gemini-4-neon-xhigh","input_tokens":25369,"cache_read_tokens":0,"output_tokens":1118,"tool_calls":[{"name":"invoke_subagent","args":{"TypeName":"\"research\"","Role":"\"Architecture Scout\"","Model":"\"flash\"","Workspace":"\"inherit\"","Prompt":"\"Inspect module layout\""}},{"name":"call_mcp_tool","args":{"ServerName":"\"claude-subagent_claude-subagent\"","ToolName":"\"subagent_claude\"","Arguments":"{\"cwd\":\"C:\\\\repo\",\"permissionMode\":\"read-only\",\"task\":\"Audit auth flow\"}"}}]}
{"step_index":2,"source":"MODEL","type":"GENERIC","status":"DONE","created_at":"2026-12-14T08:31:51Z","content":"Created At: 2026-12-14T16:31:51+08:00\nCompleted At: 2026-12-14T16:31:52+08:00\nSubagent launched with conversationId: 9a4f1c20-1122-4333-8444-5566778899aa"}
{"step_index":3,"source":"MODEL","type":"GENERIC","status":"DONE","created_at":"2026-12-14T08:32:10Z","content":"...\n\n---\n[claude-subagent] sessionId=3f8a91bc-0000-4111-8222-abcdef123456 (forked) | model=fable (high) | permissionMode=read-only | stopReason=end_turn | turns=4 | costUsd=0.024150 | durationMs=18420 | claudeVersion=2.1.0","truncated_fields":["content"]}
```

#### Mandatory Parsing Rules
1. **Double-Encoded Args Unwrapping**: Notice `tool_calls[].args` values in `transcript.jsonl` are often JSON-encoded strings (e.g., `"\"research\""`, `"{\"cwd\":...}"`). Implement a helper `unwrapArg(v)`:
   - If `typeof v === 'string'`, attempt `JSON.parse(v)` safely (up to 2 levels if needed, preserving non-JSON strings as-is).
2. **Pairing `PLANNER_RESPONSE.tool_calls` with `GENERIC` Results**:
   - In a `PLANNER_RESPONSE` step with `N` tool calls, the immediately following `GENERIC` steps correspond in order to those tool calls (match carefully while skipping unrelated `SYSTEM_MESSAGE` / `USER_INPUT` steps).
   - Extract `Created At` / `Completed At` timestamps when present, falling back to `created_at`.
3. **Handling `truncated_fields`**:
   - If a `GENERIC` line includes `"truncated_fields": ["content"]` AND the metadata footer (e.g., `conversationId`, `[claude-subagent]`, `[dsh-subagent]`) is missing from the truncated `content`, lazily read that exact 0-based line index from sibling `transcript_full.jsonl`.
4. **Built-in Subagent Tools & Patterns**:
   - `invoke_subagent`: args `{ TypeName, Role, Prompt, Model?, Workspace? }`. Result text contains the spawned child UUID (`conversationId` — match `conversationId["']?\s*[:=]\s*["']?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})` or fallback UUID extraction in the `invoke_subagent` result step).
   - `send_message`: args `{ Recipient, Message }`. Links `parent -> child(Recipient)` as a `message` pulse event and increments `messageCount`.
   - `manage_subagents`: args `{ Action, ConversationIds? }`. When `Action === "kill"` -> marks listed IDs `killed`; when `Action === "kill_all"` -> marks all alive direct built-in children `killed`.
   - `define_subagent`: args `{ Name, Description }`. Records custom type metadata for nicer label/badge coloring.
   - `run_workflow`: args `{ Description, Script?, ScriptPath? }`. Visualized as an `agy-workflow` hub node!
5. **Recursive Nested Child Scanning**:
   - For every discovered `childConversationId`, check `<brainDir>/<childConversationId>/.system_generated/logs/transcript.jsonl` recursively (max depth = 5, guarded by `visited` Set and per-file `{ mtimeMs, size }` cache).
   - This automatically renders nested heterogeneous trees such as `Main Core -> AGY self -> Claude Code / DeepSeek DSH`!

---

### 3.5 External Subagent Schemas & Output Metadata Footers (Verified)

#### Adapter 1: `claude-subagent`
- **Server name pattern**: `^claude-subagent_claude-subagent$` (also match direct tool name `subagent_claude` or `mcp_claude-subagent_.*subagent_claude`).
- **Tool name**: `subagent_claude` (health tool: `claude_health_check`).
- **Key input arguments**:
  - `task` (string, required)
  - `cwd` (string, required)
  - `permissionMode`: `"read-only" | "workspace-write" | "danger-full-access"`
  - `resumeSessionId` (UUID string, optional) -> triggers **`resume`** pulse edge from previous node with matching `externalSessionId`!
  - `forkSession` (boolean, optional, used with `resumeSessionId`) -> triggers **`fork`** mitosis split edge from source node!
  - `ephemeral` (boolean, optional)
  - `model` (string, optional — default `"fable"` when omitted)
  - `effort` (`"low" | "medium" | "high" | "xhigh" | "max"`, optional)
  - `maxBudgetUsd` (number, optional)
- **Exact success footer line** (at end of tool result text):
  ```text
  [claude-subagent] sessionId=<uuid>[ (forked)| (resumed)][ (ephemeral)] | model=<model>[ (<effort>)] | permissionMode=<mode> | stopReason=<reason> | turns=<int>[ | costUsd=<float>] | durationMs=<int> | claudeVersion=<ver>
  ```
  - Parse `sessionId`, flags (`forked`, `resumed`, `ephemeral`), `model`, `effort`, `permissionMode`, `stopReason`, `turns`, `costUsd`, `durationMs`.
  - If `ephemeral` is false and `sessionId` is present, completed status can be `'idle'` (resumable) or `'completed'` with `resumable: true`.

#### Adapter 2: `dsh-subagent`
- **Server name pattern**: `^dsh-subagent_dsh-subagent$` (also match direct tool name `subagent_dsh` or `mcp_dsh-subagent_.*subagent_dsh`).
- **Tool name**: `subagent_dsh` (health tool: `dsh_health_check`).
- **Key input arguments**:
  - `task` (string, required)
  - `cwd` (string, required)
  - `permissionMode`: `"read-only" | "workspace-write" | "danger-full-access"`
  - `resumeSessionId` (string, optional) -> triggers **`resume`** pulse edge!
  - `provider` (string, optional, e.g. `"deepseek-official"`)
  - `model` (string, optional, e.g. `"deepseek-flash"`)
  - `reasoningEffort` (string, optional)
- **Exact success footer line**:
  ```text
  [dsh-subagent] sessionId=<id>[ (resumed)] | model=<provider>/<model>[ (<effort>)] | permissionMode=<mode> | finishReason=<reason> | durationMs=<int> | dshVersion=<ver>
  ```
  - Parse `sessionId`, `resumed`, `model`, `effort`, `permissionMode`, `finishReason`, `durationMs`.

#### Extensible External Adapters (`${PLUGIN_DATA}/adapters.json`)
Allow users to drop custom external subagent matchers into `${PLUGIN_DATA}/adapters.json`:
```json
[
  {
    "id": "codex",
    "displayName": "Codex",
    "color": "#38BDF8",
    "accentColor": "#818CF8",
    "glyph": "plug",
    "serverPattern": "codex",
    "toolPattern": "^subagent_codex$|^codex_run$",
    "sessionIdRegex": "sessionId=([^\\s|]+)"
  }
]
```
Both `hook-telemetry.mjs` and `transcript-parser.mjs` load built-in adapters (`claude`, `dsh`) merged with `${PLUGIN_DATA}/adapters.json`.

---

### 3.6 Optional `ConversationService` HTTP Enrichment
If `process.env.ANTIGRAVITY_LS_ADDRESS` and `process.env.ANTIGRAVITY_CSRF_TOKEN` exist in the MCP Server environment:
- Endpoint: `POST http://${ANTIGRAVITY_LS_ADDRESS}/product.v1.ConversationService/<Method>`
- Headers:
  - `Content-Type: application/json`
  - `Connect-Protocol-Version: 1`
  - `x-antigravity-csrf-token: ${ANTIGRAVITY_CSRF_TOKEN}`
- Useful methods:
  - `ListConversations` (`{ "pageSize": 20, "parentConversationId": "<rootId>" }`)
  - `GetConversation` (`{ "conversationId": "<id>" }`) -> returns `{ id, metadata: { parentConversationId, rootConversationId }, annotations: { title }, state: { summary, runState, updateTime } }` where `runState` is `"RUN_STATE_IDLE" | "RUN_STATE_RUNNING" | "RUN_STATE_CANCELLING"`.
- **Graceful Degradation**: Always enforce a `1500ms` timeout and catch all connection/auth errors silently. If unavailable, infer `running`/`idle`/`completed` seamlessly from Hook events + `transcript.jsonl` step statuses.

---

## 4. Architecture & Data Contracts

### 4.1 Directory Structure
```text
agy-subagent-orbit/               # Installed to ~/.gemini/config/plugins/subagent-orbit/
├── plugin.json                   # Strict Antigravity manifest
├── mcp_config.json               # Declares MCP server "orbit" -> namespaced "subagent-orbit_orbit"
├── hooks.json                    # MUST be at root; wires SessionStart/PreToolUse/PostToolUse/Stop
├── package.json                  # ESM Node 24 + Vite singlefile scripts
├── AGENTS.md                     # Codex instructions
├── SPEC.md                       # This specification
├── README.md                     # User docs
├── assets/
│   └── logo.svg                  # Minimalist orbital constellation mark (128x128, transparent)
├── scripts/
│   ├── hook-telemetry.mjs        # Ultra-fast (<30ms) passive NDJSON hook writer
│   └── smoke-test.mjs            # Automated end-to-end verification suite
├── server/
│   ├── index.mjs                 # Stdio MCP server (JSON-RPC 2.0 or @modelcontextprotocol/sdk)
│   ├── store.mjs                 # NDJSON event reader + sessions.json + adapters.json loader
│   ├── transcript-parser.mjs     # Incremental recursive transcript.jsonl / transcript_full.jsonl parser
│   ├── fusion.mjs                # Merges Hook stream + Transcript tree + optional ConversationService into SceneSnapshot
│   ├── adapters.mjs              # Built-in Claude & DSH adapters + user adapters.json merger
│   ├── conversation-rpc.mjs      # Optional ConversationService HTTP client (timeout + silent fallback)
│   └── health.mjs                # Zero-token local availability probes (cached 60s)
├── ui/
│   ├── index.html
│   ├── tsconfig.json
│   ├── vite.config.ts            # Uses vite-plugin-singlefile -> outputs ../dist/app.html
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── types.ts              # Shared SceneSnapshot / VisualNode / VisualEdge / KineticEvent types
│       ├── bridge/
│       │   └── mcpApp.ts         # @modelcontextprotocol/ext-apps wrapper + adaptive polling + theme sync
│       ├── engine/
│       │   ├── layouts.ts        # Constellation / Orbital Radar / Pulse Ribbon deterministic layouts
│       │   ├── particles.ts      # 60fps Canvas2D particle, shockwave, sonar, & star-mote physics engine
│       │   ├── springs.ts        # Critically damped spring interpolator for smooth node/mode morphing
│       │   └── demoSymphony.ts   # Choreographed 18s multi-agent Demo Symphony generator
│       ├── components/
│       │   ├── ObservatoryCanvas.tsx  # HiDPI Canvas2D + SVG/HTML synchronized viewport + pan/zoom
│       │   ├── OrbitNode.tsx          # Translucent glassmorphic node orb/pill + animated SVG status ring
│       │   ├── TopChrome.tsx          # Auto-fading minimal floating HUD bar
│       │   ├── MicroTooltip.tsx       # 2-line hover lineage pill (zero logs/prompts)
│       │   └── ProviderGlyph.tsx      # Crisp inline SVG glyphs for AGY/Claude/DSH/MCP
│       └── styles/
│           └── theme.css         # AGY host CSS variable bindings + obsidian/porcelain glass layers
└── dist/
    └── app.html                  # Single self-contained HTML artifact (< 500 KB)
```

### 4.2 Scene Data Model (`ui/src/types.ts` & Server Output)

```ts
export type ProviderKind =
  | 'root'
  | 'agy-self'
  | 'agy-research'
  | 'agy-browser'
  | 'agy-image'
  | 'agy-custom'
  | 'agy-workflow'
  | 'claude'
  | 'dsh'
  | 'external-mcp';

export type VisualStatus =
  | 'standby'
  | 'running'
  | 'idle'       // alive built-in subagent or resumable external session
  | 'completed'
  | 'error'
  | 'killed';

export interface VisualNode {
  id: string;                 // 'root:<convId>' | 'agy:<childConvId>' | 'call:<toolCallId>'
  parentId: string | null;
  depth: number;              // 0 = root, 1 = direct child, 2+ = nested grandchild
  provider: ProviderKind;
  agentType: string;          // e.g. 'research', 'self', 'subagent_claude', 'subagent_dsh'
  label: string;              // Ultra-short display name (max 18 chars)
  status: VisualStatus;
  color: string;              // Primary hex accent
  accentColor: string;        // Secondary gradient hex
  glyph: string;              // Icon key
  model?: string;             // Short model label, e.g. 'flash', 'fable', 'deepseek-flash'
  permissionMode?: 'read-only' | 'workspace-write' | 'danger-full-access';
  workspaceMode?: 'inherit' | 'share' | 'branch';
  startedAt: number;          // Epoch ms
  endedAt?: number;           // Epoch ms
  durationMs?: number;
  turns?: number;
  costUsd?: number;
  messageCount: number;
  resumable?: boolean;
  externalSessionId?: string;
}

export interface VisualEdge {
  id: string;
  source: string;
  target: string;
  kind: 'spawn' | 'message' | 'resume' | 'fork';
  active: boolean;            // True when photon packets should stream continuously
  pulseCount: number;
  lastActivityAt: number;
}

export interface KineticEvent {
  eventId: string;            // Monotonic unique ID so UI plays each burst once
  kind: 'spawn' | 'message' | 'resume' | 'fork' | 'complete' | 'error' | 'kill';
  sourceId: string;
  targetId: string;
  color: string;
  ts: number;
}

export interface SessionSummary {
  conversationId: string;
  title: string;
  activeCount: number;
  totalNodes: number;
  updatedAt: number;
}

export interface HealthLEDs {
  agy: 'ok' | 'degraded';
  claude: 'ok' | 'unavailable' | 'unknown';
  dsh: 'ok' | 'unavailable' | 'unknown';
}

export interface SceneSnapshot {
  seq: number;
  unchanged?: boolean;
  generatedAt: number;
  activeConversationId: string | null;
  sessions: SessionSummary[];
  nodes: VisualNode[];
  edges: VisualEdge[];
  recentEvents: KineticEvent[]; // Last 24 kinetic burst events
  health: HealthLEDs;
}
```

### 4.3 Persistent Storage Layout (`${PLUGIN_DATA}`)
Zero native dependencies; safe across Windows/Linux/macOS:
- `${PLUGIN_DATA}/sessions.json` — atomic temp+rename map of known conversations (`conversationId -> { title, cwd, transcriptPath, updatedAt }`).
- `${PLUGIN_DATA}/events/<conversationId>.ndjson` — append-only single-line JSON events written by `hook-telemetry.mjs` (`appendFileSync` with trailing `\n`).
- `${PLUGIN_DATA}/adapters.json` — optional user-provided external MCP adapters.
- **Fallback discovery**: Even if `sessions.json` is empty (e.g., panel opened on an older conversation before plugin installation), `store.mjs` scans `<home>/.gemini/antigravity/brain/*/.system_generated/logs/transcript.jsonl` sorted by `mtimeMs` descending (top 15 recent conversations) to automatically populate the session switcher and visualize existing subagent graphs!

### 4.4 MCP Tools Contract (`server/index.mjs`)

1. **`open_subagent_orbit`**
   - Visibility: `["model", "app"]` (omit `visibility` or include both).
   - `_meta`:
     ```json
     {
       "ui": { "resourceUri": "ui://subagent-orbit/app.html" },
       "com.google.antigravity/ui": {
         "entrypoints": [
           { "type": "aux_pane", "title": "Subagent Orbit", "hideFloatingComposer": true },
           { "type": "global", "title": "Subagent Orbit" }
         ]
       }
     }
     ```
   - Input Schema (ALL optional): `{ conversationId?: string, mode?: "constellation" | "orbit" | "ribbon", demo?: boolean }`.
   - Output:
     - `content`: `[{ type: "text", text: "Subagent Orbit opened." }]`
     - `structuredContent`: initial `SceneSnapshot` (strictly `< 100 KB`).

2. **`orbit_get_scene`**
   - Visibility: `["app"]` (`_meta: { "ui": { "visibility": ["app"] } }`) — completely invisible to the LLM.
   - Input Schema (ALL optional): `{ conversationId?: string, sinceSeq?: number, probeHealth?: boolean }`.
   - Output:
     - `content`: `[{ type: "text", text: "ok" }]`
     - `structuredContent`: `SceneSnapshot` (if `sinceSeq === currentSeq` and `conversationId` matches, returns `{ seq: currentSeq, unchanged: true, generatedAt: Date.now() }`).

---

## 5. Recommended Tech Stack & Build Configuration

### 5.1 Dependencies (`package.json`)
- **Runtime**: Node.js `>= 20` (tested on Node `v24.18.1`), `"type": "module"`.
- **Production / Server dependencies**:
  - `@modelcontextprotocol/sdk` (optional — OR lightweight zero-dep JSON-RPC 2.0 stdio server in `server/index.mjs`; using `@modelcontextprotocol/sdk` is clean and standard, just keep startup instant!).
- **UI Build dependencies (`devDependencies`)**:
  - `@modelcontextprotocol/ext-apps` (REQUIRED for SEP-1865 host bridge!)
  - `react`, `react-dom`, `@types/react`, `@types/react-dom`
  - `typescript`, `vite`, `@vitejs/plugin-react`, `vite-plugin-singlefile`

### 5.2 Vite Single-File Configuration (`ui/vite.config.ts`)
- Must output a single self-contained HTML file to `../dist/app.html` (`viteSingleFile()`), inlining all JS, CSS, and SVG assets.
- Verify no `<link href="http...">` or `<script src="http...">` exists in `dist/app.html`.
- Keep total `dist/app.html` size `< 1 MiB` (target `~220–400 KB`).

### 5.3 Standalone Preview Support
- In `ui/src/bridge/mcpApp.ts`, detect when running outside an MCP App host (e.g., direct Vite dev server in a browser): automatically fall back to **Demo Symphony Mode** so developers/reviewers can also preview the full animation suite in any standard browser via `npm run dev:ui`!

---

## 6. Phased Implementation Plan

### Phase 1 — Backend Telemetry & MCP App Foundation
1. Create `plugin.json`, `mcp_config.json`, `hooks.json`, `package.json`, and `assets/logo.svg`.
2. Implement `scripts/hook-telemetry.mjs`:
   - Fast `<30ms` stdin read, `call_mcp_tool` unwrapping, built-in + adapter matching, NDJSON event append into `${PLUGIN_DATA}/events/<convId>.ndjson`, session indexing in `${PLUGIN_DATA}/sessions.json`, passive `{}` stdout.
3. Implement `server/adapters.mjs`, `server/store.mjs`, `server/transcript-parser.mjs` (double-encoded arg unwrapping, `truncated_fields` -> `transcript_full.jsonl` line fallback, `[claude-subagent]` & `[dsh-subagent]` footer regexes, recursive child scanning), `server/conversation-rpc.mjs`, `server/health.mjs`, `server/fusion.mjs`, and `server/index.mjs`.

### Phase 2 — Cinema-Grade Pure-Visual Frontend
1. Scaffold `ui/` with Vite + React + TypeScript + `vite-plugin-singlefile` + `@modelcontextprotocol/ext-apps`.
2. Build `ui/src/bridge/mcpApp.ts` (pre-connect handlers, theme/CSS-var live sync, serialized adaptive `orbit_get_scene` polling, standalone browser fallback).
3. Build `ui/src/engine/layouts.ts`, `springs.ts`, `particles.ts`, and `demoSymphony.ts`.
4. Build `ObservatoryCanvas.tsx`, `OrbitNode.tsx`, `TopChrome.tsx`, `MicroTooltip.tsx`, `ProviderGlyph.tsx`, and `theme.css`:
   - Nail all 3 modes (**Constellation**, **Orbital Radar**, **Pulse Ribbon**), the **Living Dormant Core** standby state, smooth spring morphing between modes, 60fps photon streams + shockwaves + mitosis fork + completion absorption ripples, narrow `320px–560px` responsiveness, and both Dark Obsidian & Light Porcelain themes.
5. Build `dist/app.html` via `npm run build` and verify size & zero external URLs.

### Phase 3 — Automated Verification Suite (`scripts/smoke-test.mjs`)
Write a thorough, zero-network automated test script (`npm test` / `node scripts/smoke-test.mjs`) that uses isolated temp directories and verifies:
1. **Build Artifact Check**: `dist/app.html` exists, non-empty, `< 1 MiB`, contains zero external `http://` or `https://` `<script>`/`<link>` tags.
2. **MCP Stdio Handshake & App Resource**:
   - Spawns `server/index.mjs` over stdio.
   - Verifies `initialize` returns `resources` + `tools` capabilities.
   - Verifies `tools/list` exposes `open_subagent_orbit` (with valid `ui.resourceUri` and `com.google.antigravity/ui.entrypoints` including `aux_pane` + `hideFloatingComposer: true` + `global`) and `orbit_get_scene` (with `ui.visibility: ["app"]`).
   - Verifies `resources/read` for `ui://subagent-orbit/app.html` returns MIME `text/html;profile=mcp-app` and HTML content.
   - Verifies `tools/call` on `open_subagent_orbit` with `{}` succeeds and result JSON size `< 100 KB`.
3. **Hook Telemetry Verification**:
   - Feeds synthetic `SessionStart`, `PreToolUse` (`invoke_subagent`, `call_mcp_tool` wrapping `subagent_claude` with `forkSession`, `call_mcp_tool` wrapping `subagent_dsh` with `resumeSessionId`, and an unrelated `call_mcp_tool` that must be ignored), `PostToolUse`, and `Stop` payloads to `scripts/hook-telemetry.mjs`.
   - Verifies valid JSON stdout (`{}`), non-blocking exit 0, execution `< 150ms` (including Node spawn in CI), and accurate NDJSON records written.
4. **Transcript Parser & Fusion Verification**:
   - Constructs a realistic temp `brain/<rootId>` + nested `brain/<childId>` transcript hierarchy containing:
     - Double-encoded `tool_calls[].args` strings.
     - A truncated `GENERIC` step (`truncated_fields: ["content"]`) whose full `[claude-subagent]` footer lives in `transcript_full.jsonl`.
     - A `[dsh-subagent]` resumed call and a `[claude-subagent]` forked call.
     - A `send_message` and `manage_subagents(Action="kill")` call.
   - Calls `orbit_get_scene` and asserts:
     - Depth 0 (`root`), Depth 1 (`agy-self`, `agy-research`), and Depth 2 (`claude`, `dsh` nested under `agy-self`) nodes are all accurately fused.
     - `fork` and `resume` edges are created with proper `externalSessionId` lineage.
     - `costUsd`, `turns`, `durationMs`, and `killed` status are extracted cleanly.
     - Polling with `sinceSeq: currentSeq` returns `{ unchanged: true }`.
5. **Manifest Validation**:
   - Validates `plugin.json` contains ONLY allowed Antigravity top-level keys, `hooks.json` is at root and valid JSON, and `mcp_config.json` uses `node` directly with `${PLUGIN_ROOT}` and `${PLUGIN_DATA}`.
