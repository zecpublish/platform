'use client'

import { useBoardConnected } from '@/components/board-updates'

import { useQuery } from '@tanstack/react-query'
import { getDecayedPinnedPost } from '@/app/z/actions'
import { BoardPost } from './board-post'

export function PinnedAnnouncement({ initial }: { initial: Awaited<ReturnType<typeof getDecayedPinnedPost>> | null }) {
  const connected = useBoardConnected()
  const { data } = useQuery({ queryKey: ['pinned-announcement'], initialData: initial,
    queryFn: async () => (await getDecayedPinnedPost()) ?? null, refetchInterval: connected ? false : 15000 })
  if (!data) return null
  return <section aria-label="Pinned announcement">
    <h2 className="mb-1 text-sm font-bold text-black dark:text-emerald-300">Pinned announcement</h2>
    <BoardPost post={data} />
  </section>
}
