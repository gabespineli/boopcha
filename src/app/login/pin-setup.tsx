'use client'

import { useState } from 'react'

export function PinSetup() {
  const [error, setError] = useState('')
  const fields = { type: 'password', inputMode: 'numeric' as const, pattern: '[0-9]{6}', maxLength: 6, required: true, autoComplete: 'new-password' }
  return <>
    <input type="hidden" name="token" />
    <label>6-digit PIN<input {...fields} name="pin" placeholder="Choose a 6-digit PIN" /></label>
    <label>Confirm PIN<input {...fields} name="confirm" placeholder="Re-enter your PIN" /></label>
    {error && <p role="alert">{error}</p>}
    <button className="button primary" type="submit" onClick={event => {
      const form = event.currentTarget.form!
      const token = location.hash.slice(1)
      if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
        event.preventDefault()
        setError('Open the complete private link from your administrator.')
      } else if (form.pin.value !== form.confirm.value) {
        event.preventDefault()
        setError('The PINs didn’t match. Try again.')
      } else {
        if (!form.checkValidity()) return
        form.token.value = token
        history.replaceState(null, '', location.pathname + location.search)
      }
    }}>Save PIN and sign in</button>
    <a href="/login">Back to sign in</a>
  </>
}
