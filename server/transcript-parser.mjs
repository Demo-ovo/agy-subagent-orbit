import path from 'node:path'
import { matchCall, parseFooter } from './adapters.mjs'
import { lazyFullLines, lineReader } from './json-lines.mjs'
import { short, transcriptPath, validId } from './paths.mjs'

export { unwrapArg } from './adapters.mjs'

const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
const uuidGlobal = new RegExp(uuid.source, 'gi')
const childId = new RegExp("conversationId[\"']?\\s*[:=]\\s*[\"']?(" + uuid.source + ')', 'i')
const namedChild = new RegExp("([a-z0-9][a-z0-9_-]{0,23})[^\\r\\n]{0,80}?(" + uuid.source + ')', 'gi')
const statusLine = /(?:^|[\r\n])\s*(?:[-*•]\s*)?@?([a-z0-9][a-z0-9_-]{0,23})\b[^\r\n]{0,96}?\b(working|waiting|stopped|killed)\b/gi
const running = status => /^(RUNNING|PENDING|IN_PROGRESS|QUEUED)$/.test(status)
const swarmStateNames = new Set(['working', 'waiting', 'stopped', 'killed'])

function parseSwarmAdd(content, args) {
  const swarmChildren = Object.create(null)
  const ids = []
  let model
  const push = (id, name) => {
    if (!validId(id)) return
    if (!ids.includes(id)) ids.push(id)
    if (name && !swarmChildren[name]) swarmChildren[name] = id
  }
  if (/^\s*[\[{]/.test(content)) {
    try {
      const parsed = JSON.parse(content)
      const list = Array.isArray(parsed) ? parsed :
        Array.isArray(parsed?.members) ? parsed.members :
        Array.isArray(parsed?.workers) ? parsed.workers : [parsed]
      for (const item of list) {
        const id = item?.conversation_id || item?.conversationId || item?.id
        const name = short(item?.name || item?.member, 48)
        if (!model) model = short(item?.model_display_name || item?.model, 64) || undefined
        if (typeof id === 'string' && uuid.test(id)) push(id, name)
      }
    } catch { /* Fall back to regex extraction. */ }
  }
  if (!ids.length) {
    for (const match of content.matchAll(namedChild)) {
      push(match[2], match[1])
    }
  }
  if (!ids.length) {
    const tagged = childId.exec(content)?.[1]
    if (tagged) push(tagged, args.count === 1 ? args.name : undefined)
    else {
      for (const match of content.matchAll(uuidGlobal)) push(match[0])
    }
  }
  const meta = {}
  if (model) meta.model = model
  if (ids.length === 1 && (args.count || 1) === 1) meta.childConversationId = ids[0]
  if (ids.length) meta.childConversationIds = ids
  if (Object.keys(swarmChildren).length) meta.swarmChildren = swarmChildren
  return meta
}

function parseSwarmStatus(content) {
  const states = []
  const seen = new Set()
  const add = (name, state, model) => {
    const cleanName = short(name, 48)
    const cleanState = typeof state === 'string' ? state.toLowerCase() : ''
    if (!cleanName || cleanName === 'coordinator' || !swarmStateNames.has(cleanState) || seen.has(cleanName)) return
    seen.add(cleanName)
    states.push({ name: cleanName, state: cleanState, model: short(model, 48) || undefined })
  }
  if (/^\s*[\[{]/.test(content)) {
    try {
      const parsed = JSON.parse(content)
      const list = Array.isArray(parsed) ? parsed :
        Array.isArray(parsed?.members) ? parsed.members :
        Array.isArray(parsed?.workers) ? parsed.workers : []
      for (const item of list) add(item?.name || item?.member, item?.state || item?.status, item?.model)
    } catch { /* Fall back to line parsing. */ }
  }
  if (!states.length) {
    for (const match of content.matchAll(statusLine)) {
      const modelMatch = /\bmodel\s*[:=]\s*([^\s,|)]+)/i.exec(match[0])
      add(match[1], match[2], modelMatch?.[1])
    }
  }
  return states.length ? { swarmStates: states } : {}
}

function metadata(content, call, adapter) {
  if (call.name === 'invoke_subagent') {
    return { childConversationId: childId.exec(content)?.[1] ?? uuid.exec(content)?.[0] }
  }
  if (call.name === 'swarm') {
    if (call.args.action === 'add') return parseSwarmAdd(content, call.args)
    if (call.args.action === 'status') return parseSwarmStatus(content)
    return {}
  }
  return parseFooter(content, adapter)
}

function needsFullContent(content, meta, call, adapter) {
  if (call.name === 'invoke_subagent') return !childId.test(content)
  if (call.name === 'swarm') {
    if (call.args.action === 'add') return (meta.childConversationIds?.length || 0) < (call.args.count || 1)
    if (call.args.action === 'status') return !meta.swarmStates?.length
    return false
  }
  if (!adapter) return false
  if (adapter.session) return !meta.externalSessionId
  return (adapter.id === 'claude' || adapter.id === 'dsh') &&
    (!meta.externalSessionId || meta.durationMs == null ||
     !(adapter.id === 'claude' ? meta.stopReason : meta.finishReason))
}

function applyResult(call, row, line, full, adapter) {
  let content = typeof row.content === 'string' ? row.content : ''
  let meta = metadata(content, call.toolCall, adapter)
  if (row.truncated_fields?.includes('content') && needsFullContent(content, meta, call.toolCall, adapter)) {
    const unabridged = full.line(line)
    if (typeof unabridged?.content === 'string') {
      content = unabridged.content
      meta = metadata(content, call.toolCall, adapter)
    }
  }
  const start = Date.parse(/^Created At:\s*([^\r\n]+)/im.exec(content)?.[1])
  const finish = Date.parse(/^Completed At:\s*([^\r\n]+)/im.exec(content)?.[1])
  const timestamp = Date.parse(row.created_at) || undefined
  call.meta = meta
  call.resultStepIdx = row.step_index
  call.startedAt = start || call.startedAt || timestamp
  if (running(row.status)) return
  call.done = true
  call.error = /ERROR|FAIL/i.test(row.status)
  call.cancelled = /CANCEL|KILL/i.test(row.status)
  call.endedAt = finish || timestamp || (call.startedAt && call.startedAt + (meta.durationMs || 0))
}

function transcriptReader(file, adapters) {
  const fullPath = path.join(path.dirname(file), 'transcript_full.jsonl')
  let full, usedFull = false
  const read = lineReader(() => {
    full = lazyFullLines(fullPath)
    usedFull = false
    return { revision: 0, calls: [], pending: [], cursor: 0, files: [file] }
  }, (state, row, line) => {
    const at = Date.parse(row.created_at) || undefined
    state.startedAt ??= at
    if (at) state.lastAt = at
    if (row.type === 'PLANNER_RESPONSE') {
      state.running = running(row.status)
      // Preserve slots for unrelated tools. Only a GENERIC consumes a slot.
      state.cursor = 0
      state.pending = Array.isArray(row.tool_calls) ? row.tool_calls.map((raw, index) => {
        const toolCall = matchCall(raw, adapters)
        if (!toolCall) return null
        const call = { toolCall, key: 'l' + line + 'c' + index,
          stepIdx: row.step_index, startedAt: at, meta: {} }
        state.revision++
        state.calls.push(call)
        return call
      }) : []
    } else if (row.type === 'GENERIC') {
      state.running = running(row.status)
      const call = state.pending[state.cursor++]
      if (!call) return
      state.revision++
      const adapter = adapters.find(a => a.id === call.toolCall.adapterId)
      applyResult(call, row, line, {
        line(target) {
          if (!usedFull) state.files.push(fullPath)
          usedFull = true
          return full.line(target)
        },
      }, adapter)
      if (call.endedAt) state.lastAt = Math.max(state.lastAt || 0, call.endedAt)
    }
  })
  // The sibling can be written after its truncated counterpart.
  return () => read(file, usedFull && full.changed())
}

export class TranscriptParser {
  constructor(adapters) {
    this.adapters = adapters
    this.readers = new Map()
  }

  parse(file) {
    if (!this.readers.has(file)) this.readers.set(file, transcriptReader(file, this.adapters))
    return this.readers.get(file)()
  }

  tree(rootId, brain, sessions) {
    const visited = new Map()
    const visit = (id, depth, parentId, base) => {
      if (!validId(id) || visited.has(id) || depth > 5) return
      const file = sessions.get(id)?.transcriptPath || transcriptPath(base, id)
      const transcript = this.parse(file)
      visited.set(id, { parentId, depth, transcript })
      // A hook can point to another profile/brain outside the default home.
      const parentDir = path.resolve(path.dirname(file), '../../..')
      const childBase = path.basename(path.dirname(file)) === 'logs' ? parentDir : base
      for (const call of transcript.calls) {
        if (call.meta.childConversationId) visit(call.meta.childConversationId, depth + 1, id, childBase)
        if (Array.isArray(call.meta.childConversationIds)) {
          for (const child of call.meta.childConversationIds) visit(child, depth + 1, id, childBase)
        }
      }
    }
    visit(rootId, 0, null, brain)
    return visited
  }
}
