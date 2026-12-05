import { html } from 'react-strict-dom'
import { useState, type ChangeEvent, type ReactNode } from 'react'
import { boardIcon } from './board-icon'
import { BoardOutlets } from './board-outlets'
import { ComposerLayout } from './loom/ComposerLayout'
import { ComposerHeader } from './loom/ComposerHeader'
import { AddressEllipsis, compactAddress } from './address-ellipsis'
import { AddressRow } from './loom/AddressRow'
import { MemoField } from './loom/MemoField'
import { ChoiceField } from './loom/ChoiceField'
import { PaymentDetails } from './loom/PaymentDetails'
import { ComposerMeta } from './loom/ComposerMeta'
import { ComposerTab } from './loom/ComposerTab'
import { addressGradient } from './address-gradient'
import { s } from './board-styles'

export function AddressStrip({ address, copied, onCopy }: { address: string, copied: boolean, onCopy: () => void }) {
  return <html.button type="button" aria-label="Copy board address" style={s.address} onClick={onCopy}>
    <html.img alt="" src={addressGradient} style={s.gradient} />
    <BoardOutlets value={{
      boardAddress: <html.div style={s.addressValue}><AddressEllipsis text={address} maxHead={address.length} /></html.div>,
      copyStatus: <html.div style={s.copy}>{boardIcon(copied ? 'check' : 'copy', 18, '#07353a')}</html.div>,
    }}>
      <AddressRow />
    </BoardOutlets>
  </html.button>
}

export interface EditorProps {
  title: string, poll: boolean, switchable: boolean, reply: boolean,
  body: string, board: string, options: string[], newBoard?: boolean, destination?: ReactNode,
  bidControl?: ReactNode, bytes: number, price: string, ready: boolean, address?: string, copied: boolean, status?: string,
  onMode: (poll: boolean) => void, onBody: (text: string) => void, onBoard: (name: string) => void,
  onOption: (index: number, label: string) => void, onAddOption: () => void,
  onReview: () => void, onCopy: () => void,
}

export function ComposerView(p: EditorProps) {
  const subject = p.poll ? 'poll' : p.reply ? 'reply' : 'post'
  const modeSwitch = p.switchable && <html.div style={s.tabs}>
    {['Post', 'Poll'].map((mode, i) => <html.button key={mode} type="button"
      style={[s.tab, p.poll === Boolean(i) && s.active]} aria-pressed={p.poll === Boolean(i)}
      onClick={() => p.onMode(Boolean(i))}><ComposerTab title={mode} selected={p.poll === Boolean(i)} /></html.button>)}
  </html.div>
  const fields = <>
      <html.div data-composer-field="" style={s.entry}>
        <BoardOutlets value={{ memoInput: <html.textarea aria-label={p.poll ? 'Question' : p.reply ? 'Reply' : 'Message'}
          style={[s.field, s.textarea]} rows={2} placeholder={p.poll ? 'What would you like the board to decide?' : 'Write a message to the board…'}
          value={p.body} onChange={(e: ChangeEvent<HTMLTextAreaElement>) => p.onBody(e.currentTarget.value)} /> }}>
          <MemoField label={p.poll ? 'Poll question' : p.reply ? 'Your reply' : 'Public message'} count={p.bytes + ' / 512 bytes'} warning={p.bytes > 512} />
        </BoardOutlets>
      </html.div>
      {p.poll && p.options.map((label, i) => <html.div data-composer-field="" style={s.fieldRow} key={i}>
        <BoardOutlets value={{ input: <html.input aria-label={'Option ' + (i + 1)} style={[s.field, s.choiceField]} value={label}
          placeholder={'Option ' + (i + 1)} onChange={(e: ChangeEvent<HTMLInputElement>) => p.onOption(i, e.currentTarget.value)} /> }}>
          <ChoiceField prefix={String.fromCharCode(65 + i)} />
        </BoardOutlets>
      </html.div>)}
      {p.poll && p.options.length < 4 && <html.button type="button" style={[s.textButton, s.add]} onClick={p.onAddOption}>+ Add option</html.button>}
      {p.destination}
      {p.newBoard && <html.div data-composer-field="" style={s.fieldRow}><BoardOutlets value={{ input:
        <html.input aria-label="New board name" style={[s.field, s.choiceField]} value={p.board}
          placeholder="New board name" onChange={(e: ChangeEvent<HTMLInputElement>) => p.onBoard(e.currentTarget.value)} />
      }}><ChoiceField prefix="#" /></BoardOutlets></html.div>}
      {p.bidControl}
  </>
  const footer = <html.div data-composer-footer="" style={s.footer}>
      <ComposerMeta label={p.price + ' ZEC'} />
      <html.button type="button" aria-label={'Review ' + subject + ' payment'} disabled={!p.ready}
        style={[s.primary, !p.ready && s.disabled]} onClick={p.onReview}>Review payment →</html.button>
    </html.div>
  return <html.div style={s.panel}><BoardOutlets value={{
    header: <html.div style={s.header}><ComposerHeader title={p.title} /></html.div>,
    modeSwitch, fields, footer,
    address: p.address && <AddressStrip address={p.address} copied={p.copied} onCopy={p.onCopy} />,
    status: p.status && <html.span role="status" style={s.meta}>{p.status}</html.span>,
  }}><ComposerLayout /></BoardOutlets></html.div>
}

