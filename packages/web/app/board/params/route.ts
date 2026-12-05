import { getDb } from '@/data'
import { boardQuote } from '@/data/wallet/quote'
import { regtestEnabled } from '@/data/wallet/regtest'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const quote = await boardQuote(await getDb(), new URL(request.url).searchParams.get('boost') ?? undefined)
  if (!quote) return Response.json({ error: 'Board wallet is syncing' }, { status: 503 })
  return Response.json({ ...quote, regtestTools: regtestEnabled(request.headers.get('host')) && quote.zaddr.startsWith('uregtest1') })
}
