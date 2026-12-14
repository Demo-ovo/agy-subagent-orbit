import { short, validId } from './paths.mjs'

export class ConversationService {
  constructor(env = process.env) {
    this.address = env.ANTIGRAVITY_LS_ADDRESS
    this.token = env.ANTIGRAVITY_CSRF_TOKEN
    this.cache = new Map()
  }

  async get(id) {
    if (!validId(id) || !this.address || !this.token) return null
    const cached = this.cache.get(id)
    if (cached?.until > Date.now()) return cached.value
    const value = this.request(id)
    this.cache.set(id, { until: Infinity, value })
    const result = await value
    this.cache.set(id, { until: Date.now() + (result ? 1200 : 15000), value: result })
    return result
  }

  async request(id) {
    try {
      const url = new URL('http://' + this.address)
      if (url.pathname !== '/' || url.username || url.password || url.search || url.hash) return null
      url.pathname = '/product.v1.ConversationService/GetConversation'
      const response = await fetch(url, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(1500),
        headers: {
          'Content-Type': 'application/json', 'Connect-Protocol-Version': '1',
          'x-antigravity-csrf-token': this.token,
        },
        body: JSON.stringify({ conversationId: id }),
      })
      if (!response.ok) {
        await response.body?.cancel()
        return null
      }
      const data = await response.json()
      if (!data?.state || data.id !== id) return null
      return {
        runState: data.state.runState,
        updatedAt: Date.parse(data.state.updateTime) || 0,
        title: short(data.annotations?.title, 40),
      }
    } catch { return null }
  }

  async enrich(tree) {
    const results = new Map()
    if (!this.address || !this.token) return results
    // Concurrent, bounded lookup: the entire optional step has one timeout
    // window, even when many nested conversations exist.
    await Promise.all([...tree.keys()].slice(0, 16).map(async id => {
      const value = await this.get(id)
      if (value) results.set(id, value)
    }))
    return results
  }
}
