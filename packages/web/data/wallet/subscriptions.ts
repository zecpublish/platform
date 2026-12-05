import { createClient } from 'graphql-ws'
import { setTimeout as delay } from 'node:timers/promises'
import type { WalletConfig } from './zkool'

const query = 'subscription BoardEvents($account: Int!) { events(idAccount: $account) { type height txid } }'

export async function watchWallet(config: WalletConfig, signal: AbortSignal,
  onConnection: (connected: boolean) => void, onEvent: (kind: 'TX' | 'BLOCK', height: number) => void) {
  const url = new URL(config.subscriptionUrl ?? '/subscriptions', config.url)
  if (url.protocol === 'http:') url.protocol = 'ws:'
  if (url.protocol === 'https:') url.protocol = 'wss:'
  let retryMs = 1000
  while (!signal.aborted) {
    let connectedAt = 0
    const client = createClient({
      url: url.href, retryAttempts: 0, connectionAckWaitTimeout: 8000,
      connectionParams: config.token ? { authToken: config.token } : undefined,
      on: { connected: () => { connectedAt = Date.now(); onConnection(true) } },
    })
    const stop = () => { void client.dispose(); client.terminate() }
    signal.addEventListener('abort', stop, { once: true })
    try {
      for await (const result of client.iterate<{ events: { type: string, txid: string, height: number } }>({
        query, variables: { account: config.account },
      })) {
        if (result.errors?.length) throw new Error('ZKool rejected the wallet event subscription')
        const event = result.data?.events
        if (event?.type === 'BLOCK' || (event?.type === 'TX' && event.txid)) onEvent(event.type, event.height)
      }
    } catch {
      if (!signal.aborted) console.warn('ZKool event stream unavailable. Retrying with wallet polling active.')
    } finally {
      signal.removeEventListener('abort', stop)
      await client.dispose()
      if (connectedAt) onConnection(false)
    }
    if (connectedAt && Date.now() - connectedAt >= 30000) retryMs = 1000
    if (!signal.aborted) await delay(retryMs, undefined, { signal }).catch(() => {})
    retryMs = Math.min(30000, retryMs * 2)
  }
}
