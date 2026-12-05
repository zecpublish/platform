'use client'
import { useState } from 'react';
import { PostView } from '../board-ui/post-view';
import { Skeleton } from '../ui/skeleton';
import { getTimeAgo } from '@/lib/time';
import CreatePost from '../create-post';
import { PollCard } from '../poll-card';
import { announcementFloor, parsePoll } from '@/lib/board';

const ZecPostFeedItem = ({
  isLoading, id, username, boardName, name, createdAt, isReply, replyToPostId, replyCount, text, likeCount, amount, txid, isArchive, replyZaddr,
}: {
  isLoading?: boolean,
  id?: string | number,
  username?: string,
  name?: string,
  likeCount?: number,
  boardName?: string,
  replyCount?: number,
  createdAt?: Date,
  amount?: number,
  txid?: string | null,
  isArchive?: boolean,
  // inReplyToStatusId?: string,
  replyToPostId?: number | null,
  isReply?: boolean,
  text?: string,
  replyZaddr?: string,
  // onPressLike?: () => void,
  // onPressReply?: () => void,
}) => {
  const [isReplying, setIsReplying] = useState(false);
  const [isLiking, setIsLiking] = useState(false);

  const isRepliedTo = isReply || !!replyToPostId;
  const isHighlightedPost = (amount || 0) >= announcementFloor;
  const poll = !isArchive && text && parsePoll(text);
  let textContent = text?.replace(/^BOARD::\s*\w+\s*/i, '')
  if (isRepliedTo) textContent = textContent?.replace(/^REPLY::[\w-]+(?:\s+|$)/i, '')

  const onPressLike = () => {
    if (isArchive) {
      return;
    }
    if (isReplying) {
      setIsReplying(false);
    }
    setIsLiking(!isLiking);
  };
  const onPressReply = () => {
    if (isArchive) {
      return;
    }
    if (isLiking) {
      setIsLiking(false);
    }
    setIsReplying(!isReplying);
  }

  const base = isArchive ? '/a' : '/z';
  const href = txid || id ? `${base}/post/${txid || id}` : undefined;
  async function share() {
    if (!href) return;
    const url = new URL(href, window.location.origin).href;
    try {
      if (navigator.share) await navigator.share({ url });
      else await navigator.clipboard.writeText(url);
    } catch { /* The system share sheet can be dismissed. */ }
  }
  if (isLoading) return <Skeleton className="my-2 h-24 w-full" />;
  return (
    <>
      <PostView name={name || username || 'Anonymous'} detail={username && name && username !== name ? username : ''} reply={!!isReply}
        board={boardName} boardHref={boardName ? base + '/' + boardName : undefined}
        date={createdAt ? getTimeAgo(createdAt) : undefined} href={href} highlight={isHighlightedPost}
        body={textContent} readonly={isArchive || !txid} likes={likeCount} replies={replyCount}
        onLike={onPressLike} onReply={onPressReply} onShare={share}>
        {poll && txid ? <PollCard poll={poll} txid={txid} /> : undefined}
      </PostView>
      {(isLiking && txid) && (
        <div className="flex flex-col mt-5 gap-4">
          <CreatePost isLiking post={{ txid, reply_zaddr: replyZaddr }} onClose={() => setIsLiking(false)} />
        </div>
      )}
      {(isReplying && txid) && (
        <div className="flex flex-col mt-5 gap-4">
          <CreatePost isReply post={{ txid, reply_zaddr: replyZaddr }} onClose={() => setIsReplying(false)} />
        </div>
      )}
    </>
  );
};

export default ZecPostFeedItem;
