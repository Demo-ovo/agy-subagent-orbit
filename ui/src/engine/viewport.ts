import type { Mode, SceneSnapshot, Theme } from '../types'
import { nodeDuration, type Frame, type Pose } from './geometry'
import { layout, type Layout, type Track } from './layouts'
import { placeLabels } from './orbitLabels'
import { Particles } from './particles'
import { Sky } from './sky'
import { arrivalScale, clamp, Spring } from './springs'

interface Motion extends Pose {
  sx: Spring, sy: Spring, radius: Spring, intensity: Spring, lead: Spring,
  fork: boolean, element: HTMLElement, clock: HTMLElement, display: string,
  lastTransform: string, lastOpacity: string, lastSize: string, lastFork: string
}

interface View {
  scene: SceneSnapshot, mode: Mode, theme: Theme, focus: string | null, chain: Set<string> | null
}

export class Viewport {
  private ctx: CanvasRenderingContext2D
  private sky = new Sky()
  private particles = new Particles()
  private width = 0
  private height = 0
  private ratio = 1
  private view!: View
  private plan!: Layout
  private poses = new Map<string, Motion>()
  private time = 0
  private lastTime = 0
  private lastClock = 0
  private epoch = Date.now() - performance.now()
  private animation = 0
  private reduced = matchMedia('(prefers-reduced-motion: reduce)')
  private observer = new ResizeObserver(() => this.resize())
  private panX = new Spring(0, 18)
  private panY = new Spring(0, 18)
  private zoom = new Spring(1, 16)
  private multiplier = 1
  private radar = new Spring(0, 13)
  private ribbon = new Spring(0, 17)
  private standby = new Spring(1)
  private angles: Record<Track, number> = { inner: 0, outer: 0 }
  private speed: Record<Track, Spring> = { inner: new Spring(0, 3), outer: new Spring(0, 3) }
  private tooltip?: { element: HTMLElement, clock: HTMLElement, width: number, height: number }
  private lastLayer = ''

  constructor(private canvas: HTMLCanvasElement, private layer: HTMLDivElement, view: View) {
    this.ctx = canvas.getContext('2d')!
    this.resize()
    this.update(view)
    this.observer.observe(canvas)
    document.addEventListener('visibilitychange', this.visible)
    this.visible()
  }

  private visible = () => {
    cancelAnimationFrame(this.animation)
    this.lastTime = 0
    if (!document.hidden) this.animation = requestAnimationFrame(this.draw)
  }

  dispose() {
    this.observer.disconnect()
    document.removeEventListener('visibilitychange', this.visible)
    cancelAnimationFrame(this.animation)
  }

  private resize() {
    this.width = Math.max(1, this.canvas.clientWidth)
    this.height = Math.max(1, this.canvas.clientHeight)
    this.ratio = window.devicePixelRatio || 1
    this.canvas.width = Math.round(this.width * this.ratio)
    this.canvas.height = Math.round(this.height * this.ratio)
    if (this.view) this.reflow()
  }

  private reflow() {
    const next = layout(this.view.scene, this.view.mode, this.width, this.height)
    // Preserve outgoing tracks until the view's opacity spring reaches zero.
    if (this.plan) {
      if (!next.outer) {
        next.outer = this.plan.outer
        next.inner = this.plan.inner
      }
      if (!next.row) {
        next.row = this.plan.row
        next.left = this.plan.left
        next.right = this.plan.right
      }
    }
    this.plan = next
    this.zoom.target = next.fit * this.multiplier
  }

