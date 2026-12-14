import { accessSync, constants, statSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'

function isReadableFile(file, windows) {
  try {
    if (!statSync(file, { throwIfNoEntry: false })?.isFile()) return false
    accessSync(file, windows ? constants.F_OK : constants.X_OK)
    return true
  } catch {
    return false
  }
}

function available(name) {
  const windows = process.platform === 'win32'
  const extensions = windows ? (process.env.PATHEXT || '.EXE;.CMD;.BAT;.COM').split(';') : ['']
  for (const folder of (process.env.PATH || '').split(path.delimiter)) {
    if (!folder) continue
    for (const ext of extensions) {
      if (isReadableFile(path.join(folder.replace(/^"|"$/g, ''), name + ext), windows)) return 'ok'
    }
  }
  return 'unavailable'
}

function availableClaude() {
  if (available('claude') === 'ok') return 'ok'
  if (process.env.SUBAGENT_ORBIT_STRICT_PATH === '1') return 'unavailable'
  const windows = process.platform === 'win32'
  const home = homedir()
  const candidates = windows
    ? [
        path.join(process.env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'npm', 'claude.cmd'),
        path.join(process.env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'npm', 'claude.ps1'),
        path.join(home, '.local', 'bin', 'claude.exe'),
      ]
    : [path.join(home, '.local', 'bin', 'claude'), '/usr/local/bin/claude']
  return candidates.some(file => isReadableFile(file, windows)) ? 'ok' : 'unavailable'
}

function availableDsh() {
  if (available('dsh') === 'ok') return 'ok'
  const windows = process.platform === 'win32'
  const dirs = [
    process.env.DSH_INSTALL_DIR,
    ...(process.env.SUBAGENT_ORBIT_STRICT_PATH === '1'
      ? []
      : windows
        ? [
            'D:\\Program\\DeepSeek',
            path.join(process.env.LOCALAPPDATA || '', 'Programs', 'DeepSeek Harness'),
            path.join(process.env.LOCALAPPDATA || '', 'Programs', 'deepseek-harness'),
            path.join(process.env.ProgramFiles || 'C:\\Program Files', 'DeepSeek Harness'),
            path.join(process.env.ProgramFiles || 'C:\\Program Files', 'DeepSeek'),
          ]
        : []),
  ].filter(Boolean)
  for (const dir of dirs) {
    if (isReadableFile(path.join(dir, 'resources', 'runtime', 'cli', 'bin', windows ? 'dsh.cmd' : 'dsh'), windows)) {
      return 'ok'
    }
    if (windows && isReadableFile(path.join(dir, 'DeepSeek Harness.exe'), true) &&
        isReadableFile(path.join(dir, 'resources', 'app.asar'), true)) {
      return 'ok'
    }
  }
  return 'unavailable'
}

let expires = 0
let tools = { claude: 'unknown', dsh: 'unknown' }

export function health(connected, probe = true) {
  if (probe && Date.now() >= expires) {
    tools = { claude: availableClaude(), dsh: availableDsh() }
    expires = Date.now() + 60000
  }
  return { agy: connected ? 'ok' : 'degraded', ...tools }
}
