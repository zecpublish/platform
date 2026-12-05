import { HStack, Text, VStack } from '@loom/primitives'

export interface PollOptionProps {
  label: string
  tally: string
  share: '0%' | '5%' | '10%' | '15%' | '20%' | '25%' | '30%' | '35%' | '40%' | '45%' | '50%' | '55%' | '60%' | '65%' | '70%' | '75%' | '80%' | '85%' | '90%' | '95%' | '100%'
}
export const loom = { id: 'cmp_zpublish_poll_option', version: '1.0.0' } as const

export function PollOption({ label, tally, share }: PollOptionProps) {
  return <VStack width="fill" gap={1}>
    <HStack width="fill" align="center" gap={2}>
      <VStack width="fill"><Text>{label}</Text></VStack>
      <VStack width={94}><Text typography="meta" align="end" color="textMuted">{tally}</Text></VStack>
    </HStack>
    <VStack width="fill" height={2} background="track"><VStack width={share} height={2} background="mint" /></VStack>
  </VStack>
}
