import type { Point } from '../types'
import { tau } from './layouts'
import type { Frame } from './geometry'
import { clamp } from './springs'

export type Context = CanvasRenderingContext2D

// Reusable radial sprites keep soft optical bloom off the per-frame
// shadow/blur path. They contain only procedurally drawn gradients.
const sprites = new Map<string, HTMLCanvasElement>()

export function bloom(ctx: Context, x: number, y: number, radius: number, color: string, alpha: number) {
  if (alpha <= .001 || radius < .2) return
  let sprite = sprites.get(color)
  if (!sprite) {
    sprite = document.createElement('canvas')
    sprite.width = sprite.height = 192
    const pen = sprite.getContext('2d')!
    const g = pen.createRadialGradient(96, 96, 0, 96, 96, 96)
    g.addColorStop(0, color)
    g.addColorStop(.18, color + 'BC')
    g.addColorStop(.44, color + '4D')
    g.addColorStop(.74, color + '10')
    g.addColorStop(1, color + '00')
    pen.fillStyle = g
    pen.fillRect(0, 0, 192, 192)
    if (sprites.size >= 64) sprites.clear()
    sprites.set(color, sprite)
  }
  const prev = ctx.globalAlpha
  ctx.globalAlpha = prev * clamp(alpha, 0, 1)
  ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2)
  ctx.globalAlpha = prev
}

export function arc(ctx: Context, x: number, y: number, r: number, color: string, opacity: number,
  width = 1, start = 0, end = tau) {
  if (r <= 0 || opacity < .001) return
  const prev = ctx.globalAlpha
  ctx.globalAlpha = prev * clamp(opacity, 0, 1)
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, start, end)
  ctx.stroke()
  ctx.globalAlpha = prev
}

export function diamond(ctx: Context, x: number, y: number, r: number, color: string, alpha: number) {
  if (r <= 0 || alpha <= .001) return
  const prev = ctx.globalAlpha
  ctx.globalAlpha = prev * clamp(alpha, 0, 1)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.lineTo(x + r, y)
  ctx.lineTo(x, y + r)
  ctx.lineTo(x - r, y)
  ctx.closePath()
  ctx.fill()
  ctx.globalAlpha = prev
}

export function polygon(ctx: Context, x: number, y: number, r: number, sides: number, rotation: number,
  color: string, alpha: number, width = .95) {
  if (r <= 0 || alpha <= .001) return
  const prev = ctx.globalAlpha
  ctx.globalAlpha = prev * clamp(alpha, 0, 1)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  for (let i = 0; i < sides; i++) {
    const a = rotation + tau * i / sides
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.stroke()
  ctx.globalAlpha = prev
}

export function reticleBrackets(ctx: Context, x: number, y: number, r: number, rotation: number,
  color: string, alpha: number, span = .24, width = 1.25) {
  if (r <= 0 || alpha <= .001) return
  const prev = ctx.globalAlpha
  ctx.globalAlpha = prev * clamp(alpha, 0, 1)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  for (let i = 0; i < 4; i++) {
    const mid = rotation + i * Math.PI / 2 + Math.PI / 4
    ctx.beginPath()
    ctx.arc(x, y, r, mid - span, mid + span)
    ctx.stroke()
  }
  ctx.globalAlpha = prev
}

export function chevron(ctx: Context, x: number, y: number, angle: number, size: number,
  color: string, alpha: number, width = 1.15) {
  if (alpha <= .001 || size <= 0) return
  const c = Math.cos(angle), s = Math.sin(angle)
  const bx = -size * .85, by = size * .68
  const prev = ctx.globalAlpha
  ctx.globalAlpha = prev * clamp(alpha, 0, 1)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x + bx * c - by * s, y + bx * s + by * c)
  ctx.lineTo(x + size * .45 * c, y + size * .45 * s)
  ctx.lineTo(x + bx * c + by * s, y + bx * s - by * c)
  ctx.stroke()
  ctx.globalAlpha = prev
}

