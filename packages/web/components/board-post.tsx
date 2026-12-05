import type { BoardPostsRow } from '@/data/board_posts/posts.table'
import ZecPostFeedItem from './social/ZecPostFeedItem'

export function BoardPost({ post, nested = false, showThreadLink = true }: { post: BoardPostsRow, nested?: boolean, showThreadLink?: boolean }) {
  return <ZecPostFeedItem isReply={nested} id={post.id} txid={post.txid} text={post.memo} amount={post.amount}
    createdAt={new Date(Number(post.datetime) * 1000)} boardName={post.board_name ?? undefined}
    likeCount={post.likes} replyCount={showThreadLink ? post.reply_count : undefined} replyToPostId={post.reply_to_post}
    replyZaddr={post.reply_zaddr ?? undefined} />
}
