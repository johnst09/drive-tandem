import { useRef, useState } from 'react'
import { useSession } from '../lib/session'
import { supabase, must } from '../lib/supabase'
import { openDocument, uploadDocument } from '../lib/docs'
import { addInterval, errMsg, fmtDate, fmtDateTime, fmtInterval, STATUS_LABEL, STATUS_ORDER, todayISO } from '../lib/format'
import type { CaseRequirement, Document, Driver, RequirementStatus, RequirementType, Truck } from '../lib/types'

interface Props {
  caseId: string
  reqs: CaseRequirement[]
  drivers: Driver[]
  trucks: Truck[]
  docs: Document[]
  locked: boolean
  onChanged: () => void
}

export default function Checklist({ caseId, reqs, drivers, trucks, docs, locked, onChanged }: Props) {
  const { stages, reqTypes } = useSession()
  const [showDone, setShowDone] = useState(true)

  const subject = (cr: CaseRequirement) => {
    if (cr.driver_id) {
      const d = drivers.find((x) => x.id === cr.driver_id)
      return drivers.length > 1 && d ? `${d.first_name} ${d.last_name}` : ''
    }
    if (cr.truck_id) {
      const t = trucks.find((x) => x.id === cr.truck_id)
      return trucks.length > 1 && t ? `Truck ${t.unit_number || t.vin?.slice(-6) || trucks.indexOf(t) + 1}` : ''
    }
    return ''
  }

  return (
    <div className="checklist">
      <div className="row">
        <label className="check">
          <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Show verified and waived items
        </label>
      </div>
      {stages.map((s) => {
        const items = reqs
          .filter((cr) => reqTypes[cr.requirement_code]?.stage === s.code)
          .sort((a, b) => (reqTypes[a.requirement_code]?.sort ?? 0) - (reqTypes[b.requirement_code]?.sort ?? 0))
        if (items.length === 0) return null
        const open = items.filter((cr) => reqTypes[cr.requirement_code]?.is_required && !['verified', 'waived'].includes(cr.status)).length
        const visible = showDone ? items : items.filter((cr) => !['verified', 'waived'].includes(cr.status))
        return (
          <section key={s.code} className="stage-block">
            <h3>
              {s.seq}. {s.label}
              {open === 0 ? <span className="pill good">Done</span> : <span className="pill">{open} open</span>}
            </h3>
            {visible.map((cr) => (
              <RequirementRow
                key={cr.id}
                caseId={caseId}
                cr={cr}
                rt={reqTypes[cr.requirement_code]}
                subject={subject(cr)}
                doc={docs.find((d) => d.id === cr.document_id) ?? null}
                driver={drivers.find((d) => d.id === cr.driver_id) ?? null}
                locked={locked}
                onChanged={onChanged}
              />
            ))}
          </section>
        )
      })}
    </div>
  )
}

