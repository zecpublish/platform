import { html } from 'react-strict-dom'
import type { ReactNode } from 'react'
import { boardIcon } from './board-icon'
import { PostActions } from './loom/PostActions'
import { PostLayout } from './loom/PostLayout'
import { BoardOutlets } from './board-outlets'
import { s } from './board-styles'

export function PostView(p: {
  name: string, detail?: string, reply?: boolean, body?: string, date?: string, href?: string, board?: string, boardHref?: string,
  highlight?: boolean, readonly?: boolean, likes?: number, replies?: number, children?: ReactNode,
  onLike: () => void, onReply: () => void, onShare: () => void,
}) {
  return <html.article style={[s.panel, s.postText, p.highlight && s.highlight, p.reply && s.reply]}>
    <BoardOutlets value={{
      boardLink: p.board && <html.a href={p.boardHref} style={s.link}># {p.board}</html.a>,
      permalink: p.href && <html.a href={p.href} style={s.date}>{p.date || 'View thread'}</html.a>,
      poll: p.children,
      actions: <PostActions loomIcon={boardIcon} nested={!!p.reply} readonly={!!p.readonly} likeLabel={p.likes ? 'Like · ' + p.likes : 'Like'}
        onLike={p.onLike} onReply={p.onReply} onShare={p.onShare} />,
      threadLink: !!p.replies && p.href && <html.a href={p.href} style={[s.action, s.threadLink]} aria-label={'View thread (' + p.replies + ')'}>{p.replies + (p.replies === 1 ? ' reply →' : ' replies →')}</html.a>,
    }}>
      <PostLayout nested={!!p.reply} loomIcon={boardIcon} name={p.name} detail={p.detail || ''} body={p.body || ''} interactiveBody={!!p.children} />
    </BoardOutlets>
  </html.article>
}
