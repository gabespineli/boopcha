import { createHash, createHmac } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { administratorSession, requestDatabase } from '@/lib/supabase/server'
import type { Database } from '@/lib/supabase/database.types'
import { NextResponse } from 'next/server'

const home = 'https://boopcha.vercel.app'
const redirect = (path: string) => NextResponse.redirect(home + path, 303)

export async function POST(request: Request) {
  if (request.headers.get('origin') !== home || process.env.NODE_ENV !== 'production')
    return new Response(null, { status: 403 })
  const form = await request.formData()
  const action = form.get('action')
  const db = await requestDatabase()
  if (action === 'logout') {
    await db.auth.signOut({ scope: 'local' })
    return redirect('/login')
  }
  const setup = action === 'setup'
  let email = String(form.get('email') ?? '').trim().toLowerCase()
  const pin = String(form.get('pin') ?? '')
  const denied = () => redirect('/login?status=denied')
  if ((action !== 'pin' && !setup) || !/^[0-9]{6}$/.test(pin)) return denied()
  const secret = process.env.BOOPCHA_PIN_SECRET
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret || !key) return redirect('/login?status=failed')
  const limits = createClient<Database>('https://tqjktedpvgymkrpiczuk.supabase.co', key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const passwordFor = (account: string) => createHmac('sha256', secret).update(JSON.stringify([account, pin])).digest('base64url')
  if (setup) {
    const token = String(form.get('token') ?? '')
    if (pin !== form.get('confirm') || !/^[A-Za-z0-9_-]{43}$/.test(token)) return denied()
    const fingerprint = createHash('sha256').update(token).digest('hex')
    const { data: claim, error } = await limits.rpc('claim_pin_link', { fingerprint }).maybeSingle()
    if (error) return redirect('/login?status=failed')
    if (!claim) return redirect('/login?status=expired')
    email = claim.account
    const password = passwordFor(email)
    if (claim.member_id) {
      const { data } = await limits.auth.admin.getUserById(claim.member_id)
      if (data.user?.email?.toLowerCase() !== email) return redirect('/login?status=expired')
      const result = await limits.auth.admin.updateUserById(claim.member_id, { password })
      if (result.error && result.error.code !== 'same_password') return redirect('/login?status=failed')
    } else {
      const { data, error } = await limits.auth.admin.createUser({ email, password, email_confirm: true })
      if (error || !data.user) return redirect('/login?status=failed')
      const membership = await limits.from('administrators').insert({ user_id: data.user.id })
      if (membership.error) return redirect('/login?status=failed')
    }
    const enabled = await limits.from('admin_pin_limits').upsert({ account: email, configured: true, attempts: 0, started: new Date().toISOString() })
    if (enabled.error) return redirect('/login?status=failed')
  } else {
    const { data, error } = await limits.rpc('reserve_pin_attempt', { account_id: email })
    if (error || !data) return denied()
  }
  const password = passwordFor(email)
  const { error } = await db.auth.signInWithPassword({ email, password })
  if (error) return denied()
  if (!await administratorSession()) {
    await db.auth.signOut({ scope: 'local' })
    return denied()
  }
  const reset = await limits.from('admin_pin_limits').upsert({ account: email, configured: true, attempts: 0, started: new Date().toISOString() })
  if (reset.error) return redirect('/login?status=failed')
  const response = redirect('/dashboard')
  response.cookies.set('boopcha-account', email, { secure: true, httpOnly: true, sameSite: 'lax', maxAge: 2592000, path: '/' })
  return response
}
