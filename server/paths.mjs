import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export function localPath(value) {
  if (typeof value !== 'string' || !value || value.includes('\0')) return ''
  try {
    if (/^file:/i.test(value)) return fileURLToPath(value)
    return value
  } catch {
    return ''
  }
}

// Conversation IDs can become file names on Windows. Reject separators,
// drive/stream prefixes, device names and dot segments on every platform.
export function validId(value) {
  return typeof value === 'string' && /^[\w-][\w.-]{0,127}$/.test(value) &&
    !value.endsWith('.') && !/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(value)
}

export function dataDirectory() {
  return localPath(process.env.SUBAGENT_ORBIT_DATA_DIR || process.env.PLUGIN_DATA) ||
    path.join(homedir(), '.subagent-orbit')
}

export function brainDirectory() {
  return localPath(process.env.SUBAGENT_ORBIT_BRAIN_DIR) ||
    path.join(homedir(), '.gemini', 'antigravity', 'brain')
}

export function transcriptPath(brain, id) {
  return path.join(brain, id, '.system_generated', 'logs', 'transcript.jsonl')
}

export function short(value, limit = 16) {
  if (typeof value !== 'string') return ''
  const text = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()
  const chars = Array.from(text.slice(0, limit * 2 + 1))
  return chars.length <= limit ? text : chars.slice(0, limit - 1).join('') + '…'
}
