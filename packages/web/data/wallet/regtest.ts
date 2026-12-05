import { createHash } from 'node:crypto'
import type { Kysely } from 'kysely'
import type { Database } from '..'
import { parseBidZats, paymentUri, zecAmount } from '../../lib/board'
import { boardQuote } from './quote'

const genesis = '029f11d80ef9765602235e1bc9727e3eb6ba20839319f761fee920d63401e327'
const localHost = /^(localhost|127\.0\.0\.1|\[::1\])(:[0-9]+)?$/i

export function regtestEnabled(host: string | null) {
  return process.env.NODE_ENV === 'development' && process.env.BOARD_REGTEST_CHEATMODE === '1' && localHost.test(host ?? '')
}

export class RegtestError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

type Recipient = { address: string, amount: string, memo: string }

export async function reviewedRecipients(db: Kysely<Database>, uri: string, address: string, minimum: number) {
  if (uri.length > 5000) throw new RegtestError(400, 'Invalid payment link.')
  let link: URL
  try { link = new URL(uri) } catch { throw new RegtestError(400, 'Invalid payment link.') }
  const params = link.searchParams
  const memo = Buffer.from(params.get('memo') ?? '', 'base64url').toString('utf8')
  const amount = parseBidZats(params.get('amount') ?? '')
  if (amount === null || amount < minimum || !address.startsWith('uregtest1') ||
      !memo.trim() || Buffer.byteLength(memo) > 512) throw new RegtestError(400, 'Check the memo and current board price.')
  const author = params.get('address.1') ?? undefined
  if (author) {
    const target = /^(?:LIKE|REPLY)::([\w-]+)(?:\s|$)/i.exec(memo)?.[1]
    const row = target && await db.selectFrom('board_posts').select('reply_zaddr').where('txid', '=', target).executeTakeFirst()
    if (!row || row.reply_zaddr !== author || !/^(uregtest1|zregtestsapling1)/.test(author))
      throw new RegtestError(400, 'Invalid author payment for this post.')
  }
  if (uri !== paymentUri(address, memo, amount, author, minimum))
    throw new RegtestError(409, 'Payment details changed. Open the payment review again.')
  const recipients = [{ address, amount: zecAmount(amount), memo }]
  if (author) recipients.push({ address: author, amount: zecAmount(minimum), memo })
  return recipients
}

async function remote(url: string, payload: object) {
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(120000) })
  if (!response.ok) throw new RegtestError(502, 'Local regtest service returned HTTP ' + response.status + '.')
  return response.json()
}

async function wallet<T>(query: string, variables: object = {}): Promise<T> {
  const reply = await remote(process.env.BOARD_REGTEST_CASHCOW_URL || 'http://127.0.0.1:18082/graphql', { query, variables })
  if (reply.errors?.length || !reply.data) throw new RegtestError(502, 'Cashcow: ' + (reply.errors?.[0]?.message ?? 'No wallet response.'))
  return reply.data
}

async function zebra(method: string, params: number[]) {
  const reply = await remote(process.env.BOARD_REGTEST_ZEBRA_URL || 'http://127.0.0.1:18232', { jsonrpc: '2.0', id: 1, method, params })
  if (reply.error) throw new RegtestError(502, 'Zebra: ' + reply.error.message)
  return reply.result
}

type Receipt = { fingerprint: string, id: string, result: string | null }

// Only enabled local development requests create this table. Claim each intent before the external mutation.
export async function runRegtest(db: Kysely<Database>, action: 'pay' | 'mine', id: string, uri = '') {
  const quote = await boardQuote(db)
  if (!quote?.zaddr.startsWith('uregtest1')) throw new RegtestError(404, 'Regtest tools unavailable.')
  const ledger = db.withTables<{ regtest_requests: Receipt }>()
  await ledger.schema.createTable('regtest_requests').ifNotExists().addColumn('id', 'text', c => c.primaryKey())
    .addColumn('fingerprint', 'text', c => c.notNull()).addColumn('result', 'text').execute()
  const fingerprint = createHash('sha256').update(JSON.stringify([quote.zaddr, action, uri])).digest('hex')
  async function previous() {
    const row = await ledger.selectFrom('regtest_requests').selectAll().where('id', '=', id).executeTakeFirst()
    if (!row) return
    if (row.fingerprint !== fingerprint) throw new RegtestError(409, 'This request belongs to another action.')
    if (!row.result) throw new RegtestError(409, 'This request was already submitted. Check the board before starting another.')
    return row.result
  }
  const saved = await previous()
  if (saved) return saved
  const recipients: Recipient[] = action === 'pay' ? await reviewedRecipients(db, uri, quote.zaddr, quote.zats.post) : []
  if (await zebra('getblockhash', [0]) !== genesis) throw new RegtestError(409, 'Zebra is not on the local regtest chain.')
  if (action === 'pay') {
    const funding = await wallet<{ addressByAccount: { orchard: string | null }, accounts: { name: string }[] }>(
      '{ accounts(accountFilter:{id:1}) { name } addressByAccount(idAccount:1) { orchard } }')
    if (funding.accounts[0]?.name !== 'cashcow' || !funding.addressByAccount?.orchard?.startsWith('uregtest1'))
      throw new RegtestError(409, 'Set up the dedicated regtest cashcow account first.')
    await wallet('mutation { synchronize(idAccounts:[1]) }')
  }
  const claim = await ledger.insertInto('regtest_requests').values({ id, fingerprint, result: null })
    .onConflict(c => c.column('id').doNothing()).returning('id').executeTakeFirst()
  if (!claim) return (await previous())!
  let result: string
  if (action === 'pay') {
    const { pay } = await wallet<{ pay: string }>('mutation($payment:Payment!) { pay(idAccount:1,payment:$payment) }',
      { payment: { recipients } })
    result = pay
  } else {
    const blocks = await zebra('generate', [1])
    result = Array.isArray(blocks) && blocks.length === 1 ? blocks[0] : ''
  }
  if (typeof result !== 'string' || !/^[0-9a-f]{64}$/i.test(result))
    throw new RegtestError(502, 'Regtest submission returned no transaction or block hash. Check the board.')
  await ledger.updateTable('regtest_requests').set({ result }).where('id', '=', id).execute()
  return result
}
