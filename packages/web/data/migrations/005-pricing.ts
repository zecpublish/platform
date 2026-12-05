import { Kysely } from 'kysely'

export async function up(db: Kysely<any>) {
  await db.schema.alterTable('wallet_sync').addColumn('price_schedule', 'text', col => col.notNull().defaultTo('[{"height":0,"zats":100000}]')).execute()
  await db.schema.alterTable('wallet_sync').addColumn('tip', 'integer').execute()
}

export async function down(db: Kysely<any>) {
  await db.schema.alterTable('wallet_sync').dropColumn('tip').execute()
  await db.schema.alterTable('wallet_sync').dropColumn('price_schedule').execute()
}
