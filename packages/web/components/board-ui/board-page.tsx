'use client'

import { css, html } from 'react-strict-dom'
import type { ChangeEvent, ReactNode } from 'react'
import { BoardFlow } from './loom/BoardFlow'
import { BoardOutlets } from './board-outlets'
import { s } from './board-styles'

const layout = css.create({
  page: { fontFamily: 'var(--font-mono), Menlo, monospace', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: 720, boxSizing: 'border-box', alignSelf: 'center', marginInline: 'auto', paddingInline: 16, paddingBlock: 24, gap: 12 },
  title: { color: 'var(--board-text-primary, #e6fff0)', fontFamily: 'var(--font-mono), Menlo, monospace', fontSize: 31, fontWeight: 700, lineHeight: '40px', letterSpacing: -1.5 },
  stream: { display: 'flex', flexDirection: 'column', gap: 12, marginTop: 4, width: '100%' },
  search: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 12, borderColor: 'var(--board-border, #376748)', borderWidth: 1, borderStyle: 'solid', backgroundColor: 'var(--board-surface, #060908)', color: 'var(--board-text-primary, #e6fff0)' },
  searchText: { flexGrow: 1, flexBasis: 0, minWidth: 0, fontSize: 14, color: 'var(--board-text-primary, #f0f9fc)', backgroundColor: 'var(--board-surface, #060908)', borderWidth: 0, paddingBlock: 6 },
  picker: { flexShrink: 0, width: '44%', maxWidth: 176 },
})

export function BoardPage({ board, editor, pinned, feed }: { board?: string, editor: ReactNode, pinned?: ReactNode, feed: ReactNode }) {
  return <html.div style={layout.page}>
    <BoardOutlets value={{
      heading: <html.h1 style={layout.title}>{board ? '# ' + board : 'Memo board'}</html.h1>,
      editor, pinned, feed: <html.div style={layout.stream}>{feed}</html.div>,
    }}><BoardFlow /></BoardOutlets>
  </html.div>
}

export function FeedTools(p: {
  picker: ReactNode, draft: string,
  onDraft: (draft: string) => void, onSearch: () => void,
}) {
  return <html.div role="search" data-board-search="" style={layout.search}>
    <html.div style={layout.picker}>{p.picker}</html.div>
    <html.input aria-label="Search board posts" type="search" placeholder="Search posts" style={layout.searchText}
      value={p.draft} onKeyDown={e => { if (e.key === 'Enter') p.onSearch() }} onChange={(e: ChangeEvent<HTMLInputElement>) => p.onDraft(e.currentTarget.value)} />
    <html.button type="button" onClick={p.onSearch} style={s.textButton}>Search</html.button>
  </html.div>
}
