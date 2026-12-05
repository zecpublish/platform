import { getDb } from '@/data'
import { syncStatus } from '@/data/wallet/status'

export const dynamic = 'force-dynamic'

export async function GET() {
  return Response.json(await syncStatus(await getDb()), { headers: { 'Cache-Control': 'no-store' } })
}
