import type { KineticEvent, Point, SceneSnapshot } from '../types'
import type { Curve, Frame, Pose } from './geometry'
import { curve, hash, sample, tangent } from './geometry'
import { tau } from './layouts'
import {
  arc, bloom, chevron, diamond, instruments, polygon, radarDial, reticleBrackets, satellite, type Context,
} from './optics'
import { ribbons } from './ribbons'
import { clamp, cubicOut } from './springs'

const platinum = '#E8F6FF'
const arrivalTime = { spawn: .38, complete: .68, resume: .32, message: .32, fork: .52, error: 0, kill: 0 }
type Burst = { at: number, event: KineticEvent }
type AbsorbPulse = { at: number, targetId: string, color: string, kind: 'absorb' | 'retract' }

function trace(ctx: Context, path: Curve, end: number) {
  const { a, b, c, d } = path
  ctx.beginPath()
  ctx.moveTo(a.x, a.y)
  if (end >= 1) {
    ctx.bezierCurveTo(b.x, b.y, c.x, c.y, d.x, d.y)
  } else {
    for (let i = 1; i <= 22; i++) {
      const p = sample(path, end * i / 22)
      ctx.lineTo(p.x, p.y)
    }
  }
}

// Lightweight braided harmonic carrier oscillating along a Bezier conduit normal.
function helix(ctx: Context, path: Curve, time: number, phase: number, amp: number, color: string, alpha: number) {
  if (alpha <= .005) return
  const steps = 14
  ctx.beginPath()
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const p = sample(path, t)
    const d = tangent(path, t)
    const len = Math.hypot(d.x, d.y) || 1
    const nx = -d.y / len, ny = d.x / len
    const env = Math.sin(t * Math.PI)
    const offset = Math.sin(t * 14 - time * 5.0 + phase) * amp * env
    const x = p.x + nx * offset, y = p.y + ny * offset
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.strokeStyle = color
  ctx.lineWidth = .85
  ctx.globalAlpha = alpha
  ctx.stroke()
}

function photon(ctx: Context, path: Curve, t: number, tail: number, color: string, size: number, light: boolean) {
  const head = sample(path, t)
  const start = clamp(t - tail, 0, 1)
  const mid = clamp(t - tail * .42, 0, 1)
  const prev = sample(path, start)
  if (Math.abs(head.x - prev.x) + Math.abs(head.y - prev.y) < .01) return
  const baseAlpha = ctx.globalAlpha
  // Two-pass tapered wake without per-frame gradient allocation
  ctx.strokeStyle = color
  ctx.globalAlpha = baseAlpha * .34
  ctx.lineWidth = size * .95
  ctx.beginPath()
  ctx.moveTo(prev.x, prev.y)
  for (let i = 1; i <= 3; i++) {
    const p = sample(path, start + (mid - start) * i / 3)
    ctx.lineTo(p.x, p.y)
  }
  ctx.stroke()
  ctx.strokeStyle = light ? color : '#E8F8FF'
  ctx.globalAlpha = baseAlpha * .92
  ctx.lineWidth = size * 1.35
  ctx.beginPath()
  const mp = sample(path, mid)
  ctx.moveTo(mp.x, mp.y)
  for (let i = 1; i <= 3; i++) {
    const p = sample(path, mid + (t - mid) * i / 3)
    ctx.lineTo(p.x, p.y)
  }
  ctx.stroke()
  ctx.globalAlpha = baseAlpha
  bloom(ctx, head.x, head.y, size * 8.2, color, .86)

  // Directional lance spark aligned to travel vector
  const dir = tangent(path, t)
  const angle = Math.atan2(dir.y, dir.x) + (tail < 0 ? Math.PI : 0)
  const c = Math.cos(angle), s = Math.sin(angle)
  const tip = size * 2.2, side = size * 1.05, back = -size * 1.4
  ctx.fillStyle = light ? color : '#FFFFFF'
  ctx.beginPath()
  ctx.moveTo(head.x + tip * c, head.y + tip * s)
  ctx.lineTo(head.x - side * s, head.y + side * c)
  ctx.lineTo(head.x + back * c, head.y + back * s)
  ctx.lineTo(head.x + side * s, head.y - side * c)
  ctx.closePath()
  ctx.fill()
}

