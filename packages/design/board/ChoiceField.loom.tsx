import { HStack, Text, VStack } from '@loom/primitives'
import { BoardOutlet } from './BoardOutlet.loom'

export interface ChoiceFieldProps { prefix: string }
export const loom = { id: 'cmp_zpublish_choice_field', version: '1.0.0' } as const
export function ChoiceField({ prefix }: ChoiceFieldProps) {
  return <HStack width="fill" gap={2} align="center">
    <VStack width={12}><Text typography="control" color="mint">{prefix}</Text></VStack>
    <BoardOutlet name="input" />
  </HStack>
}
