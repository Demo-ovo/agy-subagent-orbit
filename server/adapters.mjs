import { readFileSync } from 'node:fs'
import path from 'node:path'
import { materials } from '../shared/materials.mjs'
import { short, validId } from './paths.mjs'

const builtins = [
  {
    id: 'claude', displayName: 'Claude Code', ...materials.claude,
    server: /^(?:claude-subagent_)?claude-subagent$/i,
    tool: /^(?:mcp_claude-subagent_.*)?subagent_claude$/i,
  },
  {
    id: 'dsh', displayName: 'DeepSeek DSH', ...materials.dsh,
    server: /^(?:dsh-subagent_)?dsh-subagent$/i,
    tool: /^(?:mcp_dsh-subagent_.*)?subagent_dsh$/i,
  },
]

const hex = (value, fallback) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback
const pattern = value => typeof value === 'string' && value.length > 0 && value.length <= 512
  ? new RegExp(value, 'i') : undefined

export function loadAdapters(dataDir) {
  const adapters = [...builtins]
  const defaults = materials['external-mcp']
  try {
    const custom = JSON.parse(readFileSync(path.join(dataDir, 'adapters.json'), 'utf8'))
    if (!Array.isArray(custom)) return adapters
    for (const entry of custom) {
      try {
        if (!validId(entry?.id) || adapters.some(a => a.id === entry.id)) continue
        const tool = pattern(entry.toolPattern)
        if (!tool) continue
        adapters.push({
          id: entry.id,
          displayName: short(entry.displayName) || short(entry.id),
          color: hex(entry.color, defaults.color),
          accentColor: hex(entry.accentColor, defaults.accentColor),
          glyph: short(entry.glyph) || defaults.glyph,
          server: pattern(entry.serverPattern), tool,
          session: pattern(entry.sessionIdRegex),
        })
      } catch { /* Ignore only the invalid regular expression's adapter. */ }
    }
  } catch { /* User adapters are optional. */ }
  return adapters
}

// Each value, including nested Arguments and ConversationIds, may itself
// have been serialized twice. Never evaluate input or coerce bare prose.
export function unwrapArg(value, depth = 0) {
  if (depth > 8) return undefined
  for (let i = 0; i < 2 && typeof value === 'string'; i++) {
    if (!/^\s*(?:["[{]|true\s*$|false\s*$|null\s*$|-?\d)/.test(value)) break
    try { value = JSON.parse(value) } catch { break }
  }
  if (Array.isArray(value)) return value.map(item => unwrapArg(item, depth + 1))
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, unwrapArg(item, depth + 1)]))
  }
  return value
}

const native = new Set(['invoke_subagent', 'send_message', 'manage_subagents', 'define_subagent', 'run_workflow', 'swarm'])
const swarmActions = new Set(['add', 'kill', 'model', 'status'])
const string = (value, limit = 128) => typeof value === 'string' && value ? value.slice(0, limit) : undefined

function resolveAdapter(name, serverName, adapters) {
  const exact = adapters.find(a => a.tool.test(name) && (!serverName || !a.server || a.server.test(serverName)))
  if (exact || serverName || !name.startsWith('mcp_')) return exact
  // A direct namespaced call may contain underscores on both sides of
  // the delimiter. Check the configured server and tool as a pair.
  for (let at = name.indexOf('_', 4); at !== -1; at = name.indexOf('_', at + 1)) {
    const server = name.slice(4, at)
    const tool = name.slice(at + 1)
    const match = adapters.find(a => a.server?.test(server) && a.tool.test(tool))
    if (match) return match
  }
}

