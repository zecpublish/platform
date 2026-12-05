import { getDb } from '@/data'
import { getPostsCount } from '@/data/board_posts/posts.repository'

export const dynamic = 'force-dynamic'

export async function GET() {
  return Response.json(await getPostsCount(await getDb()))
}
