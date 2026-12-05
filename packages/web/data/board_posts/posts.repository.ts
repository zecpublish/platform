import { Kysely, sql } from 'kysely'
import { announcementFloor, decayedAmount } from '../../lib/board'
import { Database } from '../index';
import { InsertableBoardPosts, BoardPostsRow } from './posts.table';

export async function insertPost(
  db: Kysely<Database>,
  post: InsertableBoardPosts
): Promise<BoardPostsRow> {
  const insertedPost = await db
    .insertInto('board_posts')
    .values(post)
    .returningAll()
    .executeTakeFirstOrThrow()

  return insertedPost;
}

export async function findPostById(
  db: Kysely<Database>,
  id: number
): Promise<BoardPostsRow | undefined> {
  const user = await db
    .selectFrom('board_posts')
    .where('id', '=', id)
    .selectAll('board_posts')
    .executeTakeFirst()

  return user
}

export async function findPostByTxid(
  db: Kysely<Database>,
  txid: string
): Promise<BoardPostsRow | undefined> {
  const post = await db
    .selectFrom('board_posts')
    .where('txid', '=', txid)
    .selectAll('board_posts')
    .executeTakeFirst()

  return post;
}

export interface BoardFilter { board?: string, search?: string, threadsOnly?: boolean }

function boardPosts(db: Kysely<Database>, filter: BoardFilter) {
  let query = db.selectFrom('board_posts')
  if (filter.board) query = query.where('board_name', '=', filter.board.toLowerCase())
  if (filter.search) query = query.where(sql<boolean>`instr(lower(memo), lower(${filter.search})) > 0`)
  if (filter.threadsOnly) query = query.where('reply_to_post', 'is', null)
  return query
}

export function getAllPosts(db: Kysely<Database>, startIndex: number, endIndex: number, filter: BoardFilter = {}) {
  return boardPosts(db, filter).selectAll().orderBy('id', 'desc')
    .offset(startIndex).limit(endIndex - startIndex).execute()
}

export async function getAllPostsByReplyId(
  db: Kysely<Database>,
  startIndex: number = 0,
  endIndex: number = 20,
  txid: string
): Promise<BoardPostsRow[] | undefined> {
  const post = await findPostByTxid(db, txid);
  if (!post) {
    return undefined;
  }
  const posts = await db
    .selectFrom('board_posts')
    .selectAll()
    .where('reply_to_post', '=', post.id)
    .orderBy('id', 'desc')
    .offset(startIndex)
    .limit(endIndex - startIndex)
    .execute();

  return posts;
}

export async function getPostsCount(db: Kysely<Database>, filter: BoardFilter = {}) {
  const result = await boardPosts(db, filter).select(db.fn.countAll<number>().as('count')).executeTakeFirstOrThrow()
  return result.count
}

export async function getBoardNames(
  db: Kysely<Database>,
): Promise<string[]> {
  const result = await db
    .selectFrom('board_posts')
    .select(sql`DISTINCT board_name`.as('board_name'))
    .execute();

  return result.map((col) => col.board_name).filter((n): n is string => typeof n === 'string')
}



// export async function lockUserById(
//   trx: Transaction<Database>,
//   id: string
// ): Promise<BoardPostsRow | undefined> {
//   return lockUser(trx, 'user_id', id)
// }

// export async function lockUserByEmail(
//   trx: Transaction<Database>,
//   email: string
// ): Promise<BoardPostsRow | undefined> {
//   return lockUser(trx, 'email', email)
// }

// async function lockUser(
//   trx: Transaction<Database>,
//   column: 'user_id' | 'email',
//   value: string
// ): Promise<BoardPostsRow | undefined> {
//   const user = await trx
//     .selectFrom('board_posts')
//     .where(column, '=', value)
//     .selectAll('board_posts')
//     .forUpdate()
//     .executeTakeFirst()

//   return user
// }

export async function getDecayedPinned(db: Kysely<Database>, now = Date.now()) {
  // Subtracting the same current time from every score cannot change their order.
  const winner = await db.selectFrom('board_posts').selectAll()
    .where('amount', '>=', announcementFloor)
    .orderBy(sql<number>`amount + 5 * cast(datetime as integer)`, 'desc')
    .orderBy('amount', 'desc').orderBy('id', 'asc').executeTakeFirst()
  return winner && { ...winner, decayed_amount: decayedAmount(winner.amount, Number(winner.datetime), now) }
}

export function getPendingPosts(db: Kysely<Database>, filter: BoardFilter = {}, now = Date.now()) {
  let query = db.selectFrom('pending_posts as p')
    .leftJoin('wallet_sync as w', join => join.on('w.id', '=', 1))
    .select(['p.txid', 'p.body', 'p.board', 'p.block_height', sql<number | null>`w.tip - p.block_height + 1`.as('confirmations')])
    .where('p.observed_at', '>=', now - 90000)
    .where(eb => eb.not(eb.exists(eb.selectFrom('board_posts').select('id').whereRef('board_posts.txid', '=', 'p.txid'))))
  if (filter.board) query = query.where('p.board', '=', filter.board.toLowerCase())
  if (filter.search) query = query.where(sql<boolean>`instr(lower(p.body), lower(${filter.search})) > 0`)
  return query.orderBy('p.block_height', 'desc').orderBy('p.txid').limit(50).execute()
}