// Layered annular sweep wedge without creating per-frame conic gradients.
export function sweepWedge(ctx: Context, x: number, y: number, r0: number, r1: number,
  head: number, span: number, color: string, alpha: number, slices = 4) {
  if (r1 <= r0 || alpha <= .001) return
  const prev = ctx.globalAlpha
  ctx.fillStyle = color
  for (let i = 0; i < slices; i++) {
    const f0 = i / slices, f1 = (i + 1) / slices
    const a0 = head - span * (1 - f0)
    const a1 = head - span * (1 - f1)
    ctx.globalAlpha = prev * clamp(alpha * ((f1 * f1) * .85), 0, 1)
    ctx.beginPath()
    ctx.arc(x, y, r1, a0, a1)
    ctx.arc(x, y, r0, a1, a0, true)
    ctx.closePath()
    ctx.fill()
  }
  ctx.globalAlpha = prev * clamp(alpha * 3.1, 0, 1)
  ctx.strokeStyle = color
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(x + Math.cos(head) * r0, y + Math.sin(head) * r0)
  ctx.lineTo(x + Math.cos(head) * r1, y + Math.sin(head) * r1)
  ctx.stroke()
  ctx.globalAlpha = prev
}

function ticks(ctx: Context, point: Point, r: number, angle: number, count: number, color: string,
  alpha: number, length: number) {
  if (alpha <= .001) return
  ctx.save()
  ctx.translate(point.x, point.y)
  ctx.rotate(angle)
  ctx.strokeStyle = color
  for (const major of [false, true]) {
    ctx.globalAlpha = alpha * (major ? 1 : .42)
    ctx.lineWidth = major ? 1.05 : .7
    ctx.beginPath()
    for (let i = 0; i < count; i++) {
      if ((i % 5 === 0) !== major) continue
      const a = tau * i / count
      const x = Math.cos(a), y = Math.sin(a)
      const outer = r + length * (major ? 1 : .38)
      ctx.moveTo(r * x, r * y)
      ctx.lineTo(outer * x, outer * y)
    }
    ctx.stroke()
  }
  ctx.restore()
}

export function satellite(ctx: Context, center: Point, radius: number, angle: number,
  color: string, direction: number, alpha: number, length = .5) {
  const { x, y } = center
  const tail = angle - direction * length
  const mid = angle - direction * length * .45
  const px = x + Math.cos(angle) * radius, py = y + Math.sin(angle) * radius
  const prev = ctx.globalAlpha
  ctx.strokeStyle = color
  ctx.globalAlpha = prev * alpha * .32
  ctx.lineWidth = 1.15
  ctx.beginPath()
  ctx.arc(x, y, radius, tail, mid, direction < 0)
  ctx.stroke()
  ctx.globalAlpha = prev * alpha * .88
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(x, y, radius, mid, angle, direction < 0)
  ctx.stroke()
  ctx.globalAlpha = prev * alpha
  bloom(ctx, px, py, 12, color, .95)
  diamond(ctx, px, py, 2.2, color, 1)
  ctx.globalAlpha = prev
}