function filaments(ctx: Context, f: Frame) {
  const { time, scene, poses, radar, ribbon, reduced, light } = f
  if (ribbon >= .999) return
  const nodeCount = scene.nodes.length
  const detailed = !reduced && nodeCount <= 22
  ctx.save()
  for (const edge of scene.edges) {
    const a = poses.get(edge.source), b = poses.get(edge.target)
    if (!a || !b || edge.kind === 'message') continue
    const split = edge.kind === 'fork' || edge.kind === 'resume'
    const energized = b.node.status !== 'killed' && b.node.status !== 'error'
    const hot = edge.active
    const bExit = b.exit
    const fromPt = bExit?.fromX !== undefined && bExit?.fromY !== undefined
      ? { x: bExit.fromX, y: bExit.fromY } : b
    const path = curve(a, fromPt, radar, edge.kind)
    const exitAlpha = bExit ? (
      bExit.kind === 'absorb' ? clamp(1 - bExit.progress / .88, 0, 1) :
      bExit.kind === 'retract' ? clamp(1 - bExit.progress / .82, 0, 1) :
      bExit.kind === 'shatter' ? clamp(1 - bExit.progress / .62, 0, 1) :
      clamp(1 - bExit.progress / .42, 0, 1)
    ) : 1
    if (exitAlpha <= .005) continue
    const alpha = Math.min(a.light, b.light) * (1 - ribbon) * exitAlpha
    const highlight = !!(f.highlighted?.has(edge.source) && f.highlighted.has(edge.target))
    const strength = (highlight ? 1.52 : hot ? 1.12 : energized ? .88 : .42) * alpha
    const color = b.node.color
    const accent = light ? color : b.node.accentColor
    const retracting = bExit && (bExit.kind === 'absorb' || bExit.kind === 'retract') && !reduced
    const retractEnd = retracting ? clamp(1 - (bExit.progress / .72) ** 1.6, 0, 1) : 1
    const forming = (reduced ? 1 : cubicOut(clamp((time - b.born) / .38, 0, 1))) * retractEnd
    if (forming <= 0) continue

    trace(ctx, path, forming)
    const grad = ctx.createLinearGradient(a.x, a.y, fromPt.x, fromPt.y)
    grad.addColorStop(0, light ? a.node.color : a.node.accentColor)
    grad.addColorStop(.52, color)
    grad.addColorStop(1, accent)
    ctx.strokeStyle = grad

    const phase = hash(edge.id)
    if (bExit?.kind === 'shatter' || bExit?.kind === 'implode') {
      ctx.setLineDash(bExit.kind === 'shatter' ? [5, 7, 2, 6] : [3, 5])
      ctx.lineDashOffset = time * (reduced ? 0 : 28)
      ctx.strokeStyle = bExit.kind === 'shatter' ? '#E06C82' : '#8894AA'
      ctx.globalAlpha = (.75 - .12 * radar) * strength
      ctx.lineWidth = 1.25
      ctx.stroke()
      ctx.setLineDash([])
      continue
    }
    if (split) {
      const tint = edge.kind === 'fork' && !light ? '#FCD396' : accent
      ctx.globalAlpha = strength * .16
      ctx.lineWidth = 4.8
      ctx.strokeStyle = tint
      ctx.stroke()
      ctx.setLineDash([5, 5])
      ctx.lineDashOffset = -time * (reduced ? 0 : (hot ? 18 : 12))
      ctx.strokeStyle = tint
      ctx.globalAlpha = (.74 - .12 * radar) * strength
      ctx.lineWidth = 1.3
      ctx.stroke()
      ctx.setLineDash([])
      // Permanent lineage pulse spark gliding along fork/resume tether
      if (energized && forming >= 1 && !reduced) {
        const u = (time * .24 + phase) % 1
        const t = .5 * u + .5 * u * u * (3 - 2 * u)
        ctx.globalAlpha = Math.min(1, strength * Math.min(1, Math.sin(t * Math.PI) * 2.2) * .88)
        photon(ctx, path, t, .11, tint, 1.25, light)
      }
    } else {
      if (!reduced && (energized || highlight)) {
        // Permanent multi-layer plasma sheath
        ctx.globalAlpha = strength * (hot ? .06 : .042)
        ctx.lineWidth = hot ? 10.5 : 8.5
        ctx.stroke()
        ctx.globalAlpha = strength * (hot ? .14 : .1)
        ctx.lineWidth = hot ? 4 : 3.2
        ctx.stroke()
      }
      ctx.globalAlpha = (.64 - .12 * radar) * strength
      ctx.lineWidth = hot || highlight ? 1.4 : energized ? 1.2 : .95
      ctx.stroke()

      // Permanent high-speed streaming optical data-bus overlay
      if (!reduced && (energized || highlight) && forming >= 1) {
        ctx.setLineDash([3, 9])
        ctx.lineDashOffset = -time * (hot ? 32 : 20)
        ctx.strokeStyle = light ? color : platinum
        ctx.globalAlpha = (hot ? .52 : .38) * strength
        ctx.lineWidth = 1.05
        ctx.stroke()
        ctx.setLineDash([])
      }
    }

    // Retreating energy comet gliding along the collapsing conduit tip back to parent
    if (retracting && retractEnd > .04 && retractEnd < .99) {
      ctx.globalAlpha = Math.min(1, alpha * 1.15)
      photon(ctx, path, retractEnd, -.18, accent, bExit.kind === 'absorb' ? 2.5 : 1.7, light)
      continue
    }

    // Permanent living braided sinusoidal plasma carrier along healthy conduits
    if (!bExit && detailed && (energized || highlight) && forming >= 1 && !split) {
      const rate = hot ? 1 : .72
      const amp = hot ? 4.6 : 3.3
      helix(ctx, path, time * rate, phase * tau, amp, accent, (hot ? .36 : .26) * strength)
      helix(ctx, path, -time * rate * .82, phase * tau + Math.PI, amp * .68, color, (hot ? .22 : .15) * strength)
    }

    // Directional tactical midpoint chevron & splice beacons
    if (forming >= 1 && strength > .18) {
      const mid = sample(path, .52)
      const dir = tangent(path, .52)
      const ang = Math.atan2(dir.y, dir.x)
      chevron(ctx, mid.x, mid.y, ang, hot || highlight ? 4.5 : 3.8, accent, .66 * strength, 1.15)
      if (energized || highlight) {
        for (const u of [.26, .76]) {
          const p = sample(path, u)
          diamond(ctx, p.x, p.y, hot ? 1.85 : 1.55, light ? color : platinum, .56 * strength)
        }
      }
    }

    // Permanent ionized lance photons on ALL healthy non-split conduits
    if (bExit || !energized || split || forming < 1) continue
    const count = reduced || nodeCount > 24 ? 1 : (nodeCount > 9 ? (hot ? 2 : 1) : (hot ? 3 : 2))
    const speed = reduced ? .085 : (hot ? .31 : .21) + .085 * phase
    for (let i = 0; i < count; i++) {
      const reverse = i === 1
      const u = (time * speed + phase + i / count) % 1
      const t = .52 * u + .48 * u * u * (3 - 2 * u)
      const fadeInOut = Math.min(1, Math.sin(t * Math.PI) * 2)
      ctx.globalAlpha = Math.min(1, strength * fadeInOut * (reverse ? .62 : hot ? 1 : .86))
      photon(ctx, path, reverse ? 1 - t : t, reverse ? -.075 : (hot ? .14 : .115),
        accent, reverse ? 1.12 : (hot ? 1.65 : 1.38), light)
    }
  }
  ctx.restore()
}

