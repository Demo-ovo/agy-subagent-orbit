import type { CSSProperties } from 'react'
import type { VisualNode } from '../types'
import { nodeDuration } from '../engine/geometry'
import { providerName } from './OrbitNode'

export function MicroTooltip({ node }: { node: VisualNode }) {
  const css = { '--tip-accent': node.accentColor, '--tip-primary': node.color } as CSSProperties
  return <div className="tooltip" role="tooltip" style={css}>
    <div><strong>{node.label}</strong> · {providerName(node)}</div>
    <div>
      {node.model && <>{node.model} · </>}
      <time data-clock="">{nodeDuration(node, Date.now())}</time>
      {node.turns != null && <> · {node.turns} {node.turns === 1 ? 'turn' : 'turns'}</>}
      {node.costUsd != null && <> · {'$' + node.costUsd.toFixed(3)}</>}
    </div>
  </div>
}
