import { useState, type FormEvent } from 'react'
import { useSession } from '../lib/session'
import { openDocument, uploadDocument } from '../lib/docs'
import { errMsg, fmtBytes, fmtDateTime } from '../lib/format'
import type { Document, Driver, Truck } from '../lib/types'

export default function DocumentsPanel({ caseId, docs, drivers, trucks, locked, onChanged }: {
  caseId: string; docs: Document[]; drivers: Driver[]; trucks: Truck[]; locked: boolean; onChanged: () => void
}) {
  const { reqTypes, canEdit, staffName } = useSession()
  const [type, setType] = useState('')
  const [subject, setSubject] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const editable = canEdit && !locked

  const subjectName = (d: Document) => {
    if (d.driver_id) { const x = drivers.find((v) => v.id === d.driver_id); return x ? `${x.first_name} ${x.last_name}` : 'Driver' }
    if (d.truck_id) { const t = trucks.find((v) => v.id === d.truck_id); return t ? `Truck ${t.unit_number || t.vin || ''}`.trim() : 'Truck' }
    return 'Case'
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!file || !type) return
    setBusy(true)
    setErr(null)
    try {
      const [kind, id] = subject.split(':')
      await uploadDocument({ caseId, file, documentType: type, driverId: kind === 'd' ? id : null, truckId: kind === 't' ? id : null })
      setFile(null)
      ;(e.target as HTMLFormElement).reset()
      onChanged()
    } catch (x) { setErr(errMsg(x)) } finally { setBusy(false) }
  }

  const sorted = Object.values(reqTypes).sort((a, b) => a.sort - b.sort)

  return (
    <div>
      <p className="muted">Files live in a private bucket and open through links that last 5 minutes. Upload from a checklist item to attach the file to it.</p>
      <table className="grid">
        <thead><tr><th>Type</th><th>For</th><th>File</th><th>Size</th><th>Source</th><th>Uploaded</th></tr></thead>
        <tbody>
          {docs.map((d) => (
            <tr key={d.id}>
              <td>{reqTypes[d.document_type]?.label ?? d.document_type}</td>
              <td>{subjectName(d)}</td>
              <td><button className="link" onClick={() => openDocument(d.storage_path)}>{d.original_name}</button></td>
              <td>{fmtBytes(d.size_bytes)}</td>
              <td>{d.source}</td>
              <td>{fmtDateTime(d.created_at)}<div className="muted small">{staffName(d.uploaded_by)}</div></td>
            </tr>
          ))}
          {docs.length === 0 && <tr><td colSpan={6} className="empty">No files yet.</td></tr>}
        </tbody>
      </table>
      {editable && (
        <form className="card inset" onSubmit={submit}>
          <div className="fields">
            <label><span>Type</span>
              <select required value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">Choose</option>
                {sorted.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}
              </select>
            </label>
            <label><span>For</span>
              <select value={subject} onChange={(e) => setSubject(e.target.value)}>
                <option value="">Whole case</option>
                {drivers.map((d) => <option key={d.id} value={`d:${d.id}`}>{d.first_name} {d.last_name}</option>)}
                {trucks.map((t, i) => <option key={t.id} value={`t:${t.id}`}>Truck {t.unit_number || t.vin || i + 1}</option>)}
              </select>
            </label>
            <label className="wide"><span>File</span>
              <input type="file" required accept="image/*,application/pdf,.doc,.docx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>
          <div className="row">
            <button className="primary small" disabled={busy || !file || !type}>{busy ? 'Uploading…' : 'Upload'}</button>
            {err && <span className="error">{err}</span>}
          </div>
        </form>
      )}
    </div>
  )
}