export function instruments(ctx: Context, f: Frame) {
  const { light, layout, poses, scene, reduced, radar, standby } = f
  const core = poses.get(scene.nodes[0].id)!
  const { x, y } = core
  const ink = light ? '#3B567C' : '#9FD4FF'
  const cyan = light ? '#0284C7' : '#67E8F9'
  const silver = light ? '#2C4261' : '#F0F9FF'
  const t = f.time * (reduced ? .16 : 1)
  const pulse = Math.sin(t * tau / 4.4)
  const activeCount = scene.nodes.reduce((n, item) => n + Number(item.status === 'running'), 0)
  const energy = clamp(activeCount / 4, 0, 1)
  const dial = Math.min(194, layout.center.x * .74, layout.center.y * .64)
  const radius = 66 - 12 * radar - 7 * f.ribbon + standby * (Math.max(108, dial) - 66)
  const opacity = .72 + .28 * standby
  const ray = radius + 18

  // 4-axis optical calibration crosshairs
  ctx.save()
  ctx.translate(x, y)
  const beam = ctx.createLinearGradient(-ray * 1.55, 0, ray * 1.55, 0)
  beam.addColorStop(0, ink + '00')
  beam.addColorStop(.5, cyan + 'A6')
  beam.addColorStop(1, ink + '00')
  ctx.fillStyle = beam
  ctx.globalAlpha = (.32 + .12 * pulse) * opacity
  ctx.fillRect(-ray * 1.55, -.45, ray * 3.1, .9)
  ctx.rotate(Math.PI / 2)
  ctx.globalAlpha *= .52
  ctx.fillRect(-ray * 1.55, -.4, ray * 3.1, .8)
  ctx.rotate(Math.PI / 4)
  ctx.globalAlpha *= .38
  ctx.fillRect(-ray * 1.12, -.35, ray * 2.24, .7)
  ctx.rotate(Math.PI / 2)
  ctx.fillRect(-ray * 1.12, -.35, ray * 2.24, .7)
  ctx.restore()

  // Deep quantum core bloom + rotating hexagonal harmonic lattice
  bloom(ctx, x, y, radius * 2.5, light ? '#7DA7DB' : '#4D8BFF', .082 + .022 * pulse + .025 * energy)
  polygon(ctx, x, y, radius * (.68 + .02 * pulse), 6, t * .13, cyan, (.24 + .12 * energy) * opacity, 1.05)
  polygon(ctx, x, y, radius * (.86 - .015 * pulse), 6, -t * .09 + Math.PI / 6, ink, (.14 + .07 * standby) * opacity, .8)

  // Sweeping holographic astrolabe scanner wedge + permanent ambient harmonic wave
  if (!reduced && f.ribbon < .75) {
    sweepWedge(ctx, x, y, radius * .54, radius, t * .58, .56, cyan, (.1 + .04 * energy) * opacity * (1 - f.ribbon))
    if (standby < .5) {
      const k = (t * .24) % 1
      arc(ctx, x, y, radius * (.65 + .95 * k), cyan, .18 * (1 - k) ** 1.8 * (1 - f.ribbon), 1.15 - .5 * k)
    }
  }

  // Concentric calibration rings & segmented counter-rotating gyro brackets
  arc(ctx, x, y, radius * (.78 + .02 * pulse), ink, .19 * opacity, .85)
  arc(ctx, x, y, radius, ink, .32 * opacity, .9)
  ctx.setLineDash([2.5, 5.5])
  arc(ctx, x, y, radius + 13, cyan, .18 * opacity, .8)
  ctx.setLineDash([])
  ticks(ctx, core, radius + 3, t * .045, standby > .2 ? 180 : 120, ink, .48 * opacity, 6.4)
  reticleBrackets(ctx, x, y, radius - 5.5, -t * .19, cyan, (.34 + .18 * energy) * opacity, .19, 1.35)

  for (let i = 0; i < 4; i++) {
    const a = i * tau / 4
    arc(ctx, x, y, radius, silver, .46 * opacity, 1.35, a - .055, a + .055)
    const cx = x + Math.cos(a) * (radius + 14), cy = y + Math.sin(a) * (radius + 14)
    chevron(ctx, cx, cy, a + Math.PI, 4.2, silver, .55 * opacity, 1.1)
  }

  // Dual golden-ratio counter-orbiting ionized telemetry satellites
  satellite(ctx, core, radius, t * .28 - 1.3, silver, 1, .84, .56)
  satellite(ctx, core, radius + 13, -t * .173 + 2.1, cyan, -1, .64 * opacity, .38)

  if (standby > .001) {
    ticks(ctx, core, radius * .62, -t * .082, 120, cyan, standby * .45, 5.4)
    arc(ctx, x, y, radius * .60, ink, .26 * standby, .85)
    arc(ctx, x, y, radius * 1.24, ink, .17 * standby, .85)
    arc(ctx, x, y, radius * 1.48, cyan, .11 * standby, .75)
    reticleBrackets(ctx, x, y, radius * 1.24, t * .09, silver, .38 * standby, .14, 1.2)
    satellite(ctx, core, radius * .60, t * -.35 + 1, cyan, -1, standby * .95, .62)
    satellite(ctx, core, radius * 1.24, t * .115 + 2.9, silver, 1, standby * .84, .36)
    for (let i = 0; i < 3; i++) {
      const a = (i + .12) * tau / 3 - t * .075
      arc(ctx, x, y, radius - 8, cyan, .48 * standby, 1.35, a, a + .22)
      arc(ctx, x, y, radius - 8, silver, .32 * standby, 1.2, a + .25, a + .30)
    }
    if (!reduced) {
      // Staggered dual harmonic radar pings
      for (const offset of [0, .5]) {
        const k = (t * .21 + offset) % 1
        arc(ctx, x, y, 36 + radius * 1.25 * k, cyan, standby * .28 * (1 - k) ** 2, 1.25 - .6 * k)
      }
    }
  }
}

