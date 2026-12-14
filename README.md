# Subagent Orbit (`agy-subagent-orbit`)

An Antigravity 2.0 MCP App plugin providing a **pure-visual, animated subagent observatory** in the side pane (`aux_pane`) and sidebar (`global`).

Designed purely for **craft, fluid motion, and aesthetic delight** — no raw logs, no prompt dumps, no clutter. Covers both **Antigravity built-in subagents** (`self`, `research`, `browser`, `image-generator`, custom agents, `run_workflow`) and **external MCP subagents** (`claude-subagent`, `dsh-subagent`, and custom adapters).

---

## Visual Modes

- **Constellation (`星轨拓扑`)** — Layered spring-physics neural topology with luminous Bézier filaments, live photon packets, message impact shockwaves, fork mitosis splits, and completion absorption ripples.
- **Orbital Radar (`星环轨道`)** — Concentric precision-observatory orbits with inner built-in rings, outer external-agent tracks, comet tails, and expanding sonar waves.
- **Pulse Ribbon (`脉冲丝带`)** — Sleek parallel concurrency ribbons with glowing leading-edge comets for live multi-agent overlap.
- **Demo Symphony (`✦`)** — One-click choreographed 18-second multi-agent animation showcase (`AGY + Claude + DSH` nested symphony) right inside the side pane.

---

## Developing with Codex Web

This repository is prepared as a **100% self-contained specification** for OpenAI Codex Web (or any coding agent):

1. Connect this GitHub repository in **Codex Web**.
2. *(Recommended)* In Codex Environment Setup (where network is enabled), pre-install Node dependencies once `package.json` exists, or run:
   ```bash
   npm install
   ```
3. Prompt Codex Web with:
   > Read `AGENTS.md` and `SPEC.md` thoroughly, then implement the complete `subagent-orbit` Antigravity plugin across all phases, build `dist/app.html`, and verify with `node scripts/smoke-test.mjs`.

---

## Installing Locally into Antigravity (Windows / macOS / Linux)

After Codex generates the plugin and you pull the branch locally:

1. Clone or copy this directory to your Antigravity global plugins folder:
   - **Windows**: `C:\Users\<YourUser>\.gemini\config\plugins\subagent-orbit\`
   - **macOS / Linux**: `~/.gemini/config/plugins/subagent-orbit/`
2. Build the single-file MCP App bundle (if `dist/app.html` is not committed):
   ```powershell
   npm install
   npm run build
   node scripts/smoke-test.mjs
   ```
3. Antigravity automatically discovers `~/.gemini/config/plugins/subagent-orbit/` without needing manual registration. Open **Subagent Orbit** from the side pane **`+`** menu or left sidebar.

---

## Specification

See [`SPEC.md`](./SPEC.md) for the complete architecture, Antigravity MCP App & Hooks protocol contracts, data schemas, and motion-design blueprint.
