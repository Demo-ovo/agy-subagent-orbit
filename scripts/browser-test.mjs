import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { build } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const bundle = readFileSync(path.join(root, 'dist', 'app.html'), 'utf8')
const source = 'http://orbit.test/'
const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; " +
  "img-src data: blob:; font-src data: blob:; media-src data: blob:"
const executablePath = [
  process.env.CHROME_PATH, chromium.executablePath(),
  '/usr/bin/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ...['PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA'].flatMap(key => [
    path.join(process.env[key] || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env[key] || '', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  ]),
].find(file => file && existsSync(file))
assert.ok(executablePath, 'Set CHROME_PATH to an installed Chromium, Edge or Chrome executable.')

async function hostPage() {
  const [output] = await build({
    root, configFile: false, logLevel: 'silent',
    build: { write: false, lib: {
      entry: path.join(root, 'scripts', 'test-host.mjs'), name: 'Host', formats: ['iife'],
    } },
  })
  const script = output.output[0].code.replaceAll('</script', '<\\/script')
  return '<!doctype html><body style="margin:0"><script>' + script + '</script></body>'
}

const errors = []
async function openPage(browser, host, width, scale = 1) {
  const page = await browser.newPage({
    offline: true, viewport: { width, height: 720 }, deviceScaleFactor: scale,
  })
  page.setDefaultTimeout(7000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  await page.route('**/*', route => {
    const url = route.request().url()
    if (host && url === source) return route.fulfill({ contentType: 'text/html', body: host })
    if (url.startsWith(source + 'app.html')) {
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: bundle,
        headers: { 'content-security-policy': csp } })
    }
    errors.push('Unrequested resource: ' + url)
    return route.abort()
  })
  return page
}

async function checkBounds(page, width) {
  const stats = await page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    const invalid = Array.from(document.querySelectorAll('.anchor')).filter(el => {
      const glass = el.querySelector('.glass').getBoundingClientRect()
      const role = el.querySelector('.role').getBoundingClientRect()
      const center = role.x + role.width / 2
      return glass.top < 42 || glass.bottom > innerHeight || glass.left < 0 || glass.right > innerWidth ||
        role.bottom > innerHeight || center < 0 || center > innerWidth
    })
    return {
      clipped: invalid.map(el => el.dataset.node),
      cssWidth: canvas.width / devicePixelRatio,
      overflow: document.documentElement.scrollWidth > innerWidth,
      height: canvas.height / devicePixelRatio,
      viewport: innerHeight,
    }
  })
  assert.deepEqual(stats.clipped, [])
  assert.equal(stats.cssWidth, width)
  assert.equal(stats.height, stats.viewport)
  assert.equal(stats.overflow, false)
}

async function standalone(browser) {
  const page = await openPage(browser, null, 320, 2)
  await page.goto(source + 'app.html')
  await page.locator('[data-state="Demo"]').waitFor()
  await page.locator('[data-node="claude"] .glass').waitFor()
  await page.waitForTimeout(850)
  await checkBounds(page, 320)
  assert.equal(await page.locator('.jewel').count(), 10)
  await page.locator('[data-node="claude"] button').hover()
  const tip = page.getByRole('tooltip')
  await tip.waitFor()
  assert.match(await tip.textContent(), /fable.*4 turns.*\$0\.024/)
  assert.equal(await tip.locator('> div').count(), 2)
  assert.equal(await page.locator('.anchor.dim').count(), 7)
  await page.mouse.click(12, 84)
  assert.equal(await tip.count(), 0)

  const matrix = () => page.locator('.world').evaluate(el => {
    const { a, e, f } = new DOMMatrix(getComputedStyle(el).transform)
    return { scale: a, x: e, y: f }
  })
  const initial = await matrix()
  await page.mouse.move(15, 80)
  await page.mouse.down()
  await page.mouse.move(68, 134, { steps: 4 })
  await page.mouse.up()
  await page.waitForTimeout(100)
  assert.ok((await matrix()).x - initial.x > 50)
  await page.mouse.wheel(0, -220 * await page.evaluate(() => devicePixelRatio))
  await page.waitForTimeout(360)
  assert.ok((await matrix()).scale > initial.scale * 1.2)
  await page.mouse.dblclick(14, 85)
  await page.waitForTimeout(850)
  assert.ok(Math.abs((await matrix()).scale - initial.scale) < .005)
  assert.ok(Math.abs((await matrix()).x - initial.x) < 1)

  for (const [name, mode, width] of [['Orbital Radar', 'orbit', 400],
    ['Pulse Ribbon', 'ribbon', 560], ['Constellation', 'constellation', 320]]) {
    await page.setViewportSize({ width, height: 720 })
    await page.getByRole('button', { name, exact: true }).click()
    await page.locator('main[data-mode="' + mode + '"]').waitFor()
    await page.waitForTimeout(950)
    await checkBounds(page, width)
  }
  await page.locator('[data-node="audit"] .glass').waitFor()
  await page.waitForTimeout(750)
  assert.equal(await page.locator('.jewel').count(), 12)
  assert.equal(await page.locator('[data-node="browser"][data-status="completed"]').count(), 1)
  assert.equal(await page.locator('[data-node="research"] .multiplier').textContent(), '×2')
  await page.locator('[data-node="audit"] button').hover()
  assert.deepEqual(await page.locator('.anchor:not(.dim)').evaluateAll(elements =>
    elements.map(el => el.dataset.node).sort()), ['audit', 'claude', 'core', 'self'])
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: 'Demo Symphony' }).click()
  await page.locator('.whisper').waitFor()
  assert.equal(await page.locator('.whisper').textContent(), 'STANDBY · LISTENING')
  assert.equal(await page.locator('.jewel').count(), 1)
  await page.getByRole('button', { name: 'Fit View' }).click()
  await page.getByRole('button', { name: 'Demo Symphony' }).click()
  await page.locator('[data-node="research"] .glass').waitFor()
  assert.equal(await page.locator('textarea, input, dialog, form').count(), 0)
  await page.close()
  console.log('✓ Standalone Demo, lineage, pan, zoom, fit, 320/400/560 px, 2× HiDPI, reduced motion and standby')
}

