import { html } from 'react-strict-dom'
import { PollLayout } from './loom/PollLayout'
import { BoardOutlets } from './board-outlets'
import { PollOption, type PollOptionProps } from './loom/PollOption'
import { s } from './board-styles'

const voteCount = (n: number) => n + (n === 1 ? ' vote' : ' votes')

export function PollView({ question, options, choice, onSelect }: {
  question: string, options: { number: number, label: string, votes?: number }[],
  choice?: number, onSelect: (number: number) => void,
}) {
  const total = options.reduce((sum, option) => sum + (option.votes ?? 0), 0)
  const choices = options.map(o => {
    const percent = total ? (o.votes ?? 0) * 100 / total : 0
    const share = (Math.round(percent / 5) * 5 + '%') as PollOptionProps['share']
    const tally = o.votes === undefined ? '…' : voteCount(o.votes)
    return <html.button key={o.number} type="button" aria-pressed={choice === o.number}
      aria-label={o.label + ' ' + tally + (o.votes === undefined ? '' : ' · ' + Math.round(percent) + '%')}
      style={[s.option, choice === o.number && s.chosen]} onClick={() => onSelect(o.number)}>
      <PollOption label={o.label} tally={tally} share={share} />
    </html.button>
  })
  return <html.section aria-label="Poll">
    <BoardOutlets value={{ options: choices }}>
      <PollLayout question={question} summary={options[0]?.votes === undefined ? 'Poll · Loading votes…' : 'Poll · ' + voteCount(total)} />
    </BoardOutlets>
  </html.section>
}
