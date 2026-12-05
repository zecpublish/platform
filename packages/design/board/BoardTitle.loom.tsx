import { Text, VStack } from '@loom/primitives'

export interface BoardTitleProps { title: string }
export const loom = { id: 'cmp_zpublish_board_title', version: '1.0.0' } as const

export function BoardTitle({ title }: BoardTitleProps) {
  return <VStack width="fill">
    <Text typography="title" role="header">{title}</Text>
  </VStack>
}
