// Run from packages/web after npm run build and npx playwright-core install chromium.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import os from 'node:os'
import path from 'node:path'
import { chromium } from 'playwright-core'
import { openDb } from '../data/index.ts'

const total = 1000
const repeats = Number(process.env.BENCH_RUNS ?? 3)
assert.ok(Number.isInteger(repeats) && repeats > 0)
const port = Number(process.env.BENCH_PORT ?? 3218)
const url = 'http://127.0.0.1:' + port + '/z'
const dir = await mkdtemp(path.join(os.tmpdir(), 'board-feed-benchmark-'))
const dbPath = path.join(dir, 'fixture.sqlite')

async function seed() {
  const db = await openDb(dbPath)
  try {
    await db.transaction().execute(async trx => {
      for (let i = 0; i < 40; i++) {
        await trx.insertInto('pending_posts').values({
          txid: 'pending-' + i, board: null, block_height: null,
          body: 'Pending memo ' + i, observed_at: Date.now(),
        }).execute()
      }
      for (let i = 0; i < total; i++) {
        const id = total - i
        const base = { datetime: '1700000000', amount: 100000 }
        const memo = 'Memo #' + i + '. ' + 'A variable-length board memo. '.repeat(1 + i % 16)
        const replies = i % 10 === 0 ? 2 : 0
        await trx.insertInto('board_posts').values({
          ...base, id, txid: id.toString(16).padStart(64, '0'), memo, reply_count: replies,
        }).execute()
        for (let j = 0; j < replies; j++) {
          const replyId = total + i * 2 + j + 1
          await trx.insertInto('board_posts').values({
            ...base, id: replyId, txid: replyId.toString(16).padStart(64, '0'),
            memo: 'Thread reply ' + (j + 1), reply_to_post: id,
          }).execute()
        }
      }
    })
  } finally { await db.destroy() }
}

// Samples previous scroll's committed layout before issuing the next scroll.
async function sample(page) {
  return page.evaluate(async () => {
    const list = document.querySelector('.List > div')
    const frames = []
    let previous, blankFrames = 0, peakRows = 0, maxBlankPx = 0
    const visited = new Set()
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
    await frame()
    for (let step = 0; step < 181; step++) {
      const now = await frame()
      const rows = list.children
      visited.add(rows[0].dataset.index)
      peakRows = Math.max(peakRows, rows.length)
      if (previous !== undefined) {
        frames.push(now - previous)
        const first = rows[0].getBoundingClientRect().top
        const last = rows[rows.length - 1].getBoundingClientRect().bottom
        const rect = list.getBoundingClientRect()
        const top = Math.max(0, rect.top)
        const bottom = Math.min(innerHeight, rect.bottom)
        const missing = Math.max(0, bottom - top) - Math.max(0, Math.min(last, bottom) - Math.max(first, top))
        if (missing > 1) { blankFrames++; maxBlankPx = Math.max(maxBlankPx, Math.round(missing)) }
      }
      previous = now
      if (step < 180) window.scrollBy(0, step < 90 ? 160 : -160)
    }
    if (visited.size < 10) throw Error('Scroll did not exercise enough distinct rows')
    frames.sort((a, b) => a - b)
    const p95 = frames[Math.ceil(frames.length * .95) - 1]
    return { peakRows, blankFrames, maxBlankPx, p95Ms: Number(p95.toFixed(1)), over33Ms: frames.filter(ms => ms > 33.4).length }
  })
}

async function run(browser, viewport) {
  const db = await openDb(dbPath)
  try {
    await db.updateTable('pending_posts').set({ observed_at: Date.now() }).execute()
  } finally { await db.destroy() }
  const page = await browser.newPage({ viewport })
  const pages = new Set()
  page.on('request', request => {
    if (request.method() !== 'POST' || !request.headers()['next-action']) return
    const args = JSON.parse(request.postData())
    if (args[0]?.pageParam) pages.add(args[0].pageParam)
  })
  try {
    await page.goto(url)
    await page.locator('.List [data-index="0"]').getByText(/^Memo #0\./).waitFor()
    await page.getByRole('button', { name: 'Poll', exact: true }).click()
    for (let i = 0; i < 2; i++) await page.getByRole('button', { name: '+ Add option', exact: true }).click()
    await page.getByRole('button', { name: 'Show 37 more' }).click()
    await page.waitForFunction(last => {
      scrollTo(0, document.documentElement.scrollHeight)
      return document.querySelector('.List [data-index="' + last + '"]')?.textContent.includes('Memo #' + last + '.')
    }, total - 1, { timeout: 120000, polling: 50 })
    assert.deepEqual([...pages].sort((a, b) => a - b), Array.from({ length: total / 20 }, (_, i) => i + 1))
    await page.locator('.List [data-slot="skeleton"]').waitFor({ state: 'detached' })
    await page.evaluate(() => {
      const list = document.querySelector('.List')
      scrollTo(0, scrollY + list.getBoundingClientRect().top + list.clientHeight * .4)
    })
    await page.waitForFunction(() => {
      const r = document.querySelector('.List [data-index]')
      return r && Number(r.dataset.index) > 100 && Number(r.dataset.index) < 800
    })
    const originPx = Math.round(await page.locator('.List').evaluate(e => e.getBoundingClientRect().top + scrollY))
    const stats = await sample(page)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.locator('.List [data-index="0"]').getByText(/^Memo #0\./).waitFor()
    await page.locator('.List [data-index="0"]').getByText('Thread reply 1', { exact: true }).waitFor()
    return { viewport: viewport.width + 'x' + viewport.height, pages: pages.size, originPx, ...stats }
  } finally { await page.close() }
}

let server, browser
try {
  await seed()
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(port)], {
    env: { ...process.env, NODE_ENV: 'production', BOARD_DB_PATH: dbPath },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  // Wait for this process to bind, so a port collision cannot benchmark another app.
  const output = createInterface({ input: server.stdout })
  let ready = false
  for await (const line of output) {
    if (line.includes('Ready in')) { ready = true; break }
  }
  assert.ok(ready, 'Benchmark server failed to start')
  browser = await chromium.launch()
  console.log('Chromium', browser.version(), os.platform(), os.arch(), os.cpus()[0].model, {total, repeats})
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    for (let i = 0; i < repeats; i++) {
      const result = await run(browser, viewport)
      console.log(JSON.stringify(result))
      assert.equal(result.blankFrames, 0, 'Mounted rows left part of the visible feed empty')
      assert.ok(result.peakRows < 100, 'The feed mounted too many rows')
    }
  }
} finally {
  await browser?.close()
  if (server && server.exitCode === null && server.signalCode === null) {
    const closed = once(server, 'exit')
    server.kill()
    await closed
  }
  await rm(dir, { recursive: true, force: true })
}
