import { useState } from 'react'
import { css, html } from 'react-strict-dom'
import { PendingPost } from './loom/PendingPost'

const styles = css.create({
  section: { backgroundColor: 'var(--board-reply, transparent)', paddingInline: 12, paddingBlock: 4, borderLeftWidth: 2, borderLeftStyle: 'solid', borderLeftColor: 'var(--board-border, #31554b)' },
  heading: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8, color: 'var(--board-byline, #99c0be)', fontSize: 12, fontWeight: 600, lineHeight: '20px' },
  count: { color: 'var(--board-text-muted, #a7b6ac)', fontWeight: 400 },
  list: { display: 'flex', flexDirection: 'column', listStyleType: 'none', margin: 0, padding: 0 },
  item: { paddingBlock: 3, minWidth: 0 },
  more: { borderWidth: 0, backgroundColor: 'transparent', color: 'var(--board-byline, #99c0be)', fontSize: 12, paddingBlock: 5, cursor: 'pointer' },
})

const previewLimit = 3

export function PendingPosts({ posts }: {
  posts: { txid: string, board: string | null, confirmations: number | null, body: string }[],
}) {
  const [expanded, setExpanded] = useState(false)
  if (!posts.length) return null
  return <html.section aria-label="Pending posts" style={styles.section}>
    <html.h2 style={styles.heading}>Pending posts<html.span style={styles.count}>{String(posts.length)}</html.span></html.h2>
    <html.ul style={styles.list}>{(expanded ? posts : posts.slice(0, previewLimit)).map(post => {
      const progress = post.confirmations === null ? 'Mempool' :
        post.confirmations + (post.confirmations === 1 ? ' confirmation' : ' confirmations')
      const label = [progress, post.board && '#' + post.board].filter(Boolean).join(' · ')
      return <html.li data-pending-row="" key={post.txid} style={styles.item}>
        <PendingPost label={label} body={post.body.replace(/\s+/g, ' ').trim()} />
      </html.li>
    })}</html.ul>
    {posts.length > previewLimit && <html.button type="button" aria-expanded={expanded} style={styles.more}
      onClick={() => setExpanded(!expanded)}>{expanded ? 'Show fewer' : 'Show ' + (posts.length - previewLimit) + ' more'}</html.button>}
  </html.section>
}
