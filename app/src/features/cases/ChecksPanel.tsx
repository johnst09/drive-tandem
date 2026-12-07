import { useState, type FormEvent } from 'react'
import { useMe } from '@/lib/staff'
import { openDocument, uploadDocument } from '@/lib/docs'
import { fmtDate } from '@/lib/format'
import type { BackgroundCheck, CheckKind } from '@/lib/types'
import { useInsert, useUpdate, type CaseData } from '@/features/cases/api'
import { DataTable } from '@/ui/DataTable'
import { BTN } from '@/ui/atoms/buttonStyles'
import { StatusChip } from '@/ui/atoms/StatusChip'
import { ErrorText, INPUT, Label, Select } from '@/ui/forms/fields'

const KIND_LABEL: Record<CheckKind, string> = {
  MVR: 'MVR', PSP: 'PSP report', CLEARINGHOUSE: 'Clearinghouse query', DRUG_TEST: 'Drug test', EMPLOYMENT: 'Employment verification',
}
// The checklist item a check's file belongs to.
const KIND_DOC: Record<CheckKind, string> = {
  MVR: 'MVR', PSP: 'PSP', CLEARINGHOUSE: 'CLEARINGHOUSE_QUERY', DRUG_TEST: 'DRUG_TEST', EMPLOYMENT: 'EMPLOYMENT_HISTORY',
}
const CONFIDENTIAL: CheckKind[] = ['DRUG_TEST', 'CLEARINGHOUSE']
const OUTCOMES = [
  { value: '', label: 'Pending' }, { value: 'clear', label: 'Clear' }, { value: 'review', label: 'Needs review' }, { value: 'fail', label: 'Fail' },
]
const OUTCOME_CHIP = { clear: 'ok', review: 'warn', fail: 'danger' } as const

export function ChecksPanel({ data, locked }: { data: CaseData; locked: boolean }) {
  const { is, canEdit, staffName } = useMe()
  const caseId = data.c.id
  const upd = useUpdate(caseId, 'background_checks')
  const [attachErr, setAttachErr] = useState<string | null>(null)
  const seesConfidential = is('admin', 'safety')
  const kinds = (Object.keys(KIND_LABEL) as CheckKind[]).filter((k) => seesConfidential || !CONFIDENTIAL.includes(k))
  const editable = canEdit && !locked

  async function attach(c: BackgroundCheck, file: File) {
    setAttachErr(null)
    try {
      const d = await uploadDocument({ caseId, file, documentType: KIND_DOC[c.kind], driverId: c.driver_id })
      await upd.mutateAsync({ id: c.id, patch: { document_id: d.id } })
    } catch (e) { setAttachErr(e instanceof Error ? e.message : String(e)) }
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm text-fg-muted">
        Results ordered from the screening vendor (NTCI today), entered by hand. Drug test and Clearinghouse results are kept
        confidential under Part 382: only safety and admin see them.
      </p>
      <ErrorText>{attachErr ?? upd.error?.message}</ErrorText>
      <DataTable
        rows={data.checks}
        rowKey={(c) => c.id}
        empty={`No checks recorded${seesConfidential ? '' : ' that you can see'}.`}
        columns={[
          { id: 'kind', header: 'Check', cell: (c) => <span className="font-medium">{KIND_LABEL[c.kind]}</span>, sub: (c) => (c.created_by ? `by ${staffName(c.created_by)}` : '') },
          { id: 'driver', header: 'Driver', cell: (c) => { const d = data.drivers.find((x) => x.id === c.driver_id); return d ? `${d.first_name} ${d.last_name}` : '' } },
          { id: 'vendor', header: 'Vendor', cell: (c) => c.vendor, sub: (c) => (c.vendor_ref ? `#${c.vendor_ref}` : '') },
          { id: 'ordered', header: 'Ordered', cell: (c) => fmtDate(c.ordered_at?.slice(0, 10)) },
          {
            id: 'received', header: 'Received',
            cell: (c) => editable
              ? <input type="date" aria-label="Received" className={`${INPUT} !w-36`} value={c.received_at?.slice(0, 10) ?? ''} onChange={(e) => upd.mutate({ id: c.id, patch: { received_at: e.target.value || null } })} />
              : fmtDate(c.received_at?.slice(0, 10)),
          },
          {
            id: 'outcome', header: 'Outcome',
            cell: (c) => editable
              ? <Select ariaLabel="Outcome" className="w-36" placeholder="Pending" value={c.outcome ?? ''} onChange={(v) => upd.mutate({ id: c.id, patch: { outcome: v || null } })} options={OUTCOMES} />
              : c.outcome ? <StatusChip token={OUTCOME_CHIP[c.outcome]} label={OUTCOMES.find((o) => o.value === c.outcome)!.label} /> : <StatusChip token="neutral" label="Pending" />,
          },
          { id: 'summary', header: 'Summary', cell: (c) => <span className="block max-w-xs truncate" title={c.summary ?? ''}>{c.summary}</span> },
          {
            id: 'file', header: 'File',
            cell: (c) => {
              const doc = data.docs.find((d) => d.id === c.document_id)
              if (doc) return <button className={`h-7 px-2.5 ${BTN.secondary}`} onClick={() => void openDocument(doc.storage_path)}>View</button>
              return editable ? (
                <label className={`inline-flex h-7 cursor-pointer items-center px-2.5 text-sm ${BTN.secondary}`}>Attach
                  <input type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void attach(c, f) }} />
                </label>
              ) : null
            },
          },
        ]}
      />
      {editable && data.drivers.length > 0 && <AddCheck data={data} kinds={kinds} />}
    </div>
  )
}

