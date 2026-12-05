import type { BoardUpdate } from '../../lib/board-events'
import type { Kysely } from 'kysely'
import type { Database } from '..'
import { applyPayment, previewPost, type BoardPayment } from '../board_posts/posts.model'
import { boardPolicy, priceAt, validatePrices, scheduleThrough, type PriceEpoch } from './pricing'

interface Note {
  pool: number
  scope: number
  address: string | null
  value: string
  memo: string | null
}
interface PendingTx { txid: string, value: string, notes: Note[] }
interface WalletTx extends PendingTx { height: number, time: string, notes: (Note & { id: number })[] }
interface History {
  addressByAccount: { ua: string | null, orchard: string | null, sapling: string | null }
  transactionsByAccount: WalletTx[]
}
export interface WalletConfig { url: string, account: number, confirmations: number, token?: string, subscriptionUrl?: string, schedule?: PriceEpoch[] }

export function walletConfig(): WalletConfig {
  const account = Number(process.env.ZKOOL_ACCOUNT_ID)
  const confirmations = Number(process.env.BOARD_CONFIRMATIONS ?? 10)
  if (!Number.isSafeInteger(account) || account < 1)
    throw new Error('ZKOOL_ACCOUNT_ID must be the positive numeric ID of the board account. For a mainnet import, run wallet:provision and put its printed ZKOOL_ACCOUNT_ID line in your deployment .env.')
  if (!Number.isSafeInteger(confirmations) || confirmations < 1) throw new Error('Invalid BOARD_CONFIRMATIONS')
  return { url: process.env.ZKOOL_GRAPHQL_URL || 'http://127.0.0.1:18081/graphql', account, confirmations, token: process.env.ZKOOL_TOKEN, subscriptionUrl: process.env.ZKOOL_SUBSCRIPTIONS_URL || undefined }
}

export async function graphql<T>(config: Pick<WalletConfig, 'url' | 'token'>, query: string, variables: Record<string, unknown>, timeout = 120_000) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (config.token) headers.Authorization = 'Bearer ' + config.token
  const response = await fetch(config.url, {
    method: 'POST', headers, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(timeout),
  })
  if (!response.ok) throw new Error('ZKool HTTP ' + response.status)
  const { data, errors } = await response.json()
  if (errors?.length || !data) throw new Error('ZKool: ' + (errors?.[0]?.message ?? 'missing data'))
  return data as T
}

// ZKool serializes BigDecimal ZEC with scale 8, sometimes in scientific notation.
function zatoshis(value: string) {
  const match = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(value)
  if (!match) throw new Error('Invalid ZKool amount')
  const fraction = match[3] ?? ''
  const scale = 8 + Number(match[4] ?? 0) - fraction.length
  if (scale < 0 || scale > 32) throw new Error('Unexpected ZKool decimal scale')
  return BigInt(match[1] + match[2] + fraction) * BigInt(10) ** BigInt(scale)
}

function boardOutputs(tx: PendingTx, addresses: History['addressByAccount'], minimum: number) {
  const values = tx.notes.map(note => zatoshis(note.value))
  const total = values.reduce((sum, value) => sum + value, 0n)
  if (total <= 0n || total !== zatoshis(tx.value) || values.some(v => v < 0n)) return []
  const outputs: { memo: string, amount: number, txid: string }[] = []
  for (const [i, note] of tx.notes.entries()) {
    if (!note.memo || note.scope !== 0 || !note.address) continue
    const receiver = note.pool === 1 ? addresses.sapling : (note.pool === 2 || note.pool === 3) ? addresses.orchard : null
    if (note.address !== receiver) continue
    const amount = Number(values[i])
    if (!Number.isSafeInteger(amount) || amount < minimum) continue
    outputs.push({ memo: note.memo, amount, txid: outputs.length ? tx.txid + '-' + (outputs.length + 1) : tx.txid })
  }
  return outputs
}

