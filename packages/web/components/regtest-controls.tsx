'use client'

import { useRef, useState } from 'react'

export function RegtestControls({ uri }: { uri: string }) {
  const running = useRef(false)
  const ids = useRef<{ pay?: string, mine?: string }>({})
  const [busy, setBusy] = useState<'pay' | 'mine' | null>(null)
  const [txid, setTxid] = useState('')
  const [notice, setNotice] = useState('')

  async function submit(action: 'pay' | 'mine') {
    if (running.current || (action === 'pay' && txid)) return
    running.current = true
    setBusy(action)
    setNotice('')
    try {
      const id = ids.current[action] ??= crypto.randomUUID()
      const response = await fetch('/board/regtest', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, id, uri: action === 'pay' ? uri : undefined }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Regtest request failed.')
      if (action === 'pay') {
        setTxid(data.result)
        setNotice('Payment broadcast. Waiting for a block.')
      } else {
        delete ids.current.mine
        setNotice('Mined one block. The board updates on its next sync.')
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Regtest request failed.')
    } finally {
      running.current = false
      setBusy(null)
    }
  }

  return <details aria-label="Regtest tools" className="border-t border-[var(--board-border,#376748)] px-4 py-3 text-left">
    <summary className="cursor-pointer text-xs text-[color:var(--board-byline,#99c0be)]">Local regtest tools</summary>
    <div className="mt-2 flex flex-wrap gap-2 text-sm">
      <button type="button" className="border border-[var(--board-border,#376748)] px-3 py-2 text-[color:var(--board-action,#71efac)] disabled:text-[color:var(--board-text-muted,#808c84)]"
        disabled={!!busy || !!txid} onClick={() => submit('pay')}>{busy === 'pay' ? 'Sending…' : txid ? 'Payment sent' : 'Pay on regtest'}</button>
      <button type="button" className="border border-[var(--board-border,#376748)] px-3 py-2 text-[color:var(--board-action,#71efac)] disabled:text-[color:var(--board-text-muted,#808c84)]"
        disabled={!!busy} onClick={() => submit('mine')}>{busy === 'mine' ? 'Mining…' : 'Mine one block'}</button>
    </div>
    {notice && <p role="status" className="mt-2 text-xs text-[color:var(--board-text-muted,#b8bdb8)]">{notice}</p>}
    {txid && <p className="mt-1 break-all text-xs text-[color:var(--board-byline,#99c0be)]">Tx {txid}</p>}
  </details>
}
