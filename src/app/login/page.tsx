import Image from 'next/image'

export default async function Login({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams
  return <main className="login-screen">
    <form action="/auth/login" method="post">
      <Image src="/boopcha.png" alt="Boopcha" width={64} height={64} />
      <h1>Sign in to Boopcha</h1>
      <label>Administrator email
        <input name="email" required type="email" autoComplete="email" />
      </label>
      <button className="button primary">Send sign-in link</button>
      <p role="status">{status === 'sent' ? 'If your email has access, open the link in this browser. Check spam too.'
        : status === 'expired' ? 'This link didn’t work. Request a fresh one and open it in the same browser.'
        : status === 'failed' ? 'Could not send the link. Wait a minute and try again.'
        : 'We’ll email you a one-time link. Open it in this browser.'}</p>
    </form>
  </main>
}
