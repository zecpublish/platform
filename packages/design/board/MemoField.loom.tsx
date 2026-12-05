import { HStack, Text, VStack } from '@loom/primitives'
import { BoardOutlet } from './BoardOutlet.loom'

export interface MemoFieldProps { label: string, count: string, warning: boolean }
export const loom = { id: 'cmp_zpublish_memo_field', version: '1.0.0' } as const
export function MemoField({ label, count, warning }: MemoFieldProps) {
  return <VStack width="fill" gap={2}>
    <HStack width="fill" gap={2} align="center" justify="spaceBetween">
      <Text typography="meta" color="textMuted">{label}</Text>
      <Text typography="small" color={warning ? 'warning' : 'textMuted'}>{count}</Text>
    </HStack>
    <BoardOutlet name="memoInput" />
  </VStack>
}
