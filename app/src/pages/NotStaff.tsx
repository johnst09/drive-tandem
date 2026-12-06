import { useSession } from '../lib/session'
import { supabase } from '../lib/supabase'

export default function NotStaff() {
  const { session } = useSession()
  return (
    <div className="login">
      <div className="card login-card">
        <div className="brand big"><span className="logo" aria-hidden>✓</span> Onboarding</div>
        <p>
          You are signed in as <b>{session?.user.email}</b>, but this login has no staff access yet.
        </p>
        <p className="muted">
          Ask an admin to add you on the Staff page. Once they do, reload this page.
        </p>
        <div className="row">
          <button onClick={() => window.location.reload()}>Reload</button>
          <button className="link" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </div>
    </div>
  )
}
