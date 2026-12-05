import { getDb } from '@/data'
import { getDecayedPinned } from '@/data/board_posts/posts.repository'

export const dynamic = 'force-dynamic'

export async function GET() {
  return Response.json((await getDecayedPinned(await getDb())) ?? null)
}
