import { Store } from './store.mjs'
import { ConversationService } from './conversation-rpc.mjs'
import { health } from './health.mjs'
import { EventLedger, fuse } from './fusion.mjs'
import { fileInfo, stamp } from './json-lines.mjs'
import { validId } from './paths.mjs'

// Bound the serialized result in UTF-8, preserving active nodes, event targets
// and their complete lineage. Do not cut JSON or leave dangling edges.
function compact(scene) {
  const bytes = value => Buffer.byteLength(JSON.stringify(value), 'utf8')
  if (bytes(scene) < 89000) return scene
  const byId = new Map(scene.nodes.map(n => [n.id, n]))
  const priority = [...scene.nodes].reverse().sort((a, b) =>
    Number(b.status === 'running') - Number(a.status === 'running'))
  const order = new Set()
  function include(id) {
    const node = byId.get(id)
    if (!node || order.has(node)) return
    if (node.parentId) include(node.parentId)
    order.add(node)
  }
  include(scene.nodes[0].id)
  for (const event of scene.recentEvents.slice().reverse()) {
    include(event.targetId)
    include(event.sourceId)
  }
  for (const node of priority) include(node.id)
  const ranked = [...order]
  const fits = (item, ids) => ids.has(item.source ?? item.sourceId) && ids.has(item.target ?? item.targetId)
  for (let limit = Math.min(120, ranked.length); ; limit = Math.max(1, Math.floor(limit * .8))) {
    const ids = new Set(ranked.slice(0, limit).map(node => node.id))
    const result = {
      ...scene,
      nodes: scene.nodes.filter(n => ids.has(n.id)),
      edges: scene.edges.filter(e => fits(e, ids)),
      recentEvents: scene.recentEvents.filter(e => fits(e, ids)),
    }
    if (limit === 1 || bytes(result) < 89000) return result
  }
}

function version(files) {
  return files.map(file => stamp(fileInfo(file))).join('/')
}

function sameInputs(before, after) {
  if (before.size !== after.size) return false
  for (const [id, branch] of after) {
    const prior = before.get(id)
    if (!prior || prior.revision !== branch.revision ||
        prior.events !== branch.events || prior.transcript !== branch.transcript) return false
  }
  return true
}

export class Scenes {
  constructor(store = new Store(), service = new ConversationService()) {
    this.store = store
    this.service = service
    this.cache = new Map()
    this.responses = new Map()
    this.serial = 0
  }

  graph(id, sessions) {
    const entry = sessions.get(id)
    const cached = this.cache.get(id)
    if (cached && cached.parser === this.store.parser && cached.version === version(cached.files) &&
        cached.paths.every(([key, file]) => sessions.get(key)?.transcriptPath === file)) return cached
    const tree = id ? this.store.readTree(id, sessions) : new Map()
    if (cached && cached.parser === this.store.parser && sameInputs(cached.tree, tree)) {
      cached.version = version(cached.files)
      return cached
    }
    const files = [], paths = []
    for (const [key, branch] of tree) {
      files.push(...branch.transcript.files, this.store.eventFile(key))
      paths.push([key, sessions.get(key)?.transcriptPath])
    }
    const graph = {
      tree, files, paths, version: version(files), parser: this.store.parser,
      ledger: cached?.ledger || new EventLedger(),
      updatedAt: entry?.updatedAt || 0,
    }
    graph.view = fuse(id, tree, this.store.adapters, new Map(), graph.ledger, graph.updatedAt)
    this.cache.set(id, graph)
    return graph
  }

  async snapshot({ conversationId, sinceSeq, probeHealth = true } = {}) {
    const known = this.store.sessions()
    const requested = validId(conversationId) ? conversationId : null
    const entries = [...known.values()].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 64)
    if (requested && !entries.some(e => e.conversationId === requested)) {
      entries.unshift(known.get(requested) || { conversationId: requested, title: requested.slice(0, 8), updatedAt: 0 })
    }

    const nested = new Set()
    const graphs = new Map()
    for (const entry of entries) {
      const id = entry.conversationId
      const graph = this.graph(id, known)
      graphs.set(id, graph)
      for (const child of graph.tree.keys()) if (child !== id) nested.add(child)
    }
    const roots = entries.filter(e => e.conversationId === requested || !nested.has(e.conversationId))
    const summaries = (roots.length ? roots : entries).map(entry => {
      const graph = graphs.get(entry.conversationId)
      const { activeCount, nodes, updatedAt } = graph.view
      return { conversationId: entry.conversationId, title: graph.title || entry.title,
        activeCount, totalNodes: nodes.length, updatedAt: Math.max(entry.updatedAt, updatedAt) }
    }).sort((a, b) => b.updatedAt - a.updatedAt)

    const id = requested || summaries[0]?.conversationId || null
    const graph = graphs.get(id) || this.graph(id, known)
    const remote = await this.service.enrich(graph.tree)
    const remoteVersion = JSON.stringify([...remote].sort(([a], [b]) => a.localeCompare(b)))
    if (remoteVersion !== (graph.remoteVersion || '[]')) {
      graph.remoteVersion = remoteVersion
      graph.title = remote.get(id)?.title
      graph.view = fuse(id, graph.tree, this.store.adapters, remote, graph.ledger, graph.updatedAt)
      const summary = summaries.find(e => e.conversationId === id)
      if (summary) {
        summary.activeCount = graph.view.activeCount
        summary.title = graph.title || known.get(id)?.title || summary.title
      }
    }
    const leds = health(remote.has(id), probeHealth)
    const status = JSON.stringify([summaries, leds])
    const cached = this.responses.get(id)
    const generatedAt = Date.now()
    if (!cached || cached.status !== status || cached.view !== graph.view) {
      const { nodes, edges, recentEvents } = graph.view
      const scene = compact({ seq: ++this.serial, generatedAt, activeConversationId: id,
        sessions: summaries, nodes, edges, recentEvents, health: leds })
      this.responses.set(id, { status, view: graph.view, scene })
    }
    const { scene } = this.responses.get(id)
    return sinceSeq === scene.seq ? { seq: scene.seq, unchanged: true, generatedAt } : { ...scene, generatedAt }
  }
}
