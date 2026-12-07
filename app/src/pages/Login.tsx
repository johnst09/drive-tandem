import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { TandemMark } from '../components/TandemMark'

export default function Login() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    })
    setBusy(false)
    if (error) setError(error.message)
    else setSent(true)
  }

  return (
    <div className="login">
      <div className="card login-card">
        <TandemMark className="logo big-logo" />
        <h1>Sign in</h1>
        <p className="muted">Tandem Onboarding</p>
        {sent ? (
          <p>Check <b>{email}</b> for a sign-in link. You can close this tab once you open it.</p>
        ) : (
          <form onSubmit={submit} className="stack">
            <label>
              Email
              <input type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <button className="primary" disabled={busy}>{busy ? 'Sending…' : 'Email me a sign-in link'}</button>
            {error && <p className="error">{error}</p>}
          </form>
        )}
      </div>
    </div>
  )
}
