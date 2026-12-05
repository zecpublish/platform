import { getDb } from '@/data'
import { findPostById, findPostByTxid } from '@/data/board_posts/posts.repository'
import { parsePoll } from '@/lib/board'

export const dynamic = 'force-dynamic'

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const db = await getDb()
  const post = await findPostByTxid(db, params.id) ?? (/^\d{1,15}$/.test(params.id) ? await findPostById(db, Number(params.id)) : undefined)
  const poll = post?.ispoll && parsePoll(post.memo)
  if (!post || !poll) return Response.json({ error: 'Poll not found' }, { status: 404 })
  const counts = await db.selectFrom('votes').where('poll_id', '=', post.id).groupBy('option')
    .select(['option', db.fn.countAll<number>().as('count')]).execute()
  const options = poll.options.map(o => ({ ...o, votes: counts.find(c => c.option === o.number)?.count ?? 0 }))
  return Response.json({ question: poll.question, options, results: { ...Object.fromEntries(options.map(o => [o.label, o.votes])), q: poll.question } })
}
