'use server'

import { getAllPosts, getBoardNames, getDecayedPinned, getPendingPosts, getPostsCount } from '@/data/board_posts/posts.repository'
import { getDb } from '@/data'

export default async function getPosts({ pageParam, limit, boardName, search }: {
  pageParam: number, limit: number, boardName?: string, search?: string,
}) {
  const db = await getDb()
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1
  const size = Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, 100) : 20
  const filter = { board: boardName, search, threadsOnly: !search }
  const start = (page - 1) * size
  return db.transaction().execute(async trx => {
    const total = await getPostsCount(trx, filter)
    const posts = await getAllPosts(trx, start, start + size, filter)
    const pending = page === 1 ? await getPendingPosts(trx, filter) : []
    return { posts, pending, nextCursor: start + size < total ? page + 1 : null }
  })
}

export async function getDecayedPinnedPost() {
  return getDecayedPinned(await getDb())
}

export async function fetchBoardNames() {
  return getBoardNames(await getDb())
}
