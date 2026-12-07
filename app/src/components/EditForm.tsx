import { useEffect, useState, type FormEvent } from 'react'
import { errMsg } from '../lib/format'

export interface Field {
  key: string
  label: string
  type?: 'text' | 'date' | 'number' | 'select' | 'email' | 'tel'
  options?: { value: string; label: string }[]
  placeholder?: string
  upper?: boolean
  wide?: boolean
}

type Values = Record<string, string | number | null>

/** A small record editor: shows the fields, saves only what changed. */
export default function EditForm({ fields, record, onSave, readOnly }: {
  fields: Field[]
  record: Values
  onSave: (patch: Values) => Promise<void>
  readOnly?: boolean
}) {
  const [vals, setVals] = useState<Values>(record)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => { setVals(record) }, [record])

  const patch: Values = {}
  for (const f of fields) {
    const a = vals[f.key] ?? null
    const b = record[f.key] ?? null
    if (String(a ?? '') !== String(b ?? '')) patch[f.key] = a === '' ? null : a
  }
  const dirty = Object.keys(patch).length > 0

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!dirty) return
    setBusy(true)
    setMsg(null)
    try {
      await onSave(patch)
      setMsg({ ok: true, text: 'Saved' })
    } catch (err) {
      setMsg({ ok: false, text: errMsg(err) })
    } finally {
      setBusy(false)
    }
  }

  function set(f: Field, raw: string) {
    let v: string | number | null = raw
    if (f.upper) v = raw.toUpperCase()
    if (f.type === 'number') v = raw === '' ? null : Number(raw)
    setVals((cur) => ({ ...cur, [f.key]: v }))
    setMsg(null)
  }

  return (
    <form className="edit-form" onSubmit={submit}>
      <div className="fields">
        {fields.map((f) => (
          <label key={f.key} className={f.wide ? 'wide' : ''}>
            <span>{f.label}</span>
            {f.type === 'select' ? (
              <select disabled={readOnly} value={String(vals[f.key] ?? '')} onChange={(e) => set(f, e.target.value)}>
                <option value="">Not set</option>
                {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : (
              <input
                type={f.type ?? 'text'}
                readOnly={readOnly}
                placeholder={f.placeholder}
                value={vals[f.key] == null ? '' : String(vals[f.key])}
                onChange={(e) => set(f, e.target.value)}
              />
            )}
          </label>
        ))}
      </div>
      {!readOnly && (
        <div className="row">
          <button className="primary small" disabled={!dirty || busy}>{busy ? 'Saving…' : 'Save'}</button>
          {dirty && <button type="button" className="link" onClick={() => setVals(record)}>Undo changes</button>}
          {msg && <span className={msg.ok ? 'ok' : 'error'}>{msg.text}</span>}
        </div>
      )}
    </form>
  )
}
