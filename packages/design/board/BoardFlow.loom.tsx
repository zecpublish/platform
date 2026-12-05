import { VStack } from '@loom/primitives'
import { BoardOutlet } from './BoardOutlet.loom'

export const loom = { id: 'cmp_zpublish_board_flow', version: '1.0.0' } as const
export function BoardFlow() {
  return <VStack width="fill" gap={3}>
    <BoardOutlet name="heading" />
    <BoardOutlet name="editor" />
    <BoardOutlet name="pinned" />
    <BoardOutlet name="feed" />
  </VStack>
}
