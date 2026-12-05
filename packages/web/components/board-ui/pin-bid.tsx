import { useId, type ChangeEvent } from 'react'
import { css, html } from 'react-strict-dom'
import { extendPinBid, pinDecayEstimate, zecAmount } from '../../lib/board'
import { BoardOutlets } from './board-outlets'
import { PinBidToggle } from './loom/PinBidToggle'
import { PinBidLayout } from './loom/PinBidLayout'
import { s } from './board-styles'

const styles = css.create({
  toggle: { fontFamily: 'var(--font-mono), Menlo, monospace', width: '100%', minHeight: 48, display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: 'left', paddingLeft: 0, paddingRight: 12, paddingBlock: 6, backgroundColor: 'transparent', borderWidth: 0, borderRadius: 0, cursor: 'pointer' },
  editor: { display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 4, paddingBottom: 8 },
  controls: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 },
  raise: { flexShrink: 0, whiteSpace: 'nowrap', minHeight: 36, paddingInline: 4, backgroundColor: 'transparent', borderWidth: 0, color: 'var(--board-action, #71efac)', cursor: 'pointer', fontSize: 13 },
  muted: { color: 'var(--board-text-muted, #88978c)', cursor: 'default' },
  error: { color: 'var(--board-warning, #ff9dad)' },
})

function duration(seconds: number) {
  if (seconds < 60) return 'under a minute'
  const [unit, interval] = seconds < 3600 ? ['minute', 60] as const
    : seconds < 86400 ? ['hour', 3600] as const : ['day', 86400] as const
  const count = Math.round(seconds / interval)
  return 'about ' + count + ' ' + unit + (count === 1 ? '' : 's')
}

export function PinBid({ enabled, liking, minimum, suggested, postMinimum, targetScore, value, amount, onToggle, onEdit }: {
  enabled: boolean, liking: boolean, minimum: number, suggested: number, postMinimum: number, targetScore: number,
  value: string, amount: number | null, onToggle: (checked: boolean) => void, onEdit: (text: string) => void,
}) {
  const detailId = useId()
  const minimumLabel = zecAmount(minimum) + ' ZEC'
  const title = liking ? 'Like and bid to pin' : 'Bid to pin'
  const rate = suggested > minimum ? 'Suggested ' + zecAmount(suggested) + ' ZEC' : 'Min. ' + minimumLabel
  const invalid = amount === null || amount < minimum
  const { toZeroSeconds } = pinDecayEstimate(targetScore + (amount ?? minimum), postMinimum)
  const detail = invalid ? 'Enter at least ' + minimumLabel + ' with up to 8 decimal places.'
    : 'Pinned until outbid. Bid lasts ' + duration(toZeroSeconds) + '.'

  return <BoardOutlets value={{
    toggle: <html.button data-pin-toggle="" type="button" role="switch" aria-label={title + ', ' + rate} aria-checked={enabled}
      style={styles.toggle} onClick={() => onToggle(!enabled)}>
      <PinBidToggle title={title} rate={rate} enabled={enabled} />
    </html.button>,
    bidEditor: enabled && <html.div style={styles.editor}>
      <html.label data-composer-field="" style={s.fieldRow}>
        <html.span style={s.meta}>Bid</html.span>
        <html.input aria-label="Pin bid in ZEC" aria-describedby={detailId} aria-invalid={invalid} type="text"
          inputMode="decimal" style={[s.field, s.choiceField]} value={value}
          onChange={(event: ChangeEvent<HTMLInputElement>) => onEdit(event.currentTarget.value)} />
        <html.span style={s.meta}>ZEC</html.span>
      </html.label>
      <html.div style={styles.controls}>
        {([1, 7] as const).map(days => {
          const next = invalid ? null : extendPinBid(amount, days)
          const durationLabel = days === 1 ? '1 day' : '1 week'
          return <html.button key={days} data-pin-raise="" type="button" disabled={next === null}
            aria-label={'Extend bid by ' + durationLabel} style={[styles.raise, next === null && styles.muted]}
            onClick={() => { if (next !== null) onEdit(zecAmount(next)) }}>{'+ ' + durationLabel}</html.button>
        })}
      </html.div>
      <html.span id={detailId} style={[s.meta, invalid && styles.error]}>{detail}</html.span>
    </html.div>,
  }}><PinBidLayout /></BoardOutlets>
}
