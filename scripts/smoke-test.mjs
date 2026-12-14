import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import {
  appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  rmSync, utimesSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { loadAdapters, matchCall, unwrapArg } from '../server/adapters.mjs'
import { ConversationService } from '../server/conversation-rpc.mjs'
import { pairCalls } from '../server/pairing.mjs'
import { localPath, transcriptPath } from '../server/paths.mjs'
import { Scenes } from '../server/scenes.mjs'
import { Store } from '../server/store.mjs'
import {
  baseTime, codex, custom, family, fixture, generic, hidden, ids, invoke, iso, plan, wrapped,
} from './test-fixtures.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const temp = mkdtempSync(path.join(tmpdir(), 'orbit test 空间-'))
const data = path.join(temp, 'plugin data')
const brain = path.join(temp, '.gemini', 'antigravity', 'brain')
const uri = 'ui://subagent-orbit/app.html'
const mime = 'text/html;profile=mcp-app'
const env = { ...process.env, HOME: temp, USERPROFILE: temp, PLUGIN_ROOT: root, PLUGIN_DATA: data,
  SUBAGENT_ORBIT_ROOT: root, SUBAGENT_ORBIT_DATA_DIR: data, SUBAGENT_ORBIT_STRICT_PATH: '1' }
for (const name of Object.keys(env)) {
  if (/^(PATH|ANTIGRAVITY_LS_ADDRESS|ANTIGRAVITY_CSRF_TOKEN|SUBAGENT_ORBIT_(APP_HTML|BRAIN_DIR))$/i.test(name)) {
    delete env[name]
  }
}
env.PATH = path.join(temp, 'empty')
const read = file => readFileSync(file, 'utf8')
const json = file => JSON.parse(read(file))
const bytes = object => Buffer.byteLength(JSON.stringify(object), 'utf8')
const ok = (label, details = '') => console.log('✓ ' + label + (details ? '  (' + details + ')' : ''))
const manifest = file => json(path.join(root, file))
const htmlFile = path.join(root, 'dist', 'app.html')
const hookFile = path.join(root, 'scripts', 'hook-telemetry.mjs')

function checkPackage() {
  const plugin = manifest('plugin.json')
  assert.deepEqual(Object.keys(plugin).sort(),
    ['description', 'displayName', 'logo', 'name', 'suggestedPrompts', 'version'])
  assert.equal(plugin.name, 'subagent-orbit')
  assert.equal(plugin.version, manifest('package.json').version)
  const logo = read(path.join(root, plugin.logo)).replaceAll('\r\n', '\n')
  const side = Number(logo.match(/width="(\d+)"/)?.[1])
  assert.ok(side >= 128 && logo.includes('height="' + side + '"'))
  assert.equal(existsSync(path.join(root, 'hooks', 'hooks.json')), false)
  assert.equal(existsSync(path.join(root, 'rules', 'AGENTS.md')), false)
  const hooks = manifest('hooks.json')['subagent-orbit-telemetry']
  assert.equal(hooks.enabled, true)
  for (const name of ['SessionStart', 'PreToolUse', 'PostToolUse', 'Stop']) {
    const group = hooks[name][0]
    const command = name.endsWith('ToolUse') ? group.hooks[0] : group
    assert.deepEqual(command, { type: 'command', command: 'node scripts/hook-telemetry.mjs', timeout: 5 })
    if (group.matcher) {
      for (const tool of ['invoke_subagent', 'send_message', 'manage_subagents', 'run_workflow',
        'define_subagent', 'swarm', 'call_mcp_tool', 'mcp_dsh-subagent_subagent_dsh', 'subagent_claude']) {
        assert.match(tool, new RegExp('^(?:' + group.matcher + ')$'))
      }
    }
  }
  const server = manifest('mcp_config.json').mcpServers.orbit
  assert.equal(server.command, 'node')
  assert.deepEqual(server.args, ['${PLUGIN_ROOT}/server/index.mjs'])
  assert.equal(server.env.SUBAGENT_ORBIT_DATA_DIR, '${PLUGIN_DATA}')
  assert.equal(server.env.SUBAGENT_ORBIT_ROOT, '${PLUGIN_ROOT}')
  assert.equal(manifest('package.json').type, 'module')
  assert.deepEqual(manifest('package.json').dependencies ?? {}, {})
  ok('Root discovery, direct Node commands, passive hooks and no runtime dependencies')

  const html = read(htmlFile)
  const size = Buffer.byteLength(html, 'utf8')
  assert.deepEqual(readdirSync(path.dirname(htmlFile)), ['app.html'])
  assert.ok(size > 1000 && size < 1024 * 1024, 'Expected one self-contained app below 1 MiB')
  assert.match(html.slice(0, 1024), /<meta charset="UTF-8"/i)
  assert.match(html, /<script[^>]*>[^<]/i)
  assert.match(html, /<style[^>]*>/i)
  // Standalone browsers otherwise request /favicon.ico even when every asset is inline.
  const icon = 'href="data:image/svg+xml;base64,' + Buffer.from(logo, 'utf8').toString('base64') + '"'
  assert.ok(html.includes(icon), 'Expected the embedded plugin icon')
  assert.doesNotMatch(html.replace(icon, ''), /<(?:script|link|img|source|iframe)\b[^>]*\s(?:src|href)\s*=/i)
  assert.doesNotMatch(html, /(?:@import\s*|url\(\s*)["']?(?:https?:)?\/\//i)
  ok('Self-contained MCP App resource', size + ' bytes')
}

async function withServer(test, special = {}) {
  const child = spawn(process.execPath, [path.join(root, 'server', 'index.mjs')], {
    cwd: temp, env: { ...env, ...special }, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'],
  })
  const done = once(child, 'exit')
  let stderr = '', nextId = 0
  child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk })
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  const send = message => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n', 'utf8')
  async function request(method, params = {}, errorCode) {
    const id = ++nextId
    send({ id, method, params })
    const line = await lines.next()
    assert.ok(!line.done, 'Unexpected EOF from ' + method + ' ' + stderr)
    const reply = JSON.parse(line.value)
    assert.equal(reply.jsonrpc, '2.0')
    assert.equal(reply.id, id)
    if (errorCode !== undefined) assert.equal(reply.error?.code, errorCode)
    else assert.equal(reply.error, undefined, method + ' ' + JSON.stringify(reply.error))
    return reply.result
  }
  const timeout = setTimeout(() => child.kill(), 20000)
  try {
    const init = await request('initialize', {
      protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'orbit-test', version: '1' },
    })
    assert.equal(init.protocolVersion, '2025-11-25')
    assert.ok(init.capabilities.tools && init.capabilities.resources)
    send({ method: 'notifications/initialized' })
    const call = (name, args = {}) => request('tools/call', { name, arguments: args })
    const scene = async args => {
      const response = await call('orbit_get_scene', args)
      assert.equal(response.content[0].text, 'ok')
      return response.structuredContent
    }
    await test({ request, call, scene })
  } finally {
    child.stdin.end()
    const [exit] = await done
    clearTimeout(timeout)
    assert.equal(exit, 0, stderr)
    assert.equal(stderr, '')
  }
}

async function stdio() {
  await withServer(async ({ request, call, scene }) => {
    const { tools } = await request('tools/list')
    assert.equal(tools.length, 2)
    const open = tools.find(t => t.name === 'open_subagent_orbit')
    const poll = tools.find(t => t.name === 'orbit_get_scene')
    assert.equal(open._meta.ui.resourceUri, uri)
    assert.deepEqual(open._meta['com.google.antigravity/ui'].entrypoints, [
      { type: 'aux_pane', title: 'Subagent Orbit', hideFloatingComposer: true },
      { type: 'global', title: 'Subagent Orbit' },
    ])
    assert.deepEqual(poll._meta.ui.visibility, ['app'])
    assert.deepEqual(open.inputSchema.properties.mode.enum, ['constellation', 'orbit', 'ribbon'])
    for (const tool of tools) assert.deepEqual(tool.inputSchema.required ?? [], [])
    const listed = (await request('resources/list')).resources[0]
    assert.equal(listed.uri, uri)
    assert.equal(listed.mimeType, mime)
    const app = (await request('resources/read', { uri })).contents[0]
    assert.equal(app.mimeType, mime)
    assert.equal(app._meta.ui.prefersBorder, false)
    assert.equal(app.text === read(htmlFile), true)
    const initial = await call('open_subagent_orbit', {})
    assert.ok(bytes(initial) < 100000)
    assert.deepEqual(initial.content, [{ type: 'text', text: 'Subagent Orbit opened.' }])
    const sc = initial.structuredContent
    assert.equal(sc.activeConversationId, null)
    assert.equal(sc.nodes[0].status, 'standby')
    assert.deepEqual(sc.health, { agy: 'degraded', claude: 'unavailable', dsh: 'unavailable' })
    const next = await scene({ sinceSeq: sc.seq })
    assert.equal(next.unchanged, true)
    assert.equal(next.seq, sc.seq)
    assert.deepEqual(Object.keys(next).sort(), ['generatedAt', 'seq', 'unchanged'])
    await request('tools/call', { name: poll.name, arguments: { conversationId: '../invalid' } }, -32602)
    await request('resources/read', { uri: 'file:///nope' }, -32002)
    await request('unsupported', {}, -32601)
    assert.deepEqual(await request('ping'), {})
    ok('Stdio initialize, list, read, open({}), poll, errors and no-host fallback', bytes(initial) + ' bytes')
  })

  const file = path.join(temp, 'UI with spaces.html')
  await withServer(async ({ request }) => {
    for (const html of ['<html>one</html>', '<html>changed</html>']) {
      writeFileSync(file, html, 'utf8')
      assert.equal((await request('resources/read', { uri })).contents[0].text, html)
    }
    ok('Live HTML override re-reads file URLs on every request')
  }, { SUBAGENT_ORBIT_APP_HTML: pathToFileURL(file).href })
}

const wall = []
const handler = []
const wallCeiling = process.platform === 'win32' ? 450 : 150
function expectedHookOutput(payload) {
  if (typeof payload === 'string') {
    if (/"hookEventName"\s*:\s*"PreToolUse"/.test(payload)) {
      return { decision: /"permissionMode"\s*:\s*"danger-full-access"/.test(payload) ? 'ask' : 'allow' }
    }
    return {}
  }
  if (payload?.hookEventName === 'PreToolUse') {
    const args = unwrapArg(payload?.toolCall?.args) || {}
    const mode = args.permissionMode || args.Arguments?.permissionMode
    return { decision: mode === 'danger-full-access' ? 'ask' : 'allow' }
  }
  return {}
}
function runHook(payload, dataDir = data, measure = false) {
  const before = performance.now()
  const args = [hookFile]
  if (measure) {
    // Measure module loading and observation separately from Node startup.
    const probe = "import {writeSync} from 'node:fs'; const t=performance.now();" +
      "process.on('exit',()=>writeSync(2,String(performance.now()-t)))"
    args.unshift('--import', 'data:text/javascript,' + encodeURIComponent(probe))
  }
  const result = spawnSync(process.execPath, args, {
    cwd: root, env: { ...env, SUBAGENT_ORBIT_DATA_DIR: '', PLUGIN_DATA: dataDir },
    windowsHide: true, input: typeof payload === 'string' ? payload : JSON.stringify(payload),
    encoding: 'utf8', timeout: 5000,
  })
  const ms = performance.now() - before
  assert.equal(result.status, 0, result.stderr)
  const expected = expectedHookOutput(payload)
  assert.deepEqual(JSON.parse(result.stdout), expected)
  if (measure) {
    const processing = Number(result.stderr)
    assert.ok(processing > 0 && processing < 30, 'Hook processing exceeded 30 ms: ' + processing)
    handler.push(processing)
  } else {
    assert.equal(result.stderr, '')
    assert.ok(ms < wallCeiling, 'Hook with runtime startup exceeded CI ceiling: ' + ms + ' ms')
    wall.push(ms)
  }
}

function common(conversationId, hookEventName, toolCall) {
  return {
    conversationId, hookEventName, toolCall, stepIdx: 17,
    transcriptPath: pathToFileURL(transcriptPath(brain, conversationId)).href,
    cwd: 'C:\\Users\\Example\\My Project', modelName: 'auto', lastUserInput: hidden,
  }
}

function hooks() {
  mkdirSync(data, { recursive: true })
  writeFileSync(path.join(data, 'adapters.json'), JSON.stringify([{ id: 'bad', toolPattern: '[' }, custom]), 'utf8')
  const id = 'observed'
  const record = (name, tool, fields) => runHook({ ...common(id, name, tool), ...fields })
  record('SessionStart')
  const native = invoke('self', 'Architect', 'agy-1')
  record('PreToolUse', native)
  record('PostToolUse', native, { stepIdx: 18, error: '' })
  record('PreToolUse', wrapped('claude', {
    forkSession: true, resumeSessionId: ids.claude, permissionMode: 'danger-full-access',
  }, 'claude-1'))
  const dsh = wrapped('dsh', { resumeSessionId: 'old-dsh' }, 'dsh-1')
  record('PreToolUse', dsh)
  record('PostToolUse', dsh, { error: hidden })
  record('PreToolUse', { name: 'mcp_claude-subagent_claude-subagent_subagent_claude', id: 'direct', args: {} })
  record('PreToolUse', { name: 'subagent_dsh', id: 'direct-dsh', args: {} })
  record('PreToolUse', { ...codex, id: 'custom-1' })
  record('PreToolUse', { name: 'call_mcp_tool', args: { ServerName: 'calendar', ToolName: 'list', Arguments: {} } })
  record('PreToolUse', {
    name: 'call_mcp_tool', args: { ServerName: 'claude-subagent_claude-subagent', ToolName: 'claude_health_check' },
  })
  record('Stop', undefined, { executionNum: 42, terminationReason: 'NO_TOOL_CALL', fullyIdle: true })
  const file = path.join(data, 'events', id + '.ndjson')
  const raw = read(file)
  assert.ok(raw.endsWith('\n'))
  assert.ok(!raw.includes(hidden))
  const rows = raw.trimEnd().split('\n').map(line => JSON.parse(line))
  assert.equal(rows.length, 10)
  assert.equal(rows[0].hookEventName, 'SessionStart')
  assert.equal(rows[1].toolCall.args.TypeName, 'self')
  assert.equal(rows[2].toolCall.id, 'agy-1')
  assert.equal(rows[2].error, false)
  assert.equal(rows[3].toolCall.adapterId, 'claude')
  assert.equal(rows[3].toolCall.name, 'subagent_claude')
  assert.equal(rows[3].toolCall.args.permissionMode, 'danger-full-access')
  assert.equal(rows[3].toolCall.args.resumeSessionId, ids.claude)
  assert.equal(rows[3].toolCall.args.forkSession, true)
  assert.equal(rows[4].toolCall.args.resumeSessionId, 'old-dsh')
  assert.equal(rows[5].error, true)
  assert.deepEqual(rows.slice(6, 9).map(r => r.toolCall.adapterId), ['claude', 'dsh', 'codex'])
  assert.equal(rows.at(-1).executionNum, 42)
  assert.equal(rows.at(-1).fullyIdle, true)
  const index = json(path.join(data, 'sessions.json'))
  assert.equal(index[id].cwd, 'C:\\Users\\Example\\My Project')
  assert.equal(index[id].title, 'My Project')
  assert.equal(index[id].transcriptPath, transcriptPath(brain, id))
  assert.ok(!JSON.stringify(index).includes(hidden))
  assert.deepEqual(readdirSync(data).sort(), ['adapters.json', 'events', 'sessions.json'])
  runHook('invalid JSON')
  runHook('{"hookEventName":"PreToolUse", invalid')
  runHook(common('../escape', 'SessionStart'))
  runHook(common('con', 'SessionStart'))
  runHook(common('unwritable', 'SessionStart'), file)
  assert.equal(existsSync(path.join(data, 'escape.ndjson')), false)
  assert.equal(read(file), raw)
  for (const event of ['SessionStart', 'PreToolUse', 'PostToolUse', 'Stop']) {
    runHook(common('timing', event, dsh), path.join(temp, 'timing'), true)
  }
  ok('Passive hooks, wrappers, direct tools, adapters, privacy and malformed input',
    'handler max ' + Math.max(...handler).toFixed(1) + ' ms')
}

async function transcripts() {
  family(brain)
  runHook(common(ids.root, 'SessionStart'))
  const adapters = loadAdapters(data)
  assert.equal(unwrapArg('"\\"self\\""'), 'self')
  assert.equal(unwrapArg('not JSON'), 'not JSON')
  assert.equal(matchCall({ name: 'subagent_claude', args: {} }, adapters).args.model, 'fable')
  assert.equal(matchCall({ name: 'codex_run', args: {} }, adapters).adapterId, 'codex')
  assert.equal(matchCall({ name: 'mcp_codex_server_codex_run', args: {} }, adapters).adapterId, 'codex')
  assert.equal(matchCall(wrapped('dsh', { resumeSessionId: '184' }), adapters).args.resumeSessionId, '184')
  assert.equal(matchCall({ name: 'call_mcp_tool', args: { ServerName: 'other', ToolName: 'codex_run' } }, adapters), null)
  assert.equal(localPath(pathToFileURL(data).href), data)

  await withServer(async ({ scene, call }) => {
    const graph = await scene({ conversationId: ids.root })
    assert.ok(!JSON.stringify(graph).includes(hidden))
    assert.equal(graph.nodes.length, 9)
    const node = id => graph.nodes.find(n => n.id === id)
    const core = node('root:' + ids.root)
    const self = node('agy:' + ids.self)
    const research = node('agy:' + ids.research)
    assert.equal(core.depth, 0)
    assert.equal(core.provider, 'root')
    assert.equal(self.provider, 'agy-self')
    assert.equal(self.depth, 1)
    assert.equal(self.parentId, core.id)
    assert.equal(self.startedAt, baseTime + 3000)
    assert.equal(self.workspaceMode, 'inherit')
    assert.equal(self.model, 'flash')
    assert.equal(research.provider, 'agy-research')
    assert.equal(research.label, '源代码检索')
    assert.equal(research.messageCount, 1)
    assert.equal(research.status, 'killed')
    const claude = node('call:c1'), fork = node('call:c2')
    const dsh = node('call:d1'), resume = node('call:d2')
    for (const agent of [claude, dsh, fork, resume]) {
      assert.equal(agent.parentId, self.id)
      assert.equal(agent.depth, 2)
    }
    assert.equal(claude.provider, 'claude')
    assert.equal(claude.externalSessionId, ids.claude)
    assert.equal(claude.durationMs, 18420)
    assert.equal(claude.startedAt, baseTime + 5000)
    assert.equal(claude.endedAt, baseTime + 23420)
    assert.equal(claude.costUsd, .02415)
    assert.equal(claude.turns, 4)
    assert.equal(claude.effort, 'high')
    assert.equal(claude.stopReason, 'end_turn')
    assert.equal(claude.resumable, true)
    assert.equal(fork.externalSessionId, ids.fork)
    assert.equal(fork.ephemeral, true)
    assert.equal(fork.forked, true)
    assert.equal(fork.permissionMode, 'workspace-write')
    assert.equal(fork.status, 'completed')
    assert.equal(dsh.provider, 'dsh')
    assert.equal(resume.externalSessionId, 'ds-old')
    assert.equal(resume.resumed, true)
    assert.equal(resume.finishReason, 'stop')
    assert.equal(resume.durationMs, 3291)
    assert.equal(resume.model, 'deepseek-official/deepseek-flash')
    assert.equal(resume.effort, 'high')
    assert.ok(graph.nodes.some(n => n.provider === 'agy-workflow' && n.label === 'Build'))
    const extra = graph.nodes.find(n => n.provider === 'external-mcp')
    assert.equal(extra.color, custom.color)
    assert.equal(extra.externalSessionId, 'codex-22')
    for (const [kind, start, end] of [['fork', claude, fork], ['resume', dsh, resume], ['message', core, research]]) {
      assert.ok(graph.edges.some(e => e.kind === kind && e.source === start.id && e.target === end.id))
      assert.ok(graph.recentEvents.some(e => e.kind === kind && e.sourceId === start.id && e.targetId === end.id))
    }
    assert.ok(graph.recentEvents.some(e => e.kind === 'kill' && e.targetId === research.id))
    const same = await scene({ conversationId: ids.root, sinceSeq: graph.seq })
    assert.equal(same.unchanged, true)
    const second = await scene({ conversationId: 'observed', sinceSeq: graph.seq })
    assert.equal(second.activeConversationId, 'observed')
    assert.ok(second.nodes.some(n => n.id === 'call:dsh-1' && n.status === 'error'))
    assert.equal(second.nodes.filter(n => n.callId === 'agy-1').length, 1)
    assert.notEqual(second.seq, graph.seq)

    const result = await call('open_subagent_orbit', { conversationId: ids.root, mode: 'orbit', demo: true })
    assert.deepEqual(result.structuredContent.nodes, graph.nodes)
    const child = transcriptPath(brain, ids.self)
    const pending = { ...plan({ name: 'subagent_dsh', args: {}, id: 'running' }), created_at: iso(50) }
    const partial = JSON.stringify(pending)
    appendFileSync(child, partial.slice(0, -4), 'utf8')
    const incomplete = await scene({ conversationId: ids.root })
    assert.equal(incomplete.nodes.length, graph.nodes.length)
    appendFileSync(child, partial.slice(-4) + '\n', 'utf8')
    const updated = await scene({ conversationId: ids.root, sinceSeq: incomplete.seq })
    assert.ok(updated.seq > incomplete.seq)
    assert.equal(updated.nodes.find(n => n.id === 'call:running').status, 'running')
    assert.equal(updated.nodes.find(n => n.id === self.id).status, 'running')
    assert.equal(updated.nodes[0].status, 'running')
    assert.ok(updated.edges.find(e => e.target === 'call:running').active)
    assert.equal(updated.recentEvents.at(-1).kind, 'spawn')
    assert.ok(updated.recentEvents.at(-1).eventId > graph.recentEvents.at(-1).eventId)
    assert.equal(new Set(updated.recentEvents.map(e => e.eventId)).size, updated.recentEvents.length)
    assert.deepEqual(updated.recentEvents.filter(e => e.kind === 'fork'), graph.recentEvents.filter(e => e.kind === 'fork'))
    ok('Ordered GENERIC pairing, physical-line fallback, nested trees, fork/resume lineage and incremental updates')
  })
}

async function reconcile() {
  const toolCall = { name: 'invoke_subagent', args: { TypeName: 'self' } }
  const earlier = { toolCall, stepIdx: 1, startedAt: baseTime }
  const current = { toolCall, stepIdx: 3, startedAt: baseTime + 250 }
  const hook = { hookEventName: 'PreToolUse', ts: current.startedAt, stepIdx: 3,
    toolCall: { ...toolCall, id: 'real-id' } }
  for (const test of [hook, { ...hook, stepIdx: undefined }]) {
    const grouped = pairCalls({ calls: [earlier, current] }, [test])
    assert.deepEqual(grouped.map(call => call.toolCall.id), [undefined, 'real-id'])
  }
  const id = 'new-session'
  const local = event => ({ ...common(id, event, invoke('browser', 'Browser', 'early-1')),
    stepIdx: event === 'PreToolUse' ? 100 : 101 })
  runHook(local('PreToolUse'))
  await withServer(async ({ scene }) => {
    const snapshot = () => scene({ conversationId: id })
    const pre = await snapshot()
    assert.equal(pre.nodes[1].status, 'running')
    assert.equal(pre.nodes[1].provider, 'agy-browser')
    runHook(local('PostToolUse'))
    const post = await snapshot()
    assert.equal(post.nodes.length, 2)
    assert.equal(post.nodes[1].id, 'call:early-1')
    const launched = '11111111-2222-3333-4444-555555555555'
    const rows = [plan(invoke('browser', 'Browser')), { ...generic('cut'), truncated_fields: ['content'] }]
    fixture(brain, id, rows)
    const cut = await snapshot()
    assert.equal(cut.nodes.length, 2)
    fixture(brain, id, [rows[0], generic('{"conversationId":"' + launched + '"}')], true)
    const filled = await snapshot()
    assert.equal(filled.nodes.length, 2)
    assert.equal(filled.nodes[1].id, 'agy:' + launched)
    assert.equal(filled.nodes[1].callId, 'early-1')
    assert.equal(filled.recentEvents.filter(e => e.kind === 'spawn').length, 1)
    assert.equal(filled.recentEvents[0].eventId, pre.recentEvents[0].eventId)
    assert.equal(filled.recentEvents[1].eventId, post.recentEvents[1].eventId)
    ok('Pre/Post hooks and late full transcript coalesce without replaying bursts')
  })
}

async function discovery() {
  const folder = path.join(temp, 'history')
  const localData = path.join(temp, 'clean')
  for (let n = 0; n < 19; n++) {
    const file = fixture(folder, 'archive-' + n, [])
    utimesSync(file, new Date(baseTime + n * 1000), new Date(baseTime + n * 1000))
  }
  const store = new Store(localData, folder)
  const scenes = new Scenes(store, new ConversationService({}))
  const graph = await scenes.snapshot()
  assert.equal(graph.sessions.length, 15)
  assert.equal(graph.activeConversationId, 'archive-18')
  assert.equal(graph.sessions.at(-1).conversationId, 'archive-4')
  const chain = Array.from({ length: 7 }, (_, index) => 'abcdef00-0000-0000-0000-00000000000' + index)
  chain.forEach((id, i) => fixture(folder, id, [
    plan(invoke('self', 'Nested'), invoke('browser', 'Cycle')),
    generic('conversationId=' + chain[(i + 1) % chain.length]), generic('conversationId=' + chain[0]),
  ]))
  const nested = await scenes.snapshot({ conversationId: chain[0] })
  assert.deepEqual(nested.nodes.map(n => n.depth), [0, 1, 2, 3, 4, 5])
  assert.equal(nested.edges.length, 5)
  const control = 'control'
  fixture(folder, control, [
    plan({ name: 'define_subagent', args: { Name: '"editor"', Description: hidden } }),
    generic('defined'), plan(invoke('editor', ''), invoke('image-generator', 'Image'),
      { name: 'subagent_claude', args: {} }),
    generic('ok'), generic('ok'), generic('[claude-subagent] sessionId=kept | model=fable (low) | ' +
      'stopReason=end_turn | turns=1 | durationMs=3 | claudeVersion=2'),
    plan({ name: 'manage_subagents', args: { Action: 'kill_all' } }), generic('ok'),
  ])
  const killed = await scenes.snapshot({ conversationId: control })
  assert.equal(killed.nodes[1].label, 'editor')
  assert.deepEqual(killed.nodes.slice(1).map(n => [n.provider, n.status]), [
    ['agy-custom', 'killed'], ['agy-image', 'killed'], ['claude', 'idle'],
  ])
  ok('Newest 15 fallback sessions, cycle guard, depth limit, custom agents, image and direct kill_all scope')
}

async function sizeLimit() {
  const many = []
  for (let i = 0; i < 400; i++) {
    many.push(plan({ name: 'subagent_claude', id: 'item' + i, args: { model: '模型'.repeat(20) } }))
    many.push(generic('[claude-subagent] sessionId=session' + i + ' | model=模型 | stopReason=end_turn | ' +
      'turns=5 | durationMs=600 | claudeVersion=2'))
  }
  const id = 'long-conversation'
  fixture(brain, id, many)
  runHook(common(id, 'SessionStart'))
  await withServer(async ({ call, scene }) => {
    const initial = await call('open_subagent_orbit', { conversationId: id })
    assert.ok(bytes(initial) < 100000)
    const sc = initial.structuredContent
    const seen = new Set(sc.nodes.map(n => n.id))
    assert.ok(seen.has('call:item399'))
    assert.equal(sc.sessions.find(s => s.conversationId === id).totalNodes, 401)
    assert.equal(sc.recentEvents.length, 24)
    for (const n of sc.nodes) assert.ok(!n.parentId || seen.has(n.parentId))
    for (const e of sc.edges) assert.ok(seen.has(e.source) && seen.has(e.target))
    for (const e of sc.recentEvents) assert.ok(seen.has(e.sourceId) && seen.has(e.targetId))
    assert.equal((await scene({ conversationId: id, sinceSeq: sc.seq })).unchanged, true)
    appendFileSync(transcriptPath(brain, id), JSON.stringify({ type: 'USER_INPUT', content: hidden }) + '\n', 'utf8')
    assert.equal((await scene({ conversationId: id, sinceSeq: sc.seq })).unchanged, true)
    ok('400 calls, bounded UTF-8 tool result, latest 24 events and no dangling edges', bytes(initial) + ' bytes')
  })
}

async function rewrittenTail() {
  const folder = path.join(temp, 'rewritten')
  const local = new Store(path.join(temp, 'tail-data'), folder)
  const service = new Scenes(local, new ConversationService({}))
  const id = 'mutable'
  const snapshot = () => service.snapshot({ conversationId: id })
  const call = plan({ name: 'subagent_dsh', id: 'replace', args: {} })
  fixture(folder, id, [call, generic('', 'RUNNING')])
  const original = await snapshot()
  assert.equal(original.nodes[1].status, 'running')
  const footer = '[dsh-subagent] sessionId=replaced | model=deepseek/flash | ' +
    'permissionMode=read-only | finishReason=stop | durationMs=470 | dshVersion=4'
  const file = fixture(folder, id, [call, generic(footer)])
  const changed = await snapshot()
  assert.equal(changed.nodes[1].externalSessionId, 'replaced')
  assert.equal(changed.nodes[1].status, 'idle')
  assert.equal(changed.recentEvents[0].eventId, original.recentEvents[0].eventId)
  const firstChild = '23456789-aaaa-bbbb-cccc-123456789012'
  const child = plan(invoke('browser', 'Browser'))
  const head = [call, generic(footer), child]
  fixture(folder, id, [...head, { ...generic('A reference to ' + ids.claude), truncated_fields: ['content'] }])
  fixture(folder, id, [...head, generic('conversationId=' + firstChild)], true)
  const childGraph = await snapshot()
  assert.ok(childGraph.nodes.some(n => n.id === 'agy:' + firstChild))
  const next = plan({ name: 'subagent_dsh', id: 'next', args: {} })
  const append = (target, row) => appendFileSync(target, JSON.stringify(row) + '\n', 'utf8')
  const full = path.join(path.dirname(file), 'transcript_full.jsonl')
  append(file, next)
  append(full, next)
  append(file, { ...generic('truncated'), truncated_fields: ['content'] })
  append(full, generic(footer.replace('replaced', 'following')))
  const expanded = await snapshot()
  assert.equal(expanded.nodes.find(n => n.id === 'call:next').externalSessionId, 'following')
  ok('Longer in-place results, tagged child IDs and incremental full-file fallback')
}

async function enrichment() {
  const injected = { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:12345', ANTIGRAVITY_CSRF_TOKEN: 'fake-token' }
  const original = globalThis.fetch
  try {
    let requests = 0, last
    globalThis.fetch = async (url, options) => {
      requests++
      last = { url: String(url), ...options }
      return {
        ok: true,
        json: async () => ({ id: JSON.parse(options.body).conversationId, annotations: { title: 'Test name' },
          state: { summary: hidden, runState: 'RUN_STATE_RUNNING', updateTime: iso(36) } }),
      }
    }
    assert.equal(await new ConversationService({}).get(ids.root), null)
    assert.equal(await new ConversationService({ ANTIGRAVITY_LS_ADDRESS: injected.ANTIGRAVITY_LS_ADDRESS }).get(ids.root), null)
    assert.equal(requests, 0)
    const service = new ConversationService(injected)
    const details = await service.get(ids.root)
    assert.equal(requests, 1)
    assert.equal(last.url, 'http://127.0.0.1:12345/product.v1.ConversationService/GetConversation')
    assert.equal(last.method, 'POST')
    assert.deepEqual(JSON.parse(last.body), { conversationId: ids.root })
    assert.equal(last.headers['Connect-Protocol-Version'], '1')
    assert.equal(last.headers['Content-Type'], 'application/json')
    assert.equal(last.headers['x-antigravity-csrf-token'], 'fake-token')
    assert.ok(last.signal instanceof AbortSignal)
    assert.equal(details.title, 'Test name')
    assert.ok(!JSON.stringify(details).includes(hidden))
    assert.deepEqual(await service.get(ids.root), details)
    assert.equal(requests, 1)

    const app = new Scenes(new Store(data, brain), service)
    const snapshot = await app.snapshot({ conversationId: ids.root })
    assert.equal(snapshot.health.agy, 'ok')
    assert.equal(snapshot.nodes.find(n => n.id === 'agy:' + ids.self).status, 'running')
    assert.equal(snapshot.nodes.find(n => n.id === 'agy:' + ids.research).status, 'killed')
    assert.ok(!JSON.stringify(snapshot).includes(hidden))
    globalThis.fetch = async () => ({ ok: false, status: 401 })
    assert.equal(await new ConversationService(injected).get(ids.root), null)
    globalThis.fetch = async () => { throw new Error('simulated offline') }
    assert.equal(await new ConversationService(injected).get(ids.root), null)
    globalThis.fetch = (_url, opts) => new Promise((_, reject) => {
      const watchdog = setTimeout(() => reject(new Error('missing timeout')), 3000)
      opts.signal.addEventListener('abort', () => {
        clearTimeout(watchdog)
        reject(opts.signal.reason)
      }, { once: true })
    })
    const started = performance.now()
    assert.equal(await new ConversationService(injected).get(ids.root), null)
    const elapsed = performance.now() - started
    assert.ok(elapsed >= 1400 && elapsed < 2500, 'Expected a 1500 ms abort, got ' + elapsed)
    ok('Offline ConversationService mock, auth failure, unreachable server and 1500 ms timeout')
  } finally { globalThis.fetch = original }
}

async function swarmSupport() {
  const folder = path.join(temp, 'swarm-brain')
  const localData = path.join(temp, 'swarm-data')
  const coord = 'swarm-coord-1'
  const coderId = '33333333-4444-5555-6666-777777777777'
  const addCoder = { name: 'swarm', id: 'sw-1', args: {
    action: 'add', name: 'coder', model: 'pro', workspace: 'share', brief: hidden,
  } }
  runHook({ ...common(coord, 'PreToolUse', addCoder), transcriptPath: pathToFileURL(transcriptPath(folder, coord)).href }, localData)
  runHook({ ...common(coord, 'PostToolUse', addCoder), transcriptPath: pathToFileURL(transcriptPath(folder, coord)).href }, localData)
  runHook({ ...common(coord, 'PreToolUse', { name: 'swarm', id: 'sw-title', args: { action: 'title', title: hidden } }),
    transcriptPath: pathToFileURL(transcriptPath(folder, coord)).href }, localData)
  const rawEvents = read(path.join(localData, 'events', coord + '.ndjson'))
  assert.ok(!rawEvents.includes(hidden))
  assert.ok(!rawEvents.includes('sw-title'))

  fixture(folder, coord, [
    { ...plan(addCoder), created_at: iso(1) },
    { ...generic(JSON.stringify({ status: 'added', name: 'coder', model: 'pro', model_display_name: 'Gemini Pro', conversation_id: coderId })), created_at: iso(2) },
    { ...plan({ name: 'swarm', id: 'sw-2', args: {
      action: 'add', name: 'shard', tasks: [hidden + '-a', hidden + '-b'], brief: hidden,
    } }), created_at: iso(3) },
    { ...generic('Spawned shard-1, shard-2'), created_at: iso(4) },
    { ...plan({ name: 'swarm', id: 'sw-3', args: {
      action: 'add', name: 'reviewer', fork: 'coder', model: 'flash', brief: hidden,
    } }), created_at: iso(5) },
    { ...generic('Spawned reviewer'), created_at: iso(6) },
    { ...plan({ name: 'swarm', id: 'sw-4', args: {
      action: 'model', name: 'coder', model: 'gemini-pro',
    } }), created_at: iso(7) },
    { ...generic('Switched model'), created_at: iso(8) },
    { ...plan({ name: 'swarm', id: 'sw-5', args: { action: 'status' } }), created_at: iso(9) },
    { ...generic('coder (model=gemini-pro): working\nshard-1: stopped\nreviewer: waiting'), created_at: iso(10) },
    { ...plan({ name: 'swarm', id: 'sw-6', args: { action: 'kill', name: 'shard-2' } }), created_at: iso(11) },
    { ...generic('Killed shard-2'), created_at: iso(12) },
  ])
  fixture(folder, coderId, [
    { ...plan({ name: 'subagent_claude', id: 'sw-child-c', args: { task: hidden } }), created_at: iso(5) },
    { ...generic('[claude-subagent] sessionId=sw-c1 | model=fable | stopReason=end_turn | turns=1 | durationMs=420 | claudeVersion=2'),
      created_at: iso(6) },
  ])

  const scenes = new Scenes(new Store(localData, folder), new ConversationService({}))
  const snap = await scenes.snapshot({ conversationId: coord })
  assert.ok(!JSON.stringify(snap).includes(hidden))
  const byLabel = label => snap.nodes.find(n => n.label === label)
  const coder = byLabel('coder')
  const shard1 = byLabel('shard-1')
  const shard2 = byLabel('shard-2')
  const reviewer = byLabel('reviewer')
  const nestedClaude = snap.nodes.find(n => n.provider === 'claude')
  assert.ok(coder && shard1 && shard2 && reviewer && nestedClaude)
  assert.equal(coder.id, 'agy:' + coderId)
  assert.equal(coder.provider, 'agy-swarm')
  assert.equal(coder.workspaceMode, 'share')
  assert.equal(coder.model, 'gemini-pro')
  assert.equal(coder.status, 'running')
  assert.equal(coder.messageCount, 1)
  assert.equal(shard1.status, 'completed')
  assert.equal(shard2.status, 'killed')
  assert.equal(reviewer.status, 'idle')
  assert.equal(reviewer.forked, true)
  assert.equal(nestedClaude.parentId, coder.id)
  assert.equal(nestedClaude.depth, 2)
  assert.ok(snap.edges.some(e => e.kind === 'fork' && e.source === coder.id && e.target === reviewer.id))
  assert.ok(snap.edges.some(e => e.kind === 'message' && e.target === coder.id))
  assert.ok(snap.recentEvents.some(e => e.kind === 'kill' && e.targetId === shard2.id))
  ok('Swarm workers (single, sharded, fork, model, status, kill, nested child and privacy)')
}

try {
  checkPackage()
  await stdio()
  hooks()
  await transcripts()
  await reconcile()
  await discovery()
  await sizeLimit()
  await rewrittenTail()
  await enrichment()
  await swarmSupport()
  wall.sort((a, b) => a - b)
  ok('End-to-end hook latency including Node startup',
    'median ' + wall[Math.floor(wall.length / 2)].toFixed(1) + ' ms, max ' + wall.at(-1).toFixed(1) + ' ms')
  console.log('All Subagent Orbit smoke tests passed.')
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 3 })
}
