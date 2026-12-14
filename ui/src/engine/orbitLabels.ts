import type { Pose } from './geometry'
import type { Layout } from './layouts'
import { clamp } from './springs'

interface Label { x: number, y: number, w: number, h: number }
type LabelPose = Pose & { element: HTMLElement, labelSlot?: number }

function penalty(label: Label, orb: Pose, labels: Label[], nodes: Map<string, LabelPose>) {
  let cost = 0
  for (const other of nodes.values()) {
    if (other === orb) continue
    const dx = Math.max(0, Math.abs(label.x - other.x) - label.w)
    const dy = Math.max(0, Math.abs(label.y - other.y) - label.h)
    const distance = 30 * other.size + 6
    cost += Math.max(0, distance * distance - dx * dx - dy * dy)
  }
  for (const other of labels) {
    const dx = label.w + other.w + 5 - Math.abs(label.x - other.x)
    const dy = label.h + other.h + 5 - Math.abs(label.y - other.y)
    if (dx > 0 && dy > 0) cost += dx * dy
  }
  return cost
}

// Keep orbital mechanics independent from typography. Try compact positions
// around each orb, retaining the previous one while it is still clear.
export function placeLabels(nodes: Map<string, LabelPose>, frame: Layout) {
  const { center, fit } = frame
  const scale = Math.min(1.28, 1 / fit)
  const bounds = center.x / fit - 6
  const placed: Label[] = []
  for (const p of nodes.values()) {
    const h = 15.5 * scale
    const letters = Array.from(p.node.label).reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 6 : 3.6), 0)
    const w = clamp(letters, 36, 52) * scale
    const gap = p.size * 29 + h + 6
    const side = w + p.size * 29 + 6
    const north = p.y < center.y - 25
    const offsets = [
      [0, gap], [0, -gap], [w * .75, gap], [-w * .75, gap], [w * .75, -gap], [-w * .75, -gap],
      [side, 0], [-side, 0], [side, gap * .76], [-side, gap * .76], [side, -gap * .76], [-side, -gap * .76],
    ]
    let best = Infinity, index = 0
    let choice: Label | undefined
    for (let i = 0; i < offsets.length; i++) {
      const [dx, dy] = offsets[i]
      const x = clamp(p.x + dx, center.x - bounds + w, center.x + bounds - w)
      if (Math.abs(x - p.x - dx) > 25) continue
      const box = { x, y: p.y + dy, w, h }
      const score = penalty(box, p, placed, nodes) + i * .4 + (north === (dy < 0) ? 0 : 1.5)
        - (i === p.labelSlot ? 5 : 0)
      if (score < best) {
        best = score
        choice = box
        index = i
      }
    }
    if (!choice) continue
    placed.push(choice)
    const style = p.element.style
    style.setProperty('--label-x', (choice.x - p.x).toFixed(1) + 'px')
    style.setProperty('--label-y', (choice.y - p.y).toFixed(1) + 'px')
    style.setProperty('--label-scale', scale.toFixed(3))
    p.labelSlot = index
  }
}
