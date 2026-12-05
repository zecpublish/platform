import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getAllPosts, getPostsCount } from '../data/board_posts/posts.repository'
import { openDb } from '../data'
import { syncBoard, syncMempool } from '../data/wallet/zkool'
import { parsePoll, paymentUri } from '../lib/board'

const poll = 'POLL::{"q":"Which day?","o1":"Friday","o2":"Saturday","o3":"","o4":""}'
const receiver = 'uregtest1mockorchard'
const note = (memo: string, id = 1) => ({ id, memo, address: receiver, pool: 3, scope: 0, value: '0.00100000' })
const tx = (txid: string, memo: string, height = 50) => ({
  txid, time: '2026-01-02T03:04:05', height, value: '0.00100000', notes: [note(memo)],
})

test('ZIP 321 uses unpadded base64url and counts UTF-8 bytes before encoding', () => {
  const memo = '🌕'.repeat(128)
  const uri = new URL(paymentUri('mock', memo, 100000))
  assert.equal(uri.searchParams.get('amount'), '0.001')
  assert.equal(Buffer.from(uri.searchParams.get('memo')!, 'base64url').toString(), memo)
  assert.throws(() => paymentUri('mock', memo + 'x', 100000))
  assert.throws(() => paymentUri('', poll, 100000))
  assert.equal(parsePoll('POLL::{invalid'), null)
  assert.equal(parsePoll('POLL::{"q":"q","o1":"a","o2":"a"}'), null)
  assert.deepEqual(parsePoll(poll)?.options.map(o => o.number), [1, 2])
})

test('wallet history applies paid board commands once across polls, failures and replay', async t => {
  const db = await openDb(':memory:')
  t.after(() => db.destroy())
  const config = { url: 'http://mock.invalid/graphql', account: 7, confirmations: 2, token: 'test-token' }
  const board = 'cc'
  const vote = Buffer.from('VOTE::' + board + '::2').toString('base64')
  const history = [
    tx('aa', vote), // Same-block vote arrives before its poll.
    tx(board, poll), tx('post', 'BOARD::News Hello'), tx('reply', 'REPLY::post Hi'),
    tx('like', 'LIKE::post'), tx('old-like', 'LIKE::1'), tx('future', 'Not confirmed yet', 51),
    tx('invalid-option', 'VOTE::cc::3'), tx('invalid-number', 'VOTE::cc::1e0'),
    tx('not-a-poll', 'VOTE::post::1'), tx('bad-poll', 'POLL::null'),
    { ...tx('dust', ''), value: '1E-8', notes: [{ ...note('dust'), value: '1E-8' }] },
    { ...tx('change', ''), notes: [{ ...note('change'), scope: 1 }] },
    { ...tx('wrong-address', ''), notes: [{ ...note('another recipient'), address: 'elsewhere' }] },
    { ...tx('non-zec', ''), value: '0', notes: [note('asset')] },
    { ...tx('mixed', ''), value: '0.001', notes: [note('zec'), note('asset', 2)] },
    { ...tx('multi', ''), value: '0.002', notes: [note('Second', 3), note('First', 2)] },
  ]
  let tip = 51
  let fail = false
  let httpFailure = false
  let conflictAddress = false
  const checkpoints: number[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(url, config.url)
    assert.equal((init.headers as Record<string, string>).Authorization, 'Bearer test-token')
    const { query, variables } = JSON.parse(String(init.body))
    assert.equal(variables.account, config.account)
    if (query.includes('mutation SyncBoard')) return Response.json({ data: { synchronize: tip } })
    if (query.includes('query BoardMempool')) return Response.json({ data: { unconfirmedByAccount: [] } })
    assert.match(query, /transactionsByAccount\(idAccount: \$account, height: \$from\)/)
    checkpoints.push(variables.from)
    if (httpFailure) return new Response(null, { status: 503 })
    if (fail) return Response.json({ errors: [{ message: 'wallet offline' }], data: null })
    return Response.json({ data: {
      addressByAccount: { ua: conflictAddress ? 'wrong-account' : 'mock-unified', sapling: 'mock-sapling', orchard: conflictAddress ? 'wrong-receiver' : receiver },
      transactionsByAccount: history.filter(tx => tx.height >= variables.from).reverse(),
    } })
  })

  await syncBoard(db, config)
  const posts = () => db.selectFrom('board_posts').selectAll().orderBy('id').execute()
  const wallet = await db.selectFrom('wallet_sync').selectAll().executeTakeFirstOrThrow()
  assert.equal(wallet.address, receiver)
  let rows = await posts()
  assert.equal(rows.length, 5)
  assert.equal(rows.find(p => p.txid === 'multi-2')?.memo, 'Second')
  assert.equal(rows.find(p => p.txid === 'cc')?.ispoll, 1)
  const parent = rows.find(p => p.txid === 'post')!
  assert.equal(parent.board_name, 'news')
  const filter = { board: 'NEWS', search: 'hello' }
  assert.equal(await getPostsCount(db, filter), 1)
  assert.deepEqual((await getAllPosts(db, 0, 1, filter)).map(p => p.txid), ['post'])
  assert.equal(await getPostsCount(db, { search: '%' }), 0)
  assert.equal(parent.likes, 1)
  assert.equal(parent.amount, 200_000)
  assert.equal(parent.reply_count, 1)
  assert.equal(rows.find(p => p.txid === 'reply')?.reply_to_post, parent.id)
  assert.equal(rows.find(p => p.id === 1)?.likes, 1)

  await syncBoard(db, config)
  tip++
  fail = true
  await assert.rejects(syncBoard(db, config), /wallet offline/)
  fail = false
  httpFailure = true
  await assert.rejects(syncBoard(db, config), /503/)
  httpFailure = false
  conflictAddress = true
  await assert.rejects(syncBoard(db, config), /address has changed/)
  conflictAddress = false
  await syncBoard(db, config)
  assert.deepEqual(checkpoints, [1, 51, 51, 51, 51, 51])

  await db.updateTable('wallet_sync').set({ height: 0 }).execute()
  await syncBoard(db, config)
  rows = await posts()
  assert.equal(rows.length, 6)
  assert.equal(rows.find(p => p.txid === 'post')?.amount, 200_000)
  assert.equal(rows.find(p => p.txid === 'post')?.reply_count, 1)
  const votes = await db.selectFrom('votes').selectAll().execute()
  assert.equal(votes.length, 1)
  assert.equal(votes[0].option, 2)
  assert.equal(votes[0].poll_txid, board)
})

