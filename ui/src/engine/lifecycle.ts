import type { SceneSnapshot, VisualNode, VisualStatus } from '../types'

export type ExitKind = 'absorb' | 'retract' | 'shatter' | 'implode'

export interface ExitState {
  kind: ExitKind
  startedAt: number
  durationMs: number
  progress: number
  fromX?: number
  fromY?: number
  docked?: boolean
}

export interface ExitPolicy {
  kind: ExitKind
  dwellMs: number
  exitMs: number
}

// Tuned so users clearly see the completion seal / return pulse before
// the node clears out, while keeping active sessions spacious and crisp.
export const EXIT_POLICIES: Partial<Record<VisualStatus, ExitPolicy>> = {
  completed: { kind: 'absorb', dwellMs: 3200, exitMs: 1050 },
  idle: { kind: 'retract', dwellMs: 3000, exitMs: 1000 },
  error: { kind: 'shatter', dwellMs: 4200, exitMs: 950 },
  killed: { kind: 'implode', dwellMs: 1800, exitMs: 780 },
}

// When a parent was only pinned by a running child, once that last child
// departs the parent peels away quickly like a cascading domino.
const CASCADE_DWELL_MS = 1100

interface Entry {
  status: VisualStatus
  seenActive: boolean
  dwellStart: number
  dwellMs: number
  exitStartedAt?: number
  exitKind?: ExitKind
  exitMs?: number
  evictedAt?: number
  messageCount: number
  lastActivityAt: number
}

export interface LifecycleResult {
  visibleScene: SceneSnapshot
  exiting: Map<string, { kind: ExitKind, startedAt: number, durationMs: number }>
  nextTickMs: number | null
}

function edgeActivityMap(scene: SceneSnapshot) {
  const latest = new Map<string, number>()
  for (const edge of scene.edges) {
    if (edge.kind === 'message' || edge.kind === 'resume') {
      const prev = latest.get(edge.target) ?? 0
      if (edge.lastActivityAt > prev) latest.set(edge.target, edge.lastActivityAt)
    }
  }
  return latest
}

export class NodeLifecycle {
  private entries = new Map<string, Entry>()
  private activeConversationId: string | null = null
  private lastSeq = -1
  private seenIds = new Set<string>()

  reset() {
    this.entries.clear()
    this.seenIds.clear()
    this.lastSeq = -1
  }

  private clearExit(entry: Entry) {
    entry.exitStartedAt = undefined
    entry.exitKind = undefined
    entry.exitMs = undefined
    entry.evictedAt = undefined
  }

