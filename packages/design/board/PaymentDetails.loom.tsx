import { HStack, Text, VStack } from '@loom/primitives'
import { BoardOutlet } from './BoardOutlet.loom'

export interface PaymentDetailsProps { amount: string, longAmount: boolean }
export const loom = { id: 'cmp_zpublish_payment_details', version: '1.0.0' } as const
export function PaymentDetails({ amount, longAmount }: PaymentDetailsProps) {
  return <VStack width="fill" gap={3} align="center">
    <HStack width="fill" gap={2} align="center" justify="center">
      <Text typography={longAmount ? 'paymentCompact' : 'paymentAmount'}>{amount}</Text>
      <Text typography="meta" color="byline">ZEC</Text>
    </HStack>
    <BoardOutlet name="qr" />
    <BoardOutlet name="receiver" />
    <BoardOutlet name="walletActions" />
  </VStack>
}
