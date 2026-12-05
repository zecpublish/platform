import type { Transaction } from 'kysely'
import type { Database } from '..'
import { parsePoll } from '../../lib/board'
import { findPostById, findPostByTxid, insertPost } from './posts.repository'

export interface BoardPayment {
  block_height: number
  memo: string
  amount: number
  datetime: string
  txid: string
}

function normalizeMemo(memo: string) {
  // Early ZECpages clients put a base64-encoded command (or command prefix) in the memo.
  const [prefix] = memo.split(/\s/, 1)
  if (!/^[\w+/=-]+$/.test(prefix)) return memo
  const decoded = Buffer.from(prefix, 'base64').toString('utf8')
  return /^(LIKE|REPLY|VOTE|POLL|BOARD)::/i.test(decoded) ? decoded + memo.slice(prefix.length) : memo
}

export function publishableMemo(raw: string) {
  const memo = normalizeMemo(raw.trim())
  return memo && !memo.includes('drive.google') && !/^(SUBSCRIBE|FILTER)::/i.test(memo) ? memo : null
}

const boardPrefix = /^BOARD::\s*(\w+)(?:\s+|$)/i

export function previewPost(raw: string) {
  const memo = publishableMemo(raw)
  if (!memo) return null
  const prefix = boardPrefix.exec(memo)
  const content = memo.slice(prefix?.[0].length ?? 0).trim()
  if (!content || /^(LIKE|VOTE|REPLY|SUBSCRIBE|FILTER)::/i.test(content)) return null
  const body = /^POLL::/i.test(content) ? parsePoll(content)?.question : content
  return body ? { body, board: prefix?.[1].toLowerCase() ?? null } : null
}

async function target(db: Transaction<Database>, reference: string) {
  const post = await findPostByTxid(db, reference)
  if (post || !/^\d{1,15}$/.test(reference)) return post
  return findPostById(db, Number(reference))
}

// A false return allows same-block references to be retried after their parent is inserted.
export async function applyPayment(db: Transaction<Database>, payment: BoardPayment): Promise<boolean> {
  const memo = publishableMemo(payment.memo)
  if (!memo) return true
  const vote = /^VOTE::\s*([\w-]+)\s*::\s*([1-4])$/i.exec(memo)
  const like = /^LIKE::\s*([\w-]+)$/i.exec(memo)
  if (/^(LIKE|VOTE)::/i.test(memo)) {
    if (!vote && !like) return true
    const post = await target(db, (vote ?? like)![1])
    if (!post?.txid) return false
    if (vote) {
      const option = Number(vote[2])
      if (post.ispoll && parsePoll(post.memo)?.options.some(o => o.number === option)) {
        await db.insertInto('votes').values({ block_height: payment.block_height, txid: payment.txid, poll_id: post.id, poll_txid: post.txid, option })
          .onConflict(c => c.column('txid').doNothing()).execute()
      }
    } else {
      const inserted = await db.insertInto('likes')
        .values({ block_height: payment.block_height, txid: payment.txid, post_id: post.id, post_txid: post.txid })
        .onConflict(c => c.column('txid').doNothing()).returning('id').executeTakeFirst()
      if (inserted) await db.updateTable('board_posts').where('id', '=', post.id)
        .set(eb => ({ likes: eb('likes', '+', 1), amount: eb('amount', '+', payment.amount) })).execute()
    }
    return true
  }

  if (await findPostByTxid(db, payment.txid)) return true
  const poll = parsePoll(memo)
  const board = boardPrefix.exec(memo)
  const content = memo.slice(board?.[0].length ?? 0)
  if (/^POLL::/i.test(content) && !poll) return true
  const reply = /^REPLY::([\w-]+)(?:\s+|$)/i.exec(content)
  const parent = reply ? await target(db, reply[1]) : undefined
  if (reply && !parent) return false
  const replyAddress = /\b(?:zs[a-z0-9]{76}|u1[a-z0-9]{211}|u1[a-z0-9]{104})\b/i.exec(memo)
  await insertPost(db, { ...payment, memo, ispoll: poll ? 1 : 0, board_name: board?.[1].toLowerCase() ?? parent?.board_name,
    reply_to_post: parent?.id, reply_zaddr: replyAddress?.[0] })
  if (parent) await db.updateTable('board_posts').where('id', '=', parent.id)
    .set(eb => ({ reply_count: eb('reply_count', '+', 1) })).execute()
  return true
}
