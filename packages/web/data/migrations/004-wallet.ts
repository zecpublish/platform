import { Kysely } from 'kysely'

export async function up(db: Kysely<any>) {
  await db.schema.alterTable('votes').addColumn('txid', 'text').execute()
  await db.schema.createIndex('votes_txid').unique().on('votes').column('txid').execute()
  await db.schema.createTable('wallet_sync')
    .addColumn('id', 'integer', col => col.primaryKey())
    .addColumn('account', 'integer', col => col.notNull())
    .addColumn('address', 'text', col => col.notNull())
    .addColumn('height', 'integer', col => col.notNull())
    .execute()
}

export async function down(db: Kysely<any>) {
  await db.schema.dropTable('wallet_sync').execute()
  await db.schema.dropIndex('votes_txid').execute()
  await db.schema.alterTable('votes').dropColumn('txid').execute()
}
