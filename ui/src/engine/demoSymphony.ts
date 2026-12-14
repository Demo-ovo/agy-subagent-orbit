import { materials } from '../../../shared/materials.mjs'
import type { KineticEvent, ProviderKind, SceneSnapshot, VisualNode } from '../types'

export const cycleMs = 18000
export const cues = [
  0, 800, 2500, 4600, 6200, 7500, 9000, 10800, 12500, 13400, 14000, 14500, 15500, 16180,
]

type Part = {
  id: string, parentId: string, provider: ProviderKind, label: string, model: string,
  at: number, end: number, turns?: number, costUsd?: number, forkFrom?: string,
  agentType?: string, glyph?: string, color?: string, accentColor?: string,
}

const parts: Part[] = [
  // Wave 1 (Depth 1): full native AGY + Swarm hive fan-out
  { id: 'research', parentId: 'core', provider: 'agy-research', label: 'Research', model: 'flash', at: 800, end: 15500 },
  { id: 'self', parentId: 'core', provider: 'agy-self', label: 'Architect', model: 'gemini', at: 800, end: 15500 },
  { id: 'browser', parentId: 'core', provider: 'agy-browser', label: 'Browser', model: 'flash', at: 800, end: 7500 },
  { id: 'image', parentId: 'core', provider: 'agy-image', label: 'Nano Visual', model: 'imagen', at: 800, end: 10800 },
  { id: 'swarm1', parentId: 'core', provider: 'agy-swarm', label: 'Swarm Coder', model: 'gemini', at: 800, end: 14500 },
  // Wave 2 (Depth 2): nested Workflow + external Claude & DeepSeek + Swarm Fork
  { id: 'workflow', parentId: 'research', provider: 'agy-workflow', label: 'Pipeline', model: 'flash', at: 2500, end: 13400 },
  { id: 'claude', parentId: 'self', provider: 'claude', label: 'Claude Code', model: 'fable', at: 2500,
    end: 14500, turns: 4, costUsd: 0.024 },
  { id: 'dsh', parentId: 'self', provider: 'dsh', label: 'DeepSeek DSH', model: 'deepseek-flash',
    at: 2500, end: 13400 },
  { id: 'swarm2', parentId: 'swarm1', provider: 'agy-swarm', label: 'Swarm Tester', model: 'gemini',
    at: 2500, end: 13400, forkFrom: 'swarm1' },
  // Wave 3 (Depth 2): external OpenAI/Codex MCP + Claude Mitosis Fork
  { id: 'codex', parentId: 'self', provider: 'external-mcp', label: 'Codex MCP', model: 'o4-mini',
    at: 6200, end: 14000, agentType: 'openai', glyph: 'openai', color: '#10B981', accentColor: '#6EE7B7' },
  { id: 'audit', parentId: 'self', provider: 'claude', label: 'Claude Audit', model: 'fable', at: 9000,
    end: 14000, turns: 3, costUsd: 0.018, forkFrom: 'claude' },
]

export function standby(): SceneSnapshot {
  return {
    seq: 0, generatedAt: Date.now(), activeConversationId: null,
    nodes: [{
      id: 'core', provider: 'root', label: 'Main Core', agentType: 'core', depth: 0,
      parentId: null, status: 'standby', startedAt: Date.now(), messageCount: 0, ...materials.root,
    }],
    edges: [], recentEvents: [], sessions: [],
    health: { agy: 'degraded', claude: 'unknown', dsh: 'unknown' },
  }
}

// The score advances only on cues. Frame interpolation lives entirely in
// the renderer, just as for a scene received from the telemetry server.
export function symphony(start: number, elapsed: number): SceneSnapshot {
  const scene = standby()
  scene.seq = start + elapsed
  scene.generatedAt = start + elapsed
  scene.activeConversationId = 'demo-' + start
  scene.health = { agy: 'ok', claude: 'ok', dsh: 'ok' }
  const root = scene.nodes[0]
  root.startedAt = start
  root.status = elapsed >= 16180 ? 'completed' : 'running'
  if (root.status === 'completed') {
    root.durationMs = 16180
    root.endedAt = start + 16180
  }

  const events: Omit<KineticEvent, 'eventId'>[] = []
  function cue(kind: KineticEvent['kind'], at: number, sourceId: string, targetId: string, color: string) {
    if (elapsed < at) return
    const ts = start + at
    events.push({ kind, sourceId, targetId, color, ts })
  }
  cue('spawn', 0, root.id, root.id, root.color)
  for (const part of parts) {
    if (elapsed < part.at) continue
    const { id, parentId, label, model, provider, at, end, forkFrom } = part
    const completed = elapsed >= end
    const paused = id === 'dsh' && elapsed >= 10800 && elapsed < 12500
    const durationMs = completed ? end - at : paused ? 10800 - at : undefined
    const base = materials[provider]
    const color = part.color ?? base.color
    const accentColor = part.accentColor ?? base.accentColor
    const glyph = part.glyph ?? base.glyph
    const msgCount =
      (id === 'research' ? Number(elapsed >= 4600) + Number(elapsed >= 12500) : 0) +
      (id === 'swarm1' ? Number(elapsed >= 4600) : 0) +
      (id === 'dsh' ? Number(elapsed >= 12500) : 0)
    const node: VisualNode = {
      id, provider, label, model, parentId, depth: parentId === 'core' ? 1 : 2,
      color, accentColor, glyph, agentType: part.agentType ?? provider,
      startedAt: start + at, endedAt: durationMs === undefined ? undefined : start + at + durationMs,
      durationMs, status: completed ? 'completed' : paused ? 'idle' : 'running',
      messageCount: msgCount, forked: Boolean(forkFrom) || undefined,
      resumed: id === 'dsh' && elapsed >= 12500 ? true : undefined,
      turns: part.turns, costUsd: part.costUsd,
    }
    scene.nodes.push(node)
    scene.edges.push({ id: 'spawn-' + id, source: parentId, target: id, kind: 'spawn',
      active: node.status === 'running', pulseCount: 1, lastActivityAt: start + at })
    if (forkFrom) {
      if (forkFrom !== parentId) {
        scene.edges.push({ id: 'fork-' + id, source: forkFrom, target: id, kind: 'fork', active: false,
          pulseCount: 1, lastActivityAt: start + at })
      } else {
        scene.edges.push({ id: 'fork-' + id, source: forkFrom, target: id, kind: 'fork', active: false,
          pulseCount: 1, lastActivityAt: start + at })
      }
      cue('fork', at, forkFrom, id, color)
    } else {
      cue('spawn', at, parentId, id, color)
    }
    if (id === 'research') {
      cue('message', 4600, parentId, id, color)
      cue('message', 12500, parentId, id, color)
    }
    if (id === 'swarm1') cue('message', 4600, parentId, id, color)
    if (id === 'dsh') {
      cue('complete', 10800, id, parentId, color)
      cue('resume', 12500, parentId, id, color)
    }
    cue('complete', end, id, parentId, color)
  }
  // A chord can send several returns to the same parent at the same time.
  // Stable time order gives each cue its own ID across successive snapshots.
  scene.recentEvents = events.sort((a, b) => a.ts - b.ts)
    .map((event, index) => ({ ...event, eventId: String(start + index).padStart(15, '0') }))
  return scene
}
