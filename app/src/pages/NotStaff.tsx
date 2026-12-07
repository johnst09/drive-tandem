import { useSession } from '../lib/session'
import { supabase } from '../lib/supabase'
import { TandemMark } from '../components/TandemMark'

export default function NotStaff() {
  const { session } = useSession()
  return (
    <div className="login">
      <div className="card login-card">
        <TandemMark className="logo big-logo" />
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
