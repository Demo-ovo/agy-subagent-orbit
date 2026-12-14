import { bloom, type Context } from './optics'
import { tau } from './layouts'

interface Star {
  x: number
  y: number
  phase: number
  size: number
  speed: number
  tint: number
  beacon: boolean
}

// Deterministic deep-space cartography. Static telemetry grid, polar guides,
// nebula haze, micro-scanlines and HUD corner brackets are pre-baked onto an
// offscreen canvas only on resize or theme change (1 GPU blit per frame).
export class Sky {
  private grid = document.createElement('canvas')
  private key = ''
  private stars: Star[] = []

  constructor() {
    let seed = 7341
    function random() {
      seed = Math.imul(seed, 16807) >>> 0
      return seed / 4294967296
    }
    for (let i = 0; i < 360; i++) {
      this.stars.push({
        x: random(),
        y: random(),
        phase: random() * tau,
        size: .5 + random() ** 3.6 * 1.15,
        speed: .34 + random() * .76,
        tint: i % 11 === 0 ? 1 : i % 17 === 0 ? 2 : 0,
        beacon: i % 19 === 0,
      })
    }
  }

  private bake(width: number, height: number, dpr: number, light: boolean) {
    this.grid.width = Math.ceil(width * dpr)
    this.grid.height = Math.ceil(height * dpr)
    const g = this.grid.getContext('2d')!
    g.scale(dpr, dpr)

    // 1. Subtle deep-field cosmic nebula glow (baked once)
    const cx = width / 2, cy = height / 2
    const span = Math.max(width, height)
    const nebulaA = g.createRadialGradient(width * .2, height * .24, 0, width * .2, height * .24, span * .65)
    nebulaA.addColorStop(0, light ? 'rgba(56, 139, 253, .055)' : 'rgba(56, 189, 248, .085)')
    nebulaA.addColorStop(.55, light ? 'rgba(99, 102, 241, .02)' : 'rgba(77, 107, 254, .035)')
    nebulaA.addColorStop(1, 'rgba(0, 0, 0, 0)')
    g.fillStyle = nebulaA
    g.fillRect(0, 0, width, height)

    const nebulaB = g.createRadialGradient(width * .82, height * .78, 0, width * .82, height * .78, span * .58)
    nebulaB.addColorStop(0, light ? 'rgba(217, 119, 87, .04)' : 'rgba(139, 92, 246, .075)')
    nebulaB.addColorStop(.55, light ? 'rgba(20, 184, 166, .018)' : 'rgba(20, 184, 166, .028)')
    nebulaB.addColorStop(1, 'rgba(0, 0, 0, 0)')
    g.fillStyle = nebulaB
    g.fillRect(0, 0, width, height)

    // 2. Major 96px architectural telemetry coordinate lines + crosshair ticks
    const step = 96
    const ox = (cx % step + step) % step
    const oy = (cy % step + step) % step
    g.strokeStyle = light ? 'rgba(30, 58, 95, .042)' : 'rgba(125, 211, 252, .038)'
    g.lineWidth = .75
    g.beginPath()
    for (let x = ox; x < width; x += step) {
      g.moveTo(x, 0)
      g.lineTo(x, height)
    }
    for (let y = oy; y < height; y += step) {
      g.moveTo(0, y)
      g.lineTo(width, y)
    }
    g.stroke()

    g.strokeStyle = light ? 'rgba(30, 58, 95, .14)' : 'rgba(125, 211, 252, .14)'
    g.lineWidth = .9
    g.beginPath()
    for (let x = ox; x < width; x += step) {
      for (let y = oy; y < height; y += step) {
        g.moveTo(x - 3.2, y); g.lineTo(x + 3.2, y)
        g.moveTo(x, y - 3.2); g.lineTo(x, y + 3.2)
      }
    }
    g.stroke()

    // 3. Fine 24px micro-dot matrix
    g.fillStyle = light ? 'rgba(15, 23, 42, .075)' : 'rgba(186, 230, 253, .055)'
    g.beginPath()
    for (let x = width / 2 % 24; x < width; x += 24) {
      for (let y = height / 2 % 24; y < height; y += 24) {
        g.moveTo(x + .8, y)
        g.arc(x, y, .8, 0, tau)
      }
    }
    g.fill()

    // 4. Ambient deep-field astrolabe range arcs
    const minSide = Math.min(width, height)
    g.strokeStyle = light ? 'rgba(37, 68, 112, .05)' : 'rgba(147, 197, 253, .052)'
    g.lineWidth = .75
    for (const k of [.32, .54, .78]) {
      const r = minSide * k
      g.beginPath()
      g.arc(cx, cy, r, 0, tau)
      g.stroke()
    }

    // 5. Subtle holographic horizontal micro-scanlines (dark mode only, baked once)
    if (!light) {
      g.fillStyle = 'rgba(186, 230, 253, .016)'
      for (let y = 0; y < height; y += 4) g.fillRect(0, y, width, 1)
    }

    // 6. Tactical HUD corner viewfinder brackets (below top chrome)
    const padX = 12, topY = 50, botY = height - 12, arm = 14
    g.strokeStyle = light ? 'rgba(37, 68, 112, .22)' : 'rgba(125, 211, 252, .24)'
    g.lineWidth = 1.15
    g.beginPath()
    // Top-left
    g.moveTo(padX, topY + arm); g.lineTo(padX, topY); g.lineTo(padX + arm, topY)
    // Top-right
    g.moveTo(width - padX - arm, topY); g.lineTo(width - padX, topY); g.lineTo(width - padX, topY + arm)
    // Bottom-left
    g.moveTo(padX, botY - arm); g.lineTo(padX, botY); g.lineTo(padX + arm, botY)
    // Bottom-right
    g.moveTo(width - padX - arm, botY); g.lineTo(width - padX, botY); g.lineTo(width - padX, botY - arm)
    g.stroke()

    // Tiny perimeter calibration ticks on left/right edges
    g.strokeStyle = light ? 'rgba(37, 68, 112, .12)' : 'rgba(125, 211, 252, .14)'
    g.lineWidth = .8
    g.beginPath()
    for (let i = -2; i <= 2; i++) {
      const y = cy + i * 26
      if (y <= topY + 20 || y >= botY - 20) continue
      const len = i === 0 ? 7 : 3.5
      g.moveTo(padX, y); g.lineTo(padX + len, y)
      g.moveTo(width - padX - len, y); g.lineTo(width - padX, y)
    }
    g.stroke()
  }

