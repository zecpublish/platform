import type { Kysely } from 'kysely'
import type { Database } from '..'
import type { BoardUpdate } from '../../lib/board-events'
import { syncBoard, syncMempool, type WalletConfig } from './zkool'
import { watchWallet } from './subscriptions'

// Events arriving during a database pass schedule one follow-up. A full pass also
// reconciles the mempool, so it supersedes already queued TX notifications.
export async function indexWallet(db: Kysely<Database>, config: WalletConfig, fallbackMs: number,
  signal: AbortSignal, publish: (update: BoardUpdate) => void) {
  let subscribed = false
  let nextFull = 0
  let retryAfter = 0
  let pending = false
  let wake = () => {}
  const stream = watchWallet(config, signal, connected => {
    subscribed = connected
    if (connected) console.info('Subscribed to ZKool wallet events for board account', config.account)
    nextFull = 0
    wake()
  }, kind => {
    if (kind === 'BLOCK') nextFull = 0
    else pending = true
    wake()
  })
  const stop = () => wake()
  signal.addEventListener('abort', stop, { once: true })
  try {
    while (!signal.aborted) {
      const now = Date.now()
      const full = now >= nextFull
      if (now >= retryAfter && (full || pending)) {
        pending = false
        if (full) nextFull = Infinity
        try {
          const update = await (full ? syncBoard(db, config) : syncMempool(db, config))
          if (update) publish(update)
          if (full) nextFull = Math.min(nextFull, Date.now() + (subscribed ? 60000 : fallbackMs))
        } catch (error) {
          console.error('Board sync failed:', error instanceof Error ? error.message : 'wallet error')
          nextFull = 0
          retryAfter = Date.now() + Math.max(fallbackMs, 5000)
        }
        continue
      }
      const until = Math.max(retryAfter, pending ? now : nextFull)
      await new Promise<void>(resolve => {
        const timer = setTimeout(resolve, Math.max(0, until - now))
        wake = () => { clearTimeout(timer); resolve() }
      })
    }
  } finally {
    signal.removeEventListener('abort', stop)
    await stream
  }
}
