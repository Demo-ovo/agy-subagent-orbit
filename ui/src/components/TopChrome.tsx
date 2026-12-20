import type { HealthLEDs, Mode, SceneSnapshot } from '../types'
import { GeminiColorMark, OFFICIAL_PATHS } from './ProviderGlyph'

const modes = [
  ['constellation', 'Constellation', '星轨拓扑'],
  ['orbit', 'Orbital Radar', '星环轨道'],
  ['ribbon', 'Pulse Ribbon', '脉冲丝带'],
] as const

type Icon = Mode | 'demo' | 'fit' | 'chevron'
function Mark({ name }: { name: Icon }) {
  const art = {
    constellation: <>
      <path d="M10.4 6.5 5.6 15m8-8.5 4.8 8.5M7 17h10" />
      <circle cx="12" cy="5" r="2.35" /><circle cx="5" cy="17" r="2.1" /><circle cx="19" cy="17" r="2.1" />
    </>,
    orbit: <>
      <circle cx="12" cy="12" r="8.6" />
      <ellipse cx="12" cy="12" rx="11.4" ry="4" transform="rotate(-34 12 12)" />
      <circle cx="12" cy="12" r="1.55" fill="currentColor" />
    </>,
    ribbon: <path d="M3 6h9m3 0h2M6 12h13M3 18h2m3 0h7" strokeWidth="2" />,
    demo: <>
      <path d="M10.5 2.5C11.5 9 13 11 19 12c-6 1-7.5 3-8.5 9.5C9.5 15 8 13 2 12c6-1 7.5-3 8.5-9.5Z" fill="currentColor" strokeWidth=".65" />
      <path d="M19 2v5m-2.5-2.5h5" />
    </>,
    fit: <>
      <path d="M4.3 10a8 8 0 1 1 .8 6M4 4.7v5.7h5.6" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </>,
    chevron: <path d="m6 9 6 6 6-6" strokeWidth="2" />,
  }
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{art[name]}</svg>
}

const brandBadges = [
  ['agy', 'AGY', OFFICIAL_PATHS.gemini, false],
  ['claude', 'Claude', OFFICIAL_PATHS.claude, false],
  ['dsh', 'DeepSeek DSH', OFFICIAL_PATHS.deepseek, true],
] as const

function Indicators({ health }: { health: HealthLEDs }) {
  return <div className="health" aria-label="Provider availability">
    {brandBadges.map(([key, label, path, evenOdd]) =>
      <span key={key} data-health={health[key]} data-brand={key} title={label + ' · ' + health[key]}>
        <i />
        {key === 'agy' ? <GeminiColorMark className="brand-mini" /> : <svg className="brand-mini" viewBox="0 0 24 24" aria-hidden="true">
          <path d={path} fill="currentColor" fillRule={evenOdd ? 'evenodd' : undefined} />
        </svg>}
      </span>)}
  </div>
}

type Props = {
  live: SceneSnapshot, demo: boolean, visibleCount: number, mode: Mode,
  switchMode: (value: Mode) => void, select: (id: string) => void,
  toggle: () => void, fit: () => void,
}

export function TopChrome({ live, demo, visibleCount, mode, switchMode, select, toggle, fit }: Props) {
  const state = demo ? 'Demo' : visibleCount <= 1 ? 'Standby' : 'Live'
  const active = live.sessions.find(s => s.conversationId === live.activeConversationId)
  return <header className="chrome">
    <div className="signal" data-state={state}>
      <i className="pulse" /><span>{state}</span>
      {live.sessions.length > 1 && <label className="session" title={active?.title}>
        <span>{active?.title}</span><Mark name="chevron" />
        <select aria-label="Session" value={live.activeConversationId || ''} onChange={e => select(e.target.value)}>
          {live.sessions.map(s => <option key={s.conversationId} value={s.conversationId}>
            {s.title} · {s.conversationId.slice(0, 6)}
          </option>)}
        </select>
      </label>}
    </div>
    <nav aria-label="Visualization">
      {modes.map(([id, label, translated]) => <button key={id} title={translated + ' · ' + label}
        aria-label={label} aria-pressed={mode === id} onClick={() => switchMode(id)}><Mark name={id} /></button>)}
    </nav>
    <div className="actions">
      <Indicators health={live.health} />
      <button className="demo" title="✦ Demo Symphony" aria-label="Demo Symphony" aria-pressed={demo}
        onClick={toggle}><Mark name="demo" /></button>
      <button title="适应视图 · Fit View" aria-label="Fit View" onClick={fit}><Mark name="fit" /></button>
    </div>
  </header>
}
