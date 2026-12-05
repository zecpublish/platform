import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ThreadReplies } from '@/components/board-ui/thread-replies'
import { BoardPost } from '@/components/board-post'
import { getDb } from '@/data'
import { findPostByTxid, getAllPostsByReplyId } from '@/data/board_posts/posts.repository'

export const dynamic = 'force-dynamic'

export default async function ThreadPage({ params, searchParams }: { params: { id: string }, searchParams: { page?: string } }) {
  const page = Number(searchParams.page ?? 1)
  if (!Number.isSafeInteger(page) || page < 1) notFound()
  const db = await getDb()
  const post = await findPostByTxid(db, params.id)
  if (!post) notFound()
  const replies = await getAllPostsByReplyId(db, (page - 1) * 20, page * 20, params.id) ?? []
  return <div className="board-surface"><main className="mx-auto max-w-3xl space-y-4 px-4 py-10">
    <Link href="/z" className="underline">Memo board</Link>
    <h1 className="text-2xl font-semibold">Board thread</h1>
    <div>
      <BoardPost post={post} showThreadLink={false} />
      <ThreadReplies>{replies.map(reply => <BoardPost nested key={reply.id} post={reply} />)}</ThreadReplies>
    </div>
    <nav aria-label="Reply pages" className="flex gap-4">
      {page > 1 && <Link href={'?page=' + (page - 1)}>Newer replies</Link>}
      {(post.reply_count ?? 0) > page * 20 && <Link href={'?page=' + (page + 1)}>Older replies</Link>}
    </nav>
  </main></div>
}
