import { Text, VStack } from '@loom/primitives'

export interface PollHeadingProps { question: string, summary: string }
export const loom = { id: 'cmp_zpublish_poll_heading', version: '1.0.0' } as const

export function PollHeading({ question, summary }: PollHeadingProps) {
  return <VStack width="fill" gap={1}>
    <Text typography="title" role="header">{question}</Text>
    <Text typography="small" color="textMuted">{summary}</Text>
  </VStack>
}
