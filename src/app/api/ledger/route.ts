import { administratorSession } from '@/lib/supabase/server'
import type { Json } from '@/lib/supabase/database.types'

const headers = { 'Cache-Control': 'private, no-store' }

export async function GET() {
  const session = await administratorSession()
  if (!session) return new Response(null, { status: 401, headers })
  const { data, error } = await session.db.from('dashboard_revisions')
    .select('revision,payload').order('revision', { ascending: false }).limit(1).single()
  if (error) return new Response(null, { status: 503, headers })
  return Response.json({ ...data, email: session.user.email }, { headers })
}

export async function PUT(request: Request) {
  if (request.headers.get('sec-fetch-site') !== 'same-origin' ||
      request.headers.get('content-type') !== 'application/json') return new Response(null, { status: 403 })
  const session = await administratorSession()
  if (!session) return new Response(null, { status: 401, headers })
  const body = await request.json().catch(() => null)
  if (!Number.isSafeInteger(body?.revision) || !body?.payload?.ledger ||
      !Array.isArray(body.payload.ledger.orders) || !Array.isArray(body.payload.ledger.expenses) ||
      !Array.isArray(body.payload.events) || !Array.isArray(body.payload.products) ||
      !Array.isArray(body.payload.rates)) return new Response(null, { status: 400 })
  const { error } = await session.db.from('dashboard_revisions')
    .insert({ revision: body.revision + 1, payload: body.payload as NonNullable<Json> })
  if (error) return new Response(null, {
    status: ['23505', '40001'].includes(error.code) ? 409 : 503, headers,
  })
  return new Response(null, { status: 204, headers })
}
