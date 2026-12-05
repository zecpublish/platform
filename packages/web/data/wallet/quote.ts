import type { Kysely } from 'kysely'
import type { Database } from '..'
import { announcementBid, announcementFloor, decayedAmount, suggestedPinBid, zecAmount } from '../../lib/board'
import { findPostByTxid, getDecayedPinned } from '../board_posts/posts.repository'
import { boardPolicy, priceAt, validatePrices } from './pricing'

export function boardQuote(db: Kysely<Database>, boostTxid?: string, now = Date.now()) {
  return db.transaction().execute(async trx => {
    const board = await trx.selectFrom('wallet_sync').selectAll().where('id', '=', 1).executeTakeFirst()
    if (!board || board.tip === null) return null
    const epochs = validatePrices(JSON.parse(board.price_schedule))
    const quoteHeight = (board.tip ?? board.height) + 1
    const post = priceAt(epochs, quoteHeight)
    const winner = await getDecayedPinned(trx, now)
    const bid = announcementBid(winner?.decayed_amount)
    const target = boostTxid ? await findPostByTxid(trx, boostTxid) : undefined
    const targetScore = target ? decayedAmount(target.amount, Number(target.datetime), now) : 0
    const boost = target && target.id !== winner?.id
      ? Math.max(post, bid - targetScore, announcementFloor - target.amount)
      : null
    const announcement = Math.max(post, bid)
    const suggestedAnnouncement = suggestedPinBid(announcement, winner?.decayed_amount)
    const suggestedBoost = boost === null ? null : suggestedPinBid(boost, winner?.decayed_amount, targetScore)
    return {
      zaddr: board.address, viewingKey: boardPolicy(board.address).viewingKey, quoteHeight,
      nextPriceHeight: epochs.find(epoch => epoch.height > quoteHeight)?.height ?? null,
      zats: { post, announcement, suggestedAnnouncement, boost, suggestedBoost, targetScore },
      prices: { post: Number(zecAmount(post)), highlight: Number(zecAmount(announcementFloor)) },
    }
  })
}
