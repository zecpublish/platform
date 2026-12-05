import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../data'
import { regtestEnabled, runRegtest } from '../data/wallet/regtest'
import { syncStatus } from '../data/wallet/status'
import { paymentUri } from '../lib/board'

test('regtest controls require explicit development configuration and a loopback host', t => {
  const saved = { mode: process.env.NODE_ENV, enabled: process.env.BOARD_REGTEST_CHEATMODE }
  const env = process.env as Record<string, string | undefined>
  t.after(() => {
    if (saved.mode === undefined) delete env.NODE_ENV
    else env.NODE_ENV = saved.mode
    if (saved.enabled === undefined) delete env.BOARD_REGTEST_CHEATMODE
    else env.BOARD_REGTEST_CHEATMODE = saved.enabled
  })
  env.NODE_ENV = 'development'
  env.BOARD_REGTEST_CHEATMODE = '1'
  assert.equal(regtestEnabled('localhost:3000'), true)
  assert.equal(regtestEnabled('localhost.example.com'), false)
  env.NODE_ENV = 'production'
  assert.equal(regtestEnabled('127.0.0.1:3000'), false)
  env.NODE_ENV = 'development'
  delete env.BOARD_REGTEST_CHEATMODE
  assert.equal(regtestEnabled('localhost'), false)
})

test('regtest pays the reviewed outputs once and explicitly mines a single block', async t => {
  const db = await openDb(':memory:')
  t.after(() => db.destroy())
  const address = 'uregtest1board'
  await db.insertInto('wallet_sync').values({ id: 1, account: 20, address, height: 100, tip: 101, synced_at: 100000,
    price_schedule: '[{"height":0,"zats":100000}]' }).execute()
  await db.insertInto('board_posts').values({ txid: 'target', memo: 'memo', datetime: '100', amount: 100000, reply_zaddr: 'uregtest1author' }).execute()
  const memo = 'LIKE::target'
  const uri = paymentUri(address, memo, 12500000, 'uregtest1author', 100000)
  let pays = 0, mines = 0
  let validGenesis = true
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    const { method, params, query, variables } = JSON.parse(String(init.body))
    if (method === 'getblockhash') return Response.json({ result: validGenesis ? '029f11d80ef9765602235e1bc9727e3eb6ba20839319f761fee920d63401e327' : 'different' })
    if (method === 'generate') { assert.deepEqual(params, [1]); mines++; return Response.json({ result: ['b'.repeat(64)] }) }
    if (query.includes('accountFilter')) return Response.json({ data: { accounts: [{ name: 'cashcow' }], addressByAccount: { orchard: 'uregtest1payer' } } })
    if (query.includes('synchronize')) return Response.json({ data: { synchronize: 101 } })
    assert.deepEqual(variables.payment.recipients, [{ address, amount: '0.125', memo }, { address: 'uregtest1author', amount: '0.001', memo }])
    pays++
    return Response.json({ data: { pay: 'a'.repeat(64) } })
  })
  await assert.rejects(runRegtest(db, 'pay', 'wrong-board', uri.replace(address, 'uregtest1other')), /changed/)
  await assert.rejects(runRegtest(db, 'pay', 'wrong-author', uri.replace('uregtest1author', 'uregtest1other')), /author/)
  assert.equal(await runRegtest(db, 'pay', 'one', uri), 'a'.repeat(64))
  assert.equal(await runRegtest(db, 'pay', 'one', uri), 'a'.repeat(64))
  await assert.rejects(runRegtest(db, 'mine', 'one'), /another action/)
  assert.equal(pays, 1)
  assert.equal(mines, 0)
  await runRegtest(db, 'mine', 'two')
  await runRegtest(db, 'mine', 'two')
  assert.equal(mines, 1)
  validGenesis = false
  await assert.rejects(runRegtest(db, 'mine', 'three'), /regtest chain/)
  assert.equal(mines, 1)
  assert.deepEqual(await syncStatus(db, 100000), { height: 101, confirmedHeight: 100, fresh: true })
  assert.equal((await syncStatus(db, 190001)).fresh, false)
  await db.updateTable('wallet_sync').set({ address: 'u1mainnet' }).execute()
  await assert.rejects(runRegtest(db, 'mine', 'three'), /unavailable/)
})
