import { HStack, Text, VStack } from '@loom/primitives'

export interface PendingPostProps { label: string, body: string }
export const loom = { id: 'cmp_zpublish_pending_post', version: '1.0.0' } as const

export function PendingPost({ label, body }: PendingPostProps) {
  return <HStack width="fill" align="center" gap={2}>
    <VStack width="fill"><Text typography="meta" color="textMuted" lines={1}>{body}</Text></VStack>
    {label && <Text typography="small" color="byline" lines={1}>{label}</Text>}
  </HStack>
}
