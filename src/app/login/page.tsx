import { PinSetup } from './pin-setup'
import Image from 'next/image'
import { cookies } from 'next/headers'

export default async function Login({ searchParams }: { searchParams: Promise<{ status?: string, mode?: string }> }) {
  const { status, mode } = await searchParams
  const setup = mode === 'setup'
  const remembered = !mode && (await cookies()).get('boopcha-account')?.value
  const input = { type: 'password', inputMode: 'numeric' as const, pattern: '[0-9]{6}', maxLength: 6, required: true }
  return <main className="login-screen">
    <form action="/auth/login" method="post">
      <Image src="/boopcha.png" alt="Boopcha" width={64} height={64} />
      <h1>{setup ? 'Set your PIN' : 'Sign in to Boopcha'}</h1>
      <input type="hidden" name="action" value={setup ? 'setup' : 'pin'} />
      {!setup && (remembered ? <div style={{ overflowWrap: 'anywhere' }}>{remembered}
        <input type="hidden" name="email" value={remembered} /><br /><a href="/login?mode=switch">Switch account</a></div>
        : <label>Administrator email<input name="email" required type="email" placeholder="name@example.com" autoComplete="username" /></label>)}
      {setup ? <PinSetup /> : <>
        <label>6-digit PIN<input {...input} name="pin" placeholder="Enter your 6-digit PIN" autoComplete="current-password" /></label>
        <button className="button primary">Sign in</button>
      </>}
      {status === 'expired' && <p role="alert">This link is invalid, expired or already used. Ask your administrator for a new one.</p>}
      {status === 'failed' && <p role="alert">Setup could not finish. Contact your administrator.</p>}
      {status === 'denied' && <p role="alert">Check your email and PIN. After five attempts, wait 15 minutes.</p>}
    </form>
  </main>
}
