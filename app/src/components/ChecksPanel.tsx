import { useState, type FormEvent } from 'react'
import { useSession } from '../lib/session'
import { supabase, must } from '../lib/supabase'
import { openDocument, uploadDocument } from '../lib/docs'
import { errMsg, fmtDate } from '../lib/format'
import type { BackgroundCheck, CheckKind, Document, Driver } from '../lib/types'

const KIND_LABEL: Record<CheckKind, string> = {
  MVR: 'MVR',
  PSP: 'PSP report',
  CLEARINGHOUSE: 'Clearinghouse query',
  DRUG_TEST: 'Drug test',
  EMPLOYMENT: 'Employment verification',
}
// The checklist item a check's file belongs to.
const KIND_DOC: Record<CheckKind, string> = {
  MVR: 'MVR', PSP: 'PSP', CLEARINGHOUSE: 'CLEARINGHOUSE_QUERY', DRUG_TEST: 'DRUG_TEST', EMPLOYMENT: 'EMPLOYMENT_HISTORY',
}
const CONFIDENTIAL: CheckKind[] = ['DRUG_TEST', 'CLEARINGHOUSE']

export default function ChecksPanel({ caseId, drivers, checks, docs, locked, onChanged }: {
  caseId: string
  drivers: Driver[]
  checks: BackgroundCheck[]
  docs: Document[]
  locked: boolean
  onChanged: () => void
}) {
  const { is, canEdit, staffName } = useSession()
  const seesConfidential = is('admin', 'safety')
  const kinds = (Object.keys(KIND_LABEL) as CheckKind[]).filter((k) => seesConfidential || !CONFIDENTIAL.includes(k))
  const editable = canEdit && !locked

  return (
    <div>
      <p className="muted">
        Results ordered from the screening vendor (NTCI today), entered by hand. Drug test and Clearinghouse results are
        kept confidential under Part 382: only safety and admin see them.
      </p>
      <table className="grid">
        <thead><tr><th>Check</th><th>Driver</th><th>Vendor</th><th>Ordered</th><th>Received</th><th>Outcome</th><th>Summary</th><th>File</th></tr></thead>
        <tbody>
          {checks.map((c) => (
            <CheckRow key={c.id} c={c} driver={drivers.find((d) => d.id === c.driver_id)}
              doc={docs.find((d) => d.id === c.document_id) ?? null} editable={editable} onChanged={onChanged}
              by={staffName(c.created_by)} />
          ))}
          {checks.length === 0 && <tr><td colSpan={8} className="empty">No checks recorded{seesConfidential ? '' : ' that you can see'}.</td></tr>}
        </tbody>
      </table>
      {editable && <AddCheck caseId={caseId} drivers={drivers} kinds={kinds} onChanged={onChanged} />}
    </div>
  )
}

