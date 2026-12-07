import { useState, type FormEvent } from 'react'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/lib/auth/store'
import { TandemMark } from '@/ui/brand/TandemMark'
import { BTN } from '@/ui/atoms/buttonStyles'

// Same card as tandem-tms routes/signin.tsx. Staff sign in with an emailed link (Supabase magic link).
export const Route = createFileRoute('/signin')({
  validateSearch: (s: Record<string, unknown>) => ({ redirect: typeof s.redirect === 'string' ? s.redirect : undefined }),
  beforeLoad: () => {
    if (useAuthStore.getState().status === 'authed') throw redirect({ to: '/' })
  },
  component: SignIn,
})

function SignIn() {
  const { redirect: back } = Route.useSearch()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const target = new URL(back && back.startsWith('/') ? back : '/', window.location.origin)
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: target.href } })
    setBusy(false)
    if (error) setError(error.message)
    else setSent(true)
  }

  return (
    <div className="grid h-dvh place-items-center bg-bg text-fg">
      <div className="w-80 rounded-lg border border-border bg-surface p-6 shadow-popover">
        <TandemMark className="h-6 w-auto text-fg" />
        <h1 className="mt-4 text-lg font-semibold">Sign in</h1>
        <p className="text-sm text-fg-muted">Tandem Onboarding</p>
        {sent ? (
          <p className="mt-5 text-sm">Check <b>{email}</b> for a sign-in link. You can close this tab once you open it.</p>
        ) : (
          <form onSubmit={submit} className="mt-5">
            <label className="block text-sm text-fg-muted" htmlFor="email">Email</label>
            <input id="email" type="email" required autoFocus autoComplete="email" value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-border bg-surface-sunken px-3 text-fg" />
            <button className={`mt-5 h-9 w-full ${BTN.primary}`} disabled={busy}>{busy ? 'Sending…' : 'Email me a sign-in link'}</button>
            {error && <p role="alert" className="mt-3 text-sm text-status-danger-ink">{error}</p>}
          </form>
        )}
      </div>
    </div>
  )
}
