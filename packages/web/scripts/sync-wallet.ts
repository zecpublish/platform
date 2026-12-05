import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { livePath, updateEvent } from '../lib/board-events'
import { getDb } from '../data'
import { indexWallet } from '../data/wallet/indexer'
import { syncBoard, walletConfig } from '../data/wallet/zkool'

async function main() {
  const config = walletConfig()
  const interval = Number(process.env.BOARD_SYNC_INTERVAL_MS ?? 5000)
  if (!Number.isSafeInteger(interval) || interval < 250) throw new Error('BOARD_SYNC_INTERVAL_MS must be at least 250')
  const db = await getDb()
  try {
    if (process.argv.includes('--once')) {
      await syncBoard(db, config)
      return
    }
    const http = createServer((_req, res) => res.writeHead(404).end())
    const io = new Server(http, { path: livePath, addTrailingSlash: false, serveClient: false, transports: ['websocket'] })
    const controller = new AbortController()
    const stop = () => controller.abort()
    process.once('SIGINT', stop)
    process.once('SIGTERM', stop)
    try {
      await new Promise<void>((resolve, reject) => {
        http.once('error', reject)
        http.listen(Number(process.env.BOARD_LIVE_PORT ?? 3101), process.env.BOARD_LIVE_BIND || '127.0.0.1', resolve)
      })
      await indexWallet(db, config, interval, controller.signal, update => io.emit(updateEvent, update))
    } finally {
      process.off('SIGINT', stop)
      process.off('SIGTERM', stop)
      await io.close()
    }
  } finally {
    await db.destroy()
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1 })