function minedPayments(history: History, from: number, tip: number, epochs: PriceEpoch[]) {
  const blocks = new Map<number, BoardPayment[]>()
  for (const tx of history.transactionsByAccount.sort((a, b) => a.height - b.height || a.txid.localeCompare(b.txid))) {
    if (!Number.isSafeInteger(tx.height)) throw new Error('Invalid transaction block height')
    if (tx.height < from || tx.height > tip) continue
    tx.notes.sort((a, b) => a.id - b.id)
    const outputs = boardOutputs(tx, history.addressByAccount, priceAt(epochs, tx.height))
    if (!outputs.length) continue
    const timestamp = Date.parse(/(?:Z|[+-]\d\d:\d\d)$/.test(tx.time) ? tx.time : tx.time + 'Z')
    if (!Number.isFinite(timestamp)) throw new Error('Invalid ZKool transaction time')
    const payments = blocks.get(tx.height) ?? []
    blocks.set(tx.height, payments)
    for (const output of outputs) payments.push({ ...output, block_height: tx.height, datetime: String(Math.floor(timestamp / 1000)) })
  }
  return blocks
}

function readMempool(config: WalletConfig) {
  return graphql<Pick<History, 'addressByAccount'> & { unconfirmedByAccount: PendingTx[] }>(config, `
    query BoardMempool($account: Int!) {
      addressByAccount(idAccount: $account) { ua sapling orchard }
      unconfirmedByAccount(idAccount: $account) { txid value notes { pool scope address value memo } }
    }`, { account: config.account }, 5000)
}

function previewRow(output: { txid: string, memo: string }, block_height: number | null, observed_at: number) {
  const post = previewPost(output.memo)
  return post ? { txid: output.txid, ...post, block_height, observed_at } : undefined
}

// TX notifications carry no ordering or replay guarantee. Read the current account snapshot
// once per burst, retaining mined previews until the block sync confirms them.
export async function syncMempool(db: Kysely<Database>, config: WalletConfig): Promise<BoardUpdate | undefined> {
  const state = await db.selectFrom('wallet_sync').selectAll().where('id', '=', 1).executeTakeFirst()
  if (!state) return syncBoard(db, config)
  if (state.account !== config.account) throw new Error('Board database belongs to another account')
  const { addressByAccount, unconfirmedByAccount } = await readMempool(config)
  if (state.address !== addressByAccount.orchard && state.address !== addressByAccount.ua)
    throw new Error('Configured board receiving address has changed')
  const minimum = priceAt(JSON.parse(state.price_schedule), (state.tip ?? state.height) + 1)
  const now = Date.now()
  const rows = unconfirmedByAccount.flatMap(tx => boardOutputs(tx, addressByAccount, minimum))
    .map(output => previewRow(output, null, now)).filter(row => row !== undefined)
  return db.transaction().execute(async trx => {
    const claimed = await trx.updateTable('wallet_sync').set({ revision: state.revision + 1 })
      .where('id', '=', 1).where('revision', '=', state.revision).returning('id').executeTakeFirst()
    if (!claimed) return
    const old = await trx.selectFrom('pending_posts').selectAll().where('block_height', 'is', null).execute()
    const previous = new Map(old.map(post => [post.txid, post]))
    let changed = false
    for (const row of rows) {
      const was = previous.get(row.txid)
      previous.delete(row.txid)
      // A replayed mempool event can arrive after this tx is mined.
      if (!was && await trx.selectFrom('board_posts').select('id').where('txid', '=', row.txid).executeTakeFirst()) continue
      const saved = await trx.insertInto('pending_posts').values(row).onConflict(c => c.column('txid')
        .doUpdateSet(row).where('pending_posts.block_height', 'is', null)).returning('txid').executeTakeFirst()
      if (saved && (!was || was.body !== row.body || was.board !== row.board || now - was.observed_at >= 90_000)) changed = true
    }
    for (const txid of previous.keys()) await trx.deleteFrom('pending_posts').where('txid', '=', txid).execute()
    if (changed || previous.size) return { tip: false, pending: true, confirmed: false }
  })
}

