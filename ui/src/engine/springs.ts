export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))
export const mix = (from: number, to: number, t: number) => from + (to - from) * t
export const cubicOut = (t: number) => 1 - (1 - t) ** 3

// Exact solution of a critically damped spring. Unlike Euler stepping this
// stays stable across dropped frames and preserves velocity on retargeting.
export class Spring {
  velocity = 0
  target: number
  constructor(public value: number, public frequency = 12) {
    this.target = value
  }
  snap(value: number) {
    this.value = this.target = value
    this.velocity = 0
  }
  step(dt: number, target = this.target) {
    this.target = target
    const offset = this.value - target
    const slope = this.velocity + this.frequency * offset
    const decay = Math.exp(-this.frequency * dt)
    this.velocity = (this.velocity - slope * this.frequency * dt) * decay
    this.value = target + (offset + slope * dt) * decay
    if (Math.abs(this.value - target) < .001 && Math.abs(this.velocity) < .01) this.snap(target)
    return this.value
  }
}

export function arrivalScale(seconds: number) {
  const t = Math.max(0, seconds)
  return 1 - .45 * Math.exp(-10 * t) * (Math.cos(14 * t) + (10 / 14) * Math.sin(14 * t))
}
