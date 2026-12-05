import { VStack } from '@loom/primitives'
import { BoardOutlet } from './BoardOutlet.loom'

export const loom = { id: 'cmp_zpublish_pin_bid', version: '1.0.0' } as const

export function PinBidLayout() {
  return <VStack width="fill">
    <BoardOutlet name="toggle" />
    <BoardOutlet name="bidEditor" />
  </VStack>
}
