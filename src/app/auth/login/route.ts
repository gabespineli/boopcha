import { createHmac } from 'node:crypto'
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
  const enrollment = setup ? await administratorSession(true) : null
  if (setup && !enrollment) return redirect('/login?mode=link&status=expired')
  const email = String(enrollment?.user.email ?? form.get('email') ?? '').trim().toLowerCase()
  const allowed = !!email && [process.env.BOOPCHA_ADMIN_EMAIL, process.env.BOOPCHA_ADDITIONAL_ADMIN_EMAIL].includes(email)
  if (action === 'link') {
    if (allowed) {
      const pending = await requestDatabase(true)
      const { error } = await pending.auth.signInWithOtp({ email, options: { emailRedirectTo: home + '/auth/callback' } })
      if (error) return redirect('/login?mode=link&status=failed')
    }
    return redirect('/login?status=sent')
  }
  const pin = String(form.get('pin') ?? '')
  const denied = () => redirect('/login?status=denied')
  if (!allowed || !/^[0-9]{6}$/.test(pin)) return denied()
  if (setup && pin !== form.get('confirm')) return redirect('/login?mode=setup&status=mismatch')
  const secret = process.env.BOOPCHA_PIN_SECRET
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret || !key) return redirect('/login?status=failed')
  const limits = createClient<Database>('https://tqjktedpvgymkrpiczuk.supabase.co', key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const password = createHmac('sha256', secret).update(JSON.stringify([email, pin])).digest('base64url')
  if (enrollment) {
    const { error } = await enrollment.db.auth.updateUser({ password })
    if (error && error.code !== 'same_password') return redirect('/login?mode=setup&status=failed')
    await enrollment.db.auth.signOut({ scope: 'local' })
  } else {
    const { data, error } = await limits.rpc('reserve_pin_attempt', { account_id: email })
    if (error || !data) return denied()
  }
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
