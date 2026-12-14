export type Mode = 'constellation' | 'orbit' | 'ribbon'
export type Point = { x: number, y: number }
export type Theme = 'dark' | 'light'

export type ProviderKind =
  | 'root'
  | 'agy-self'
  | 'agy-research'
  | 'agy-browser'
  | 'agy-image'
  | 'agy-custom'
  | 'agy-workflow'
  | 'agy-swarm'
  | 'claude'
  | 'dsh'
  | 'external-mcp'

export type VisualStatus =
  | 'standby'
  | 'running'
  | 'idle'
  | 'completed'
  | 'error'
  | 'killed'

export interface VisualNode {
  id: string
  callId?: string
  parentId: string | null
  depth: number
  provider: ProviderKind
  agentType: string
  label: string
  status: VisualStatus
  color: string
  accentColor: string
  glyph: string
  model?: string
  permissionMode?: 'read-only' | 'workspace-write' | 'danger-full-access'
  workspaceMode?: 'inherit' | 'share' | 'branch'
  startedAt: number
  endedAt?: number
  durationMs?: number
  turns?: number
  costUsd?: number
  messageCount: number
  resumable?: boolean
  externalSessionId?: string
  stopReason?: string
  finishReason?: string
  effort?: string
  forked?: boolean
  resumed?: boolean
  ephemeral?: boolean
}

export interface VisualEdge {
  id: string
  source: string
  target: string
  kind: 'spawn' | 'message' | 'resume' | 'fork'
  active: boolean
  pulseCount: number
  lastActivityAt: number
}

export interface KineticEvent {
  eventId: string
  kind: 'spawn' | 'message' | 'resume' | 'fork' | 'complete' | 'error' | 'kill'
  sourceId: string
  targetId: string
  color: string
  ts: number
}

export interface SessionSummary {
  conversationId: string
  title: string
  activeCount: number
  totalNodes: number
  updatedAt: number
}

export interface HealthLEDs {
  agy: 'ok' | 'degraded'
  claude: 'ok' | 'unavailable' | 'unknown'
  dsh: 'ok' | 'unavailable' | 'unknown'
}

export interface SceneSnapshot {
  seq: number
  unchanged?: boolean
  generatedAt: number
  activeConversationId: string | null
  sessions: SessionSummary[]
  nodes: VisualNode[]
  edges: VisualEdge[]
  recentEvents: KineticEvent[]
  health: HealthLEDs
}
