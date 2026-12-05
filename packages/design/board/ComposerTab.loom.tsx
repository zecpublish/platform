import { Text, VStack } from '@loom/primitives'

export interface ComposerTabProps { title: string, selected: boolean }
export const loom = { id: 'cmp_zpublish_composer_tab', version: '1.0.0' } as const

export function ComposerTab({ title, selected }: ComposerTabProps) {
  return <VStack width={50} height={30} justify="center">
    <Text align="center" typography="control" color={selected ? 'ink' : 'textMuted'}>{title}</Text>
  </VStack>
}
