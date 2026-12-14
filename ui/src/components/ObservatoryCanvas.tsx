import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Mode, SceneSnapshot, Theme } from '../types'
import { Viewport } from '../engine/viewport'
import { lineage } from '../engine/layouts'
import { MicroTooltip } from './MicroTooltip'
import { OrbitNode } from './OrbitNode'

type Props = {
  scene: SceneSnapshot, theme: Theme, mode: Mode, fit: number, fading: boolean, demo: boolean
}

export function ObservatoryCanvas({ scene, theme, mode, fit, fading, demo }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const viewport = useRef<Viewport>()
  const drag = useRef<{ x: number, y: number, pointer: number }>()
  const [focused, setFocus] = useState<string | null>(null)
  const node = scene.nodes.find(n => n.id === focused)
  const focus = node?.id || null
  const chain = useMemo(() => lineage(scene, focus), [scene, focus])
  const solo = scene.nodes.length === 1

  useLayoutEffect(() => {
    const view = { scene, theme, mode, focus, chain }
    if (!viewport.current) viewport.current = new Viewport(canvas.current!, layer.current!, view)
    else viewport.current.update(view)
  }, [scene, theme, mode, focus, chain])
  useLayoutEffect(() => { viewport.current?.fit() }, [fit])
  useLayoutEffect(() => {
    const element = canvas.current!
    function wheel(event: WheelEvent) {
      event.preventDefault()
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? element.clientHeight : 1
      viewport.current?.magnify(event.clientX, event.clientY, event.deltaY * unit)
    }
    const parent = element.parentElement!
    parent.addEventListener('wheel', wheel, { passive: false })
    return () => {
      parent.removeEventListener('wheel', wheel)
      viewport.current?.dispose()
      viewport.current = undefined
    }
  }, [])

  return <main className={'observatory' + (solo ? ' solo' : '') + (fading ? ' fading' : '')}
    data-mode={mode} aria-label="Subagent Orbit">
    <canvas ref={canvas} aria-hidden="true" onPointerDown={e => {
      if (e.button !== 0) return
      setFocus(null)
      drag.current = { x: e.clientX, y: e.clientY, pointer: e.pointerId }
      e.currentTarget.setPointerCapture(e.pointerId)
    }} onPointerMove={e => {
      const from = drag.current
      if (!from || from.pointer !== e.pointerId) return
      viewport.current?.pan(e.clientX - from.x, e.clientY - from.y)
      from.x = e.clientX
      from.y = e.clientY
    }} onLostPointerCapture={() => { drag.current = undefined }}
    onDoubleClick={() => viewport.current?.fit()} />
    <div ref={layer} className="world">
      {scene.nodes.map(n => <OrbitNode key={n.id} node={n} focus={setFocus} dimmed={!!chain && !chain.has(n.id)}/>)}
    </div>
    {node && <MicroTooltip node={node}/>}
    {solo && !demo && <div className="whisper">STANDBY · LISTENING</div>}
  </main>
}