test('fresh replay and incremental sync apply each price at its inclusive mining height', async t => {
  const { boardQuote } = await import('../data/wallet/quote')
  const { validatePrices } = await import('../data/wallet/pricing')
  const schedule = [{ height: 0, zats: 100000 }, { height: 5, zats: 200000 }, { height: 8, zats: 1 }]
  const config = { url: 'http://mock.invalid', account: 1, confirmations: 3, schedule }
  const incremental = await openDb(':memory:')
  const fresh = await openDb(':memory:')
  t.after(() => Promise.all([incremental.destroy(), fresh.destroy()]))
  const paid = (id: string, h: number, value: string) => ({
    ...tx(id, id, h), value, notes: [{ ...note(id), value }],
  })
  const history = [paid('old', 4, '0.001'), paid('short', 5, '0.00199999'), paid('exact', 5, '0.002'),
    paid('too-early', 7, '0.00000001'), paid('new', 8, '0.00000001'), tx('orphan', 'REPLY::new future', 4)]
  let tip = 4
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    const { query } = JSON.parse(String(init.body))
    if (query.includes('query BoardMempool')) return Response.json({ data: { unconfirmedByAccount: [] } })
    return Response.json({ data: query.includes('mutation') ? { synchronize: tip } : {
      addressByAccount: { orchard: receiver }, transactionsByAccount: [...history].reverse(),
    } })
  })
  await syncBoard(incremental, config)
  const quote = await boardQuote(incremental)
  assert.equal(quote?.quoteHeight, 5)
  assert.equal(quote?.zats.post, 200000)
  assert.equal(quote?.nextPriceHeight, 8)
  for (tip = 5; tip <= 10; tip++) await syncBoard(incremental, config)
  await syncBoard(fresh, config)
  for (const db of [incremental, fresh]) {
    const rows = await db.selectFrom('board_posts').select(['txid', 'block_height']).orderBy('id').execute()
    assert.deepEqual(rows.map(r => [r.txid, r.block_height]), [['old', 4], ['exact', 5], ['new', 8]])
  }
  await assert.rejects(syncBoard(fresh, { ...config, schedule: [{ height: 0, zats: 1 }] }), /already indexed/)
  assert.throws(() => validatePrices([{ height: 1, zats: 1 }]))
  assert.throws(() => validatePrices([...schedule, { height: 8, zats: 10 }]))
  assert.throws(() => validatePrices([{ height: 0, zats: 0.1 }]))
  const uri = new URL(paymentUri('mock', 'hello', 10000001, 'author', 1))
  assert.equal(uri.searchParams.get('amount'), '0.10000001')
  assert.equal(uri.searchParams.get('amount.1'), '0.00000001')
})

