import { Kysely } from 'kysely'

export async function up(db: Kysely<any>) {
  for (const table of ['board_posts', 'likes', 'votes'])
    await db.schema.alterTable(table).addColumn('block_height', 'integer').execute()
  await db.updateTable('wallet_sync').set({ price_schedule: '[{"height":0,"zats":100000}]' })
    .where('price_schedule', '=', '0:100000').execute()
}

export async function down(db: Kysely<any>) {
  for (const table of ['board_posts', 'likes', 'votes'])
    await db.schema.alterTable(table).dropColumn('block_height').execute()
}
