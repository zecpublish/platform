'use client'

import { InfiniteLoader, List, AutoSizer, CellMeasurer, CellMeasurerCache, WindowScroller } from 'react-virtualized';
import Measure from 'react-measure';
import { useInfiniteQuery } from '@tanstack/react-query';

import FlatList from "@/components/FlatList";
import { ReplyValue, useZecPages } from '@/context/ZecPagesContext';
import { useEffect, useState } from 'react';
import ZecPostFeedItem from '@/components/social/ZecPostFeedItem';
import { ThreadReplies } from '@/components/board-ui/thread-replies';
import getPosts from './actions';
import { getReplies } from './post/[id]/actions';

const cache = new CellMeasurerCache({
  defaultHeight: 50,
  fixedWidth: true
});

type FeedProps = {
  boardname?: string;
}

type BoardQuery = {
  boardname?: string,
}

const useBoards = (query?: BoardQuery) =>
  useInfiniteQuery({
    queryKey: ["archive", query],
    queryFn: async ({ pageParam = 1 }: { pageParam: number }) => {
      // const url = isDev ? `http://test.local:9000/board/${pageParam}.json` : `https://be.zecpages.com/board/${pageParam}`;
      // const res = await fetch(url);
      // const data = await res.json();
      // const data = zecPagesData;
      const { boardname } = query || {};
      const data = await getPosts({ pageParam, limit: 20, boardName: boardname });

      return {
        results: data.posts,
        nextCursor: data.nextCursor,
      };
    },
    initialPageParam: 1,
    getNextPageParam: page => page.nextCursor ?? undefined,
    refetchOnWindowFocus: false,
  });

export default function Feed(props: FeedProps) {
  const {
    isLoading,
    data,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
    hasNextPage,
  } = useBoards({
    boardname: props.boardname,
  });
  const { state: zecPagesState, addReply } = useZecPages();
  const [repliesBeingFetched, setRepliesBeingFetched] = useState<{ [key: string]: boolean }>({});
  
  const results = (data?.pages.map(page => page.results).flat() || []);
  // console.log({ results })
  useEffect(() => {
    const fetchReplies = async () => {
      if (addReply) {
        for (const result of results) {
          if (result.reply_count > 0 && !zecPagesState[result.id]) {
            const replies = results.filter(({ reply_to_post }) => reply_to_post === result.id);
            if (replies.length < result.reply_count) {
              const allReplies = await getReplies({ id: result.id });
              if (allReplies.length === 0) {
                addReply({ reply_to_post: result.id, id: "" } as any);
              } else {
                for (const reply of allReplies) {
                  addReply(reply);
                }
              }
            } else {
              for (const reply of replies) {
                addReply(reply);
              }
            }
          }
          // if (result.reply_to_post) {
          //   if (!zecPagesState[result.reply_to_post]) {
          //     // addReply(result as unknown as ReplyValue);
          //   } else if (!repliesBeingFetched[result.reply_to_post]) {
          //     const replies = await getReplies({ id: result.reply_to_post });
          //     setRepliesBeingFetched({ ...repliesBeingFetched, [result.reply_to_post]: true });
          //     console.log(result.reply_to_post, { replies });
          //   }
          // }
        }
      }
    }
    fetchReplies();
  }, [results, addReply])

  return (
    <FlatList
      data={results}
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
      isLoading={isLoading}
      isFetchNextPageError={isFetchNextPageError}
      fetchNextPage={fetchNextPage}
      isFetching={isFetching}
      loadingRow={<ZecPostFeedItem isLoading />}
      renderItem={({ item }) => {
        const { datetime, memo, txid, reply_to_post, board_name, reply_count: replyCount, id, likes, amount } = item;
        if (!datetime || reply_to_post) return null;
        return (
          <div className="my-2">
            <ZecPostFeedItem
              key={id}
              createdAt={new Date(Number(datetime))}
              replyToPostId={reply_to_post}
              text={memo}
              replyCount={replyCount ? replyCount : 0}
              likeCount={likes}
              id={id}
              amount={amount}
              boardName={!props.boardname ? board_name : undefined}
              txid={txid}
              isArchive
              // mb={16}
              // onPressLike={() => {}}
              // onPressReply={() => {}}
              // onPressLike={() => {
              //   setModalState({
              //     ...modalState,
              //     isOpen: true,
              //     memo: encodeMemo(`LIKE::${id}`),
              //     type: 'like_post'
              //   });
              // }}
              // onPressReply={() => {
              //   setModalState({
              //     isOpen: true,
              //     type: 'reply_post',
              //     post: item
              //   })
              // }}
              // bg="#E9F7F9"
            />
            {replyCount > 0 && (
              <ThreadReplies>
                {Object.values(zecPagesState?.[id] ?? {}).filter(reply => reply.id).slice(0, 2).map(reply =>
                  <ZecPostFeedItem key={reply.id} isReply isArchive id={reply.id} txid={reply.txid}
                    createdAt={reply.datetime ? new Date(Number(reply.datetime)) : undefined}
                    text={reply.memo} replyCount={reply.reply_count} />
                )}
              </ThreadReplies>
            )}
          </div>
        );
      }}
    />
  )
}