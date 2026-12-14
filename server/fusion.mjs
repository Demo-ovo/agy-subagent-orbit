import { materials } from '../shared/materials.mjs'
import { pairCalls } from './pairing.mjs'
import { short } from './paths.mjs'

const native = new Map([
  ['research', ['agy-research', 'Research']], ['self', ['agy-self', 'Self']],
  ['browser', ['agy-browser', 'Browser']], ['image-generator', ['agy-image', 'Image Generator']],
])
const permissionModes = new Set(['read-only', 'workspace-write', 'danger-full-access'])
const workspaces = new Set(['inherit', 'share', 'branch'])

function swarmWorkerNames(args) {
  const base = short(args.name, 40) || 'worker'
  const count = Number.isSafeInteger(args.count) && args.count > 1 ? Math.min(32, args.count) : 1
  if (count === 1) return [base]
  return Array.from({ length: count }, (_, index) => base + '-' + (index + 1))
}

function appearance(call, adapter, custom, workerName) {
  const { name, args } = call
  if (adapter) {
    const provider = ['claude', 'dsh'].includes(adapter.id) ? adapter.id : 'external-mcp'
    return { provider, agentType: short(name, 64), label: adapter.displayName,
      color: adapter.color, accentColor: adapter.accentColor, glyph: adapter.glyph }
  }
  if (name === 'run_workflow') {
    return { provider: 'agy-workflow', agentType: name, label: args.Description || 'Workflow',
      ...materials['agy-workflow'] }
  }
  if (name === 'swarm') {
    return { provider: 'agy-swarm', agentType: 'swarm', label: workerName || args.name || 'Swarm Worker',
      ...materials['agy-swarm'] }
  }
  const type = args.TypeName || 'self'
  const [provider, fallback] = native.get(type) || ['agy-custom', custom.get(type) || short(type)]
  return { provider, agentType: short(type, 48), label: short(args.Role) || fallback, ...materials[provider] }
}

function lastStop(branch, since) {
  const last = branch?.events.at(-1)
  if (last?.hookEventName === 'Stop' && !last.continuationActive && last.ts >= since) return last
}

function inferStatus(call, child, rpc, parent) {
  const isSwarm = call.toolCall.name === 'swarm' && call.toolCall.args.action === 'add'
  const live = call.toolCall.name === 'invoke_subagent' || isSwarm
  const stop = lastStop(child, call.startedAt) || (!call.done && lastStop(parent, call.startedAt))
  if (call.error || stop?.error || stop?.terminationReason === 'ERROR') return 'error'
  if (call.cancelled || stop?.terminationReason === 'USER_CANCELED') return 'killed'
  if (rpc?.runState === 'RUN_STATE_IDLE') return 'idle'
  if (rpc?.runState === 'RUN_STATE_RUNNING' || rpc?.runState === 'RUN_STATE_CANCELLING') return 'running'
  if (live && child && !stop) {
    const event = child.events.at(-1)
    if (event?.hookEventName === 'PreToolUse' || child.transcript.running ||
        child.calls.some(c => !c.done && !c.error)) return 'running'
  }
  if (!call.done && !stop) return 'running'
  if (isSwarm && !child && !lastStop(parent, call.startedAt) && parent?.transcript.running) return 'running'
  if (live) return 'idle'
  if (call.meta.externalSessionId && !call.meta.ephemeral && !call.toolCall.args.ephemeral) return 'idle'
  return 'completed'
}

function buildNode(item, parentId, depth, adapter, custom, child, rpc, parent) {
  const { id, call, callId, start, workerName } = item
  const { toolCall, meta } = call
  const { args } = toolCall
  const status = inferStatus(call, child, rpc, parent)
  const endedAt = status === 'running' ? undefined : Math.max(start, call.endedAt || 0,
    child?.transcript.lastAt || 0, lastStop(child, start)?.ts || 0, rpc?.updatedAt || 0,
    (!call.done && lastStop(parent, start)?.ts) || 0)
  const permission = meta.permissionMode || args.permissionMode
  const workspace = args.Workspace || args.workspace
  const ephemeral = meta.ephemeral || args.ephemeral
  const forked = meta.forked || (toolCall.name === 'swarm' && Boolean(args.fork)) || undefined
  return {
    id, callId, parentId, depth, ...appearance(toolCall, adapter, custom, workerName),
    status, startedAt: start, endedAt, messageCount: 0,
    durationMs: meta.durationMs ?? (endedAt != null ? endedAt - start : undefined),
    model: meta.model || args.model || args.Model || undefined,
    permissionMode: permissionModes.has(permission) ? permission : undefined,
    workspaceMode: workspaces.has(workspace) ? workspace : undefined,
    externalSessionId: meta.externalSessionId, effort: meta.effort || args.effort,
    ephemeral, resumed: meta.resumed, forked,
    stopReason: meta.stopReason, finishReason: meta.finishReason, turns: meta.turns, costUsd: meta.costUsd,
    resumable: meta.externalSessionId ? !ephemeral : undefined,
  }
}

