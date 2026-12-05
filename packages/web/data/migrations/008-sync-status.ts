import { Kysely } from 'kysely'

export async function up(db: Kysely<any>) {
  await db.schema.alterTable('wallet_sync').addColumn('synced_at', 'integer').execute()
}

export async function down(db: Kysely<any>) {
  await db.schema.alterTable('wallet_sync').dropColumn('synced_at').execute()
}