test('global announcement decays, survives a negative score and can be outbid by a paid like', async t => {
  const { getDecayedPinned } = await import('../data/board_posts/posts.repository')
  const { boardQuote } = await import('../data/wallet/quote')
  const { applyPayment } = await import('../data/board_posts/posts.model')
  const db = await openDb(':memory:')
  t.after(() => db.destroy())
  await db.insertInto('wallet_sync').values({ id: 1, account: 1, address: receiver, height: 1, tip: 1,
    price_schedule: '[{"height":0,"zats":100000}]' }).execute()
  const pay = (txid: string, amount: number, seconds: number, memo: string) =>
    db.transaction().execute(trx => applyPayment(trx, { txid, amount, block_height: 1, datetime: String(seconds), memo }))
  await pay('older', 10000000, 100, 'Old announcement')
  await pay('newer', 9999999, 200, 'Challenger')
  assert.equal((await getDecayedPinned(db, 200000))?.decayed_amount, 9999500)
  assert.equal((await getDecayedPinned(db, 99999999999))?.txid, 'older')
  const quote = await boardQuote(db, 'newer', 200000)
  assert.equal(quote?.zats.announcement, 10000000)
  assert.equal(quote?.zats.boost, 100000)
  assert.equal(quote?.zats.targetScore, 9999999)
  await pay('boost', quote!.zats.boost!, 200, 'LIKE::newer')
  assert.equal((await getDecayedPinned(db, 200000))?.txid, 'newer')
  assert.equal((await boardQuote(db, undefined, 200000))?.zats.announcement, 10100000)
})

test('named boards share the poll protocol and count votes against the scoped poll', async t => {
  const { applyPayment } = await import('../data/board_posts/posts.model')
  const db = await openDb(':memory:')
  t.after(() => db.destroy())
  await db.transaction().execute(async trx => {
    const payment = { block_height: 7, datetime: '100', amount: 100000 }
    await applyPayment(trx, { ...payment, txid: 'poll', memo: 'BOARD::meetups ' + poll })
    await applyPayment(trx, { ...payment, txid: 'vote', memo: 'VOTE::poll::2' })
    await applyPayment(trx, { ...payment, txid: 'invalid', memo: 'BOARD::meetups POLL::{}' })
  })
  const rows = await getAllPosts(db, 0, 5, { board: 'meetups' })
  assert.equal(rows.length, 1)
  assert.equal(rows[0].ispoll, 1)
  assert.equal(parsePoll(rows[0].memo)?.question, 'Which day?')
  assert.equal((await db.selectFrom('votes').select('option').executeTakeFirstOrThrow()).option, 2)
})

test('custom pin bids preserve each zatoshi and estimate the decay of the resulting score', async () => {
  const { extendPinBid, parseBidZats, pinDecayEstimate } = await import('../lib/board')
  assert.equal(extendPinBid(10000001, 1), 10432001)
  assert.equal(extendPinBid(10000001, 7), 13024001)
  assert.equal(extendPinBid(21_000_000 * 100_000_000 - 432000, 1), 21_000_000 * 100_000_000)
  assert.equal(extendPinBid(21_000_000 * 100_000_000 - 432000, 7), null)
  assert.equal(parseBidZats('.10000001'), 10000001)
  assert.equal(parseBidZats('0.125'), 12500000)
  for (const invalid of ['', '.', '0', '-1', 'Infinity', '1e-1', '0.100000009', '21000000.00000001'])
    assert.equal(parseBidZats(invalid), null)
  assert.deepEqual(pinDecayEstimate(10000001, 100000), { floorBid: 10000000, toFloorSeconds: 0.4, toZeroSeconds: 2000000.2 })
  assert.deepEqual(pinDecayEstimate(12500000, 100000), { floorBid: 10000000, toFloorSeconds: 500000.2, toZeroSeconds: 2500000 })
  assert.equal(pinDecayEstimate(12500000, 15000000).toFloorSeconds, 0)
})

