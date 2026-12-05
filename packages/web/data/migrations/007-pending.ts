import { Kysely } from 'kysely'

export async function up(db: Kysely<any>) {
  await db.schema.alterTable('wallet_sync').addColumn('revision', 'integer', c => c.notNull().defaultTo(0)).execute()
  await db.schema.createTable('pending_posts')
    .addColumn('txid', 'text', c => c.primaryKey())
    .addColumn('board', 'text')
    .addColumn('body', 'text', c => c.notNull())
    .addColumn('block_height', 'integer')
    .addColumn('observed_at', 'integer', c => c.notNull()).execute()
}

export async function down(db: Kysely<any>) {
  await db.schema.dropTable('pending_posts').execute()
  await db.schema.alterTable('wallet_sync').dropColumn('revision').execute()
}
