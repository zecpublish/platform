'use client'

import { useBoardConnected } from '@/components/board-updates'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { PollView } from './board-ui/poll-view'
import CreatePost from './create-post'
import { parsePoll } from '@/lib/board'

export function PollCard({ txid, poll }: { txid: string, poll: NonNullable<ReturnType<typeof parsePoll>> }) {
  const connected = useBoardConnected()
  const [choice, setChoice] = useState<number>()
  const results = useQuery({
    queryKey: ['poll', txid],
    queryFn: async () => {
      const response = await fetch('/polls/' + encodeURIComponent(txid), { cache: 'no-store' })
      if (!response.ok) throw new Error('Poll results unavailable')
      return (await response.json()).options as { number: number, votes: number }[]
    },
    refetchInterval: connected ? false : 15000,
  })
  return <div className="grid w-full gap-3">
    <PollView question={poll.question} choice={choice} onSelect={setChoice} options={poll.options.map(o => ({
      ...o, votes: results.data?.find(count => count.number === o.number)?.votes,
    }))} />
    {results.isError && <p role="status">Results unavailable. Retrying…</p>}
    {choice && <CreatePost key={choice} voteOption={choice} post={{ txid }} onClose={() => setChoice(undefined)} />}
  </div>
}
