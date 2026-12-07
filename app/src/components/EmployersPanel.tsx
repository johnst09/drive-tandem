import { useState, type FormEvent } from 'react'
import { useSession } from '../lib/session'
import { supabase, must } from '../lib/supabase'
import { errMsg, fmtDate, fmtDateTime, fmtPhone } from '../lib/format'
import type { Driver, EmploymentHistory } from '../lib/types'

export default function EmployersPanel({ drivers, employers, locked, onChanged }: {
  drivers: Driver[]; employers: EmploymentHistory[]; locked: boolean; onChanged: () => void
}) {
  const { canEdit } = useSession()
  const editable = canEdit && !locked
  return (
    <div>
      <p className="muted">
        49 CFR 391.23(d): ask each DOT-regulated employer from the past 3 years for safety history within 30 days of hire.
        Log every attempt; a documented good-faith effort counts if they never answer.
      </p>
      {drivers.map((d) => (
        <section key={d.id} className="stage-block">
          {drivers.length > 1 && <h3>{d.first_name} {d.last_name}</h3>}
          {employers.filter((e) => e.driver_id === d.id).map((e) => (
            <EmployerCard key={e.id} e={e} editable={editable} onChanged={onChanged} />
          ))}
          {employers.filter((e) => e.driver_id === d.id).length === 0 && <p className="empty">No employers entered.</p>}
          {editable && <AddEmployer driverId={d.id} onChanged={onChanged} />}
        </section>
      ))}
    </div>
  )
}

function EmployerCard({ e, editable, onChanged }: { e: EmploymentHistory; editable: boolean; onChanged: () => void }) {
  const { me, staffName } = useSession()
  const [method, setMethod] = useState('phone')
  const [note, setNote] = useState('')
  const [err, setErr] = useState<string | null>(null)

  async function save(patch: Partial<EmploymentHistory>) {
    setErr(null)
    try {
      must(await supabase.from('employment_history').update(patch).eq('id', e.id).select('id'))
      onChanged()
    } catch (x) { setErr(errMsg(x)) }
  }

  async function logAttempt(ev: FormEvent) {
    ev.preventDefault()
    const attempts = [...(e.attempts ?? []), { at: new Date().toISOString(), method, by: me?.user_id ?? null, note: note || null }]
    await save({ attempts })
    setNote('')
  }

  return (
    <div className="card emp">
      <div className="emp-head">
        <div>
          <b>{e.employer}</b> {e.dot_regulated ? <span className="tag">DOT</span> : <span className="tag">non-DOT</span>}
          <div className="muted small">
            {fmtDate(e.from_on)}{(e.from_on || e.to_on) && ' to '}{fmtDate(e.to_on)}
            {e.contact_name && ` · ${e.contact_name}`}{e.contact_phone && ` · ${fmtPhone(e.contact_phone)}`}{e.contact_email && ` · ${e.contact_email}`}
          </div>
        </div>
        <div className="row">
          <select disabled={!editable} value={e.outcome ?? ''}
            onChange={(x) => save({ outcome: (x.target.value || null) as EmploymentHistory['outcome'], response_at: x.target.value === 'verified' || x.target.value === 'discrepancy' ? (e.response_at ?? new Date().toISOString()) : e.response_at })}>
            <option value="">Waiting</option>
            <option value="verified">Verified</option>
            <option value="no_response">No response (good faith)</option>
            <option value="discrepancy">Discrepancy</option>
          </select>
        </div>
      </div>
      {e.attempts?.length > 0 && (
        <ol className="attempts">
          {e.attempts.map((a, i) => (
            <li key={i}>{fmtDateTime(a.at)} · {a.method}{a.by && ` · ${staffName(a.by)}`}{a.note && ` · ${a.note}`}</li>
          ))}
        </ol>
      )}
      {editable && (
        <form className="row" onSubmit={logAttempt}>
          <select value={method} onChange={(x) => setMethod(x.target.value)}>
            <option value="phone">Phone</option><option value="email">Email</option><option value="fax">Fax</option><option value="mail">Mail</option>
          </select>
          <input placeholder="What happened" value={note} onChange={(x) => setNote(x.target.value)} />
          <button className="small">Log attempt</button>
        </form>
      )}
      {err && <p className="error">{err}</p>}
    </div>
  )
}

function AddEmployer({ driverId, onChanged }: { driverId: string; onChanged: () => void }) {
  const blank = { employer: '', dot_regulated: true, from_on: '', to_on: '', contact_name: '', contact_phone: '', contact_email: '' }
  const [open, setOpen] = useState(false)
  const [f, setF] = useState(blank)
  const [err, setErr] = useState<string | null>(null)
  if (!open) return <button className="small" onClick={() => setOpen(true)}>Add employer</button>

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    setErr(null)
    try {
      must(await supabase.from('employment_history').insert({
        driver_id: driverId,
        employer: f.employer.trim(),
        dot_regulated: f.dot_regulated,
        from_on: f.from_on || null,
        to_on: f.to_on || null,
        contact_name: f.contact_name || null,
        contact_phone: f.contact_phone || null,
        contact_email: f.contact_email || null,
      }).select('id'))
      setF(blank)
      setOpen(false)
      onChanged()
    } catch (x) { setErr(errMsg(x)) }
  }
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  return (
    <form className="card inset" onSubmit={submit}>
      <div className="fields">
        <label className="wide"><span>Employer</span><input required value={f.employer} onChange={set('employer')} /></label>
        <label><span>From</span><input type="date" value={f.from_on} onChange={set('from_on')} /></label>
        <label><span>To</span><input type="date" value={f.to_on} onChange={set('to_on')} /></label>
        <label><span>Contact</span><input value={f.contact_name} onChange={set('contact_name')} /></label>
        <label><span>Phone</span><input type="tel" value={f.contact_phone} onChange={set('contact_phone')} /></label>
        <label><span>Email</span><input type="email" value={f.contact_email} onChange={set('contact_email')} /></label>
        <label className="check"><input type="checkbox" checked={f.dot_regulated} onChange={(e) => setF({ ...f, dot_regulated: e.target.checked })} /> DOT-regulated job</label>
      </div>
      <div className="row">
        <button className="primary small">Add</button>
        <button type="button" className="link" onClick={() => setOpen(false)}>Cancel</button>
        {err && <span className="error">{err}</span>}
      </div>
    </form>
  )
}