  draw(ctx: Context, width: number, height: number, dpr: number, time: number, light: boolean, reduced: boolean) {
    const key = [width, height, dpr, light].join('/')
    if (key !== this.key) {
      this.key = key
      this.bake(width, height, dpr, light)
    }
    ctx.drawImage(this.grid, 0, 0, width, height)

    // Slow ambient holographic sweep line (1 lightweight fillRect)
    if (!reduced) {
      const sweepY = ((time * 26) % (height + 80)) - 40
      ctx.globalAlpha = light ? .04 : .055
      ctx.fillStyle = light ? '#2563EB' : '#7DD3FC'
      ctx.fillRect(0, sweepY, width, 1.1)
      ctx.globalAlpha = light ? .012 : .018
      ctx.fillRect(0, sweepY - 14, width, 14)
    }

    // Parallax deep-field stars with subtle spectral tints
    const quantity = Math.min(this.stars.length, Math.max(72, Math.floor(width * height / (reduced ? 3400 : 1850))))
    const palette = light
      ? ['#334D72', '#0284C7', '#B45309']
      : ['#C6E4FF', '#7DD3FC', '#FDBA74']
    const t = time * (reduced ? .12 : 1)
    for (let i = 0; i < quantity; i++) {
      const s = this.stars[i]
      const p = t * s.speed + s.phase
      const x = s.x * width + 6 * Math.cos(p * .18)
      const y = (height + s.y * height - t * s.speed * 1.48 % height) % height
      const opacity = (.38 + .26 * Math.sin(p)) * (light ? .45 : .82)
      const color = palette[s.tint]
      ctx.fillStyle = color
      ctx.globalAlpha = opacity * s.size
      if (s.beacon) {
        bloom(ctx, x, y, 7.5, color, .48)
        ctx.fillRect(x - .45, y - 3.2, .9, 6.4)
        ctx.fillRect(x - 3.2, y - .45, 6.4, .9)
      } else {
        ctx.fillRect(x, y, s.size, s.size)
      }
    }
    ctx.globalAlpha = 1
  }
}
