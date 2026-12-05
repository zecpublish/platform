import { Children, isValidElement, type ReactNode } from 'react'
import { css, html } from 'react-strict-dom'

const styles = css.create({
  list: {
    listStyleType: 'none', margin: 0, padding: 0,
    backgroundColor: 'var(--board-thread-surface, transparent)',
    borderStyle: 'solid', borderColor: 'var(--board-outline, transparent)',
    borderTopWidth: 0, borderInlineWidth: 'var(--board-thread-edge, 0px)', borderBottomWidth: 'var(--board-thread-edge, 0px)',
  },
  item: { display: 'flex', flexDirection: 'row', alignItems: 'stretch', gap: 6, paddingLeft: 16 },
  rail: { width: 12, flexShrink: 0, display: 'flex', flexDirection: 'column' },
  elbow: { height: 46, flexShrink: 0, borderLeftWidth: 1, borderLeftStyle: 'solid', borderLeftColor: 'var(--board-border, #376748)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--board-border, #376748)' },
  continuation: { flexGrow: 1, borderLeftWidth: 1, borderLeftStyle: 'solid', borderLeftColor: 'var(--board-border, #376748)' },
  content: { flexGrow: 1, minWidth: 0, flexBasis: 0, paddingTop: 24, paddingBottom: 8 },
  divider: { borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--board-divider, #203b2c)' },
})

export function ThreadReplies({ children }: { children: ReactNode }) {
  const replies = Children.toArray(children).filter(isValidElement)
  if (!replies.length) return null
  return <html.ul aria-label="Replies" style={styles.list}>
    {replies.map((reply, index) => <html.li key={reply.key} style={styles.item}>
      <html.div aria-hidden={true} style={styles.rail}>
        <html.div style={styles.elbow} />
        {index < replies.length - 1 && <html.div style={styles.continuation} />}
      </html.div>
      <html.div style={[styles.content, index > 0 && styles.divider]}>{reply}</html.div>
    </html.li>)}
  </html.ul>
}
