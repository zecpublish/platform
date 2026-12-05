import { HStack } from '@loom/primitives'
import { AddressCaption } from './AddressCaption.loom'
import { BoardOutlet } from './BoardOutlet.loom'

export const loom = { id: 'cmp_zpublish_address_row', version: '1.0.0' } as const
export function AddressRow() {
  return <HStack width="fill" padding={2} align="center">
    <AddressCaption />
    <BoardOutlet name="copyStatus" />
  </HStack>
}
