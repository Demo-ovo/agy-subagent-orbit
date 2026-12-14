import type { Mode, Point, SceneSnapshot, VisualNode } from '../types'
import { clamp } from './springs'

export const tau = 2 * Math.PI
export type Track = 'inner' | 'outer'
export type Target = Point & { size: number, track?: Track, angle?: number }
export type Layout = {
  center: Point, targets: Map<string, Target>, fit: number,
  inner: number, outer: number, left: number, right: number, row: number,
}

// A fork opens a slot next to its source rather than traversing every
// intervening sibling during the split.
function siblings(scene: SceneSnapshot) {
  const children = scene.nodes.slice(1)
  for (const edge of scene.edges) {
    if (edge.kind !== 'fork') continue
    const fork = children.findIndex(n => n.id === edge.target)
    const source = children.findIndex(n => n.id === edge.source)
    if (source >= 0 && fork > source + 1) children.splice(source + 1, 0, children.splice(fork, 1)[0])
  }
  return children
}

function levels(scene: SceneSnapshot) {
  const byParent = new Map<string, VisualNode[]>()
  for (const node of siblings(scene)) {
    if (!node.parentId) continue
    if (!byParent.has(node.parentId)) byParent.set(node.parentId, [])
    byParent.get(node.parentId)!.push(node)
  }
  const rows: VisualNode[][] = []
  for (let previous = [scene.nodes[0]]; previous.length; ) {
    previous = previous.flatMap(node => byParent.get(node.id) || [])
    if (previous.length) rows.push(previous)
  }
  return rows
}

function constellation(frame: Layout, scene: SceneSnapshot, width: number, height: number) {
  const { center, targets } = frame
  const rows = levels(scene)
  const columns = Math.max(1, ...rows.map(row => row.length))
  const span = Math.max(width, 106 * columns + 4)
  const required = 230 + rows.length * 142
  const h = Math.max(height, required)
  frame.fit = Math.min(1, width / span, height / required)
  const gap = Math.min(rows.length === 1 ? 265 : 238, (h - 230) / rows.length)
  const y = center.y + 13 - gap * rows.length / 2
  targets.set(scene.nodes[0].id, { x: center.x, y, size: 1.16 })
  rows.forEach((nodes, row) => {
    const step = Math.min(218, (span - 4) / Math.max(2, nodes.length))
    const half = (nodes.length - 1) / 2
    const room = Math.max(0, (span - 106) / 2 - step * half)
    // A subtree follows its hub within the space left by adjacent columns.
    const parentX = nodes.reduce((sum, node) =>
      sum + (targets.get(node.parentId!)?.x ?? center.x), 0) / nodes.length
    const offset = clamp(parentX - center.x, -room, room)
    nodes.forEach((n, index) => {
      const k = index - half
      const arc = half > 0 && nodes.length > 2 ? (.38 - (k / half) ** 2) * Math.min(44, gap * .17) : 0
      targets.set(n.id, { x: center.x + offset + step * k, y: y + (row + 1) * gap + arc, size: 1 })
    })
  })
}

function orbit(frame: Layout, scene: SceneSnapshot, width: number, height: number) {
  const groups: Record<Track, VisualNode[]> = { inner: [], outer: [] }
  for (const node of siblings(scene)) {
    groups[node.provider.startsWith('agy-') ? 'inner' : 'outer'].push(node)
  }
  const innerMin = Math.max(101, groups.inner.length * 116 / tau)
  const outerMin = Math.max(innerMin + 82, groups.outer.length * 116 / tau)
  const limit = Math.min((width - 104) / 2, (height - 192) / 2)
  frame.outer = Math.max(outerMin, Math.min(352, limit))
  frame.inner = Math.max(innerMin, frame.outer * .54)
  frame.fit = Math.min(1, width / (frame.outer * 2 + 104), height / (frame.outer * 2 + 192))
  frame.targets.set(scene.nodes[0].id, { ...frame.center, size: 1 })
  for (const track of ['inner', 'outer'] as const) {
    const group = groups[track]
    const phase = track === 'inner' ? -2.54 : -1.18
    group.forEach((node, i) => {
      frame.targets.set(node.id, { ...frame.center, track, angle: phase + i * tau / group.length, size: .82 })
    })
  }
}

function ribbon(frame: Layout, scene: SceneSnapshot, width: number, height: number) {
  const { center, targets } = frame
  const count = scene.nodes.length - 1
  const span = clamp(width, 320, 920)
  const required = 260 + count * 58
  const h = Math.max(height, required)
  frame.fit = Math.min(1, width / span, height / required)
  const row = Math.min(85, (h - 260) / count)
  const y = center.y - row * count / 2
  const x = center.x - span / 2 + clamp(span * .085, 35, 62)
  targets.set(scene.nodes[0].id, { x: center.x, y, size: 1 })
  frame.left = x + 139
  frame.right = center.x + span / 2 - clamp(span * .072, 22, 65)
  frame.row = row
  siblings(scene).forEach((node, i) => {
    targets.set(node.id, { x, y: y + 104 + row * (i + .5), size: .68 })
  })
}

export function layout(scene: SceneSnapshot, mode: Mode, width: number, height: number): Layout {
  const center = { x: width / 2, y: height / 2 }
  const frame: Layout = { center, targets: new Map(), fit: 1, inner: 0, outer: 0, left: 0, right: 0, row: 0 }
  if (scene.nodes.length === 1) {
    frame.fit = Math.min(1, width / 296, height / 340)
    frame.targets.set(scene.nodes[0].id, { ...center, size: 1.5 })
  } else {
    const arrange = { constellation, orbit, ribbon }[mode]
    arrange(frame, scene, width, height)
  }
  return frame
}

export function lineage(scene: SceneSnapshot, focused: string | null) {
  if (!focused) return null
  const parents = new Map<string, string[]>()
  const children = new Map<string, string[]>()
  function connect(source: string, target: string) {
    if (!parents.has(target)) parents.set(target, [])
    if (!children.has(source)) children.set(source, [])
    parents.get(target)!.push(source)
    children.get(source)!.push(target)
  }
  for (const node of scene.nodes) {
    if (node.parentId) connect(node.parentId, node.id)
  }
  for (const edge of scene.edges) {
    if (edge.kind === 'fork' || edge.kind === 'resume') connect(edge.source, edge.target)
  }
  function follow(links: Map<string, string[]>) {
    const visited = new Set([focused!])
    for (const id of visited) {
      for (const next of links.get(id) || []) visited.add(next)
    }
    return visited
  }
  // Trace each direction separately so sharing an ancestor does not light
  // up unrelated siblings.
  return new Set([...follow(parents), ...follow(children)])
}
