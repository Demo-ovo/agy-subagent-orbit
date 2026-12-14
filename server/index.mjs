import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { localPath, validId } from './paths.mjs'
import { Scenes } from './scenes.mjs'

const root = localPath(process.env.SUBAGENT_ORBIT_ROOT) || fileURLToPath(new URL('../', import.meta.url))
const scenes = new Scenes()
const title = 'Subagent Orbit'
const resource = {
  uri: 'ui://subagent-orbit/app.html', name: title, mimeType: 'text/html;profile=mcp-app',
  _meta: { ui: { prefersBorder: false } },
}
const modes = ['constellation', 'orbit', 'ribbon']
const conversationId = { type: 'string' }
const tools = [
  {
    name: 'open_subagent_orbit', description: 'Open the live subagent observatory.',
    inputSchema: { type: 'object', properties: {
      conversationId, mode: { type: 'string', enum: modes }, demo: { type: 'boolean' },
    }, additionalProperties: false },
    _meta: {
      ui: { resourceUri: resource.uri },
      'com.google.antigravity/ui': {
        entrypoints: [{ type: 'aux_pane', title, hideFloatingComposer: true }, { type: 'global', title }],
      },
    },
  },
  {
    name: 'orbit_get_scene', description: 'Read the current kinetic scene.',
    inputSchema: { type: 'object', properties: {
      conversationId, sinceSeq: { type: 'number' }, probeHealth: { type: 'boolean' },
    }, additionalProperties: false },
    _meta: { ui: { visibility: ['app'] } },
  },
]

const protocols = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
const fail = (code, message) => { throw Object.assign(new Error(message), { code }) }
const invalid = () => fail(-32602, 'Invalid parameters')

async function handle(method, params = {}) {
  switch (method) {
    case 'initialize':
      return {
        protocolVersion: protocols.includes(params.protocolVersion) ? params.protocolVersion : protocols[0],
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: 'subagent-orbit', version: '0.1.0' },
      }
    case 'ping': return {}
    case 'tools/list': return { tools }
    case 'resources/list': return { resources: [resource] }
    case 'resources/templates/list': return { resourceTemplates: [] }
    case 'resources/read': {
      if (params.uri !== resource.uri) fail(-32002, 'Resource not found')
      const file = localPath(process.env.SUBAGENT_ORBIT_APP_HTML) || path.join(root, 'dist', 'app.html')
      const text = await readFile(file, 'utf8')
      if (Buffer.byteLength(text, 'utf8') >= 10 * 1024 ** 2) fail(-32603, 'App resource too large')
      return { contents: [{ ...resource, text }] }
    }
    case 'tools/call': {
      const tool = tools.find(t => t.name === params.name)
      const args = params.arguments ?? {}
      if (!tool || typeof args !== 'object' || Array.isArray(args)) invalid()
      for (const [key, value] of Object.entries(args)) {
        const type = tool.inputSchema.properties[key]?.type
        if (typeof value !== type || (key === 'conversationId' && !validId(value)) ||
            (key === 'mode' && !modes.includes(value))) invalid()
      }
      const open = tool.name === 'open_subagent_orbit'
      const structuredContent = await scenes.snapshot(args)
      return { content: [{ type: 'text', text: open ? 'Subagent Orbit opened.' : 'ok' }], structuredContent }
    }
    default: fail(-32601, 'Method not found')
  }
}

// MCP stdio uses UTF-8, one JSON-RPC message per line. Serial processing
// keeps scene sequence numbers coherent and applies backpressure on stdout.
const input = createInterface({ input: process.stdin, crlfDelay: Infinity })
for await (const line of input) {
  if (!line.trim()) continue
  let request, response
  try {
    try { request = JSON.parse(line) } catch { fail(-32700, 'Parse error') }
    if (request?.jsonrpc !== '2.0' || typeof request.method !== 'string') fail(-32600, 'Invalid request')
    if (request.id === undefined) continue
    response = { result: await handle(request.method, request.params) }
  } catch (error) {
    response = { error: Number.isInteger(error.code)
      ? { code: error.code, message: error.message }
      : { code: -32603, message: 'Unable to read the observatory resource or scene' } }
  }
  const message = JSON.stringify({ jsonrpc: '2.0', id: request?.id ?? null, ...response }) + '\n'
  if (!process.stdout.write(message, 'utf8')) await new Promise(resolve => process.stdout.once('drain', resolve))
}
