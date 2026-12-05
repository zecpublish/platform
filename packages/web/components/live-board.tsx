import { BoardStream } from './board-stream'
import { PinnedAnnouncement } from './pinned-announcement'
import { fetchBoardNames, getDecayedPinnedPost } from '@/app/z/actions'

export async function LiveBoard({ board, showPinned }: { board?: string, showPinned?: boolean }) {
  const [boards, pinned] = await Promise.all([fetchBoardNames(), showPinned ? getDecayedPinnedPost() : undefined])
  return <div className="board-surface"><BoardStream board={board} initialBoards={boards}
    pinned={showPinned && <PinnedAnnouncement initial={pinned ?? null} />} /></div>
}