  update(view: View) {
    const first = !this.view
    const reset = first || this.view.scene.activeConversationId !== view.scene.activeConversationId
    const changed = first || this.view.mode !== view.mode
    const oldScene = this.view?.scene
    this.view = view
    if (oldScene !== view.scene || changed) this.reflow()
    if (reset || changed) this.fit()
    if (first) {
      this.zoom.snap(this.plan.fit)
      this.radar.snap(Number(view.mode === 'orbit'))
      this.ribbon.snap(Number(view.mode === 'ribbon'))
      this.standby.snap(Number(view.scene.nodes.length === 1))
    }
    const fresh = this.particles.update(view.scene, this.time, reset)
    const existing = this.poses
    const byCall = new Map([...existing.values()].filter(p => p.node.callId).map(p => [p.node.callId, p]))
    const elements = this.layer.querySelectorAll<HTMLElement>('[data-node]')
    this.poses = new Map()
    view.scene.nodes.forEach((node, index) => {
      const element = elements[index]
      const prior = existing.get(node.id) ?? (node.callId && byCall.get(node.callId))
      const target = this.plan.targets.get(node.id)!
      const arrival = fresh.find(e => e.targetId === node.id && (e.kind === 'spawn' || e.kind === 'fork'))
      const source = arrival && existing.get(arrival.sourceId)
      const split = arrival?.kind === 'fork' && !!source && !this.reduced.matches
      const origin = split ? source : target
      const pose: Motion = prior || {
        node, x: origin.x, y: origin.y, size: target.size, light: 1, opacity: 1, angle: 0,
        sx: new Spring(origin.x), sy: new Spring(origin.y), radius: new Spring(target.size),
        intensity: new Spring(1, 17), lead: new Spring(0, 2.5),
        born: arrival && node.parentId ? this.time : -10, fork: split, element,
        clock: element.querySelector('time')!, display: '',
        lastTransform: '', lastOpacity: '', lastSize: '', lastFork: '',
      }
      if (pose.element !== element) {
        pose.lastTransform = pose.lastOpacity = pose.lastSize = pose.lastFork = ''
      }
      pose.element = element
      pose.clock = element.querySelector('time')!
      pose.node = node
      pose.display = ''
      this.poses.set(node.id, pose)
    })
    this.lastClock = 0
    const tooltip = this.layer.parentElement?.querySelector<HTMLElement>('.tooltip')
    this.tooltip = tooltip ? {
      element: tooltip, clock: tooltip.querySelector('time')!,
      width: tooltip.offsetWidth, height: tooltip.offsetHeight,
    } : undefined
  }

  pan(dx: number, dy: number) {
    this.panX.snap(this.panX.value + dx)
    this.panY.snap(this.panY.value + dy)
  }

  magnify(x: number, y: number, delta: number) {
    const scale = clamp(this.multiplier * Math.exp(-delta * .0015), .32, Math.max(4, 2 / this.plan.fit))
    const change = scale / this.multiplier
    this.multiplier = scale
    this.panX.target += (x - this.width / 2 - this.panX.target) * (1 - change)
    this.panY.target += (y - this.height / 2 - this.panY.target) * (1 - change)
    this.zoom.target = this.plan.fit * scale
  }

  fit() {
    this.multiplier = 1
    this.panX.target = this.panY.target = 0
    this.zoom.target = this.plan.fit
  }

  private move(p: Motion, dt: number, reduced: boolean, now: number, tick: boolean) {
    const { chain } = this.view
    const { node } = p
    const target = this.plan.targets.get(node.id)!
    let x = target.x, y = target.y
    if (target.track) {
      const direction = target.track === 'inner' ? 1 : -1
      const lead = p.lead.step(dt, node.status === 'running' ? .16 : 0)
      const angle = target.angle! + this.angles[target.track] + direction * lead
      x += Math.cos(angle) * this.plan[target.track]
      y += Math.sin(angle) * this.plan[target.track]
      if (this.time < .05 && p.born < 0) {
        p.sx.snap(x)
        p.sy.snap(y)
      }
    }
    const elapsed = this.time - p.born
    const spawn = reduced || p.fork ? 1 : clamp((elapsed - .36) / .12, 0, 1)
    const split = p.fork && !reduced ? Math.sin(clamp(elapsed / .52, 0, 1) * Math.PI) : 0
    const arc = this.view.mode === 'ribbon' ? 0 : this.view.mode === 'orbit' ? 25 : 43
    const step = reduced ? dt * 3 : dt
    p.x = p.sx.step(step, x)
    p.y = p.sy.step(step, y) - split * arc
    p.angle = Math.atan2(p.y - this.plan.center.y, p.x - this.plan.center.x)
    p.light = p.intensity.step(step, chain && !chain.has(node.id) ? .32 : 1)
    p.opacity = spawn
    const pop = reduced ? 1 : arrivalScale(elapsed - (p.fork ? 0 : .38))
    const breath = !reduced && node.provider === 'root' && this.view.scene.nodes.length === 1
      ? 1 + .028 * Math.sin(this.time * Math.PI / 2.4) : 1
    p.size = p.radius.step(step, target.size) * pop * breath
    const transform = 'translate3d(' + p.x.toFixed(2) + 'px,' + p.y.toFixed(2) + 'px,0)'
    if (transform !== p.lastTransform) p.element.style.transform = p.lastTransform = transform
    const op = spawn.toFixed(3)
    if (op !== p.lastOpacity) p.element.style.opacity = p.lastOpacity = op
    const sz = p.size.toFixed(4)
    if (sz !== p.lastSize) p.element.style.setProperty('--size', p.lastSize = sz)
    if (tick) {
      const text = nodeDuration(node, now)
      if (text !== p.display) p.clock.textContent = p.display = text
      if (this.tooltip && this.view.focus === node.id) this.tooltip.clock.textContent = text
    }
    if (p.fork) {
      const fl = clamp((elapsed - .43) * 7, 0, 1).toFixed(3)
      if (fl !== p.lastFork) p.element.style.setProperty('--fork-label', p.lastFork = fl)
    }
  }

