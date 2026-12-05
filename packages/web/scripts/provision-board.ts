import { readFileSync, statSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { openDb } from '../data'
import { boardPolicy, scheduleThrough, validatePrices } from '../data/wallet/pricing'
import { graphql } from '../data/wallet/zkool'

type BoardConfig = {
  mainnet?: { viewingKey?: string | null, birthdayHeight?: number, indexedThroughHeight?: number | null }
  vk?: string
  birth_height?: number
  indexedThroughHeight?: number | null
}

export async function provisionBoard(config: BoardConfig, url?: string, token?: string, dbPath = 'db/zecpublish.db') {
  const key = config.mainnet ? config.mainnet.viewingKey : config.vk
  const birthday = config.mainnet ? config.mainnet.birthdayHeight : config.birth_height
  const cutoff = config.mainnet ? config.mainnet.indexedThroughHeight : config.indexedThroughHeight
  if (typeof key !== 'string' || !/^uview1[023456789acdefghjklmnpqrstuvwxyz]+$/.test(key))
    throw new Error('Supply a mainnet unified full viewing key in mainnet.viewingKey or legacy vk.')
  if (birthday !== undefined && (!Number.isInteger(birthday) || birthday < 0 || birthday > 2147483647))
    throw new Error('The board birthday must be a nonnegative GraphQL block height.')
  if (!url) throw new Error('Set ZKOOL_GRAPHQL_URL to the mainnet board wallet endpoint.')
  if (cutoff != null) {
    if (!Number.isInteger(cutoff) || cutoff < 0 || cutoff >= 2147483647)
      throw new Error('indexedThroughHeight must be a nonnegative block height.')
    if (!statSync(dbPath, { throwIfNoEntry: false })?.isFile())
      throw new Error('Mount the existing board database before setting indexedThroughHeight.')
  }
  const wallet = { url, token }
  const name = 'zpublish-board'
  const { accounts } = await graphql<{ accounts: { id: number, birth: number }[] }>(wallet,
    'query BoardAccounts($name: String!) { accounts(accountFilter: {name: $name}) { id birth } }', { name })
  if (accounts.length > 1) throw new Error('Multiple ZKool accounts are named zpublish-board. Resolve the duplicate names before importing.')
  let id = accounts[0]?.id
  if (id === undefined) {
    const result = await graphql<{ createAccount: number }>(wallet,
      'mutation ImportBoard($account: NewAccount!) { createAccount(newAccount: $account) }',
      { account: { name, key, birth: birthday ?? 1, aindex: 0, useInternal: false } })
    id = result.createAccount
  }
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('ZKool returned an invalid board account ID.')
  const verified = await graphql<{ unifiedFullViewingKey: string, addressByAccount: { orchard: string | null } }>(wallet,
    'query VerifyBoard($id: Int!) { unifiedFullViewingKey(idAccount: $id) addressByAccount(idAccount: $id) { orchard } }', { id })
  if (verified.unifiedFullViewingKey !== key) throw new Error('The zpublish-board account has a different viewing key.')
  if (!verified.addressByAccount?.orchard?.startsWith('u1')) throw new Error('The board account needs a mainnet Orchard receiver.')
  if (accounts.length && birthday !== undefined && accounts[0].birth > birthday)
    throw new Error('The existing account birthday is later than the configured board birthday. Check its scan history.')
  if (cutoff != null) {
    const { currentHeight } = await graphql<{ currentHeight: number }>(wallet, 'query BoardTip { currentHeight }', {})
    if (!Number.isSafeInteger(currentHeight) || cutoff > currentHeight)
      throw new Error('indexedThroughHeight exceeds the reported chain height.')
    const address = verified.addressByAccount.orchard
    const db = await openDb(dbPath)
    try {
      await db.transaction().execute(async trx => {
        const inserted = await trx.insertInto('wallet_sync').values({ id: 1, account: id, address, height: cutoff,
          tip: null, price_schedule: scheduleThrough(validatePrices(boardPolicy(address).prices), cutoff) })
          .onConflict(c => c.column('id').doNothing()).returning('id').executeTakeFirst()
        if (inserted) {
          if (!await trx.selectFrom('board_posts').select('id').limit(1).executeTakeFirst())
            throw new Error('The board database has no posts. Omit indexedThroughHeight for a full replay.')
        } else {
          const saved = await trx.selectFrom('wallet_sync').selectAll().where('id', '=', 1).executeTakeFirstOrThrow()
          if (saved.account !== id || saved.address !== address || saved.height < cutoff)
            throw new Error('The existing board checkpoint conflicts with this import. Its account and height have been preserved.')
        }
      })
    } finally {
      await db.destroy()
    }
  }
  return id
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [file, ...extra] = process.argv.slice(2)
    if (extra.length) throw new Error('Usage: wallet:provision [board-config.json | -]')
    const source = file === '-' ? 0 : file ?? new URL('../public/board-policy.json', import.meta.url)
    const config = JSON.parse(readFileSync(source, 'utf8'))
    const id = await provisionBoard(config, process.env.ZKOOL_GRAPHQL_URL, process.env.ZKOOL_TOKEN, process.env.BOARD_DB_PATH)
    console.log(`ZKOOL_ACCOUNT_ID=${id}`)
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Board provisioning failed')
    process.exitCode = 1
  }
}
