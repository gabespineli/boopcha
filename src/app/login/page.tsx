import Image from 'next/image'
import { cookies } from 'next/headers'

export default async function Login({ searchParams }: { searchParams: Promise<{ status?: string, mode?: string }> }) {
  const { status, mode } = await searchParams
  const setup = mode === 'setup'
  const link = mode === 'link'
  const remembered = !mode && (await cookies()).get('boopcha-account')?.value
  const input = { type: 'password', inputMode: 'numeric' as const, pattern: '[0-9]{6}', maxLength: 6, required: true }
  return <main className="login-screen">
    <form action="/auth/login" method="post">
      <Image src="/boopcha.png" alt="Boopcha" width={64} height={64} />
      <h1>{setup ? 'Set your PIN' : link ? 'Set or reset your PIN' : 'Sign in to Boopcha'}</h1>
      <input type="hidden" name="action" value={setup ? 'setup' : link ? 'link' : 'pin'} />
      {!setup && (remembered ? <div style={{ overflowWrap: 'anywhere' }}>{remembered}
        <input type="hidden" name="email" value={remembered} /><br /><a href="/login?mode=switch">Switch account</a></div>
        : <label>Administrator email<input name="email" required type="email" autoComplete="username" /></label>)}
      {!link && <label>6-digit PIN<input {...input} name="pin" autoComplete={setup ? 'new-password' : 'current-password'} /></label>}
      {setup && <label>Confirm PIN<input {...input} name="confirm" autoComplete="new-password" /></label>}
      <button className="button primary">{setup ? 'Save PIN and sign in' : link ? 'Send one-time link' : 'Sign in'}</button>
      <a href={link || setup ? '/login' : '/login?mode=link'}>{link || setup ? 'Back to sign in' : 'First time or forgot your PIN?'}</a>
      <p role="status">{status === 'sent' ? 'If your email has access, open the link in this browser.'
        : status === 'expired' ? 'Request a fresh link and open it in this browser.'
        : status === 'mismatch' ? 'The PINs didn’t match. Try again.'
        : status === 'failed' ? 'Could not complete your request. Please try again.'
        : status === 'denied' ? 'Check your email and PIN. After five attempts, wait 15 minutes or reset your PIN.'
        : link ? 'Open the email link in this browser to choose a PIN.' : 'This browser will keep you signed in. Sign out on shared devices.'}</p>
    </form>
  </main>
}
