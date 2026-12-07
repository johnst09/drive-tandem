import { useRef, useState } from 'react'
import { DownloadSimple, UploadSimple } from '@phosphor-icons/react'
import { useMe, useMeta } from '@/lib/staff'
import { openDocument, uploadDocument } from '@/lib/docs'
import { addInterval, fmtDate, fmtDateTime, fmtInterval, STATUS_LABEL, STATUS_ORDER, todayISO } from '@/lib/format'
import type { CaseRequirement, Document, Driver, RequirementStatus, RequirementType } from '@/lib/types'
import { useUpdate, type CaseData } from '@/features/cases/api'
import { BTN } from '@/ui/atoms/buttonStyles'
import { StatusChip, Tag, type StatusToken } from '@/ui/atoms/StatusChip'
import { Checkbox, INPUT, Select } from '@/ui/forms/fields'

export const REQ_TOKEN: Record<RequirementStatus, StatusToken> = {
  not_started: 'neutral', requested: 'info', received: 'warn', verified: 'ok', rejected: 'danger', waived: 'ok', expired: 'danger',
}
const STATUS_INK: Record<RequirementStatus, string> = {
  not_started: '', requested: 'text-status-info-ink', received: 'text-status-warn-ink', verified: 'text-status-ok-ink',
  rejected: 'text-status-danger-ink', waived: 'text-status-ok-ink', expired: 'text-status-danger-ink',
}
const DONE: RequirementStatus[] = ['verified', 'waived']

