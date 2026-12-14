// Test-only parent page. Exercise the real MCP Apps transport in a sandboxed
// iframe. This entry is bundled to memory by browser-test, never into dist.
import { AppBridge, PostMessageTransport } from '@modelcontextprotocol/ext-apps/app-bridge'
import { cues, cycleMs, standby, symphony } from '../ui/src/engine/demoSymphony'

const frame = document.createElement('iframe')
frame.setAttribute('sandbox', 'allow-scripts')
frame.style.cssText = 'width:100vw;height:100vh;border:none;display:block'
document.body.append(frame)
const host = new AppBridge(null, { name: 'Test host', version: '1' }, { serverTools: {} }, {
  hostContext: { theme: 'light', styles: { variables: { '--color-background-primary': '#f5f6ff' } } },
})

const state = window.harness = { calls: [], inFlight: 0, max: 0, live: false, host }
state.score = cues.concat(cycleMs - 1).map(ms => {
  const snapshot = symphony(0, ms)
  return { ms, events: snapshot.recentEvents, statuses: snapshot.nodes.map(node => node.status) }
})
const sessions = ['primary', 'other'].map(conversationId => ({
  conversationId, title: conversationId.toUpperCase(), activeCount: 0, totalNodes: 1, updatedAt: Date.now(),
}))
const scene = { ...standby(), seq: 1, activeConversationId: 'primary', sessions }
const result = structuredContent => ({ content: [{ type: 'text', text: 'ok' }], structuredContent })

host.oninitialized = async () => {
  await host.sendToolInput({ arguments: { conversationId: 'primary', mode: 'orbit', demo: true } })
  await host.sendToolResult(result(scene))
}
host.oncalltool = async ({ name, arguments: args }) => {
  state.calls.push({ name, args, at: performance.now() })
  state.max = Math.max(state.max, ++state.inFlight)
  // Intentionally slower than the active polling interval.
  await new Promise(resolve => setTimeout(resolve, 650))
  state.inFlight--
  if (args.conversationId === 'other') {
    return result({ ...standby(), seq: 3, activeConversationId: 'other', sessions })
  }
  if (state.live && scene.seq === 1) {
    Object.assign(scene, symphony(Date.now() - 850, 850), { seq: 2, activeConversationId: 'primary', sessions })
  }
  if (args.sinceSeq === scene.seq) return result({ unchanged: true, seq: scene.seq, generatedAt: Date.now() })
  return result(scene)
}

host.connect(new PostMessageTransport(frame.contentWindow, frame.contentWindow)).then(() => {
  frame.src = '/app.html'
})
