import { VStack } from '@loom/primitives'
import { BoardOutlet } from './BoardOutlet.loom'
import { PollHeading } from './PollHeading.loom'

export interface PollLayoutProps { question: string, summary: string }
export const loom = { id: 'cmp_zpublish_poll_layout', version: '1.0.0' } as const
export function PollLayout({ question, summary }: PollLayoutProps) {
  return <VStack width="fill" gap={1}>
    <PollHeading question={question} summary={summary} />
    <BoardOutlet name="options" />
  </VStack>
}
