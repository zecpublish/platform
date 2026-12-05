import { HStack } from '@loom/primitives'
import { BoardTitle } from './BoardTitle.loom'
import { BoardOutlet } from './BoardOutlet.loom'

export interface ComposerHeaderProps { title: string }
export const loom = { id: 'cmp_zpublish_composer_header', version: '1.0.0' } as const
export function ComposerHeader({ title }: ComposerHeaderProps) {
  return <HStack width="fill" align="center" gap={1}>
    <BoardTitle title={title} />
    <BoardOutlet name="modeSwitch" />
  </HStack>
}
