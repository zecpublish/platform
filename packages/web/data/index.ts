import { Kysely, SqliteDialect, type Generated } from 'kysely'
import SQLite from 'better-sqlite3'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import type { BoardPostsTable } from './board_posts/posts.table'
import type { VotesTable } from './votes/votes.table'
import type { LikesTable } from './likes/likes.table'
import migrations from './migrations'
import { Migrator } from './migrator'

export interface Database {
  board_posts: BoardPostsTable
  votes: VotesTable
  likes: LikesTable
  pending_posts: { txid: string, board: string | null, body: string, block_height: number | null, observed_at: number }
  wallet_sync: { synced_at: number | null, revision: Generated<number>, id: number, account: number, address: string, height: number, tip: number | null, price_schedule: string }
}

export async function openDb(path: string) {
  mkdirSync(dirname(path), { recursive: true })
  const sqlite = new SQLite(path)
  sqlite.pragma('journal_mode = WAL')
  const db = new Kysely<Database>({ dialect: new SqliteDialect({ database: sqlite }) })
  try {
    await new Migrator(db, migrations).migrateToLatestOrThrow()
    return db
  } catch (error) {
    await db.destroy()
    throw error
  }
}

let ready: Promise<Kysely<Database>> | undefined
export function getDb() {
  return ready ??= openDb(process.env.BOARD_DB_PATH || 'db/zecpublish.db').catch(error => {
    ready = undefined
    throw error
  })
}