function RequirementRow({ caseId, cr, rt, subject, doc, driver, locked, onChanged }: {
  caseId: string
  cr: CaseRequirement
  rt: RequirementType | undefined
  subject: string
  doc: Document | null
  driver: Driver | null
  locked: boolean
  onChanged: () => void
}) {
  const { me, canEdit, staffName } = useSession()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [note, setNote] = useState(cr.note ?? '')
  const [open, setOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  if (!rt) return null
  const editable = canEdit && !locked
  const canVerify = !!me && rt.verify_roles.includes(me.role)

  async function save(patch: Partial<CaseRequirement>) {
    setBusy(true)
    setErr(null)
    try {
      must(await supabase.from('case_requirements').update(patch).eq('id', cr.id).select('id'))
      onChanged()
    } catch (e) {
      setErr(errMsg(e))
    } finally {
      setBusy(false)
    }
  }

  function setStatus(status: RequirementStatus) {
    const patch: Partial<CaseRequirement> = { status }
    if (status === 'verified' && !cr.expires_on) {
      // Suggest an expiry: the CDL's own date, else the item's renewal period from today.
      if (rt!.code === 'CDL' && driver?.cdl_expires_on) patch.expires_on = driver.cdl_expires_on
      else {
        const next = addInterval(rt!.renews_every)
        if (next) patch.expires_on = next
      }
    }
    void save(patch)
  }

  async function upload(file: File) {
    setBusy(true)
    setErr(null)
    try {
      const d = await uploadDocument({ caseId, file, documentType: cr.requirement_code, driverId: cr.driver_id, truckId: cr.truck_id })
      const patch: Partial<CaseRequirement> = { document_id: d.id }
      if (['not_started', 'requested', 'rejected', 'expired'].includes(cr.status)) patch.status = 'received'
      must(await supabase.from('case_requirements').update(patch).eq('id', cr.id).select('id'))
      onChanged()
    } catch (e) {
      setErr(errMsg(e))
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const overdue = cr.due_on && cr.due_on < todayISO() && !['verified', 'waived'].includes(cr.status)
  const expiring = cr.expires_on && cr.status === 'verified' && cr.expires_on <= addInterval('30 days')!

  return (
    <div className={`req status-${cr.status}`}>
      <div className="req-main">
        <button className="req-title link" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="req-label">{rt.label}</span>
          {subject && <span className="muted"> · {subject}</span>}
          {!rt.is_required && <span className="tag">optional</span>}
          {rt.dq_file && <span className="tag dq" title="Belongs in the 49 CFR 391.51 DQ file">DQ</span>}
          {rt.confidential && <span className="tag conf" title="Part 382: results are safety and admin only">Confidential</span>}
        </button>
        <div className="req-controls">
          <select
            className={`status-select st-${cr.status}`}
            value={cr.status}
            disabled={!editable || busy}
            onChange={(e) => setStatus(e.target.value as RequirementStatus)}
            aria-label={`Status of ${rt.label}`}
          >
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s} disabled={s === 'verified' && !canVerify && cr.status !== 'verified'}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
          <label className="date-in" title="Expires">
            <span>Expires</span>
            <input type="date" value={cr.expires_on ?? ''} disabled={!editable || busy}
              className={expiring ? 'warn' : ''}
              onChange={(e) => save({ expires_on: e.target.value || null })} />
          </label>
          {doc ? (
            <button className="small" onClick={() => openDocument(doc.storage_path)} title={doc.original_name}>View file</button>
          ) : (
            <span className="no-file">No file</span>
          )}
          {editable && (
            <>
              <button className="small" disabled={busy} onClick={() => fileRef.current?.click()}>{doc ? 'Replace' : 'Upload'}</button>
              <input ref={fileRef} type="file" hidden accept="image/*,application/pdf,.doc,.docx"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f) }} />
            </>
          )}
        </div>
      </div>
      <div className="req-sub">
        {cr.verified_at && <span className="ok">Verified by {staffName(cr.verified_by)} {fmtDateTime(cr.verified_at)}</span>}
        {cr.due_on && <span className={overdue ? 'error' : 'muted'}>Due {fmtDate(cr.due_on)}</span>}
        {cr.note && !open && <span className="muted clip" title={cr.note}>{cr.note}</span>}
        {busy && <span className="muted">Saving…</span>}
        {err && <span className="error">{err}</span>}
        {cr.status === 'received' && !canVerify && (
          <span className="muted">Waiting for {rt.verify_roles.filter((r) => r !== 'admin').join(' or ')} to verify</span>
        )}
      </div>
      {open && (
        <div className="req-detail">
          {rt.description && <p>{rt.description}</p>}
          <p className="muted small">
            {rt.cfr_ref && <>49 CFR {rt.cfr_ref} · </>}{fmtInterval(rt.renews_every)} · Verified by {rt.verify_roles.join(', ')}
          </p>
          <div className="fields">
            <label><span>Due</span>
              <input type="date" value={cr.due_on ?? ''} disabled={!editable || busy} onChange={(e) => save({ due_on: e.target.value || null })} />
            </label>
            <label className="wide"><span>Note</span>
              <input value={note} disabled={!editable || busy} onChange={(e) => setNote(e.target.value)}
                onBlur={() => { if (note !== (cr.note ?? '')) void save({ note: note || null }) }} />
            </label>
          </div>
        </div>
      )}
    </div>
  )
}
