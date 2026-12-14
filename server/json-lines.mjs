import { createHash } from 'node:crypto'
import { closeSync, openSync, readSync, statSync } from 'node:fs'

export function fileInfo(file, directory = false) {
  try {
    const info = statSync(file, { throwIfNoEntry: false })
    return (directory ? info?.isDirectory() : info?.isFile()) ? info : null
  } catch { return null }
}

export function stamp(info) {
  return info ? [info.ino, info.mtimeMs, info.size].join(':') : ''
}

// Count physical lines, even blank or damaged ones. Split on the byte for LF
// before decoding so a UTF-8 character may safely straddle two reads.
function scan(file, from, size, onLine, skip = 0) {
  const fd = openSync(file, 'r')
  try {
    const buffer = Buffer.allocUnsafe(65536)
    let chunks = []
    let offset = from
    while (offset < size) {
      const n = readSync(fd, buffer, 0, Math.min(buffer.length, size - offset), offset)
      if (!n) break
      const bytes = buffer.subarray(0, n)
      let start = 0
      for (let end = bytes.indexOf(10); end !== -1; end = bytes.indexOf(10, start)) {
        if (skip > 0) skip--
        else {
          const segment = bytes.subarray(start, end)
          const line = chunks.length ? Buffer.concat([...chunks, segment]) : segment
          if (onLine(line, offset + end + 1) === false) return
        }
        chunks = []
        start = end + 1
      }
      if (skip === 0 && start < n) chunks.push(Buffer.from(bytes.subarray(start)))
      offset += n
    }
    if (chunks.length) onLine(Buffer.concat(chunks), offset, true)
  } finally {
    closeSync(fd)
  }
}

function parse(line) {
  try { return JSON.parse(line.toString('utf8').replace(/^\uFEFF/, '')) }
  catch { return null }
}

// Writers may also replace a trailing RUNNING row with a longer DONE row.
// Verify the old boundary before treating a larger file as an append. Cache
// just a digest, never the prompt/result bytes themselves.
function boundary(file, size) {
  if (!size) return ''
  const bytes = Buffer.allocUnsafe(Math.min(4096, size))
  const fd = openSync(file, 'r')
  try {
    const n = readSync(fd, bytes, 0, bytes.length, size - bytes.length)
    return createHash('sha256').update(bytes.subarray(0, n)).digest('hex')
  } finally { closeSync(fd) }
}

function appended(file, prev, next, digest) {
  return prev && next && prev.ino === next.ino && next.size > prev.size && boundary(file, prev.size) === digest
}

// One reader per append-only stream. A partial last line must be re-read
// after a write. Replacements and truncations also reset the parser state.
export function lineReader(createState, visit) {
  let info, digest, state, count = 0, partial = false
  return function read(file, reset = false) {
    const next = fileInfo(file)
    if (state && !reset && stamp(next) === stamp(info)) return state
    try {
      const append = !reset && !partial && appended(file, info, next, digest)
      if (!append) {
        state = createState()
        count = 0
      }
      partial = false
      if (next) scan(file, append ? info.size : 0, next.size, (line, _offset, tail) => {
        const entry = parse(line)
        if (entry) visit(state, entry, count)
        count++
        partial = Boolean(tail)
      })
      digest = boundary(file, next?.size)
      info = next
    } catch {
      info = null
      state = createState()
    }
    return state
  }
}

// Called only for missing metadata. Generic result indices are increasing,
// so we never scan the prefix twice, and decode only the requested JSON.
export function lazyFullLines(file) {
  let info, digest, offset = 0, index = 0, missing = false
  return {
    changed() {
      const next = fileInfo(file)
      if (stamp(info) === stamp(next)) return false
      try {
        if (missing || !appended(file, info, next, digest)) return true
        info = next
        digest = boundary(file, next.size)
        return false
      } catch { return true }
    },
    line(target) {
      let result = null
      try {
        if (!info || target < index) {
          info = fileInfo(file)
          if (!info) return null
          digest = boundary(file, info.size)
          offset = index = 0
        }
        scan(file, offset, info.size, (bytes, end, partial) => {
          offset = end
          index = target + 1
          if (partial) missing = true
          result = parse(bytes)
          return false
        }, target - index)
      } catch { /* A full transcript can be missing, partial or locked. */ }
      if (!result) missing = true
      return result
    },
  }
}