function aura(ctx: Context, p: Pose, f: Frame) {
  const { node, x, y, light, opacity, size, exit } = p
  const core = node.provider === 'root'
  const hot = node.status === 'running' || core
  const energized = node.status !== 'killed' && node.status !== 'error'
  const phase = (f.reduced ? 0 : f.time) * tau / 2.6 + hash(node.id) * tau
  const alpha = hot ? .35 + Math.sin(phase) * .06 : energized ? .24 + Math.sin(phase * .8) * .045 : .095
  const tint = core ? (f.light ? '#4B82E8' : '#58A6FF') : node.color
  const accent = core ? (f.light ? '#2563EB' : '#93C5FD') : node.accentColor

  // Dedicated departure VFX run even as orb opacity drops to zero.
  if (exit && !f.reduced && f.ribbon < .7) {
    const u = exit.progress
    const fx = exit.fromX ?? x
    const fy = exit.fromY ?? y
    const fade = 1 - f.ribbon
    if (exit.kind === 'absorb') {
      const hexR = Math.max(4, (1 - u * .82) * 34)
      polygon(ctx, x, y, hexR, 6, f.time * (1.8 + u * 5.2), accent, (1 - u) * .78 * fade, 1.35)
      arc(ctx, x, y, Math.max(3, (1 - u * .75) * 28), f.light ? tint : platinum, (1 - u) * .62 * fade, 1.2)
      bloom(ctx, x, y, 42 * (1 - u * .4), accent, (1 - u) * .52 * fade)
    } else if (exit.kind === 'retract') {
      const r = Math.max(6, (1 - u * .6) * 32)
      arc(ctx, x, y, r, accent, (1 - u) * .48 * fade, 1.05)
      // Gentle inward-drifting phase diamonds
      for (let i = 0; i < 6; i++) {
        const a = i * (tau / 6) + u * 1.4 + hash(node.id) * tau
        const d = (1 - u) * 30 + 4
        diamond(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, 1.8 * (1 - u * .4), i % 2 ? accent : tint, (1 - u) * .75 * fade)
      }
    } else if (exit.kind === 'shatter') {
      const errColor = '#E06C82'
      const k = cubicOut(u)
      ctx.setLineDash([7, 5, 3, 6])
      polygon(ctx, fx, fy, 20 + 44 * k, 6, u * .9, errColor, (1 - u) ** 1.3 * .85 * fade, 1.25)
      ctx.setLineDash([])
      reticleBrackets(ctx, fx, fy, 26 + 22 * k, -u * .7, errColor, (1 - u) * .72 * fade, .2, 1.35)
      for (let i = 0; i < 10; i++) {
        const a = i * (tau / 10) + hash(node.id + i) * .5
        const speed = 26 + 34 * Math.sin(i * 19.3) ** 2
        const d = 14 + speed * k
        diamond(ctx, fx + Math.cos(a) * d, fy + Math.sin(a) * d,
          2.6 * (1 - u * .65), i % 3 === 0 ? '#F7B977' : errColor, (1 - u) ** 1.2 * .92 * fade)
      }
    } else if (exit.kind === 'implode') {
      const slate = '#94A3B8'
      const r = Math.max(2, (1 - u) ** 1.4 * 40)
      ctx.setLineDash([3, 4])
      arc(ctx, fx, fy, r, slate, (1 - u) * .82 * fade, 1.25)
      ctx.setLineDash([])
      reticleBrackets(ctx, fx, fy, Math.max(6, (1 - u) * 34), u * 2.4, slate, (1 - u) * .8 * fade, .18, 1.3)
      for (let i = 0; i < 6; i++) {
        const a = i * (tau / 6) - u * 2.2
        const d = Math.max(1, (1 - u) ** 1.2 * 36)
        diamond(ctx, fx + Math.cos(a) * d, fy + Math.sin(a) * d, 1.9 * (1 - u * .5), slate, (1 - u) * .85 * fade)
      }
    }
  }

  if (opacity < .001) return
  const r = size * (core ? 98 : 80)
  bloom(ctx, x, y, r, tint, alpha * opacity * light * (f.light ? .72 : .96))
  if (energized) bloom(ctx, x, y, r * .58, accent, alpha * opacity * light * (hot ? .64 : .46))

  // Permanent rotating sci-fi hexagonal containment shield & harmonic pulse ring
  if (!core && energized && f.ribbon < .55 && !f.reduced && f.scene.nodes.length <= 24) {
    const rate = hot ? .62 : .34
    const rot = f.time * rate * (hash(node.id) > .5 ? 1 : -1) + hash(node.id) * tau
    const fieldAlpha = (1 - f.ribbon * 1.8) * opacity * light
    polygon(ctx, x, y, size * 36.5, 6, rot, accent, (hot ? .34 : .22) * fieldAlpha, hot ? .95 : .8)
    const ringPulse = (f.time * (hot ? .74 : .42) + hash(node.id)) % 1
    arc(ctx, x, y, size * (28 + 18 * ringPulse), accent, (hot ? .3 : .18) * (1 - ringPulse) ** 1.6 * fieldAlpha, 1.05)
  }

  // Hover / lineage target-lock reticle brackets
  if (f.highlighted?.has(node.id) && f.ribbon < .6) {
    const lockRot = f.reduced ? 0 : f.time * .46
    reticleBrackets(ctx, x, y, size * (core ? 42 : 39), lockRot, accent, .78 * opacity, .23, 1.45)
  }

  if (f.radar > .005 && !core) {
    const target = f.layout.targets.get(node.id)
    if (!target?.track) return
    const dir = target.track === 'inner' ? 1 : -1
    const radius = f.layout[target.track]
    satellite(ctx, f.layout.center, radius, p.angle - dir * (size * 25 / radius),
      accent, dir, opacity * light * f.radar * (hot ? .98 : energized ? .64 : .2), hot ? 1.05 : energized ? .7 : .3)
  }
}

