import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { WebSocketServer, type WebSocket } from 'ws'
import { openDb } from '../data'
import { indexWallet } from '../data/wallet/indexer'
import { getPendingPosts } from '../data/board_posts/posts.repository'
import type { BoardUpdate } from '../lib/board-events'

async function until(check: () => boolean) {
  const end = Date.now() + 5000
  while (!check()) {
    assert.ok(Date.now() < end, 'Timed out waiting for wallet event')
    await delay(10)
  }
}

test('wallet subscription drives mempool and block commits, falls back and catches up on reconnect', async t => {
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0, path: '/subscriptions' })
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  let connections = 0
  let notify: ((kind: string, height?: number) => void) | undefined
  let active: WebSocket | undefined
  server.on('connection', socket => {
    assert.equal(socket.protocol, 'graphql-transport-ws')
    active = socket
    socket.on('message', data => {
      const frame = JSON.parse(data.toString())
      if (frame.type === 'connection_init') {
        assert.deepEqual(frame.payload, { authToken: 'test-token' })
        socket.send(JSON.stringify({ type: 'connection_ack' }))
      }
      if (frame.type === 'subscribe') {
        assert.deepEqual(frame.payload.variables, { account: 1 })
        assert.match(frame.payload.query, /events\(idAccount: \$account\)/)
        connections++
        notify = (kind, height = 0) => socket.send(JSON.stringify({ type: 'next', id: frame.id, payload: {
          data: { events: { type: kind, txid: kind === 'TX' ? 'sample' : '', height } },
        } }))
      }
    })
  })

  const receiver = 'uregtest1mockorchard'
  const tx = { txid: 'sample', value: '0.001', height: 21, time: '2026-01-02T03:04:05Z',
    notes: [{ id: 1, memo: 'From a wallet event', address: receiver, pool: 2, scope: 0, value: '0.001' }] }
  let tip = 20, chainReads = 0, snapshots = 0, inMempool = false
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    const { query } = JSON.parse(String(init.body))
    const addressByAccount = { orchard: receiver, sapling: null, ua: receiver }
    if (query.includes('mutation')) { chainReads++; return Response.json({ data: { synchronize: tip } }) }
    if (query.includes('BoardMempool')) {
      snapshots++
      return Response.json({ data: { addressByAccount, unconfirmedByAccount: inMempool ? [tx] : [] } })
    }
    return Response.json({ data: { addressByAccount, transactionsByAccount: tip >= 21 ? [tx] : [] } })
  })
  const updates: BoardUpdate[] = []
  const controller = new AbortController()
  const db = await openDb(':memory:')
  const run = indexWallet(db, { url: 'http://127.0.0.1:' + address.port + '/graphql', account: 1,
    confirmations: 3, token: 'test-token' }, 250, controller.signal, update => updates.push(update))
  try {
    await until(() => connections === 1 && updates.some(u => u.tip))
    await delay(100)
    const idle = snapshots, before = chainReads
    await delay(600)
    assert.equal(snapshots, idle, 'Healthy subscriptions suppress the short polling interval')
    inMempool = true
    notify!('TX')
    await until(() => updates.some(u => u.pending && !u.confirmed))
    assert.equal((await getPendingPosts(db))[0].body, tx.notes[0].memo)
    assert.equal(chainReads, before)
    // The block can be announced before synchronize returns the new height.
    notify!('BLOCK', 21)
    await until(() => chainReads > before)
    inMempool = false
    tip++
    await until(() => updates.some(u => u.tip && u.pending))
    assert.equal((await getPendingPosts(db))[0].confirmations, 1)
    const afterMining = updates.length
    tip++
    notify!('BLOCK', tip)
    await until(() => updates.slice(afterMining).some(u => u.tip && u.pending && !u.confirmed))
    assert.equal((await getPendingPosts(db))[0].confirmations, 2)
    tip++
    notify!('BLOCK', tip)
    await until(() => updates.some(u => u.confirmed && u.tip))
    assert.equal((await getPendingPosts(db)).length, 0)
    assert.equal((await db.selectFrom('board_posts').select('txid').execute()).length, 1)
    active!.terminate()
    const beforeFallback = chainReads
    await until(() => connections === 1 && chainReads >= beforeFallback + 2)
    await until(() => connections === 2)
    const beforeReconnectTx = snapshots
    notify!('TX')
    await until(() => snapshots > beforeReconnectTx)
  } finally {
    controller.abort()
    await run
    await db.destroy()
    await new Promise<void>(resolve => server.close(() => resolve()))
  }
})
