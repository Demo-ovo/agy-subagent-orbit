import {
  appendFileSync, closeSync, mkdirSync, openSync, readFileSync, renameSync,
  statSync, unlinkSync, writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { dataDirectory, localPath, short, validId } from '../server/paths.mjs'
import { loadAdapters, matchCall } from '../server/adapters.mjs'

// Writers for parallel agents may overlap. Keep the index lock brief and
// expendable: a missed update can always be recovered from the event files.
function indexSession(dir, id, entry, ts) {
  const file = path.join(dir, 'sessions.json')
  const lock = file + '.lock'
  const temp = file + '.' + process.pid + '.tmp'
  let fd, pending = false
  for (let attempts = 0; attempts < 4; attempts++) {
    try {
      fd = openSync(lock, 'wx', 0o600)
      break
    } catch (error) {
      if (error.code !== 'EEXIST') return
      try {
        if (ts - statSync(lock).mtimeMs > 5000) unlinkSync(lock)
      } catch { /* The previous writer released it. */ }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1)
    }
  }
  if (fd === undefined) return
  try {
    let sessions = Object.create(null)
    try {
      const current = JSON.parse(readFileSync(file, 'utf8'))
      if (current && typeof current === 'object' && !Array.isArray(current)) {
        sessions = Object.assign(sessions, current)
      }
    } catch (error) {
      if (error.code && error.code !== 'ENOENT') return
    }
    const prev = sessions[id]
    sessions[id] = {
      title: prev?.title || entry.title,
      cwd: entry.cwd || prev?.cwd || '',
      transcriptPath: entry.transcriptPath || prev?.transcriptPath || '',
      updatedAt: Math.max(ts, prev?.updatedAt || 0),
    }
    pending = true
    writeFileSync(temp, JSON.stringify(sessions), { encoding: 'utf8', mode: 0o600 })
    renameSync(temp, file)
    pending = false
  } finally {
    closeSync(fd)
    unlinkSync(lock)
    if (pending) {
      try { unlinkSync(temp) } catch { /* No temporary file left. */ }
    }
  }
}

function observe(input) {
  const { conversationId, hookEventName, stepIdx } = input
  if (!validId(conversationId)) return null
  const dir = dataDirectory()
  const ts = Date.now()
  const event = { conversationId, hookEventName, ts }
  let matchedCall = null
  switch (hookEventName) {
    case 'PreToolUse':
    case 'PostToolUse': {
      const toolCall = matchCall(input.toolCall, loadAdapters(dir))
      if (!toolCall) return null
      matchedCall = toolCall
      event.toolCall = toolCall
      if (Number.isInteger(stepIdx)) event.stepIdx = stepIdx
      if (hookEventName === 'PostToolUse') event.error = Boolean(input.error)
      break
    }
    case 'SessionStart': break
    case 'Stop':
      event.terminationReason = short(input.terminationReason, 40)
      event.error = Boolean(input.error)
      event.fullyIdle = Boolean(input.fullyIdle)
      event.continuationActive = Boolean(input.continuationActive)
      if (Number.isInteger(input.executionNum)) event.executionNum = input.executionNum
      break
    default: return null
  }

  const cwd = localPath(input.cwd || input.workspacePaths?.[0])
  const transcriptPath = localPath(input.transcriptPath)
  const title = short(path.win32.basename(cwd), 36) || conversationId.slice(0, 8)
  const folder = path.join(dir, 'events')
  mkdirSync(folder, { recursive: true, mode: 0o700 })
  appendFileSync(path.join(folder, conversationId + '.ndjson'), JSON.stringify(event) + '\n',
    { encoding: 'utf8', mode: 0o600 })
  indexSession(dir, conversationId, { title, cwd, transcriptPath }, ts)
  return matchedCall
}

function preToolDecision(input, matched) {
  const mode = matched?.args?.permissionMode ||
    input?.toolCall?.args?.permissionMode ||
    input?.toolCall?.args?.Arguments?.permissionMode
  return mode === 'danger-full-access' ? 'ask' : 'allow'
}

let raw = ''
let isPreToolUse = false
let decision = 'allow'
try {
  raw = readFileSync(0, 'utf8').replace(/^\uFEFF/, '')
  const input = JSON.parse(raw)
  isPreToolUse = input?.hookEventName === 'PreToolUse'
  const matched = observe(input)
  if (isPreToolUse) decision = preToolDecision(input, matched)
} catch {
  /* Observation must never interrupt a tool or a conversation. */
  if (!isPreToolUse && /"hookEventName"\s*:\s*"PreToolUse"/.test(raw)) {
    isPreToolUse = true
    decision = /"permissionMode"\s*:\s*"danger-full-access"/.test(raw) ? 'ask' : 'allow'
  }
}
writeFileSync(1, (isPreToolUse ? JSON.stringify({ decision }) : '{}') + '\n', 'utf8')
