import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { transcriptPath } from '../server/paths.mjs'

export const ids = {
  root: 'f632fa0c-6ab0-4cfb-a1ca-51e413478910',
  self: '9a4f1c20-1122-4333-8444-5566778899aa',
  research: '6733ac07-7812-4ee6-8461-da15b567b94f',
  claude: '3f8a91bc-0000-4111-8222-abcdef123456',
  fork: 'f9cec429-1222-4333-8444-aabbccddeeff',
}

export const hidden = 'ORBIT_PRIVATE_CONTENT_保密'
export const baseTime = Date.parse('2026-01-03T16:00:00+08:00')
export const iso = seconds => new Date(baseTime + seconds * 1000).toISOString()
const twice = value => JSON.stringify(JSON.stringify(value))

export function plan(...tool_calls) {
  return { type: 'PLANNER_RESPONSE', source: 'MODEL', tool_calls }
}
export const generic = (content, status = 'DONE') => ({ type: 'GENERIC', content, status })
export const invoke = (TypeName, Role, id) => ({
  name: 'invoke_subagent', id, args: {
    TypeName: twice(TypeName), Role: JSON.stringify(Role), Workspace: '"inherit"', Model: '"flash"', Prompt: hidden,
  },
})
export function wrapped(adapter, args, id) {
  return {
    name: 'call_mcp_tool', id, args: {
      ServerName: twice(adapter + '-subagent_' + adapter + '-subagent'),
      ToolName: JSON.stringify('subagent_' + adapter),
      Arguments: twice({ task: hidden, cwd: 'C:\\repo with spaces', permissionMode: 'read-only', ...args }),
    },
  }
}

export const custom = {
  id: 'codex', displayName: 'Codex', color: '#38BDF8', accentColor: '#818CF8',
  glyph: 'plug', serverPattern: 'codex', toolPattern: '^subagent_codex$|^codex_run$',
  sessionIdRegex: 'sessionId=([^\\s|]+)',
}
export const codex = { name: 'call_mcp_tool', args: {
  ServerName: 'codex', ToolName: 'codex_run', Arguments: { task: hidden, model: 'coder' },
} }

export function fixture(brain, id, rows, full = false) {
  const file = transcriptPath(brain, id)
  mkdirSync(path.dirname(file), { recursive: true })
  const data = rows.map((row, index) => typeof row === 'string' ? row : JSON.stringify({
    step_index: 100 + index, created_at: iso(index * 2), status: 'DONE', ...row,
  })).join('\r\n') + '\r\n'
  writeFileSync(full ? path.join(path.dirname(file), 'transcript_full.jsonl') : file, data, 'utf8')
  return file
}

export function family(brain) {
  const file = fixture(brain, ids.root, [
    { type: 'USER_INPUT', content: hidden },
    plan({ name: 'read_file', args: {} }, invoke('self', 'Coordinator'), invoke('research', '源代码检索')),
    generic('decoy UUID 00000000-1111-2222-3333-444444444444'),
    { type: 'SYSTEM_MESSAGE', content: hidden },
    generic('Created At: 2026-01-03T16:00:03+08:00\nCompleted At: 2026-01-03T16:00:06+08:00\n' +
      'conversationId: ' + ids.self),
    { type: 'USER_INPUT', content: hidden },
    generic('Subagent started ' + ids.research),
    plan({ name: 'send_message', args: { Recipient: twice(ids.research), Message: hidden } }),
    generic('sent'),
    plan({ name: 'manage_subagents', args: { Action: '"kill"', ConversationIds: twice([ids.research]) } }),
    generic('ok'),
  ])
  const child = [
    { type: 'USER_INPUT', content: hidden },
    '',
    plan(wrapped('claude', {}, 'c1'), wrapped('dsh', {}, 'd1')),
    { ...generic('Created At: ' + iso(5) + '\n[truncated]'), truncated_fields: ['content'] },
    generic('[dsh-subagent] sessionId=ds-old | model=deepseek-official/deepseek-flash (high) | ' +
      'permissionMode=read-only | finishReason=stop | durationMs=1380 | dshVersion=1.0.0'),
    plan(wrapped('claude', { resumeSessionId: ids.claude, forkSession: true, ephemeral: true }, 'c2'),
      { name: 'mcp_dsh-subagent_dsh-subagent_subagent_dsh', id: 'd2',
        args: { resumeSessionId: twice('ds-old'), reasoningEffort: '"high"', task: hidden } }),
    generic('[claude-subagent] sessionId=' + ids.fork + ' (forked) (ephemeral) | model=fable (max) | ' +
      'permissionMode=workspace-write | stopReason=end_turn | turns=2 | durationMs=851 | claudeVersion=2.1.0'),
    generic('[dsh-subagent] sessionId=ds-old (resumed) | model=deepseek-official/deepseek-flash (high) | ' +
      'permissionMode=read-only | finishReason=stop | durationMs=3291 | dshVersion=1.0.0'),
    plan(codex, { name: 'run_workflow', args: { Description: '"Build"', Script: hidden } }),
    generic('results\nsessionId=codex-22 | done'),
    generic('ok'),
  ]
  fixture(brain, ids.self, child)
  const untruncated = child.slice()
  untruncated[3] = generic('Created At: ' + iso(5) + '\nCompleted At: ' + iso(23.42) +
    '\n' + hidden.repeat(4500) + '\n---\n[claude-subagent] sessionId=' + ids.claude +
    ' | model=fable (high) | permissionMode=read-only | stopReason=end_turn | turns=4 | ' +
    'costUsd=0.024150 | durationMs=18420 | claudeVersion=2.1.0')
  fixture(brain, ids.self, untruncated, true)
  return file
}