function checkScore(score) {
  const last = score.at(-1)
  assert.equal(last.ms, 17999)
  assert.ok(last.statuses.every(status => status === 'completed'))
  assert.deepEqual(last.events.map(e => [e.ts, e.kind]), [
    [0, 'spawn'],
    [800, 'spawn'], [800, 'spawn'], [800, 'spawn'], [800, 'spawn'], [800, 'spawn'],
    [2500, 'spawn'], [2500, 'spawn'], [2500, 'spawn'], [2500, 'fork'],
    [4600, 'message'], [4600, 'message'],
    [6200, 'spawn'],
    [7500, 'complete'],
    [9000, 'fork'],
    [10800, 'complete'], [10800, 'complete'],
    [12500, 'message'], [12500, 'resume'],
    [13400, 'complete'], [13400, 'complete'], [13400, 'complete'],
    [14000, 'complete'], [14000, 'complete'],
    [14500, 'complete'], [14500, 'complete'],
    [15500, 'complete'], [15500, 'complete'],
  ])
  assert.deepEqual(last.events.slice(-2).map(e => e.sourceId), ['research', 'self'])
  const ids = last.events.map(e => e.eventId)
  assert.ok(ids.every((id, i) => !i || id > ids[i - 1]))
  for (const part of score) {
    assert.deepEqual(part.events, last.events.filter(e => e.ts <= part.ms))
  }
  console.log('✓ All 18 seconds of full 12-node Demo cues, chords and stable monotonic event IDs')
}

async function hosted(browser) {
  const page = await openPage(browser, await hostPage(), 320)
  await page.goto(source)
  const app = page.frameLocator('iframe')
  await app.locator('main[data-mode="orbit"]').waitFor()
  await app.locator('[data-state="Demo"]').waitFor()
  await app.locator('html[data-theme="light"]').waitFor()
  checkScore(await page.evaluate(() => window.harness.score))
  const hostColor = () => app.locator('html').evaluate(el => el.style.getPropertyValue('--color-background-primary'))
  assert.equal(await hostColor(), '#f5f6ff')
  await page.waitForFunction(() => window.harness.calls.length > 0)
  await page.evaluate(() => {
    const { host } = window.harness
    window.harness.live = true
    host.setHostContext({ theme: 'dark', styles: { variables: { '--color-background-primary': '#0a0b10' } } })
  })
  await app.locator('html[data-theme="dark"]').waitFor()
  assert.equal(await hostColor(), '#0a0b10')
  await app.locator('[data-state="Live"]').waitFor()
  await app.locator('[data-node="self"] .glass').waitFor()
  await page.waitForFunction(() => window.harness.calls.some(c => c.args.sinceSeq === 2))
  await app.getByLabel('Session', { exact: true }).selectOption('other')
  await app.locator('[data-state="Standby"]').waitFor()
  const { calls, max } = await page.evaluate(() => ({
    calls: window.harness.calls, max: window.harness.max,
  }))
  assert.equal(max, 1)
  assert.ok(calls.every(c => c.name === 'orbit_get_scene'))
  assert.equal(calls[0].args.conversationId, 'primary')
  assert.equal(calls[0].args.sinceSeq, 1)
  assert.equal(calls.at(-1).args.conversationId, 'other')
  assert.equal(calls.at(-1).args.sinceSeq, undefined)
  assert.ok(calls[1].at - calls[0].at >= 1000)
  await page.close()
  console.log('✓ Sandboxed AppBridge, initial inputs, live theme, serialized polling, demo auto-yield and session change')
}

const browser = await chromium.launch({ headless: true, executablePath })
try {
  await standalone(browser)
  await hosted(browser)
  assert.deepEqual(errors, [])
  console.log('All offline Chromium checks passed.')
} finally {
  await browser.close()
}
