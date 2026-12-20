import type { KineticEvent, Point, SceneSnapshot, VisualNode } from '../types'
import type { Layout } from './layouts'
import type { ExitState } from './lifecycle'
import { mix } from './springs'

export interface Pose extends Point {
  node: VisualNode
  size: number
  light: number
  opacity: number
  born: number
  angle: number
  exit?: ExitState
}

export interface Frame {
  layout: Layout
  scene: SceneSnapshot
  poses: Map<string, Pose>
  highlighted: Set<string> | null
  time: number
  now: number
  reduced: boolean
  light: boolean
  radar: number
  ribbon: number
  standby: number
}

// All paths are in the same CSS-pixel world as the DOM nodes. Sampling and
// drawing a filament use identical control points, including during morphs.
export interface Curve {
  a: Point, b: Point, c: Point, d: Point
}

export function curve(a: Point, d: Point, radar: number, kind: KineticEvent['kind'] = 'spawn'): Curve {
  const dx = d.x - a.x, dy = d.y - a.y
  if (kind === 'complete') {
    const reverse = curve(d, a, radar)
    return { a, b: reverse.c, c: reverse.b, d }
  }
  const lateral = Math.abs(dy) < 76
  const bend = kind === 'fork' ? -Math.min(100, 45 + Math.abs(dx) * .22) :
    kind === 'message' || kind === 'resume' ? 36 : 0
  const side = dx < 0 ? -1 : 1
  const arc = lateral ? -24 : 0
  const bx = a.x + (lateral ? dx * .3 : side * Math.min(35, .15 * Math.abs(dx))) + (lateral ? 0 : bend)
  const cx = d.x - (lateral ? dx * .3 : side * 3) + (lateral ? 0 : -bend)
  const by = a.y + dy * .48 + arc + (lateral ? bend : 0)
  const cy = d.y - dy * .44 + arc + (lateral ? bend : 0)
  return { a, d,
    b: { x: mix(bx, a.x + dx * .33 - dy * .18, radar), y: mix(by, a.y + dy * .33 + dx * .18, radar) },
    c: { x: mix(cx, a.x + dx * .67 - dy * .12, radar), y: mix(cy, a.y + dy * .67 + dx * .12, radar) },
  }
}

export function sample({ a, b, c, d }: Curve, t: number) {
  const u = 1 - t, p = u * u * u, q = 3 * u * u * t, r = 3 * u * t * t, s = t * t * t
  return { x: p * a.x + q * b.x + r * c.x + s * d.x, y: p * a.y + q * b.y + r * c.y + s * d.y }
}

export function tangent({ a, b, c, d }: Curve, t: number) {
  const u = 1 - t
  return {
    x: 3 * u * u * (b.x - a.x) + 6 * u * t * (c.x - b.x) + 3 * t * t * (d.x - c.x),
    y: 3 * u * u * (b.y - a.y) + 6 * u * t * (c.y - b.y) + 3 * t * t * (d.y - c.y),
  }
}

export function hash(id: string) {
  let value = 5381
  for (let i = 0; i < id.length; i++) value = Math.imul(value, 33) ^ id.charCodeAt(i)
  return (value >>> 0) / 4294967296
}

export function duration(ms: number) {
  const s = Math.max(0, ms) / 1000
  if (s < 60) return s.toFixed(1).padStart(4, '0') + 's'
  if (s < 3600) return Math.floor(s / 60) + 'm ' + Math.floor(s % 60).toString().padStart(2, '0') + 's'
  return Math.floor(s / 3600) + 'h ' + Math.floor((s % 3600) / 60) + 'm'
}

export function nodeDuration(node: VisualNode, now: number) {
  return duration(node.durationMs ?? (node.endedAt ?? now) - node.startedAt)
}
