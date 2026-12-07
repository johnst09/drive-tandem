import { useState, type FormEvent } from 'react'
import { useMe, useMeta } from '@/lib/staff'
import { openDocument, uploadDocument } from '@/lib/docs'
import { fmtBytes, fmtDateTime } from '@/lib/format'
import type { Document } from '@/lib/types'
import { useRefreshCase, type CaseData } from '@/features/cases/api'
import { DataTable } from '@/ui/DataTable'
import { BTN } from '@/ui/atoms/buttonStyles'
import { ErrorText, Label, Select } from '@/ui/forms/fields'

export function DocumentsPanel({ data, locked }: { data: CaseData; locked: boolean }) {
  const { canEdit, staffName } = useMe()
  const { data: meta } = useMeta()
  const refresh = useRefreshCase(data.c.id)
  const [type, setType] = useState('')
  const [subject, setSubject] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const reqTypes = meta?.reqTypes ?? {}
  const editable = canEdit && !locked

  const subjectName = (d: Document) => {
    if (d.driver_id) { const x = data.drivers.find((v) => v.id === d.driver_id); return x ? `${x.first_name} ${x.last_name}` : 'Driver' }
    if (d.truck_id) { const t = data.trucks.find((v) => v.id === d.truck_id); return t ? `Truck ${t.unit_number || t.vin || ''}`.trim() : 'Truck' }
    return 'Case'
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!file || !type) return
    setBusy(true); setErr(null)
    try {
      const [kind, id] = subject.split(':')
      await uploadDocument({ caseId: data.c.id, file, documentType: type, driverId: kind === 'd' ? id : null, truckId: kind === 't' ? id : null })
      setFile(null)
      ;(e.target as HTMLFormElement).reset()
      refresh()
    } catch (x) { setErr(x instanceof Error ? x.message : String(x)) } finally { setBusy(false) }
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm text-fg-muted">Files live in a private bucket and open through links that last 5 minutes. Upload from a checklist item to attach the file to it.</p>
      <DataTable
        rows={data.docs}
        rowKey={(d) => d.id}
        empty="No files yet."
        columns={[
          { id: 'type', header: 'Type', cell: (d) => reqTypes[d.document_type]?.label ?? d.document_type },
          { id: 'for', header: 'For', cell: subjectName },
          { id: 'file', header: 'File', cell: (d) => <button className="text-accent hover:underline" onClick={() => void openDocument(d.storage_path)}>{d.original_name}</button>, sub: (d) => `${fmtBytes(d.size_bytes)} · ${d.source}` },
          { id: 'up', header: 'Uploaded', cell: (d) => fmtDateTime(d.created_at), sub: (d) => staffName(d.uploaded_by) },
        ]}
      />
      {editable && (
        <form onSubmit={(e) => void submit(e)} className="rounded-lg border border-border-subtle bg-surface-card p-4">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
            <Label label="Type">
              <Select ariaLabel="Document type" value={type} onChange={setType} placeholder="Choose"
                options={Object.values(reqTypes).sort((a, b) => a.sort - b.sort).map((r) => ({ value: r.code, label: r.label }))} />
            </Label>
            <Label label="For">
              <Select ariaLabel="For" value={subject} onChange={setSubject} placeholder="Whole case"
                options={[
                  { value: '', label: 'Whole case' },
                  ...data.drivers.map((d) => ({ value: `d:${d.id}`, label: `${d.first_name} ${d.last_name}` })),
                  ...data.trucks.map((t, i) => ({ value: `t:${t.id}`, label: `Truck ${t.unit_number || t.vin || i + 1}` })),
                ]} />
            </Label>
            <Label label="File" className="col-span-2">
              <input type="file" required accept="image/*,application/pdf,.doc,.docx" className="text-sm file:mr-3 file:h-8 file:rounded-md file:border-0 file:bg-btn-secondary file:px-3 file:text-btn-secondary-fg"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </Label>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <button className={`h-8 px-3 ${BTN.primary}`} disabled={busy || !file || !type}>{busy ? 'Uploading…' : 'Upload'}</button>
            <ErrorText>{err}</ErrorText>
          </div>
        </form>
      )}
    </div>
  )
}
