import { Text, VStack } from '@loom/primitives'
import { BoardOutlet } from './BoardOutlet.loom'

export const loom = { id: 'cmp_zpublish_address_caption', version: '1.0.0' } as const

export function AddressCaption() {
  return <VStack width="fill">
    <Text typography="caption" color="ink">BOARD ADDRESS</Text>
    <BoardOutlet name="boardAddress" />
  </VStack>
}
