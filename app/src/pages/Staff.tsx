import { useState, type FormEvent } from 'react'
import { useSession } from '../lib/session'
import { supabase, must } from '../lib/supabase'
import { errMsg, fmtDate } from '../lib/format'
import type { Staff, StaffRole } from '../lib/types'

const ROLES: { value: StaffRole; label: string; help: string }[] = [
  { value: 'admin', label: 'Admin', help: 'Everything, including staff and rules' },
  { value: 'recruiter', label: 'Recruiter', help: 'Open cases, request and upload documents; no drug test or Clearinghouse results' },
  { value: 'safety', label: 'Safety', help: 'Verify every item, see confidential results, sign the DQ review' },
  { value: 'viewer', label: 'Viewer', help: 'Read only' },
]

export default function StaffPage() {
  const { staff, me, refreshStaff } = useSession()
  const [err, setErr] = useState<string | null>(null)

  async function update(s: Staff, patch: Partial<Staff>) {
    setErr(null)
    if (s.user_id === me?.user_id && (patch.role && patch.role !== 'admin' || patch.is_active === false)) {
      if (!confirm('This removes your own admin access. Continue?')) return
    }
    try {
      must(await supabase.from('staff').update(patch).eq('user_id', s.user_id).select('user_id'))
      await refreshStaff()
    } catch (e) { setErr(errMsg(e)) }
  }

  return (
    <div>
      <h1>Staff</h1>
      <p className="muted">
        To add someone: they open this site and sign in once with their work email, then you add that email below with a role.
      </p>
      {err && <p className="error">{err}</p>}
      <table className="grid">
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Active</th><th>Added</th></tr></thead>
        <tbody>
          {staff.map((s) => (
            <tr key={s.user_id} className={s.is_active ? '' : 'row-off'}>
              <td>{s.full_name}</td>
              <td>{s.email}</td>
              <td>
                <select value={s.role} onChange={(e) => update(s, { role: e.target.value as StaffRole })}>
                  {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </td>
              <td><input type="checkbox" checked={s.is_active} onChange={(e) => update(s, { is_active: e.target.checked })} /></td>
              <td>{fmtDate(s.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <AddStaff onAdded={refreshStaff} />
      <dl className="roles-help">
        {ROLES.map((r) => <div key={r.value}><dt>{r.label}</dt><dd>{r.help}</dd></div>)}
      </dl>
    </div>
  )
}

function AddStaff({ onAdded }: { onAdded: () => Promise<void> }) {
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState<StaffRole>('recruiter')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      must(await supabase.rpc('grant_staff', { p_email: email.trim(), p_role: role, p_full_name: name.trim() || null }))
      setMsg({ ok: true, text: `Added ${email.trim()} as ${role}.` })
      setEmail(''); setName('')
      await onAdded()
    } catch (x) {
      setMsg({ ok: false, text: errMsg(x) })
    } finally { setBusy(false) }
  }

  return (
    <form className="card inset" onSubmit={submit}>
      <h3>Add staff</h3>
      <div className="fields">
        <label><span>Email they signed in with</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label><span>Name</span><input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label><span>Role</span>
          <select value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
            {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </label>
      </div>
      <div className="row">
        <button className="primary small" disabled={busy}>{busy ? 'Adding…' : 'Add'}</button>
        {msg && <span className={msg.ok ? 'ok' : 'error'}>{msg.text}</span>}
      </div>
    </form>
  )
}
