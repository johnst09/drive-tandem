import { useState, type FormEvent } from 'react'
import { useMe } from '@/lib/staff'
import { fmtDate, fmtDateTime, fmtPhone } from '@/lib/format'
import type { EmploymentHistory } from '@/lib/types'
import { useInsert, useUpdate, type CaseData } from '@/features/cases/api'
import { BTN } from '@/ui/atoms/buttonStyles'
import { Tag } from '@/ui/atoms/StatusChip'
import { Checkbox, ErrorText, INPUT, Label, Select } from '@/ui/forms/fields'

const OUTCOMES = [
  { value: '', label: 'Waiting' },
  { value: 'verified', label: 'Verified' },
  { value: 'no_response', label: 'No response (good faith)' },
  { value: 'discrepancy', label: 'Discrepancy' },
]

export function EmployersPanel({ data, locked }: { data: CaseData; locked: boolean }) {
  const { canEdit } = useMe()
  const editable = canEdit && !locked
  return (
    <div className="grid gap-5">
      <p className="text-sm text-fg-muted">
        49 CFR 391.23(d): ask each DOT-regulated employer from the past 3 years for safety history within 30 days of hire.
        Log every attempt; a documented good-faith effort counts if they never answer.
      </p>
      {data.drivers.map((d) => {
        const list = data.employers.filter((e) => e.driver_id === d.id)
        return (
          <section key={d.id} className="grid gap-2">
            {data.drivers.length > 1 && <h3 className="text-sm font-semibold">{d.first_name} {d.last_name}</h3>}
            {list.map((e) => <EmployerCard key={e.id} caseId={data.c.id} e={e} editable={editable} />)}
            {list.length === 0 && <p className="text-sm text-fg-subtle">No employers entered.</p>}
            {editable && <AddEmployer caseId={data.c.id} driverId={d.id} />}
          </section>
        )
      })}
    </div>
  )
}

function EmployerCard({ caseId, e, editable }: { caseId: string; e: EmploymentHistory; editable: boolean }) {
  const { me, staffName } = useMe()
  const upd = useUpdate(caseId, 'employment_history')
  const [method, setMethod] = useState('phone')
  const [note, setNote] = useState('')

  function logAttempt(ev: FormEvent) {
    ev.preventDefault()
    const attempts = [...(e.attempts ?? []), { at: new Date().toISOString(), method, by: me?.user_id ?? null, note: note || null }]
    upd.mutate({ id: e.id, patch: { attempts } })
    setNote('')
  }
  function setOutcome(v: string) {
    const answered = v === 'verified' || v === 'discrepancy'
    upd.mutate({ id: e.id, patch: { outcome: v || null, response_at: answered ? (e.response_at ?? new Date().toISOString()) : e.response_at } })
  }

  return (
    <div className="rounded-lg border border-border-subtle bg-surface-card p-3">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <div className="flex items-center gap-2"><span className="font-medium">{e.employer}</span><Tag>{e.dot_regulated ? 'DOT' : 'non-DOT'}</Tag></div>
          <div className="text-xs text-fg-muted">
            {fmtDate(e.from_on)}{(e.from_on || e.to_on) && ' to '}{fmtDate(e.to_on)}
            {e.contact_name && ` · ${e.contact_name}`}{e.contact_phone && ` · ${fmtPhone(e.contact_phone)}`}{e.contact_email && ` · ${e.contact_email}`}
          </div>
        </div>
        <Select ariaLabel={`Outcome for ${e.employer}`} className="w-56" placeholder="Waiting" value={e.outcome ?? ''} disabled={!editable} onChange={setOutcome} options={OUTCOMES} />
      </div>
      {e.attempts?.length > 0 && (
        <ol className="mt-2 list-decimal pl-5 text-sm">
          {e.attempts.map((a, i) => <li key={i}>{fmtDateTime(a.at)} · {a.method}{a.by && ` · ${staffName(a.by)}`}{a.note && ` · ${a.note}`}</li>)}
        </ol>
      )}
      {editable && (
        <form onSubmit={logAttempt} className="mt-2 flex gap-2">
          <Select ariaLabel="Contact method" className="w-28" value={method} onChange={(v) => v && setMethod(v)}
            options={[{ value: 'phone', label: 'Phone' }, { value: 'email', label: 'Email' }, { value: 'fax', label: 'Fax' }, { value: 'mail', label: 'Mail' }]} />
          <input className={`${INPUT} flex-1`} aria-label="What happened" placeholder="What happened" value={note} onChange={(ev) => setNote(ev.target.value)} />
          <button className={`h-8 px-3 ${BTN.secondary}`}>Log attempt</button>
        </form>
      )}
      <ErrorText>{upd.error?.message}</ErrorText>
    </div>
  )
}

function AddEmployer({ caseId, driverId }: { caseId: string; driverId: string }) {
  const add = useInsert(caseId, 'employment_history')
  const blank = { employer: '', dot_regulated: true, from_on: '', to_on: '', contact_name: '', contact_phone: '', contact_email: '' }
  const [open, setOpen] = useState(false)
  const [f, setF] = useState(blank)
  if (!open) return <div><button className={`h-8 px-3 ${BTN.secondary}`} onClick={() => setOpen(true)}>Add employer</button></div>

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    await add.mutateAsync({
      driver_id: driverId, employer: f.employer.trim(), dot_regulated: f.dot_regulated, from_on: f.from_on || null, to_on: f.to_on || null,
      contact_name: f.contact_name || null, contact_phone: f.contact_phone || null, contact_email: f.contact_email || null,
    })
    setF(blank); setOpen(false)
  }
  const text = (k: Exclude<keyof typeof blank, 'dot_regulated'>, label: string, type = 'text', cls = '') => (
    <Label label={label} className={cls}><input className={INPUT} type={type} required={k === 'employer'} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Label>
  )

  return (
    <form onSubmit={(e) => void submit(e).catch(() => {})} className="rounded-lg border border-border-subtle bg-surface-card p-4">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
        {text('employer', 'Employer', 'text', 'col-span-2')}
        {text('from_on', 'From', 'date')}
        {text('to_on', 'To', 'date')}
        {text('contact_name', 'Contact')}
        {text('contact_phone', 'Phone', 'tel')}
        {text('contact_email', 'Email', 'email')}
        <div className="self-end pb-1.5"><Checkbox checked={f.dot_regulated} onChange={(v) => setF({ ...f, dot_regulated: v })}>DOT-regulated job</Checkbox></div>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button className={`h-8 px-3 ${BTN.primary}`} disabled={add.isPending}>Add</button>
        <button type="button" className={`h-8 px-2 ${BTN.tertiary}`} onClick={() => setOpen(false)}>Cancel</button>
        <ErrorText>{add.error?.message}</ErrorText>
      </div>
    </form>
  )
}