function AddCheck({ data, kinds }: { data: CaseData; kinds: CheckKind[] }) {
  const add = useInsert(data.c.id, 'background_checks')
  const blank = { kind: kinds[0] as string, driver_id: data.drivers[0]!.id, vendor: 'NTCI', vendor_ref: '', ordered_at: '', received_at: '', outcome: '', summary: '' }
  const [open, setOpen] = useState(false)
  const [f, setF] = useState(blank)
  if (!open) return <div><button className={`h-8 px-3 ${BTN.secondary}`} onClick={() => setOpen(true)}>Record a check</button></div>

  async function submit(e: FormEvent) {
    e.preventDefault()
    await add.mutateAsync({
      case_id: data.c.id, driver_id: f.driver_id, kind: f.kind, vendor: f.vendor.trim() || 'NTCI', vendor_ref: f.vendor_ref || null,
      ordered_at: f.ordered_at || null, received_at: f.received_at || null, outcome: f.outcome || null, summary: f.summary || null,
    })
    setF(blank); setOpen(false)
  }
  const set = (k: keyof typeof blank) => (v: string) => setF({ ...f, [k]: v })

  return (
    <form onSubmit={(e) => void submit(e).catch(() => {})} className="rounded-lg border border-border-subtle bg-surface-card p-4">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
        <Label label="Check"><Select ariaLabel="Check" value={f.kind} onChange={set('kind')} options={kinds.map((k) => ({ value: k, label: KIND_LABEL[k] }))} /></Label>
        <Label label="Driver"><Select ariaLabel="Driver" value={f.driver_id} onChange={set('driver_id')} options={data.drivers.map((d) => ({ value: d.id, label: `${d.first_name} ${d.last_name}` }))} /></Label>
        <Label label="Vendor"><input className={INPUT} value={f.vendor} onChange={(e) => set('vendor')(e.target.value)} /></Label>
        <Label label="Vendor reference"><input className={INPUT} value={f.vendor_ref} onChange={(e) => set('vendor_ref')(e.target.value)} /></Label>
        <Label label="Ordered"><input type="date" className={INPUT} value={f.ordered_at} onChange={(e) => set('ordered_at')(e.target.value)} /></Label>
        <Label label="Received"><input type="date" className={INPUT} value={f.received_at} onChange={(e) => set('received_at')(e.target.value)} /></Label>
        <Label label="Outcome"><Select ariaLabel="Outcome" placeholder="Pending" value={f.outcome} onChange={set('outcome')} options={OUTCOMES} /></Label>
        <Label label="Summary" className="col-span-2"><input className={INPUT} placeholder="Violations, crashes, notes" value={f.summary} onChange={(e) => set('summary')(e.target.value)} /></Label>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button className={`h-8 px-3 ${BTN.primary}`} disabled={add.isPending}>{add.isPending ? 'Saving…' : 'Save check'}</button>
        <button type="button" className={`h-8 px-2 ${BTN.tertiary}`} onClick={() => setOpen(false)}>Cancel</button>
        <ErrorText>{add.error?.message}</ErrorText>
      </div>
    </form>
  )
}
