import type { Frame } from './geometry'
import { hash } from './geometry'
import { bloom, diamond, type Context } from './optics'
import { clamp } from './springs'
import { tau } from './layouts'

export function ribbons(ctx: Context, f: Frame) {
  const { scene, poses, ribbon, light, reduced, time, now } = f
  const { left, right, row } = f.layout
  if (ribbon < .005 || row <= 0 || scene.nodes.length < 2) return
  const start = scene.nodes[0].startedAt
  const finish = scene.nodes.reduce((end, node) =>
    Math.max(end, node.status === 'running' ? now : (node.endedAt || node.startedAt)), start + 1000)
  const scale = (right - left) / (finish - start)
  const from = (ms: number) => left + clamp((ms - start) * scale, 0, right - left)
  const ink = light ? '#233D60' : '#9FD4FF'
  const cyan = light ? '#0284C7' : '#67E8F9'
  const rows = scene.nodes.slice(1).sort((a, b) => poses.get(a.id)!.y - poses.get(b.id)!.y)
  const top = poses.get(rows[0].id)!.y - row * .5
  const bottom = poses.get(rows[rows.length - 1].id)!.y + row * .5
  const anyLive = rows.some(n => n.status === 'running')

  ctx.save()
  // Calibrated holographic time grid & top/bottom telemetry rulers
  ctx.fillStyle = ink
  ctx.globalAlpha = ribbon * .22
  ctx.fillRect(left, top - 3, right - left, .8)
  ctx.fillRect(left, bottom + 3, right - left, .8)

  for (let i = 0; i <= 40; i++) {
    const x = left + (right - left) * i / 40
    const major = i % 5 === 0
    ctx.globalAlpha = ribbon * (major ? .42 : .16)
    const height = major ? 6.5 : 3
    ctx.fillRect(x, top - 3, 1, height)
    ctx.fillRect(x, bottom + 3 - height, 1, height)
    if (major) {
      ctx.globalAlpha = ribbon * (i === 40 ? .22 : .075)
      ctx.fillRect(x, top + 7, .8, bottom - top - 14)
    }
  }

  // Holographic laser playhead cursor along the right edge (permanently glowing)
  ctx.fillStyle = cyan
  ctx.globalAlpha = ribbon * (anyLive ? .48 : .26)
  ctx.fillRect(right - .5, top - 6, 1.2, bottom - top + 12)
  diamond(ctx, right, top - 6, 3, cyan, ribbon * (anyLive ? .92 : .55))
  diamond(ctx, right, bottom + 6, 3, cyan, ribbon * (anyLive ? .92 : .55))

  for (const node of rows) {
    const pos = poses.get(node.id)!
    const { y } = pos
    const live = node.status === 'running'
    const energized = node.status !== 'killed' && node.status !== 'error'
    const exit = pos.exit
    const exitFold = exit && (exit.kind === 'absorb' || exit.kind === 'retract') && !reduced
      ? Math.max(0, 1 - (exit.progress / .86) ** 1.6) : 1
    const exitFade = exit ? clamp(1 - exit.progress / .92, 0, 1) : 1
    const alpha = ribbon * pos.light * (exit ? exitFade : pos.opacity)
    if (alpha <= .005) continue
    const hue = node.color
    const accent = light ? hue : node.accentColor
    const a = from(node.startedAt)
    const fullB = Math.max(a + 2, from(live ? now : node.endedAt ?? node.startedAt))
    const b = Math.max(a + 1, a + (fullB - a) * exitFold)
    const phase = hash(node.id) * tau

    // Baseline telemetry rail
    ctx.globalAlpha = alpha * .14
    ctx.fillStyle = ink
    ctx.fillRect(left, y - .5, right - left, 1)

    // Luminous oscilloscope energy envelope
    ctx.globalAlpha = alpha * (live ? 1 : .68)
    const gradient = ctx.createLinearGradient(a, y, b, y)
    gradient.addColorStop(0, hue + '80')
    gradient.addColorStop(.65, hue)
    gradient.addColorStop(1, accent)
    const vertical = ctx.createLinearGradient(a, y - 18, a, y + 18)
    vertical.addColorStop(0, hue + '00')
    vertical.addColorStop(.5, hue + (live ? '5C' : '2A'))
    vertical.addColorStop(1, hue + '00')
    ctx.fillStyle = vertical
    ctx.fillRect(a, y - 18, b - a, 36)
    ctx.fillStyle = gradient
    ctx.fillRect(a, y - 1.25, b - a, 2.5)
    ctx.strokeStyle = gradient

    if (energized) {
      const speed = reduced ? .35 : (live ? 3.0 : 1.75)
      const steps = Math.min(84, Math.max(12, Math.ceil((b - a) / 6)))
      const waves = reduced ? 1 : (live ? 3 : 2)
      const ampScale = live ? 1 : .62
      for (let i = 0; i < waves; i++) {
        ctx.beginPath()
        ctx.lineWidth = i === 0 ? (live ? 1.35 : 1.05) : .72
        ctx.globalAlpha = alpha * (i === 0 ? (live ? .9 : .68) : (live ? .52 : .34))
        for (let j = 0; j <= steps; j++) {
          const t = j / steps
          const x = a + (b - a) * t
          const envelope = Math.sin(Math.PI * t) * (4.2 + i * 2.1) * ampScale
          const wave = Math.sin((x - a) / (14 + i * 3.5) - time * speed + phase + i * 1.45)
          ctx.lineTo(x, y + envelope * wave)
        }
        ctx.stroke()
      }
      if (!reduced) {
        // Streaming holographic telemetry quanta
        const quanta = live ? 9 : 5
        for (let k = 0; k < quanta; k++) {
          const p = (k * .413 + time * (live ? .84 : .46) + phase) % 1
          ctx.globalAlpha = alpha * (1 - p) * (live ? .95 : .62)
          ctx.fillStyle = k % 2 ? accent : (light ? hue : '#F0FDFF')
          ctx.fillRect(b - Math.min(72, b - a) * p, y + (live ? 11 : 7) * Math.sin(k * 2.3 + time * 1.8) * p, 2.4, 1.3)
        }
      }
    }

    ctx.globalAlpha = alpha
    diamond(ctx, a, y, 2.9, hue, .92)
    for (const event of scene.recentEvents) {
      if (node.id !== event.targetId || (event.kind !== 'message' && event.kind !== 'resume')) continue
      const x = from(event.ts)
      bloom(ctx, x, y, 13, hue, .8)
      diamond(ctx, x, y, 5, accent, 1)
      diamond(ctx, x, y, 2.6, light ? '#FFFFFF' : '#EEF9FF', .98)
    }
    bloom(ctx, b, y, live ? 25 : 12, accent, live ? .76 : .34)
    bloom(ctx, b, y, live ? 11 : 5, accent, 1)
    diamond(ctx, b, y, live ? 4.8 : 3, light ? hue : '#F4FCFF', .98)
  }
  ctx.restore()
}
