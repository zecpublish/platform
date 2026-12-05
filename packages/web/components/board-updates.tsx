'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { io } from 'socket.io-client'
import { livePath, updateEvent, type BoardUpdate } from '@/lib/board-events'

const Connected = createContext(false)
export const useBoardConnected = () => useContext(Connected)

export function BoardUpdates({ children }: { children: ReactNode }) {
  const [connected, setConnected] = useState(false)
  const client = useQueryClient()
  const router = useRouter()
  useEffect(() => {
    const socket = io({ path: livePath, addTrailingSlash: false, transports: ['websocket'], autoConnect: false })
    function refresh({ confirmed, pending, tip }: BoardUpdate) {
      void client.invalidateQueries({ predicate: ({ queryKey: [key] }) => {
        switch (key) {
          case 'board': return confirmed || pending
          case 'board-wallet': return confirmed || tip
          case 'board-sync-status': return tip
          case 'board-names':
          case 'poll':
          case 'replies':
          case 'pinned-announcement': return confirmed
          default: return false
        }
      } })
      if (confirmed && window.location.pathname.startsWith('/z/post/')) router.refresh()
    }
    socket.on(updateEvent, refresh)
    socket.on('connect', () => {
      setConnected(true)
      // The database also covers commits missed between the initial fetch and a (re)connection.
      refresh({ confirmed: true, pending: true, tip: true })
    })
    socket.on('disconnect', () => setConnected(false))
    socket.connect()
    return () => { socket.removeAllListeners(); socket.disconnect() }
  }, [client, router])
  return <Connected.Provider value={connected}>{children}</Connected.Provider>
}