// Both ingestion paths use the same allowlist. In particular task, Prompt,
// Message, Script, lastUserInput and tool output never enter the event store.
export function matchCall(raw, adapters) {
  let name = string(raw?.name, 256)
  if (!name) return null
  const lazy = name === 'call_mcp_tool'
  const direct = native.has(name) || lazy ? null : resolveAdapter(name, undefined, adapters)
  if (!lazy && !native.has(name) && !direct) return null
  let args = unwrapArg(raw.args) || {}
  const id = string(raw.id)
  if (native.has(name)) {
    let fields
    switch (name) {
      case 'invoke_subagent':
        fields = { TypeName: string(args.TypeName), Role: short(args.Role), Model: short(args.Model, 48),
          Workspace: string(args.Workspace, 16) }
        break
      case 'send_message':
        fields = { Recipient: string(args.Recipient) }
        break
      case 'manage_subagents':
        fields = { Action: string(args.Action, 16),
          ConversationIds: Array.isArray(args.ConversationIds) ? args.ConversationIds.filter(validId) : [] }
        break
      case 'define_subagent':
        fields = { Name: string(args.Name) }
        break
      case 'run_workflow':
        fields = { Description: short(args.Description) }
        break
      case 'swarm': {
        const action = string(args.action, 16)
        if (!action || !swarmActions.has(action)) return null
        const taskCount = Array.isArray(args.tasks) ? args.tasks.length : 0
        const copies = Number.isSafeInteger(args.n) && args.n > 1 ? args.n : 1
        const count = action === 'add' ? Math.min(32, Math.max(1, taskCount || copies)) : undefined
        fields = {
          action,
          name: short(args.name, 48),
          model: short(args.model, 48),
          workspace: string(args.workspace, 16),
          fork: short(args.fork, 48),
          count,
        }
        break
      }
    }
    return { id, name, args: fields }
  }

  let serverName
  if (lazy) {
    serverName = string(args.ServerName, 256)
    name = string(args.ToolName, 256)
    args = args.Arguments || {}
  }
  if (!name) return null
  const adapter = direct || resolveAdapter(name, serverName, adapters)
  if (!adapter) return null
  return {
    id, name, serverName, adapterId: adapter.id,
    args: {
      model: short(args.model, 48) || (adapter.id === 'claude' ? 'fable' : undefined),
      permissionMode: string(args.permissionMode, 24),
      effort: string(args.effort ?? args.reasoningEffort, 24),
      resumeSessionId: Number.isSafeInteger(args.resumeSessionId)
        ? String(args.resumeSessionId) : string(args.resumeSessionId, 192),
      forkSession: args.forkSession === true,
      ephemeral: args.ephemeral === true,
    },
  }
}

export function parseFooter(text, adapter) {
  if (!adapter) return {}
  if (adapter.id !== 'claude' && adapter.id !== 'dsh') {
    return { externalSessionId: string(adapter.session?.exec(text)?.[1], 192) }
  }
  const tag = '[' + adapter.id + '-subagent]'
  const index = text.lastIndexOf(tag)
  if (index === -1) return {}
  const line = text.slice(index + tag.length).trim().split(/\r?\n/, 1)[0]
  const fields = Object.create(null)
  for (const fragment of line.split('|')) {
    const pair = fragment.trim().match(/^(\w+)=(.*)$/)
    if (pair) fields[pair[1]] = pair[2].trim()
  }
  const session = fields.sessionId || ''
  const model = fields.model?.match(/^([^\s]+)(?:\s+\(([^)]+)\))?/)
  const number = key => /^\d+(?:\.\d+)?$/.test(fields[key]) && Number.isFinite(+fields[key])
    ? +fields[key] : undefined
  return {
    externalSessionId: string(session.split(/\s/, 1)[0], 192),
    forked: session.includes('(forked)'),
    resumed: session.includes('(resumed)'),
    ephemeral: session.includes('(ephemeral)'),
    model: short(model?.[1], 64) || undefined,
    effort: short(model?.[2], 24) || undefined,
    permissionMode: string(fields.permissionMode, 24),
    stopReason: string(fields.stopReason, 48),
    finishReason: string(fields.finishReason, 48),
    turns: number('turns'), costUsd: number('costUsd'), durationMs: number('durationMs'),
  }
}
