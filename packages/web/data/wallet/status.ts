import type { Kysely } from 'kysely'
import type { Database } from '..'

export async function syncStatus(db: Kysely<Database>, now = Date.now()) {
  const state = await db.selectFrom('wallet_sync').select(['height', 'tip', 'synced_at']).where('id', '=', 1).executeTakeFirst()
  return {
    height: state?.tip ?? null,
    confirmedHeight: state?.height ?? null,
    fresh: !!state?.synced_at && now - state.synced_at <= 90_000,
  }
}