function wave(ctx: Context, p: Point, age: number, color: string, energy: number, max = 78, dash?: number[]) {
  if (age < 0 || age > 1) return
  const k = 1 - (1 - age) ** 2
  const radius = 16 + (max - 16) * k
  if (dash) ctx.setLineDash(dash)
  const alpha = energy * (1 - age) ** 1.7
  arc(ctx, p.x, p.y, radius, color, alpha * .14, 6.5 - 3.2 * k)
  arc(ctx, p.x, p.y, radius, color, alpha, 2.0 - k)
  if (dash) ctx.setLineDash([])
}

function burst(ctx: Context, { at, event }: Burst, f: Frame) {
  const { poses, time, light, radar, reduced, layout, ribbon } = f
  const { kind, sourceId, targetId } = event
  const from = poses.get(sourceId), to = poses.get(targetId)
  if (!from || !to) return
  const dt = time - at
  if (dt < 0) return
  const delay = reduced || sourceId === targetId ? 0 : arrivalTime[kind]
  const ink = light ? '#344F74' : platinum
  const color = kind === 'complete' ? ink : kind === 'error' ? '#E06C82' :
    kind === 'kill' ? '#8894AA' : event.color
  const target = { x: to.x, y: to.y }
  if (ribbon > .5 && (kind === 'message' || kind === 'resume')) target.x = layout.right
  if (!reduced && dt < 1.3 && (radar > .01 || sourceId === targetId)) {
    wave(ctx, layout.center, dt / 1.3, color, .62, Math.max(142, layout.outer + 34))
  }

  if (dt < delay) {
    const path = curve(from, target, radar, kind)
    const u = dt / delay
    const progress = kind === 'spawn' ? cubicOut(u) : u * (.7 + .3 * u)
    const size = kind === 'message' || kind === 'resume' ? 3.8 : 3.0
    ctx.save()
    ctx.globalAlpha = kind === 'spawn' && ribbon > .8 ? .33 : 1
    photon(ctx, path, progress, .36, color, size, light)
    if (kind === 'fork') {
      wave(ctx, from, u, '#F7B977', .85)
      wave(ctx, from, u - .15, ink, .72, 64)
      polygon(ctx, from.x, from.y, 18 + 34 * u, 6, u * 1.4, '#F7B977', (1 - u) * .72, 1.2)
    }
    ctx.restore()
    return
  }

  const age = (dt - delay) / .95
  if (age >= 1) return
  const alpha = reduced ? .26 : .96
  if (kind === 'error' || kind === 'kill') {
    wave(ctx, target, age, color, alpha, 64, kind === 'error' ? [7, 4, 19, 6, 4, 10] : [3, 5])
    if (!reduced) {
      polygon(ctx, target.x, target.y, 22 + 34 * cubicOut(age), 6, age * 1.2, color, (1 - age) ** 2 * .7, 1.1)
    }
    return
  }
  const impact = kind === 'message' || kind === 'resume'
  const r = kind === 'complete' || impact ? 106 : 80
  bloom(ctx, target.x, target.y, 92, color, alpha * .6 * (1 - age) ** 3)
  wave(ctx, target, age, color, alpha, r)
  wave(ctx, target, (age - .14) * 1.25, impact ? ink : color, alpha * .64, r * .78)

  if (!reduced) {
    // Collapsing sci-fi target lock-on brackets on warp arrival / return
    const lockR = 54 - 22 * cubicOut(age)
    reticleBrackets(ctx, target.x, target.y, lockR, age * 1.1, kind === 'complete' ? ink : color, (1 - age) ** 1.5 * .85, .22, 1.4)
    polygon(ctx, target.x, target.y, 20 + (r * .56) * cubicOut(age), 6, -age * .9, color, (1 - age) ** 1.8 * .52, 1.05)

    // Radial quantum spark flare
    const sparks = impact || kind === 'fork' ? 16 : 10
    for (let i = 0; i < sparks; i++) {
      const a = i * (tau / sparks) + (kind === 'fork' ? age * .6 : 0)
      const d = 20 + (24 + 32 * Math.sin(i * 34) ** 2) * cubicOut(age)
      diamond(ctx, target.x + Math.cos(a) * d, target.y + Math.sin(a) * d,
        1.85 - age * 1.1, i % 3 === 0 ? ink : color, (1 - age) ** 1.9)
    }
  }
}

