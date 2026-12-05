import { HStack, Icon, Text, VStack } from '@loom/primitives'

export interface BoardMenuOptionProps { label: string, selected: boolean, glyph?: 'check' }
export const loom = { id: 'cmp_zpublish_board_menu_option', version: '1.0.0' } as const

export function BoardMenuOption({ label, selected, glyph = 'check' }: BoardMenuOptionProps) {
  return <HStack width="fill" padding={3} gap={2} align="center">
    <VStack width="fill"><Text typography="control" color={selected ? 'mint' : 'textPrimary'} lines={1}>{label}</Text></VStack>
    <VStack width={16}>{selected && <Icon name={glyph} size={16} color="mint" />}</VStack>
  </HStack>
}