export async function syncBoard(db: Kysely<Database>, config: WalletConfig): Promise<BoardUpdate | undefined> {
  const state = await db.selectFrom('wallet_sync').selectAll().where('id', '=', 1).executeTakeFirst()
  if (state && state.account !== config.account) throw new Error('Board database belongs to another account')
  const from = (state?.height ?? 0) + 1
  const { synchronize } = await graphql<{ synchronize: number }>(config,
    'mutation SyncBoard($account: Int!) { synchronize(idAccounts: [$account]) }', { account: config.account })
  if (!Number.isSafeInteger(synchronize) || synchronize < 0) throw new Error('Invalid ZKool sync height')
  const height = Math.max(0, synchronize - config.confirmations + 1)
  const history = await graphql<History>(config, `
    query BoardHistory($account: Int!, $from: Int!) {
      addressByAccount(idAccount: $account) { ua sapling orchard }
      transactionsByAccount(idAccount: $account, height: $from) {
        txid height time value notes { id pool scope address value memo }
      }
    }`, { account: config.account, from })
  const { ua, orchard } = history.addressByAccount
  if (!orchard) throw new Error('Board account requires an Orchard receiver')
  // ZKool encodes this as an Orchard-only Unified Address, also used by Ironwood.
  const address = orchard
  if (state && state.address !== address && state.address !== ua) throw new Error('Configured board receiving address has changed')
  const epochs = validatePrices(config.schedule ?? boardPolicy(address).prices)
  const schedule = scheduleThrough(epochs, Infinity)
  if (state && scheduleThrough(JSON.parse(state.price_schedule), state.height) !== scheduleThrough(epochs, state.height))
    throw new Error('Price schedule conflicts with already indexed blocks')
  if (state && height < state.height) throw new Error('Wallet is behind the board checkpoint')
  const blocks = minedPayments(history, from, synchronize, epochs)
  let mempool: PendingTx[] | undefined
  try {
    mempool = (await readMempool(config)).unconfirmedByAccount
  } catch (error) {
    console.warn('Board mempool preview unavailable:', error instanceof Error ? error.message : 'wallet error')
  }
  const mined = new Set(history.transactionsByAccount.map(tx => tx.txid))
  const previews: Database['pending_posts'][] = []
  const observed_at = Date.now()
  function preview(output: { txid: string, memo: string }, block_height: number | null) {
    const row = previewRow(output, block_height, observed_at)
    if (row) previews.push(row)
  }
  const minimum = priceAt(epochs, synchronize + 1)
  for (const tx of mempool ?? []) {
    if (!mined.has(tx.txid)) for (const output of boardOutputs(tx, history.addressByAccount, minimum)) preview(output, null)
  }
  return db.transaction().execute(async trx => {
    // Claim this checkpoint in the same transaction as all derived rows and counters.
    const checkpoint = { synced_at: Date.now(), revision: (state?.revision ?? 0) + 1, address, height, tip: synchronize, price_schedule: schedule }
    const claimed = await trx.insertInto('wallet_sync').values({ id: 1, account: config.account, ...checkpoint })
      .onConflict(c => c.column('id').doUpdateSet(checkpoint).where('wallet_sync.height', '=', state?.height ?? -1)
        .where('wallet_sync.revision', '=', state?.revision ?? 0).where('wallet_sync.account', '=', config.account).where('wallet_sync.address', '=', state?.address ?? address))
      .returning('id').executeTakeFirst()
    if (!claimed) return
    let confirmed = false
    for (const [minedHeight, payments] of blocks) {
      if (minedHeight > height) {
        for (const payment of payments) preview(payment, minedHeight)
        continue
      }
      confirmed = true
      let pending = payments
      while (pending.length) {
        const unresolved: BoardPayment[] = []
        for (const payment of pending) {
          if (!await applyPayment(trx, payment)) unresolved.push(payment)
        }
        if (unresolved.length === pending.length) break
        pending = unresolved
      }
    }
    const previous = await trx.selectFrom('pending_posts').selectAll().execute()
    // A failed snapshot is not evidence that an unmined payment disappeared.
    if (!mempool) previews.push(...previous.filter(p => p.block_height === null && observed_at - p.observed_at < 90_000 &&
      !mined.has(p.txid) && !mined.has(p.txid.replace(/-\d+$/, ''))))
    const previousById = new Map(previous.map(post => [post.txid, post]))
    const pending = previous.length !== previews.length || previews.some(post => {
      const old = previousById.get(post.txid)
      return !old || old.board !== post.board || old.body !== post.body || old.block_height !== post.block_height ||
        (post.block_height !== null && state?.tip !== synchronize)
    })
    await trx.deleteFrom('pending_posts').execute()
    for (const post of previews) await trx.insertInto('pending_posts').values(post)
      .onConflict(c => c.column('txid').doNothing()).execute()
    const recovered = !!state && (!state.synced_at || observed_at - state.synced_at >= 90_000)
    const tip = state?.tip !== synchronize || state?.height !== height || state?.price_schedule !== schedule || recovered
    if (tip || confirmed || pending) return { tip, pending: pending || (recovered && previews.length > 0), confirmed }
  })
}
