import { css, html } from 'react-strict-dom'

const styles = css.create({
  line: { display: 'flex', flexDirection: 'row', flexWrap: 'nowrap', minWidth: 0, maxWidth: '100%', overflow: 'hidden', whiteSpace: 'nowrap' },
  head: { minWidth: 0, flexShrink: 1, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' },
  tail: { flexShrink: 0, whiteSpace: 'nowrap' },
})

function addressParts(text: string, offset: number, maxHead: number, ellipsis: string) {
  const split = Math.max(0, text.length - offset)
  return [split > maxHead ? text.slice(0, maxHead) + ellipsis : text.slice(0, split), text.slice(split)]
}

export function compactAddress(text: string) {
  return addressParts(text, 8, 10, '…').join('')
}

// Keep the identifying suffix visible when the copy control takes up more space.
export function AddressEllipsis({ text, offset = 8, maxHead = 12, ellipsis = '…' }: {
  text: string, offset?: number, maxHead?: number, ellipsis?: string,
}) {
  const [head, tail] = addressParts(text, offset, maxHead, ellipsis)
  return <html.div data-address-ellipsis="" style={styles.line}>
    <html.span style={styles.head}>{head}</html.span>
    <html.span style={styles.tail}>{tail}</html.span>
  </html.div>
}
