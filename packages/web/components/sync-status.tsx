'use client'

import { useQuery } from '@tanstack/react-query'
import { useBoardConnected } from '@/components/board-updates'
import type { syncStatus } from '@/data/wallet/status'

export function SyncStatus() {
  const connected = useBoardConnected()
  const query = useQuery({ queryKey: ['board-sync-status'], refetchInterval: connected ? 30000 : 15000, retry: false,
    queryFn: async () => {
      const response = await fetch('/board/status', { cache: 'no-store' })
      if (!response.ok) throw new Error('Sync status unavailable')
      return await response.json() as Awaited<ReturnType<typeof syncStatus>>
    },
  })
  const height = query.data?.height
  const block = height?.toLocaleString()
  const synced = block !== undefined && query.data?.fresh === true
  const label = query.isError ? 'Unavailable' : synced ? 'Block' : block ? 'Last sync' : 'Syncing…'
  const color = query.isError ? 'bg-[#c83545]' : synced ? 'bg-[var(--board-active-fill)]' : 'bg-[#d19a12]'
  const confirmed = query.data?.confirmedHeight
  const description = query.isError ? 'Sync status unavailable' : synced ? 'Wallet synced' : block ? 'Wallet sync delayed' : 'Waiting for the first wallet sync'
  const detail = [description, block && 'Last reported block ' + block, confirmed != null && 'Confirmed through ' + confirmed.toLocaleString()]
    .filter(Boolean).join(' · ')

  return <span role="status" aria-atomic="true" title={detail}
    className="ml-auto inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-mono text-[13px] font-medium leading-none text-white dark:text-black">
    <span aria-hidden="true" className={'h-3 w-3 shrink-0 rounded-full border border-black ' + color} />
    <span>
      <span className="opacity-80">{label}</span>
      {block && <> <span className="font-semibold tabular-nums">{block}</span></>}
    </span>
  </span>
}
