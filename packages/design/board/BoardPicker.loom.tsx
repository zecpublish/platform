import { HStack, Icon, Text, VStack } from '@loom/primitives'

export interface BoardPickerProps { label: string, expandable: boolean, glyph?: 'chevron' }
export const loom = { id: 'cmp_zpublish_board_picker', version: '1.0.0' } as const

export function BoardPicker({ label, expandable, glyph = 'chevron' }: BoardPickerProps) {
  return <HStack width="fill" padding={3} gap={2} align="center" background="boardSelector">
    <VStack width="fill"><Text typography="boardName" color="ice" lines={1}>{label}</Text></VStack>
    {expandable && <Icon name={glyph} size={16} color="ice" />}
  </HStack>
}