export function PaymentView(p: {
  subject: string, address?: string, secondAddress?: string, uri: string, memo: string, total: string, price: string, authorPrice?: string, quoteInfo?: string, bidControl?: ReactNode, regtestTools?: ReactNode,
  copied: boolean, notice: string, closeLabel: string, qr?: string,
  onClose: () => void, onCopy: () => void, onCopyLink: () => void,
}) {
  const [detailsOpen, setDetailsOpen] = useState(false)
  const details = <html.div style={s.details}>
    <html.button type="button" aria-expanded={detailsOpen} style={s.disclosure} onClick={() => setDetailsOpen(!detailsOpen)}>
      <html.span>Payment details</html.span><html.span aria-hidden={true}>{detailsOpen ? '−' : '+'}</html.span>
    </html.button>
    {detailsOpen && <html.div style={s.detailFields}>
      <html.div><html.span style={s.meta}>Payment memo</html.span><html.p style={s.body}>{p.memo}</html.p></html.div>
      {p.secondAddress && <html.div>
        <html.p style={s.meta}>Board · {p.price} ZEC</html.p>
        <html.p style={s.meta}>Author · {p.authorPrice} ZEC</html.p>
        <html.p style={s.receiverValue}>{p.secondAddress}</html.p>
      </html.div>}
      {p.bidControl}
    </html.div>}
    {p.regtestTools}
  </html.div>
  return <html.div style={s.panel}><BoardOutlets value={{
    header: <html.div style={s.header}><ComposerHeader title={'Review ' + p.subject} /></html.div>,
    modeSwitch: <html.button type="button" style={s.textButton} onClick={p.onClose}>{p.closeLabel}</html.button>,
    fields: <PaymentDetails amount={p.total} longAmount={p.total.length > 10} />,
    qr: p.qr && <html.img alt="Scan to open the Zcash payment in your wallet" src={p.qr} style={s.qr} />,
    receiver: p.address && <html.button type="button" aria-label="Copy board address" style={s.receiverButton} onClick={p.onCopy}>
      <html.span>{compactAddress(p.address)}</html.span>{boardIcon(p.copied ? 'check' : 'copy', 16, 'var(--board-action, #79c9ba)')}
    </html.button>,
    walletActions: p.uri && <html.div style={s.walletActions}>
      <html.a style={s.primary} href={p.uri}>Open in wallet ↗</html.a>
      <html.button type="button" aria-label="Copy payment link" style={[s.textButton, s.copyLink]} onClick={p.onCopyLink}>Copy link</html.button>
    </html.div>,
    status: (p.notice || p.quoteInfo) && <html.span role="status" style={s.meta}>{[p.notice, p.quoteInfo].filter(Boolean).join(' ')}</html.span>,
    footer: details,
  }}><ComposerLayout /></BoardOutlets></html.div>
}