  sync(scene: SceneSnapshot, now: number, focusedId: string | null): LifecycleResult {
    const convChanged = this.activeConversationId !== scene.activeConversationId
    const demoWrapped = scene.activeConversationId?.startsWith('demo-') && scene.seq < this.lastSeq
    const isReset = convChanged || demoWrapped
    if (isReset) {
      this.reset()
      this.activeConversationId = scene.activeConversationId
    }
    this.lastSeq = scene.seq

    const activity = edgeActivityMap(scene)
    const nodesById = new Map<string, VisualNode>(scene.nodes.map(n => [n.id, n]))
    const currentIds = new Set<string>(nodesById.keys())
    for (const id of this.entries.keys()) {
      if (!currentIds.has(id)) this.entries.delete(id)
    }

    // 1. Update per-node raw state & dwell anchors (without pruning yet).
    for (const node of scene.nodes) {
      if (node.provider === 'root') continue
      const policy = EXIT_POLICIES[node.status]
      const msgAt = activity.get(node.id) ?? 0
      let entry = this.entries.get(node.id)

      if (!entry) {
        this.seenIds.add(node.id)
        const baseEnd = node.endedAt ?? node.startedAt
        const dwellStart = isReset
          ? baseEnd
          : (policy ? Math.max(baseEnd, msgAt) : now)
        entry = {
          status: node.status,
          seenActive: node.status === 'running',
          dwellStart,
          dwellMs: policy?.dwellMs ?? 0,
          messageCount: node.messageCount,
          lastActivityAt: msgAt,
        }
        // On live updates, give a freshly finished short call that arrived
        // already stopped within the last 10s a brief chance to display cleanly.
        if (!isReset && policy && now - dwellStart > policy.dwellMs && now - dwellStart < 10000) {
          entry.dwellStart = now
        }
        this.entries.set(node.id, entry)
        continue
      }

      const wokeByMessage = node.messageCount > entry.messageCount || msgAt > entry.lastActivityAt
      const statusChanged = node.status !== entry.status
      entry.messageCount = node.messageCount
      entry.lastActivityAt = Math.max(entry.lastActivityAt, msgAt)

      if (!policy) {
        // Node is running (or standby): keep it live and cancel any departure.
        entry.status = node.status
        entry.seenActive = true
        entry.dwellStart = now
        entry.dwellMs = 0
        this.clearExit(entry)
        continue
      }

      if (statusChanged) {
        const wasActive = !EXIT_POLICIES[entry.status]
        entry.status = node.status
        entry.dwellMs = policy.dwellMs
        if (wasActive || entry.exitStartedAt !== undefined || entry.evictedAt !== undefined) {
          entry.dwellStart = now
          this.clearExit(entry)
        } else {
          // Stopped -> another stopped status (e.g. idle -> completed/killed/error)
          entry.dwellStart = Math.max(entry.dwellStart, node.endedAt ?? now)
          entry.dwellMs = policy.dwellMs
          if (node.status === 'killed' || node.status === 'error') {
            this.clearExit(entry)
            entry.dwellStart = now
          }
        }
      } else if (wokeByMessage) {
        // Fresh message/resume pulse extends visibility or briefly brings back an idle node.
        entry.dwellStart = now
        entry.dwellMs = policy.dwellMs
        this.clearExit(entry)
      }
    }

    // 2. Determine which stopped nodes are pinned by any still-non-evicted child.
    //    We compute bottom-up from deepest nodes to shallowest so cascades stay coherent.
    const childrenOf = new Map<string, string[]>()
    for (const node of scene.nodes) {
      if (!node.parentId) continue
      let list = childrenOf.get(node.parentId)
      if (!list) { list = []; childrenOf.set(node.parentId, list) }
      list.push(node.id)
    }

    const sortedDesc = [...scene.nodes]
      .filter(n => n.provider !== 'root')
      .sort((a, b) => b.depth - a.depth)

    const visibleIds = new Set<string>([scene.nodes[0].id])
    const exiting = new Map<string, { kind: ExitKind, startedAt: number, durationMs: number }>()
    let nextTickMs: number | null = null
    const schedule = (ms: number) => {
      const clamped = Math.max(16, ms)
      if (nextTickMs === null || clamped < nextTickMs) nextTickMs = clamped
    }

    for (const node of sortedDesc) {
      const entry = this.entries.get(node.id)!
      const policy = EXIT_POLICIES[node.status]
      if (!policy) {
        visibleIds.add(node.id)
        continue
      }

      const hasVisibleChild = (childrenOf.get(node.id) || []).some(cid => visibleIds.has(cid))
      if (hasVisibleChild) {
        // Keep parent visible while any child is still running or departing.
        // Once the child clears, let this parent peel back quickly.
        this.clearExit(entry)
        entry.dwellStart = now
        entry.dwellMs = Math.min(policy.dwellMs, CASCADE_DWELL_MS)
        visibleIds.add(node.id)
        continue
      }

      if (entry.evictedAt !== undefined) continue

      // Hold a dwelling node steady while the user actively hovers/inspects it.
      if (focusedId === node.id && entry.exitStartedAt === undefined) {
        entry.dwellStart = Math.max(entry.dwellStart, now - entry.dwellMs + 900)
        visibleIds.add(node.id)
        schedule(900)
        continue
      }

      if (entry.exitStartedAt === undefined) {
        const age = now - entry.dwellStart
        if (isReset && age >= entry.dwellMs) {
          // Historical already-finished node on initial open / session switch.
          entry.evictedAt = now
          continue
        }
        if (age < entry.dwellMs) {
          visibleIds.add(node.id)
          schedule(entry.dwellMs - age)
          continue
        }
        entry.exitStartedAt = now
        entry.exitKind = policy.kind
        entry.exitMs = policy.exitMs
      }

      const exitElapsed = now - entry.exitStartedAt
      const durationMs = entry.exitMs ?? policy.exitMs
      if (exitElapsed >= durationMs) {
        entry.evictedAt = now
        continue
      }
      visibleIds.add(node.id)
      exiting.set(node.id, {
        kind: entry.exitKind ?? policy.kind,
        startedAt: entry.exitStartedAt,
        durationMs,
      })
      schedule(durationMs - exitElapsed)
    }

    // Safety pass: ensure every visible node's ancestor chain is included.
    for (const id of [...visibleIds]) {
      let parentId = nodesById.get(id)?.parentId
      while (parentId && nodesById.has(parentId)) {
        if (visibleIds.has(parentId)) break
        visibleIds.add(parentId)
        parentId = nodesById.get(parentId)?.parentId
      }
    }

    const visibleNodes = scene.nodes.filter(n => visibleIds.has(n.id))
    const visibleEdges = scene.edges.filter(e => visibleIds.has(e.source) && visibleIds.has(e.target))
    const visibleEvents = scene.recentEvents.filter(e => visibleIds.has(e.sourceId) && visibleIds.has(e.targetId))
    const visibleScene: SceneSnapshot = visibleNodes.length === scene.nodes.length
      ? scene
      : { ...scene, nodes: visibleNodes, edges: visibleEdges, recentEvents: visibleEvents }

    return { visibleScene, exiting, nextTickMs }
  }
}
