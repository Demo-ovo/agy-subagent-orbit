import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { loadAdapters } from './adapters.mjs'
import { fileInfo, lineReader, stamp } from './json-lines.mjs'
import { brainDirectory, dataDirectory, localPath, short, transcriptPath, validId } from './paths.mjs'
import { TranscriptParser } from './transcript-parser.mjs'

function entries(folder) {
  try { return readdirSync(folder, { withFileTypes: true }) } catch { return [] }
}

function readIndex(file) {
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'))
    if (data && !Array.isArray(data) && typeof data === 'object') return data
  } catch { /* Older installations and interrupted writes. */ }
  return {}
}

export class Store {
  constructor(data = dataDirectory(), brain = brainDirectory()) {
    this.data = data
    this.brain = brain
    this.events = new Map()
    this.index = path.join(data, 'sessions.json')
    this.eventDir = path.join(data, 'events')
    this.adapterFile = path.join(data, 'adapters.json')
  }

  sessions() {
    const adapterVersion = stamp(fileInfo(this.adapterFile))
    if (this.adapterVersion !== adapterVersion) {
      this.adapters = loadAdapters(this.data)
      this.parser = new TranscriptParser(this.adapters)
      this.adapterVersion = adapterVersion
    }
    const version = [stamp(fileInfo(this.index)), stamp(fileInfo(this.eventDir, true)),
      stamp(fileInfo(this.brain, true))].join('/')
    const now = Date.now()
    if (version === this.indexVersion && this.known && now < (this.nextScan || 0)) return this.known
    this.indexVersion = version
    this.nextScan = now + 3000
    const known = new Map()
    for (const [id, value] of Object.entries(readIndex(this.index))) {
      if (!validId(id) || !value) continue
      known.set(id, {
        conversationId: id,
        title: short(value.title, 40) || id.slice(0, 8),
        transcriptPath: localPath(value.transcriptPath) || transcriptPath(this.brain, id),
        updatedAt: Number(value.updatedAt) || 0,
      })
    }
    const recent = []
    for (const item of entries(this.brain)) {
      if (!item.isDirectory() || !validId(item.name)) continue
      const file = transcriptPath(this.brain, item.name)
      const info = fileInfo(file)
      if (info) recent.push({ conversationId: item.name, title: item.name.slice(0, 8),
        transcriptPath: file, updatedAt: Math.trunc(info.mtimeMs) })
    }
    for (const entry of recent.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 15)) {
      const existing = known.get(entry.conversationId)
      if (!existing) {
        known.set(entry.conversationId, entry)
      } else {
        existing.updatedAt = Math.max(existing.updatedAt, entry.updatedAt)
        if (!existing.transcriptPath) existing.transcriptPath = entry.transcriptPath
      }
    }
    for (const item of entries(this.eventDir)) {
      if (!item.isFile() || !item.name.endsWith('.ndjson')) continue
      const id = item.name.slice(0, -7)
      if (validId(id) && !known.has(id)) known.set(id, {
        conversationId: id, title: id.slice(0, 8), transcriptPath: transcriptPath(this.brain, id),
        updatedAt: Math.trunc(fileInfo(this.eventFile(id))?.mtimeMs || 0),
      })
    }
    this.known = known
    return known
  }

  eventFile(id) { return path.join(this.eventDir, id + '.ndjson') }

  readTree(rootId, sessions) {
    const tree = this.parser.tree(rootId, this.brain, sessions)
    for (const [id, branch] of tree) {
      if (!this.events.has(id)) {
        this.events.set(id, lineReader(() => [], (events, row) => {
          if (row.conversationId === id && Number.isFinite(row.ts)) events.push(row)
        }))
      }
      branch.events = this.events.get(id)(this.eventFile(id))
      // A file can grow without changing any observed call. Capture these
      // values here because the incremental readers update arrays in place.
      const { transcript } = branch
      branch.revision = [branch.parentId, transcript.revision, transcript.startedAt, branch.events.length,
        branch.depth && transcript.lastAt, branch.depth && transcript.running].join('/')
    }
    return tree
  }
}
