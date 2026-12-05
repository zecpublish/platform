'use client'

import { useBoardConnected } from '@/components/board-updates'

import { useQuery } from '@tanstack/react-query'
import { getDecayedPinnedPost } from '@/app/z/actions'
import { BoardPost } from './board-post'
import { addressGradient } from './board-ui/address-gradient'
import type { CSSProperties } from 'react'

export function PinnedAnnouncement({ initial }: { initial: Awaited<ReturnType<typeof getDecayedPinnedPost>> | null }) {
  const connected = useBoardConnected()
  const { data } = useQuery({ queryKey: ['pinned-announcement'], initialData: initial,
    queryFn: async () => (await getDecayedPinnedPost()) ?? null, refetchInterval: connected ? false : 15000 })
  if (!data) return null
  return <section aria-label="Pinned message" className="pinned-message"
    style={{ '--pinned-background': `url("${addressGradient}")` } as CSSProperties}>
    <h2 className="px-4 pt-3 text-sm font-bold text-[#03272d]">Pinned message</h2>
    <BoardPost post={data} />
  </section>
}