export function Checklist({ data, locked }: { data: CaseData; locked: boolean }) {
  const { data: meta } = useMeta()
  const [showDone, setShowDone] = useState(true)
  const { reqs, drivers, trucks, docs } = data
  const reqTypes = meta?.reqTypes ?? {}

  const subject = (cr: CaseRequirement) => {
    if (cr.driver_id && drivers.length > 1) {
      const d = drivers.find((x) => x.id === cr.driver_id)
      return d ? `${d.first_name} ${d.last_name}` : ''
    }
    if (cr.truck_id && trucks.length > 1) {
      const t = trucks.find((x) => x.id === cr.truck_id)
      return t ? `Truck ${t.unit_number || t.vin?.slice(-6) || trucks.indexOf(t) + 1}` : ''
    }
    return ''
  }

  return (
    <div className="grid gap-5">
      <Checkbox checked={showDone} onChange={setShowDone}>Show verified and waived items</Checkbox>
      {(meta?.stages ?? []).map((s) => {
        const items = reqs
          .filter((cr) => reqTypes[cr.requirement_code]?.stage === s.code)
          .sort((a, b) => (reqTypes[a.requirement_code]?.sort ?? 0) - (reqTypes[b.requirement_code]?.sort ?? 0))
        if (items.length === 0) return null
        const open = items.filter((cr) => reqTypes[cr.requirement_code]?.is_required && !DONE.includes(cr.status)).length
        const visible = showDone ? items : items.filter((cr) => !DONE.includes(cr.status))
        return (
          <section key={s.code} aria-label={s.label}>
            <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
              {s.seq}. {s.label}
              {open === 0 ? <StatusChip token="ok" label="Done" /> : <StatusChip token="neutral" label={`${open} open`} />}
            </h3>
            <div className="divide-y divide-border-subtle border-y border-border-subtle">
              {visible.map((cr) => (
                <RequirementRow key={cr.id} caseId={data.c.id} cr={cr} rt={reqTypes[cr.requirement_code]} subject={subject(cr)}
                  doc={docs.find((d) => d.id === cr.document_id) ?? null} driver={drivers.find((d) => d.id === cr.driver_id) ?? null} locked={locked} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function RequirementRow({ caseId, cr, rt, subject, doc, driver, locked }: {
  caseId: string; cr: CaseRequirement; rt: RequirementType | undefined; subject: string
  doc: Document | null; driver: Driver | null; locked: boolean
}) {
  const { me, canEdit, staffName } = useMe()
  const update = useUpdate(caseId, 'case_requirements')
  const [uploadErr, setUploadErr] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [note, setNote] = useState(cr.note ?? '')
  const [open, setOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  if (!rt) return null

  const editable = canEdit && !locked
  const canVerify = !!me && rt.verify_roles.includes(me.role)
  const busy = update.isPending || uploading
  const save = (patch: Partial<CaseRequirement>) => update.mutate({ id: cr.id, patch })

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
    save(patch)
  }

  async function upload(file: File) {
    setUploading(true)
    setUploadErr(null)
    try {
      const d = await uploadDocument({ caseId, file, documentType: cr.requirement_code, driverId: cr.driver_id, truckId: cr.truck_id })
      const patch: Partial<CaseRequirement> = { document_id: d.id }
      if (['not_started', 'requested', 'rejected', 'expired'].includes(cr.status)) patch.status = 'received'
      await update.mutateAsync({ id: cr.id, patch })
    } catch (e) {
      setUploadErr(e instanceof Error ? e.message : String(e))
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const overdue = !!cr.due_on && cr.due_on < todayISO() && !DONE.includes(cr.status)
  const expiringSoon = !!cr.expires_on && cr.status === 'verified' && cr.expires_on <= addInterval('30 days')!
  const err = uploadErr ?? update.error?.message

  return (
    <div className="py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button className="flex min-w-0 flex-wrap items-center gap-2 text-left text-sm outline-none focus-visible:outline-2 focus-visible:outline-accent"
          onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="font-medium text-fg">{rt.label}</span>
          {subject && <span className="text-fg-muted">· {subject}</span>}
          {!rt.is_required && <Tag>optional</Tag>}
          {rt.dq_file && <Tag tone="info" title="Belongs in the 49 CFR 391.51 DQ file">DQ</Tag>}
          {rt.confidential && <Tag tone="danger" title="Part 382: results are safety and admin only">Confidential</Tag>}
        </button>
        <div className="flex flex-wrap items-center gap-2">
          {editable ? (
            <Select ariaLabel={`Status of ${rt.label}`} className="w-36" value={cr.status} disabled={busy} tone={STATUS_INK[cr.status]}
              onChange={(v) => v && v !== cr.status && setStatus(v as RequirementStatus)}
              options={STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABEL[s], disabled: s === 'verified' && !canVerify && cr.status !== 'verified' }))} />
          ) : (
            <StatusChip token={REQ_TOKEN[cr.status]} label={STATUS_LABEL[cr.status]} />
          )}
          <label className="flex items-center gap-1.5 text-xs text-fg-subtle">
            Expires
            <input type="date" aria-label={`Expiry of ${rt.label}`} className={`${INPUT} !w-36 ${expiringSoon ? '!text-status-warn-ink' : ''}`}
              value={cr.expires_on ?? ''} disabled={!editable || busy} onChange={(e) => save({ expires_on: e.target.value || null })} />
          </label>
          {doc ? (
            <button className={`inline-flex h-8 items-center gap-1.5 px-2.5 text-sm ${BTN.secondary}`} title={doc.original_name} onClick={() => void openDocument(doc.storage_path)}>
              <DownloadSimple aria-hidden size={14} /> View file
            </button>
          ) : <span className="w-16 text-xs text-fg-subtle">No file</span>}
          {editable && (
            <>
              <button className={`inline-flex h-8 items-center gap-1.5 px-2.5 text-sm ${BTN.secondary}`} disabled={busy} onClick={() => fileRef.current?.click()}>
                <UploadSimple aria-hidden size={14} /> {uploading ? 'Uploading…' : doc ? 'Replace' : 'Upload'}
              </button>
              <input ref={fileRef} type="file" hidden accept="image/*,application/pdf,.doc,.docx"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f) }} />
            </>
          )}
        </div>
      </div>
      <div className="mt-1 flex flex-wrap gap-3 text-xs empty:hidden">
        {cr.verified_at && <span className="text-status-ok-ink">Verified by {staffName(cr.verified_by)} {fmtDateTime(cr.verified_at)}</span>}
        {cr.due_on && <span className={overdue ? 'text-status-danger-ink' : 'text-fg-muted'}>Due {fmtDate(cr.due_on)}</span>}
        {cr.note && !open && <span className="max-w-md truncate text-fg-muted" title={cr.note}>{cr.note}</span>}
        {cr.status === 'received' && !canVerify && (
          <span className="text-fg-muted">Waiting for {rt.verify_roles.filter((r) => r !== 'admin').join(' or ')} to verify</span>
        )}
        {err && <span role="alert" className="text-status-danger-ink">{err}</span>}
      </div>
      {open && (
        <div className="mt-2 grid gap-2 rounded-md bg-surface-card p-3">
          {rt.description && <p className="text-sm">{rt.description}</p>}
          <p className="text-xs text-fg-subtle">
            {rt.cfr_ref && <>49 CFR {rt.cfr_ref} · </>}{fmtInterval(rt.renews_every)} · Verified by {rt.verify_roles.join(', ')}
          </p>
          <div className="grid grid-cols-[10rem_1fr] gap-3">
            <label className="grid gap-1 text-xs text-fg-subtle">Due
              <input type="date" className={INPUT} value={cr.due_on ?? ''} disabled={!editable || busy} onChange={(e) => save({ due_on: e.target.value || null })} />
            </label>
            <label className="grid gap-1 text-xs text-fg-subtle">Note
              <input className={INPUT} value={note} disabled={!editable || busy} onChange={(e) => setNote(e.target.value)}
                onBlur={() => { if (note !== (cr.note ?? '')) save({ note: note || null }) }} />
            </label>
          </div>
        </div>
      )}
    </div>
  )
}

