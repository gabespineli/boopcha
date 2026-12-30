import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { Database } from './database.types'

export async function requestDatabase(setup = false) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) throw new Error('Missing Boopcha Supabase configuration.')
  const origin = new URL(url)
  if (origin.origin !== 'https://tqjktedpvgymkrpiczuk.supabase.co' &&
      !['localhost', '127.0.0.1'].includes(origin.hostname)) {
    throw new Error('Unexpected Supabase project for Boopcha.')
  }
  const jar = await cookies()
  return createServerClient<Database>(origin.origin, key, {
    cookieOptions: { ...(setup && { name: 'boopcha-enrollment' }), httpOnly: true, secure: true, sameSite: 'lax' },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(updates) {
        for (const { name, value, options } of updates) jar.set(name, value, setup && value ? { ...options, maxAge: 600 } : options)
      },
    },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  })
}

// Call from a route handler or server action where session cookies are writable.
export async function administratorSession(setup = false) {
  const db = await requestDatabase(setup)
  const { data: { user }, error } = await db.auth.getUser()
  if (error || !user) return null
  const membership = await db.from('administrators').select('user_id').eq('user_id', user.id).maybeSingle()
  if (membership.error) throw membership.error
  return membership.data ? { db, user } : null
}