  private draw = (stamp: number) => {
    if (document.hidden) return
    if (this.ratio !== window.devicePixelRatio) this.resize()
    const dt = this.lastTime ? clamp((stamp - this.lastTime) / 1000, 0, .05) : 1 / 60
    this.time += dt
    this.lastTime = stamp
    const { scene, mode, theme, focus } = this.view
    const reduced = this.reduced.matches
    const now = this.epoch + stamp
    const tick = !this.lastClock || now - this.lastClock >= 95
    if (tick) this.lastClock = now
    const step = reduced ? dt * 3 : dt
    const solo = scene.nodes.length === 1
    for (const track of ['inner', 'outer'] as const) {
      const active = scene.nodes.some(n => n.status === 'running' && this.plan.targets.get(n.id)?.track === track)
      const speed = this.speed[track].step(dt, active ? .098 : .027)
      if (mode === 'orbit') this.angles[track] += speed * dt * (track === 'inner' ? 1 : -.73) * (reduced ? .1 : 1)
    }
    for (const pose of this.poses.values()) this.move(pose, dt, reduced, now, tick)
    if (tick && mode === 'orbit' && !solo) placeLabels(this.poses, this.plan)
    const frame: Frame = {
      poses: this.poses, highlighted: this.view.chain, layout: this.plan, scene, reduced, time: this.time, light: theme === 'light', now,
      radar: this.radar.step(step, Number(mode === 'orbit' && !solo)),
      ribbon: this.ribbon.step(step, Number(mode === 'ribbon' && !solo)),
      standby: this.standby.step(step, Number(solo)),
    }

    const zoom = this.zoom.step(step)
    const x = this.panX.step(step) + this.width / 2 * (1 - zoom)
    const y = this.panY.step(step) + this.height / 2 * (1 - zoom)
    const layerTransform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0) scale(' + zoom.toFixed(5) + ')'
    if (layerTransform !== this.lastLayer) this.layer.style.transform = this.lastLayer = layerTransform
    const { ctx, ratio } = this
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, this.width, this.height)
    this.sky.draw(ctx, this.width, this.height, ratio, this.time, frame.light, reduced)
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(zoom, zoom)
    ctx.lineCap = 'round'
    this.particles.draw(ctx, frame)
    ctx.restore()
    const point = focus && this.poses.get(focus)
    if (this.tooltip && point) {
      const tip = this.tooltip
      const tx = clamp(point.x * zoom + x - tip.width / 2, 7, this.width - tip.width - 7)
      const above = point.y * zoom + y - 54 * zoom - tip.height
      const ty = clamp(above < 48 ? point.y * zoom + y + 78 * zoom : above, 48, this.height - tip.height - 8)
      tip.element.style.transform = 'translate3d(' + tx + 'px,' + ty + 'px,0)'
    }
    this.animation = requestAnimationFrame(this.draw)
  }
}
