import { requestDatabase } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const home = 'https://boopcha.vercel.app'
  if (request.headers.get('origin') !== home) return new Response(null, { status: 403 })
  const db = await requestDatabase()
  const form = await request.formData()
  if (form.get('action') === 'logout') {
    await db.auth.signOut({ scope: 'local' })
    return NextResponse.redirect(home + '/login', 303)
  }
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  if (email && email === process.env.BOOPCHA_ADMIN_EMAIL?.trim().toLowerCase()) {
    const { error } = await db.auth.signInWithOtp({
      email, options: { emailRedirectTo: home + '/auth/callback' },
    })
    if (error) return NextResponse.redirect(home + '/login?status=failed', 303)
  }
  return NextResponse.redirect(home + '/login?status=sent', 303)
}
