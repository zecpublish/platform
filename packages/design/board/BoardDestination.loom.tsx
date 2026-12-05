import { HStack, Icon, Text, VStack } from '@loom/primitives'

export interface BoardDestinationProps { value: string, glyph?: 'chevron' }
export const loom = { id: 'cmp_zpublish_board_destination', version: '1.0.0' } as const

export function BoardDestination({ value, glyph = 'chevron' }: BoardDestinationProps) {
  return <HStack width="fill" padding={3} gap={3} align="center">
    <Text typography="meta" color="textMuted">Board</Text>
    <VStack width="fill"><Text typography="control" color="textPrimary" lines={1}>{value}</Text></VStack>
    <Icon name={glyph} size={16} color="ice" />
  </HStack>
}
