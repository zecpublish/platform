import { HStack, Text, VStack } from '@loom/primitives'

export interface PinBidToggleProps { title: string, rate: string, enabled: boolean }
export const loom = { id: 'cmp_zpublish_pin_bid_toggle', version: '1.0.0' } as const

export function PinBidToggle({ title, rate, enabled }: PinBidToggleProps) {
  return <HStack width="fill" gap={3} align="center">
    <VStack width="fill">
      <Text typography="control">{title}</Text>
    </VStack>
    <Text typography="small" color="byline" align="end">{rate}</Text>
    <HStack width={50} height={34} padding={1} align="center" justify={enabled ? 'end' : 'start'}
      background={enabled ? 'activeFill' : 'shield'}>
      <VStack width={10} height={10} background={enabled ? 'bidInk' : 'switchThumb'} />
    </HStack>
  </HStack>
}