export function radarDial(ctx: Context, f: Frame) {
  const { center, inner, outer } = f.layout
  const { x, y } = center
  const { radar, reduced, light, poses, scene } = f
  if (radar < .005 || outer < 1) return
  const ink = light ? '#324E75' : '#8CC7F7'
  const cyan = light ? '#0284C7' : '#67E8F9'
  const t = f.time * (reduced ? .18 : 1)

  // 8 radial polar bearing spokes (single batched path)
  ctx.save()
  ctx.strokeStyle = ink
  ctx.globalAlpha = .11 * radar
  ctx.lineWidth = .75
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8
    const c = Math.cos(a), s = Math.sin(a)
    ctx.moveTo(x + c * (inner * .56), y + s * (inner * .56))
    ctx.lineTo(x + c * (outer + 15), y + s * (outer + 15))
  }
  ctx.stroke()
  ctx.restore()

  // Concentric orbital tracks
  arc(ctx, x, y, inner, ink, .4 * radar, 1.05)
  arc(ctx, x, y, inner + 6, cyan, .14 * radar, .75)
  arc(ctx, x, y, (inner + outer) / 2, ink, .14 * radar, .75)
  ctx.setLineDash([3.5, 4.5])
  arc(ctx, x, y, outer, ink, .48 * radar, 1.05)
  ctx.setLineDash([])
  arc(ctx, x, y, outer + 18, cyan, .18 * radar, .8)

  // Counter-rotating calibrated vernier degree dials
  ticks(ctx, center, outer + 6, t * .038, 180, ink, .48 * radar, 8)
  ticks(ctx, center, inner - 11, -t * .054, 120, cyan, .34 * radar, 4.5)
  reticleBrackets(ctx, x, y, outer + 18, -t * .07, cyan, .36 * radar, .12, 1.3)

  for (let i = 0; i < 12; i++) {
    const a = tau * i / 12
    const major = i % 3 === 0
    diamond(ctx, x + Math.cos(a) * outer, y + Math.sin(a) * outer, major ? 3.2 : 1.7, major ? cyan : ink, .76 * radar)
  }

  // Permanent sector target-lock arcs along every energized satellite's track
  for (const node of scene.nodes) {
    if (node.provider === 'root' || node.status === 'killed' || node.status === 'error') continue
    const target = f.layout.targets.get(node.id)
    const pose = poses.get(node.id)
    if (!target?.track || !pose || pose.exit) continue
    const r = f.layout[target.track]
    const hot = node.status === 'running'
    const boost = hot ? 1 : .68
    arc(ctx, x, y, r + 4.5, node.accentColor, .62 * boost * radar * pose.light, hot ? 1.85 : 1.35, pose.angle - .18, pose.angle + .18)
    arc(ctx, x, y, r - 4.5, node.color, .42 * boost * radar * pose.light, 1.1, pose.angle - .12, pose.angle + .12)
  }

  if (!reduced) {
    // Rotating phosphor radar sweep beam
    const head = t * .42
    sweepWedge(ctx, x, y, inner * .36, outer + 14, head, .64, cyan, .11 * radar, 5)
    const sx = x + Math.cos(head) * (outer + 14), sy = y + Math.sin(head) * (outer + 14)
    bloom(ctx, sx, sy, 14, cyan, .75 * radar)
    diamond(ctx, sx, sy, 2.4, light ? cyan : '#F0FDFF', .95 * radar)

    // Expanding telemetry range wave + dual outer sentinel beacons
    const progress = (t * .22) % 1
    arc(ctx, x, y, inner * .4 + progress * outer, cyan, .28 * radar * (1 - progress), 1.2)
    satellite(ctx, center, outer + 18, t * .16 - .4, cyan, 1, .72 * radar, .45)
    satellite(ctx, center, outer + 18, -t * .11 + 2.5, ink, -1, .45 * radar, .3)
  }
}
