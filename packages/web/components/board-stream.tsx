'use client'

import { useQuery } from '@tanstack/react-query'
import { fetchBoardNames } from '@/app/z/actions'
import Feed from '@/app/z/feed'
import CreatePost from './create-post'
import { BoardPage } from './board-ui/board-page'
import { useBoardConnected } from './board-updates'
import type { ReactNode } from 'react'

export function BoardStream({ board, initialBoards, pinned }: { board?: string, initialBoards: string[], pinned?: ReactNode }) {
  const connected = useBoardConnected()
  const { data: boards } = useQuery({ queryKey: ['board-names'], initialData: initialBoards,
    queryFn: () => fetchBoardNames(), refetchInterval: connected ? false : 15000 })
  return <BoardPage board={board} editor={<CreatePost key={board} boardName={board} boards={boards} />}
    pinned={pinned} feed={<Feed boardname={board} boards={boards} />} />
}