function terminate(node, ts) {
  node.status = 'killed'
  node.endedAt = Math.max(ts, node.startedAt)
  node.durationMs = node.endedAt - node.startedAt
  node.resumable = false
}

// Assign IDs on first observation, independent of mutable timestamps, labels,
// session metadata, and the provisional call -> child conversation ID change.
export class EventLedger {
  constructor() {
    this.seen = new Map()
    this.next = 0
  }

  recent(events) {
    const current = new Map()
    events.sort((a, b) => a.ts - b.ts)
    for (const { key, ...event } of events) {
      const eventId = this.seen.get(key) ?? String(++this.next).padStart(12, '0')
      current.set(key, { eventId, ...event })
    }
    this.seen = new Map([...current].map(([key, event]) => [key, event.eventId]))
    return [...current.values()].sort((a, b) => Number(a.eventId) - Number(b.eventId)).slice(-24)
  }
}

export function fuse(rootId, tree, adapters, remote, ledger, updatedAt = 0) {
  const rootBranch = tree.get(rootId)
  const root = {
    id: 'root:' + (rootId || 'standby'), parentId: null, depth: 0,
    provider: 'root', agentType: 'core', label: 'Main Core', ...materials.root,
    startedAt: rootBranch?.transcript.startedAt || rootBranch?.events[0]?.ts || updatedAt,
    status: 'standby', messageCount: 0,
  }
  const nodes = new Map([[root.id, root]])
  const edges = new Map()
  const bursts = []
  const items = []
  const external = new Map()
  const custom = new Map()
  const swarmRoster = new Map()
  const usedIds = new Set()
  const owners = new Map([[rootId, root.id]])
  const provider = new Map(adapters.map(adapter => [adapter.id, adapter]))

  for (const [id, branch] of tree) {
    branch.calls = pairCalls(branch.transcript, branch.events)
    for (const call of branch.calls) {
      const callId = call.toolCall.id || id + '-' + call.key
      const start = call.startedAt || branch.transcript.startedAt || branch.events[0]?.ts || updatedAt

      if (call.toolCall.name === 'swarm' && call.toolCall.args.action === 'add') {
        const names = swarmWorkerNames(call.toolCall.args)
        names.forEach((workerName, index) => {
          const child = call.meta.swarmChildren?.[workerName] ??
            call.meta.childConversationIds?.[index] ??
            (names.length === 1 ? call.meta.childConversationId : undefined)
          let nodeId = 'swarm:' + callId + (names.length > 1 ? ':' + (index + 1) : '')
          if (usedIds.has(nodeId)) nodeId += ':' + id + '-' + call.key + '-' + index
          if (child) {
            if (tree.get(child)?.parentId === id && !owners.has(child)) {
              owners.set(child, 'agy:' + child)
              nodeId = 'agy:' + child
            }
          }
          usedIds.add(nodeId)
          items.push({
            id: nodeId, callId, call, branch, conversation: id, child, workerName, start,
            key: id + ':' + callId + (names.length > 1 ? ':w' + index : ''),
          })
        })
        continue
      }

      const child = call.meta.childConversationId
      let nodeId = 'call:' + callId
      if (usedIds.has(nodeId)) nodeId += ':' + id + '-' + call.key
      if (child) {
        if (tree.get(child)?.parentId !== id || owners.has(child)) continue
        owners.set(child, 'agy:' + child)
        nodeId = 'agy:' + child
      }
      usedIds.add(nodeId)
      items.push({ id: nodeId, callId, call, branch, conversation: id, child, start, key: id + ':' + callId })
    }
  }

  // Create nodes before resolving relations. This tolerates independent
  // clocks and generic launch results that arrive after the first child row.
  for (const item of items) {
    const { call, branch, conversation, child } = item
    const tool = call.toolCall
    if (tool.name === 'define_subagent') {
      if (tool.args.Name) custom.set(tool.args.Name, short(tool.args.Name))
      continue
    }
    const createsNode = tool.adapterId ||
      ['invoke_subagent', 'run_workflow'].includes(tool.name) ||
      (tool.name === 'swarm' && tool.args.action === 'add')
    if (branch.depth >= 5 || !createsNode) continue
    const parentId = owners.get(conversation)
    if (!nodes.has(parentId)) continue
    const node = buildNode(item, parentId, branch.depth + 1, provider.get(tool.adapterId), custom,
      tree.get(child), remote.get(child), branch)
    nodes.set(node.id, node)
    item.node = node
  }

  function burst(key, kind, sourceId, targetId, color, ts) {
    bursts.push({ key: key + ':' + kind, kind, sourceId, targetId, color, ts })
  }

  function link(source, target, kind, ts) {
    const id = kind + ':' + source + '>' + target
    const edge = edges.get(id)
    if (edge) {
      edge.pulseCount++
      edge.lastActivityAt = ts
    } else {
      edges.set(id, { id, source, target, kind, active: false, pulseCount: 1, lastActivityAt: ts })
    }
  }

  items.sort((a, b) => a.start - b.start)
  for (const { call, node, conversation, key, start, workerName } of items) {
    const { args, name, adapterId } = call.toolCall
    const parent = owners.get(conversation)
    if (name === 'send_message' && !call.error) {
      const target = nodes.get(owners.get(args.Recipient))
      if (!target || !nodes.has(parent) || parent === target.id) continue
      target.messageCount++
      link(parent, target.id, 'message', start)
      burst(key, 'message', parent, target.id, target.color, start)
    } else if (name === 'manage_subagents' && !call.error) {
      const ids = new Set((args.ConversationIds || []).map(id => owners.get(id)))
      for (const target of nodes.values()) {
        if (target.provider === 'root' || target.startedAt > start) continue
        const alive = ['idle', 'running'].includes(target.status) &&
          target.provider.startsWith('agy-') && target.provider !== 'agy-swarm'
        if ((args.Action === 'kill' && ids.has(target.id)) ||
            (args.Action === 'kill_all' && alive && target.parentId === parent)) terminate(target, start)
      }
    } else if (name === 'swarm' && args.action === 'kill' && !call.error) {
      const target = args.name ? swarmRoster.get(args.name) : undefined
      if (target && target.startedAt <= start) terminate(target, start)
    } else if (name === 'swarm' && args.action === 'model' && !call.error) {
      const target = args.name ? swarmRoster.get(args.name) : undefined
      if (!target || !nodes.has(parent) || parent === target.id) continue
      if (args.model) target.model = args.model
      target.messageCount++
      link(parent, target.id, 'message', start)
      burst(key, 'message', parent, target.id, target.color, start)
    } else if (name === 'swarm' && args.action === 'status' && !call.error && Array.isArray(call.meta.swarmStates)) {
      for (const entry of call.meta.swarmStates) {
        const target = swarmRoster.get(entry.name)
        if (!target || target.startedAt > start) continue
        if (entry.model) target.model = entry.model
        if (entry.state === 'killed') {
          terminate(target, start)
        } else if (entry.state === 'working') {
          if (!target.endedAt || start >= target.endedAt) {
            target.status = 'running'
            target.endedAt = undefined
            target.durationMs = undefined
          }
        } else if (entry.state === 'waiting') {
          target.status = 'idle'
          target.endedAt = Math.max(start, target.endedAt || target.startedAt)
          target.durationMs = target.endedAt - target.startedAt
        } else if (entry.state === 'stopped') {
          target.status = 'completed'
          target.endedAt = Math.max(start, target.endedAt || target.startedAt)
          target.durationMs = target.endedAt - target.startedAt
        }
      }
    } else if (node) {
      if (name === 'swarm' && workerName) {
        const forkSource = args.fork && args.fork !== 'coordinator' ? swarmRoster.get(args.fork)?.id : undefined
        swarmRoster.set(workerName, node)
        const kind = args.fork ? 'fork' : 'spawn'
        const origin = forkSource || node.parentId
        if (origin !== node.parentId) link(node.parentId, node.id, 'spawn', start)
        link(origin, node.id, kind, start)
        burst(key, kind, origin, node.id, node.color, start)
        continue
      }
      const session = args.resumeSessionId || (call.meta.resumed && node.externalSessionId)
      const previous = session && external.get(adapterId + ':' + session)
      const kind = args.forkSession || call.meta.forked ? 'fork' :
        args.resumeSessionId || call.meta.resumed ? 'resume' : 'spawn'
      const origin = previous || node.parentId
      if (origin !== node.parentId) link(node.parentId, node.id, 'spawn', start)
      link(origin, node.id, kind, start)
      burst(key, kind, origin, node.id, node.color, start)
      if (kind === 'resume') node.messageCount++
      if (node.externalSessionId) external.set(adapterId + ':' + node.externalSessionId, node.id)
    }
  }

  const children = [...nodes.values()].slice(1)
  for (const { node, key } of items) {
    if (!node || node.status === 'running') continue
    if (node.status === 'error' || node.status === 'killed') {
      burst(key, node.status === 'error' ? 'error' : 'kill', node.parentId, node.id, node.color, node.endedAt)
    } else {
      burst(key, 'complete', node.id, node.parentId, node.color, node.endedAt)
    }
  }
  for (const edge of edges.values()) {
    const target = nodes.get(edge.target)
    edge.active = edge.kind !== 'message' && target?.parentId === edge.source && target.status === 'running'
  }
  const activeCount = children.filter(n => n.status === 'running').length
  if (children.length) {
    root.startedAt = Math.min(root.startedAt || Infinity, children.reduce((t, n) => Math.min(t, n.startedAt), Infinity))
    root.status = activeCount ? 'running' : 'idle'
    if (!activeCount) {
      root.endedAt = children.reduce((t, n) => Math.max(t, n.endedAt || 0), root.startedAt)
      root.durationMs = root.endedAt - root.startedAt
    }
  }
  const latest = bursts.reduce((t, e) => Math.max(t, e.ts || 0), updatedAt)
  return {
    nodes: [...nodes.values()], edges: [...edges.values()], recentEvents: ledger.recent(bursts),
    activeCount, updatedAt: latest,
  }
}
