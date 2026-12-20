import type { CSSProperties } from 'react'
import type { VisualNode } from '../types'
import { nodeDuration } from '../engine/geometry'
import type { ExitKind } from '../engine/lifecycle'
import { ProviderGlyph } from './ProviderGlyph'

export function providerName(node: VisualNode) {
  switch (node.provider) {
    case 'root': return 'AGY'
    case 'agy-swarm': return 'Swarm'
    case 'claude': return 'Claude'
    case 'dsh': return 'DSH'
    case 'external-mcp': return 'MCP'
    default: return 'AGY'
  }
}

type Props = {
  node: VisualNode
  dimmed: boolean
  exitKind?: ExitKind
  focus: (id: string | null) => void
}

export function OrbitNode({ node, dimmed, exitKind, focus }: Props) {
  const { id, provider, agentType, label, status, glyph, color, accentColor } = node
  const css = { '--primary': color, '--accent': accentColor } as CSSProperties
  const name = Array.from(label)
  return <div data-node={id} data-provider={provider} data-status={status}
    data-exit={exitKind}
    className={'anchor' + (dimmed ? ' dim' : '')} style={css}
    onPointerEnter={() => !exitKind && focus(id)} onPointerLeave={() => focus(null)}>
    <button className="jewel" aria-label={label + ' · ' + status}
      onFocus={() => focus(id)} onBlur={() => focus(null)} onClick={() => focus(id)}>
      <span className="glass"><ProviderGlyph glyph={glyph} provider={provider} agentType={agentType} /></span>
      <svg className="halo" viewBox="0 0 76 76" fill="none" aria-hidden="true">
        <circle className="rail" cx="38" cy="38" r="29.4" strokeWidth=".9" />
        <circle className="rail-outer" cx="38" cy="38" r="34.2" strokeWidth=".65" strokeDasharray="2 5.5" />
        <path className="rail-ticks" d="M38 2.2v3.6M38 70.2v3.6M2.2 38h3.6M70.2 38h3.6" strokeWidth="1" />
        <g className="lock-brackets" strokeWidth="1.25" strokeLinecap="round">
          <path d="M12.5 21 A28.5 28.5 0 0 1 21 12.5" />
          <path d="M55 12.5 A28.5 28.5 0 0 1 63.5 21" />
          <path d="M63.5 55 A28.5 28.5 0 0 1 55 63.5" />
          <path d="M21 63.5 A28.5 28.5 0 0 1 12.5 55" />
        </g>
        {status !== 'error' && status !== 'killed' && <>
          <g className="rotor" strokeLinecap="round">
            <circle cx="38" cy="38" r="29.4" strokeWidth="1.25" strokeDasharray="46 138.7" opacity=".48" />
            <circle cx="38" cy="38" r="29.4" strokeWidth="1.85" strokeDasharray="18 166.7" />
            <circle cx="38" cy="38" r="29.4" strokeWidth=".95" strokeDasharray="14 170.7" strokeDashoffset="95" opacity=".72" />
            <circle r="2.2" cx="67.4" cy="38" fill="currentColor" stroke="none" />
          </g>
          <g className="rotor-ccw" strokeLinecap="round">
            <circle cx="38" cy="38" r="34.2" strokeWidth="1.05" strokeDasharray="12 41.7 4 41.7" opacity=".68" />
            <circle r="1.45" cx="38" cy="3.8" fill="currentColor" stroke="none" opacity=".88" />
            <circle r="1.45" cx="38" cy="72.2" fill="currentColor" stroke="none" opacity=".88" />
          </g>
        </>}
      </svg>
      {status === 'completed' && <span className="seal">
        <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <path d="m2.5 6 2.4 2.5 4.7-5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
        </svg>
      </span>}
      {status === 'idle' && <span className="beacon" />}
      {node.messageCount > 0 && <span className="multiplier">×{node.messageCount + 1}</span>}
      <span className="caption">
        <span className="role">{name.length <= 16 ? label : name.slice(0, 15).join('') + '…'}</span>
        <span className="micro"><span>{providerName(node)}</span> · <time data-clock="">{nodeDuration(node, Date.now())}</time></span>
      </span>
    </button>
  </div>
}
