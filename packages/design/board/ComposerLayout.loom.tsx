import { VStack } from '@loom/primitives'
import { BoardOutlet } from './BoardOutlet.loom'

export const loom = { id: 'cmp_zpublish_composer_layout', version: '1.0.0' } as const
export function ComposerLayout() {
  return <VStack width="fill">
    <BoardOutlet name="header" />
    <VStack width="fill" padding={4} gap={2}>
      <BoardOutlet name="fields" />
      <BoardOutlet name="address" />
      <BoardOutlet name="status" />
    </VStack>
    <BoardOutlet name="footer" />
  </VStack>
}
