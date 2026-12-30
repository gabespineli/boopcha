import { requestDatabase, administratorSession } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get('code')
  const home = 'https://boopcha.vercel.app'
  if (code) {
    const db = await requestDatabase(true)
    const { error } = await db.auth.exchangeCodeForSession(code)
    if (!error && await administratorSession(true)) return NextResponse.redirect(home + '/login?mode=setup')
    await db.auth.signOut({ scope: 'local' })
  }
  return NextResponse.redirect(home + '/login?status=expired')
}