export class Particles {
  private bursts: Burst[] = []
  private absorbs: AbsorbPulse[] = []
  private seen = new Set<string>()

  triggerAbsorb(targetId: string, color: string, time: number, kind: 'absorb' | 'retract') {
    this.absorbs.push({ at: time, targetId, color, kind })
  }

  update(scene: SceneSnapshot, time: number, reset: boolean) {
    if (reset) {
      this.bursts = []
      this.absorbs = []
      this.seen.clear()
    }
    const fresh: KineticEvent[] = []
    for (const event of scene.recentEvents) {
      if (this.seen.has(event.eventId)) continue
      this.seen.add(event.eventId)
      // Opening a historical conversation should show its settled geometry.
      if (reset && scene.generatedAt - event.ts > 3000) continue
      // Short jobs often start and finish in one poll. Let the launch
      // reach the orb before playing a return wave or fracture there.
      let at = time
      if (event.kind !== 'spawn' && event.kind !== 'fork') {
        const node = event.kind === 'complete' ? event.sourceId : event.targetId
        for (const prior of this.bursts) {
          const { kind, targetId } = prior.event
          if (targetId === node && (kind === 'spawn' || kind === 'fork')) {
            at = Math.max(at, prior.at + arrivalTime[kind] + .13)
          }
        }
      }
      this.bursts.push({ at, event })
      fresh.push(event)
    }
    if (this.seen.size > 1024) this.seen = new Set(scene.recentEvents.map(e => e.eventId))
    return fresh
  }

