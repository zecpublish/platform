'use server'

import { getDb } from '@/data'
import { getAllPostsByReplyId } from '@/data/board_posts/posts.repository'

export async function getReplies({ txid }: { txid: string }) {
  return (await getAllPostsByReplyId(await getDb(), 0, 2, txid)) ?? []
}
