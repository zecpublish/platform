import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Kysely, SqliteDialect } from 'kysely'
import SQLite from 'better-sqlite3'
import { Migrator } from '../data/migrator'
import migrations from '../data/migrations'
import { openDb } from '../data'
import { boardQuote } from '../data/wallet/quote'
import { syncBoard } from '../data/wallet/zkool'
import { provisionBoard } from '../scripts/provision-board'

test('provisioning a retained board imports only votes after the inclusive cutover height', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'board-cutover-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'zecpublish.db')
  const db3 = new SQLite(file)
  const old = new Kysely({ dialect: new SqliteDialect({ database: db3 }) })
  await new Migrator(old, migrations).migrateToOrThrow('003')
  db3.prepare('INSERT INTO board_posts(id,txid,memo,datetime,amount,ispoll) VALUES (42,?,?,?,100000,1)')
    .run('aa', 'POLL::{"q":"Day?","o1":"Fri","o2":"Sat"}', '1600000000')
  db3.exec("INSERT INTO votes(id,poll_id,poll_txid,option) VALUES (9,42,'aa',1)")
  await old.destroy()

  const key = 'uview1qqqqq'
  const address = 'u1mockorchard'
  const url = 'http://mock.invalid'
  const config = { vk: key, birth_height: 40, indexedThroughHeight: 50 }
  const starts: number[] = []
  let created = 0
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    const { query, variables } = JSON.parse(String(init.body))
    let data
    if (query.includes('query BoardAccounts')) data = { accounts: created ? [{ id: 7, birth: 40 }] : [] }
    else if (query.includes('mutation ImportBoard')) {
      assert.deepEqual(variables.account, { name: 'zpublish-board', key, birth: 40, aindex: 0, useInternal: false })
      created++
      data = { createAccount: 7 }
    } else if (query.includes('query VerifyBoard')) data = { unifiedFullViewingKey: key, addressByAccount: { orchard: address } }
    else if (query.includes('query BoardTip')) data = { currentHeight: 55 }
    else if (query.includes('mutation SyncBoard')) data = { synchronize: 55 }
    else if (query.includes('query BoardMempool')) data = { unconfirmedByAccount: [] }
    else {
      assert.match(query, /query BoardHistory/)
      starts.push(variables.from)
      data = { addressByAccount: { orchard: address }, transactionsByAccount: [50, 51].map(height => ({
        txid: 'vote-' + height, height, time: '2024-01-01T00:00:00', value: '0.001',
        notes: [{ id: 1, pool: 2, scope: 0, address, value: '0.001', memo: 'VOTE::aa::1' }],
      })) }
    }
    return Response.json({ data })
  })

  await assert.rejects(provisionBoard({ mainnet: { viewingKey: null } }, url), /viewing key/)
  await assert.rejects(provisionBoard(config, url, undefined, join(dir, 'missing')), /existing board database/)
  assert.equal(await provisionBoard(config, url, undefined, file), 7)
  await assert.rejects(provisionBoard({ ...config, indexedThroughHeight: 56 }, url, undefined, file), /chain height/)
  const emptyPath = join(dir, 'empty.db')
  const empty = await openDb(emptyPath)
  try {
    await assert.rejects(provisionBoard(config, url, undefined, emptyPath), /no posts/)
    assert.deepEqual(await empty.selectFrom('wallet_sync').selectAll().execute(), [])
  } finally { await empty.destroy() }
  const db = await openDb(file)
  try {
    assert.equal(await boardQuote(db), null)
    await assert.rejects(provisionBoard({ ...config, vk: 'uview1aaaaa' }, url, undefined, file), /different viewing key/)
    await assert.rejects(provisionBoard({ ...config, indexedThroughHeight: 54 }, url, undefined, file), /checkpoint conflicts/)
    await syncBoard(db, { url, account: 7, confirmations: 2 })
    await provisionBoard({ mainnet: { viewingKey: key, birthdayHeight: 40, indexedThroughHeight: 50 } }, url, undefined, file)
    await syncBoard(db, { url, account: 7, confirmations: 2 })
    assert.deepEqual(starts, [51, 55])
    assert.equal(created, 1)
    assert.deepEqual(await db.selectFrom('votes').select(['id', 'txid', 'poll_id']).orderBy('id').execute(),
      [{ id: 9, txid: null, poll_id: 42 }, { id: 10, txid: 'vote-51', poll_id: 42 }])
    assert.equal((await boardQuote(db))?.zaddr, address)
  } finally { await db.destroy() }
})
