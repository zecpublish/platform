import { getDb } from '@/data'
import { RegtestError, regtestEnabled, runRegtest } from '@/data/wallet/regtest'

export async function POST(request: Request) {
  const host = request.headers.get('host')
  if (!regtestEnabled(host)) return new Response(null, { status: 404 })
  const origin = request.headers.get('origin')
  if (origin !== 'http://' + host && origin !== 'https://' + host) return new Response(null, { status: 403 })
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return new Response(null, { status: 415 })
  const input = await request.json().catch(() => null)
  if (!input || !['pay', 'mine'].includes(input.action) || typeof input.id !== 'string' ||
      !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(input.id) ||
      (input.action === 'pay' && typeof input.uri !== 'string'))
    return Response.json({ error: 'Invalid regtest request.' }, { status: 400 })
  try {
    const result = await runRegtest(await getDb(), input.action, input.id, input.action === 'pay' ? input.uri : '')
    return Response.json({ result })
  } catch (error) {
    return Response.json({ error: error instanceof RegtestError ? error.message : 'Local regtest service unavailable. Check wallet history before retrying.' },
      { status: error instanceof RegtestError ? error.status : 502 })
  }
}
