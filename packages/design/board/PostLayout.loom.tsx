import { HStack, Text, VStack } from '@loom/primitives'
import { AuthorLine } from './AuthorLine.loom'
import { BoardOutlet } from './BoardOutlet.loom'

export interface PostLayoutProps { name: string, detail: string, body: string, interactiveBody: boolean, nested: boolean }
export const loom = { id: 'cmp_zpublish_post_layout', version: '1.0.0' } as const

export function PostLayout({ name, detail, body, interactiveBody, nested }: PostLayoutProps) {
  return <VStack width="fill" padding={nested ? 2 : 4} gap={nested ? 1 : 2}>
    <HStack width="fill" gap={2} align="center">
      <AuthorLine name={name} detail={detail} />
      <BoardOutlet name="boardLink" />
      <BoardOutlet name="permalink" />
    </HStack>
    {interactiveBody ? <BoardOutlet name="poll" /> : <Text>{body}</Text>}
    <BoardOutlet name="actions" />
  </VStack>
}
