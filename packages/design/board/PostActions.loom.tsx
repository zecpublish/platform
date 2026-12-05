import { HStack, Icon, Pressable, Spacer, Text } from '@loom/primitives'
import { BoardOutlet } from './BoardOutlet.loom'

export interface PostActionsProps {
  likeLabel: string
  likeIcon?: 'heart'
  replyIcon?: 'reply'
  shareIcon?: 'share'
  nested: boolean
  readonly: boolean
  onLike: () => void
  onReply: () => void
  onShare: () => void
}
export const loom = { id: 'cmp_zpublish_post_actions', version: '1.0.0' } as const

export function PostActions({ likeLabel, nested, readonly, likeIcon = 'heart', replyIcon = 'reply', shareIcon = 'share', onLike, onReply, onShare }: PostActionsProps) {
  return <HStack width="fill" align="center" gap={2}>
    <Pressable label="Like post" padding={1} gap={1} align="center" background="transparent" onPress={onLike} disabled={readonly}>
      {nested && <Icon name={likeIcon} size={13} color="byline" />}
      <Text typography="small" color="textMuted">{likeLabel}</Text>
    </Pressable>
    <Pressable label="Reply to post" padding={1} gap={1} align="center" background="transparent" onPress={onReply} disabled={readonly}>
      {nested && <Icon name={replyIcon} size={13} color="byline" />}
      <Text typography="small" color="textMuted">Reply</Text>
    </Pressable>
    {nested && <Spacer />}
    <Pressable label="Share post" padding={1} gap={1} align="center" background="transparent" onPress={onShare}>
      {nested ? <Icon name={shareIcon} size={15} color="byline" /> : <Text typography="small" color="textMuted">Share</Text>}
    </Pressable>
    <BoardOutlet name="threadLink" />
  </HStack>
}