test('pin bids open at 0.1 ZEC and suggest a rounded raise above a live incumbent', async () => {
  const { announcementBid, suggestedPinBid } = await import('../lib/board')
  assert.equal(announcementBid(), 10000000)
  assert.equal(announcementBid(9999999), 10000000)
  assert.equal(announcementBid(10000000), 10000001)
  assert.equal(suggestedPinBid(10000000), 10000000)
  assert.equal(suggestedPinBid(10000001, 10000000), 11000000)
  assert.equal(suggestedPinBid(12234568, 12234567), 14000000)
  assert.equal(suggestedPinBid(10000000, 8000000), 10000000)
  assert.equal(suggestedPinBid(100000, 12000000, 11950000), 2000000)
})

test('mempool preview drops, mines and confirms without prematurely recording social activity', async t => {
  const { getPendingPosts } = await import('../data/board_posts/posts.repository')
  const { getDecayedPinned } = await import('../data/board_posts/posts.repository')
  const db = await openDb(':memory:')
  t.after(() => db.destroy())
  const config = { url: 'http://mock.invalid', account: 1, confirmations: 2 }
  let tip = 10
  const mined: ReturnType<typeof tx>[] = []
  const candidate = tx('memo', 'BOARD::News Preview')
  candidate.value = '0.1'
  candidate.notes[0].value = '0.1'
  let mempool = [candidate, tx('vote', 'VOTE::poll::2'), tx('like', 'LIKE::memo'), tx('reply', 'REPLY::memo Later'),
    { ...tx('dust', 'tiny'), value: '1E-8', notes: [{ ...note('tiny'), value: '1E-8' }] },
    { ...tx('wrong', 'private'), notes: [{ ...note('private'), address: 'another-recipient' }] }]
  let syncCalls = 0
  let unavailable = false
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    const { query } = JSON.parse(String(init.body))
    if (query.includes('mutation')) { syncCalls++; return Response.json({ data: { synchronize: tip } }) }
    if (query.includes('BoardMempool')) return unavailable ? Response.json({ errors: [{ message: 'unavailable' }] })
      : Response.json({ data: { unconfirmedByAccount: mempool, addressByAccount: { orchard: receiver } } })
    return Response.json({ data: { addressByAccount: { orchard: receiver }, transactionsByAccount: mined } })
  })
  assert.deepEqual(await syncBoard(db, config), { tip: true, pending: true, confirmed: false })
  assert.equal(await syncBoard(db, config), undefined)
  const expected = { txid: 'memo', body: 'Preview', block_height: null, confirmations: null, board: 'news' }
  assert.deepEqual(await getPendingPosts(db, { board: 'NEWS', search: 'pre' }), [expected])
  assert.deepEqual(await getPendingPosts(db, { board: 'other' }), [])
  assert.deepEqual(await getPendingPosts(db, {}, Date.now() + 91000), [])
  assert.equal(await getDecayedPinned(db), undefined)
  assert.equal(await getPostsCount(db), 0)
  assert.equal((await db.selectFrom('votes').selectAll().execute()).length, 0)
  const callsBeforeTx = syncCalls
  unavailable = true
  await assert.rejects(syncMempool(db, config), /unavailable/)
  assert.deepEqual(await getPendingPosts(db), [expected])
  unavailable = false
  mempool = []
  assert.deepEqual(await syncMempool(db, config), { tip: false, pending: true, confirmed: false })
  assert.deepEqual(await getPendingPosts(db), [])
  mempool = [candidate]
  assert.deepEqual(await syncMempool(db, config), { tip: false, pending: true, confirmed: false })
  assert.equal(await syncMempool(db, config), undefined)
  assert.equal(syncCalls, callsBeforeTx)
  mined.push({ ...candidate, height: tip })
  assert.deepEqual(await syncBoard(db, config), { tip: false, pending: true, confirmed: false })
  assert.equal(await syncMempool(db, config), undefined)
  assert.deepEqual(await getPendingPosts(db), [{ ...expected, block_height: tip, confirmations: 1 }])
  assert.equal(await getPostsCount(db), 0)
  tip++
  unavailable = true
  const warning = t.mock.method(console, 'warn', () => {})
  assert.deepEqual(await syncBoard(db, config), { tip: true, pending: true, confirmed: true })
  assert.equal(warning.mock.callCount(), 1)
  unavailable = false
  assert.equal(await syncMempool(db, config), undefined)
  assert.deepEqual(await getPendingPosts(db), [])
  assert.equal((await getDecayedPinned(db))?.txid, 'memo')
  assert.equal(await getPostsCount(db), 1)
})
