import { getDb } from '@/data'
import { getAllPosts } from '@/data/board_posts/posts.repository'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const page = Number(params.get('page') ?? 1)
  if (!Number.isSafeInteger(page) || page < 1) return Response.json({ error: 'Invalid page' }, { status: 400 })
  return Response.json(await getAllPosts(await getDb(), (page - 1) * 20, page * 20, {
    board: params.get('board') ?? undefined, search: params.get('q') ?? undefined,
  }))
}