  draw(ctx: Context, f: Frame) {
    instruments(ctx, f)
    radarDial(ctx, f)
    filaments(ctx, f)
    ribbons(ctx, f)
    for (const pose of f.poses.values()) aura(ctx, pose, f)
    this.bursts = this.bursts.filter(p => f.time - p.at < 1.8)
    for (const p of this.bursts) burst(ctx, p, f)
    this.absorbs = this.absorbs.filter(a => f.time - a.at < .85)
    for (const a of this.absorbs) {
      const target = f.poses.get(a.targetId)
      if (!target) continue
      const age = clamp((f.time - a.at) / .85, 0, 1)
      const ink = f.light ? '#344F74' : platinum
      const tint = a.kind === 'absorb' ? a.color : ink
      const maxR = a.kind === 'absorb' ? 88 : 68
      bloom(ctx, target.x, target.y, a.kind === 'absorb' ? 76 : 54, a.color, (1 - age) ** 2.4 * (a.kind === 'absorb' ? .68 : .42))
      wave(ctx, target, age, tint, a.kind === 'absorb' ? .9 : .58, maxR)
      if (!f.reduced && a.kind === 'absorb') {
        wave(ctx, target, (age - .16) * 1.25, ink, .62, maxR * .72)
        polygon(ctx, target.x, target.y, 18 + 38 * cubicOut(age), 6, age * 1.1, a.color, (1 - age) ** 1.8 * .58, 1.15)
        for (let i = 0; i < 8; i++) {
          const ang = i * (tau / 8) - age * .4
          const d = 16 + 34 * cubicOut(age)
          diamond(ctx, target.x + Math.cos(ang) * d, target.y + Math.sin(ang) * d, 1.9 - age * 1.1, i % 2 ? ink : a.color, (1 - age) ** 1.7)
        }
      }
    }
  }
}