function CheckRow({ c, driver, doc, editable, onChanged, by }: {
  c: BackgroundCheck; driver?: Driver; doc: Document | null; editable: boolean; onChanged: () => void; by: string
}) {
  const [err, setErr] = useState<string | null>(null)
  async function save(patch: Partial<BackgroundCheck>) {
    setErr(null)
    try {
      must(await supabase.from('background_checks').update(patch).eq('id', c.id).select('id'))
      onChanged()
    } catch (e) { setErr(errMsg(e)) }
  }
  async function attach(file: File) {
    try {
      const d = await uploadDocument({ caseId: c.case_id, file, documentType: KIND_DOC[c.kind], driverId: c.driver_id })
      await save({ document_id: d.id })
    } catch (e) { setErr(errMsg(e)) }
  }
  return (
    <tr>
      <td><b>{KIND_LABEL[c.kind]}</b>{by && <div className="muted small">by {by}</div>}</td>
      <td>{driver ? `${driver.first_name} ${driver.last_name}` : ''}</td>
      <td>{c.vendor}{c.vendor_ref && <div className="muted small">#{c.vendor_ref}</div>}</td>
      <td>{fmtDate(c.ordered_at?.slice(0, 10))}</td>
      <td>
        {editable
          ? <input type="date" value={c.received_at?.slice(0, 10) ?? ''} onChange={(e) => save({ received_at: e.target.value || null })} />
          : fmtDate(c.received_at?.slice(0, 10))}
      </td>
      <td>
        {editable ? (
          <select value={c.outcome ?? ''} onChange={(e) => save({ outcome: (e.target.value || null) as BackgroundCheck['outcome'] })}
            className={`outcome-${c.outcome ?? 'none'}`}>
            <option value="">Pending</option>
            <option value="clear">Clear</option>
            <option value="review">Needs review</option>
            <option value="fail">Fail</option>
          </select>
        ) : <span className={`pill outcome-${c.outcome ?? 'none'}`}>{c.outcome ?? 'pending'}</span>}
      </td>
      <td className="clip" title={c.summary ?? ''}>{c.summary}{err && <div className="error">{err}</div>}</td>
      <td>
        {doc ? <button className="small" onClick={() => openDocument(doc.storage_path)}>View</button>
          : editable ? (
            <label className="button small">Attach<input type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void attach(f) }} /></label>
          ) : null}
      </td>
    </tr>
  )
}

function AddCheck({ caseId, drivers, kinds, onChanged }: { caseId: string; drivers: Driver[]; kinds: CheckKind[]; onChanged: () => void }) {
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ kind: kinds[0], driver_id: drivers[0]?.id ?? '', vendor: 'NTCI', vendor_ref: '', ordered_at: '', received_at: '', outcome: '', summary: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  if (!open) return <button className="small" onClick={() => setOpen(true)}>Record a check</button>

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      must(await supabase.from('background_checks').insert({
        case_id: caseId,
        driver_id: f.driver_id,
        kind: f.kind,
        vendor: f.vendor.trim() || 'NTCI',
        vendor_ref: f.vendor_ref || null,
        ordered_at: f.ordered_at || null,
        received_at: f.received_at || null,
        outcome: f.outcome || null,
        summary: f.summary || null,
      }).select('id'))
      setOpen(false)
      setF({ ...f, vendor_ref: '', ordered_at: '', received_at: '', outcome: '', summary: '' })
      onChanged()
    } catch (e2) { setErr(errMsg(e2)) } finally { setBusy(false) }
  }
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  return (
    <form className="card inset" onSubmit={submit}>
      <div className="fields">
        <label><span>Check</span>
          <select value={f.kind} onChange={set('kind')}>{kinds.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select>
        </label>
        <label><span>Driver</span>
          <select required value={f.driver_id} onChange={set('driver_id')}>
            {drivers.map((d) => <option key={d.id} value={d.id}>{d.first_name} {d.last_name}</option>)}
          </select>
        </label>
        <label><span>Vendor</span><input value={f.vendor} onChange={set('vendor')} /></label>
        <label><span>Vendor reference</span><input value={f.vendor_ref} onChange={set('vendor_ref')} /></label>
        <label><span>Ordered</span><input type="date" value={f.ordered_at} onChange={set('ordered_at')} /></label>
        <label><span>Received</span><input type="date" value={f.received_at} onChange={set('received_at')} /></label>
        <label><span>Outcome</span>
          <select value={f.outcome} onChange={set('outcome')}>
            <option value="">Pending</option><option value="clear">Clear</option><option value="review">Needs review</option><option value="fail">Fail</option>
          </select>
        </label>
        <label className="wide"><span>Summary</span><input value={f.summary} onChange={set('summary')} placeholder="Violations, crashes, notes" /></label>
      </div>
      <div className="row">
        <button className="primary small" disabled={busy}>{busy ? 'Saving…' : 'Save check'}</button>
        <button type="button" className="link" onClick={() => setOpen(false)}>Cancel</button>
        {err && <span className="error">{err}</span>}
      </div>
    </form>
  )
}
