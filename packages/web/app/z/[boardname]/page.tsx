import { LiveBoard } from '@/components/live-board'

export const dynamic = 'force-dynamic'

export default function Page({ params }: { params: { boardname: string } }) {
  return <LiveBoard board={params.boardname} />
}
