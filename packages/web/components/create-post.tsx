'use client'

import { useBoardConnected } from '@/components/board-updates'

import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { boardQuote } from '@/data/wallet/quote'
import { PinBid } from './board-ui/pin-bid'
import { parseBidZats, parsePoll, paymentUri, zecAmount } from '@/lib/board'
import { ComposerView, PaymentView } from './board-ui/composer-view'
import { ComposerBoardSelect, newBoardOption } from './board-ui/composer-board-select'
import { RegtestControls } from './regtest-controls'
import { paymentQrSvg } from './ui/qrcode/payment-qr'

interface ComposerProps {
  isReply?: boolean
  isLiking?: boolean
  voteOption?: number
  boards?: string[]
  boardName?: string
  post?: { txid: string, reply_zaddr?: string }
  onClose?: () => void
}

export default function CreatePost({ isReply, isLiking, voteOption, boardName = '', boards = [], post, onClose }: ComposerProps) {
  const connected = useBoardConnected()
  const [poll, setPoll] = useState(false)
  const [body, setBody] = useState('')
  const [options, setOptions] = useState(['', ''])
  const [selection, setSelection] = useState(boardName)
  const [customName, setCustomName] = useState('')
  const newBoard = selection === newBoardOption
  const board = newBoard ? customName.trim().toLowerCase() : selection
  const boardValid = newBoard ? /^\w+$/.test(board) : /^\w*$/.test(board)
  const destinations = Array.from(new Set([boardName, ...boards, newBoard ? '' : selection].filter(Boolean))).sort()
  const destination = !post && <ComposerBoardSelect boards={destinations} selected={selection} onSelect={setSelection} />
  const [review, setReview] = useState(!!(isLiking || voteOption))
  const [copied, setCopied] = useState('')
  useEffect(() => {
    if (copied !== 'address') return
    const timeout = setTimeout(() => setCopied(''), 2000)
    return () => clearTimeout(timeout)
  }, [copied])
  const [bidDraft, setBidDraft] = useState<string | null>(null)
  const bid = bidDraft !== null
  const boostTxid = isLiking ? post?.txid : undefined
  const wallet = useQuery({ queryKey: ['board-wallet', boostTxid ?? ''], queryFn: async () => {
    const response = await fetch('/board/params' + (boostTxid ? '?boost=' + encodeURIComponent(boostTxid) : ''), { cache: 'no-store' })
    if (!response.ok) throw new Error('Board wallet unavailable')
    return await response.json() as NonNullable<Awaited<ReturnType<typeof boardQuote>>> & { regtestTools: boolean }
  }, refetchInterval: query => query.state.data ? (connected ? 30000 : 15000) : 5000 })
  const quote = wallet.isError ? undefined : wallet.data
  const address = quote?.zaddr
  const bidPrice = isLiking ? quote?.zats.boost : !post && !poll ? quote?.zats.announcement : null
  const suggested = isLiking ? quote?.zats.suggestedBoost : quote?.zats.suggestedAnnouncement
  const selectedBid = bid ? parseBidZats(bidDraft) : suggested ?? null
  const amount = bid ? (bidPrice && selectedBid && selectedBid >= bidPrice ? selectedBid : undefined) : quote?.zats.post
  const price = amount ? zecAmount(amount) : '…'
  const bidControl = quote && bidPrice && suggested ? <PinBid suggested={suggested} enabled={bid} liking={!!isLiking} minimum={bidPrice}
    postMinimum={quote.zats.post} targetScore={quote.zats.targetScore} value={bidDraft ?? zecAmount(suggested)} amount={selectedBid}
    onToggle={checked => setBidDraft(checked ? zecAmount(suggested) : null)} onEdit={setBidDraft} />
    : bid && quote && isLiking ? <button type="button" onClick={() => setBidDraft(null)}>Pin bid unavailable · Use a standard like</button> : undefined

  const fields = Object.fromEntries(options.map((label, i) => ['o' + (i + 1), label.trim()]))
  const prefix = board ? 'BOARD::' + board + ' ' : ''
  let memo = prefix + (isReply ? 'REPLY::' + post?.txid + ' ' : '') + body.trim()
  if (poll) memo = prefix + 'POLL::' + JSON.stringify({ q: body.trim(), ...fields })
  if (isLiking) memo = 'LIKE::' + post?.txid
  if (voteOption) memo = 'VOTE::' + post?.txid + '::' + voteOption
  const bytes = new TextEncoder().encode(memo).length
  const valid = bytes <= 512 && (isLiking || voteOption || (body.trim() && boardValid && (!poll || !!parsePoll(memo))))
  const replyAddress = post?.reply_zaddr
  const network = address?.startsWith('uregtest1') ? /^(uregtest1|zregtestsapling1)/
    : address?.startsWith('utest1') ? /^(utest1|ztestsapling1)/ : /^(u1|zs1)/
  const secondAddress = (isReply || isLiking) && replyAddress && network.test(replyAddress) ? replyAddress : undefined
  const uri = address && amount && valid ? paymentUri(address, memo, amount, secondAddress, quote?.zats.post) : ''
  const qr = useMemo(() => review && uri ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(paymentQrSvg(uri)) : undefined, [review, uri])
  const subject = voteOption ? 'vote' : isLiking ? 'like' : isReply ? 'reply' : poll ? 'poll' : bid ? 'announcement' : 'post'

  const walletStatus = !address ? (wallet.isError ? 'Board wallet unavailable. Retrying…' : 'Connecting to the board wallet…') : ''
  async function copy(value: string, kind: 'address' | 'link') {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(kind)
    } catch {
      setCopied(kind === 'address' ? 'Clipboard unavailable. Allow clipboard access to copy the address.' : 'Copy the link from Open in wallet.')
    }
  }
  const notice = copied === 'address' ? '' : copied === 'link' ? 'Payment link copied.' : copied
  const onCopy = () => { if (address) void copy(address, 'address') }
  return <div className="w-full" data-board-composer="">
    <span role="status" className="sr-only">{copied === 'address' ? 'Board address copied.' : ''}</span>
    {review ? <PaymentView subject={subject} address={address} secondAddress={secondAddress} uri={uri}
      regtestTools={quote?.regtestTools && uri ? <RegtestControls key={uri} uri={uri} /> : undefined}
      memo={memo} total={secondAddress && amount && quote ? zecAmount(amount + quote.zats.post) : price} price={price} authorPrice={quote && zecAmount(quote.zats.post)}
      bidControl={bidControl} quoteInfo={quote?.nextPriceHeight ? 'Current base rate applies through block ' + (quote.nextPriceHeight - 1) + '.' : undefined} copied={copied === 'address'} notice={walletStatus || notice}
      qr={qr}
      closeLabel={onClose ? 'Close' : 'Edit'} onClose={() => onClose ? onClose() : setReview(false)}
      onCopy={onCopy} onCopyLink={() => void copy(uri, 'link')} />
    : <ComposerView title={isReply ? 'Write a reply' : poll ? 'Create a poll' : 'Write a post'}
      poll={poll} switchable={!post} reply={!!isReply} body={body} board={customName} options={options}
      destination={destination} newBoard={newBoard} bytes={bytes} price={price} ready={!!uri}
      address={address} copied={copied === 'address'} status={(newBoard && customName && !boardValid) ? 'Use letters, numbers or underscores for the board name.' : walletStatus || notice}
      bidControl={bidControl} onMode={value => { setPoll(value); setBidDraft(null) }} onBody={setBody} onBoard={setCustomName}
      onOption={(index, label) => setOptions(options.map((old, i) => i === index ? label : old))}
      onAddOption={() => setOptions([...options, ''])}
      onReview={() => { setCopied(''); setReview(true) }} onCopy={onCopy} />}
  </div>
}
