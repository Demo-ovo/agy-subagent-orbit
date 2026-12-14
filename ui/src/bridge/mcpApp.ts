import { App, applyDocumentTheme, applyHostStyleVariables } from '@modelcontextprotocol/ext-apps'
import type { McpUiHostContext } from '@modelcontextprotocol/ext-apps'
import type { Mode, SceneSnapshot, Theme } from '../types'

interface Handlers {
  input: (mode?: Mode, demo?: boolean) => void
  scene: (scene: SceneSnapshot) => void
  theme: (theme: Theme) => void
}

function modeOf(value: unknown) {
  if (value === 'constellation' || value === 'orbit' || value === 'ribbon') return value
}

export function createBridge(handlers: Handlers) {
  const app = new App({ name: 'Subagent Orbit', version: '0.1.0' }, {}, { autoResize: false })
  let selected: string | undefined
  let latest: SceneSnapshot | undefined
  let timer: number | undefined
  let revision = 0
  let busy = false
  let ready = false
  let disposed = false

  function context(ctx?: Partial<McpUiHostContext>) {
    if (disposed) return
    if (ctx?.theme) {
      applyDocumentTheme(ctx.theme)
      handlers.theme(ctx.theme)
    }
    if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables)
  }

  function accept(content: unknown) {
    const scene = content as SceneSnapshot
    if (disposed || !scene || scene.unchanged || !Array.isArray(scene.nodes) ||
        !scene.nodes.length || !Array.isArray(scene.recentEvents) || !Array.isArray(scene.edges)) return
    if (selected && selected !== scene.activeConversationId) return
    latest = scene
    handlers.scene(scene)
  }

  function schedule(delay: number) {
    window.clearTimeout(timer)
    if (ready && !disposed && !document.hidden && !busy) timer = window.setTimeout(poll, delay)
  }

  async function poll() {
    if (busy || disposed || !ready || document.hidden) return
    busy = true
    const current = revision
    try {
      const result = await app.callServerTool({
        name: 'orbit_get_scene',
        arguments: {
          ...(selected ? { conversationId: selected } : {}),
          ...(latest ? { sinceSeq: latest.seq } : {}),
          probeHealth: true,
        },
      }, { timeout: 5000 })
      if (current === revision && !result.isError) accept(result.structuredContent)
    } catch { /* Keep the last good frame through a transient host disconnect. */ }
    finally {
      busy = false
      const active = latest?.nodes.some(n => n.status === 'running')
      schedule(current !== revision ? 0 : active ? 450 : 1500)
    }
  }

  function select(id?: string) {
    selected = id
    latest = undefined
    revision++
    schedule(0)
  }

  // The host can send inputs and the initial snapshot during the handshake.
  app.ontoolinput = ({ arguments: args }) => {
    select(typeof args?.conversationId === 'string' ? args.conversationId : undefined)
    handlers.input(modeOf(args?.mode), typeof args?.demo === 'boolean' ? args.demo : undefined)
  }
  app.ontoolresult = result => {
    revision++
    accept(result.structuredContent)
    schedule(latest?.nodes.some(node => node.status === 'running') ? 450 : 1500)
  }
  app.onhostcontextchanged = context

  function preview() {
    const query = new URLSearchParams(location.search)
    context({ theme: query.get('theme') === 'light' ? 'light' : 'dark' })
    handlers.input(modeOf(query.get('mode')), query.get('demo') !== '0')
  }

  const visible = () => schedule(0)
  async function start() {
    if (window.parent === window) return preview()
    try {
      await app.connect(undefined, { timeout: 4000 })
      if (disposed) return
      context(app.getHostContext())
      ready = true
      document.addEventListener('visibilitychange', visible)
      // Give the host's queued tool input/result a turn before requesting
      // the default session. A host without an initial result still polls.
      schedule(latest ? 450 : 120)
    } catch {
      if (!disposed && !latest) preview()
    }
  }

  function dispose() {
    disposed = true
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', visible)
    void app.close().catch(() => {})
  }

  return { start, select, dispose }
}
