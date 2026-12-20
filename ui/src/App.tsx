import { useEffect, useRef, useState } from 'react'
import { createBridge } from './bridge/mcpApp'
import { ObservatoryCanvas } from './components/ObservatoryCanvas'
import { TopChrome } from './components/TopChrome'
import { cues, cycleMs, standby, symphony } from './engine/demoSymphony'
import type { Mode, SceneSnapshot, Theme } from './types'

function useScore() {
  const [scene, setScene] = useState<SceneSnapshot>()
  const [fading, setFading] = useState(false)
  const start = useRef(0)
  const timer = useRef<number>()
  function play() {
    window.clearTimeout(timer.current)
    setFading(false)
    start.current = Date.now()
    function advance() {
      const elapsed = Math.max(0, Date.now() - start.current)
      const phase = elapsed % cycleMs
      setScene(symphony(start.current + elapsed - phase, phase))
      const next = cues.find(at => at > phase) ?? cycleMs
      timer.current = window.setTimeout(advance, next - phase)
    }
    advance()
  }
  function stop() {
    if (!start.current) return
    start.current = 0
    window.clearTimeout(timer.current)
    setFading(true)
    timer.current = window.setTimeout(() => {
      setScene(undefined)
      setFading(false)
    }, 210)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return { scene, fading, start, play, stop }
}

export function App() {
  const [live, setLive] = useState(standby)
  const [theme, setTheme] = useState<Theme>('dark')
  const [mode, setMode] = useState<Mode>('constellation')
  const [fit, setFit] = useState(0)
  const [visibleCount, setVisibleCount] = useState(1)
  const bridge = useRef<ReturnType<typeof createBridge>>()
  const demo = useScore()

  useEffect(() => {
    let previous: SceneSnapshot | undefined
    const host = createBridge({
      theme: setTheme,
      input(requestedMode, preview) {
        if (requestedMode) setMode(requestedMode)
        if (preview === true) demo.play()
        if (preview === false) demo.stop()
      },
      scene(next) {
        if (demo.start.current) {
          const same = previous?.activeConversationId === next.activeConversationId
          const known = new Set(same && previous ? previous.recentEvents.map(e => e.eventId) : [])
          const incoming = next.recentEvents.some(event =>
            !known.has(event.eventId) && (same || event.ts >= demo.start.current - 100))
          if (incoming) demo.stop()
        }
        previous = next
        setLive(next)
      },
    })
    bridge.current = host
    void host.start()
    return () => host.dispose()
  }, [])

  return <>
    <ObservatoryCanvas scene={demo.scene || live} theme={theme} mode={mode} fit={fit}
      fading={demo.fading} demo={!!demo.scene} onVisibleCount={setVisibleCount}/>
    <TopChrome live={live} demo={!!demo.scene} visibleCount={visibleCount} mode={mode} switchMode={setMode}
      select={id => { demo.stop(); bridge.current?.select(id) }}
      toggle={() => demo.scene ? demo.stop() : demo.play()}
      fit={() => setFit(x => x + 1)}/>
  </>
}
