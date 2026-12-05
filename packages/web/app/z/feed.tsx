'use client'

import { useBoardConnected } from '@/components/board-updates'

import { useState } from 'react'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import type { BoardPostsRow } from '@/data/board_posts/posts.table'
import { useRouter } from 'next/navigation'
import { FeedTools } from '@/components/board-ui/board-page'
import { BoardSwitcher } from '@/components/board-ui/board-switcher'
import { PendingPosts } from '@/components/board-ui/pending-posts'
import FlatList from '@/components/FlatList'
import { ThreadReplies } from '@/components/board-ui/thread-replies'
import { BoardPost } from '@/components/board-post'
import ZecPostFeedItem from '@/components/social/ZecPostFeedItem'
import getPosts from './actions'
import { getReplies } from './post/[id]/actions'

function FeedItem({ post }: { post: BoardPostsRow }) {
  const replies = useQuery({
    queryKey: ['replies', post.txid, post.reply_count],
    queryFn: () => getReplies({ txid: post.txid! }),
    enabled: !!post.txid && !!post.reply_count,
  })
  return <article className="my-3">
    <BoardPost post={post} />
    {!!post.reply_count && <ThreadReplies>
      {replies.data?.map(reply => <BoardPost nested key={reply.id} post={reply} />)}
    </ThreadReplies>}
  </article>
}

export default function Feed({ boardname, boards }: { boardname?: string, boards: string[] }) {
  const connected = useBoardConnected()
  const router = useRouter()
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const query = useInfiniteQuery({
    queryKey: ['board', boardname, search],
    queryFn: ({ pageParam }) => getPosts({ pageParam, limit: 20, boardName: boardname, search }),
    initialPageParam: 1,
    getNextPageParam: page => page.nextCursor ?? undefined,
    refetchInterval: query => {
      if (!connected) return 15000
      return query.state.data?.pages[0]?.pending.length ? 30000 : 120000
    },
  })
  const posts = query.data?.pages.flatMap(page => page.posts) ?? []
  const pending = query.data?.pages[0]?.pending ?? []
  return <>
    <FeedTools picker={<BoardSwitcher board={boardname} boards={boards}
      onBoard={name => router.push(name ? '/z/' + encodeURIComponent(name) : '/z')} />}
      draft={draft} onDraft={setDraft} onSearch={() => setSearch(draft.trim())} />
    {!query.isError && <PendingPosts posts={pending} />}
    {query.isError && !query.isFetchNextPageError && <p role="status">Could not load posts. <button onClick={() => query.refetch()}>Retry</button></p>}
    {query.isSuccess && posts.length === 0 && <p className="my-5">{search ? 'No matching posts.' : 'No confirmed posts yet.'}</p>}
    <FlatList data={posts} hasNextPage={query.hasNextPage} isFetchingNextPage={query.isFetchingNextPage}
      isLoading={query.isLoading} isFetchNextPageError={query.isFetchNextPageError}
      fetchNextPage={query.fetchNextPage} isFetching={query.isFetching}
      loadingRow={<ZecPostFeedItem isLoading />} renderItem={({ item }) => <FeedItem post={item} />} />
  </>
}
