import { useEffect, useState, type FormEvent } from 'react'
import { BTN } from '@/ui/atoms/buttonStyles'
import { ErrorText, INPUT, Label, Select, type Option } from '@/ui/forms/fields'

export interface Field {
  key: string
  label: string
  type?: 'text' | 'date' | 'number' | 'select' | 'email' | 'tel'
  options?: Option[]
  placeholder?: string
  upper?: boolean
  wide?: boolean
}

type Values = Record<string, string | number | null>

/** A record editor: shows the fields and saves only what changed. Read-only shows plain values. */
export function RecordForm({ fields, record, onSave, readOnly }: {
  fields: Field[]
  record: Values
  onSave: (patch: Values) => Promise<void>
  readOnly?: boolean
}) {
  const [vals, setVals] = useState<Values>(record)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  useEffect(() => { setVals(record) }, [record])

  const patch: Values = {}
  for (const f of fields) {
    const a = vals[f.key] ?? null
    if (String(a ?? '') !== String(record[f.key] ?? '')) patch[f.key] = a === '' ? null : a
  }
  const dirty = Object.keys(patch).length > 0

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!dirty) return
    setBusy(true); setError(null); setSaved(false)
    try { await onSave(patch); setSaved(true) } catch (err) { setError(err instanceof Error ? err.message : String(err)) } finally { setBusy(false) }
  }
  function set(f: Field, raw: string) {
    let v: string | number | null = f.upper ? raw.toUpperCase() : raw
    if (f.type === 'number') v = raw === '' ? null : Number(raw)
    setVals((cur) => ({ ...cur, [f.key]: v }))
    setSaved(false)
  }
  const shown = (f: Field) => {
    const v = record[f.key]
    if (v == null || v === '') return <span className="text-fg-subtle">Not set</span>
    return f.options?.find((o) => o.value === String(v))?.label ?? String(v)
  }

  return (
    <form onSubmit={submit}>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-x-4 gap-y-3">
        {fields.map((f) => (
          <Label key={f.key} label={f.label} className={f.wide ? 'col-span-2' : ''}>
            {readOnly ? <span className="text-sm text-fg">{shown(f)}</span>
              : f.type === 'select' ? (
                <Select ariaLabel={f.label} value={String(vals[f.key] ?? '')} onChange={(v) => set(f, v)}
                  options={[{ value: '', label: 'Not set' }, ...(f.options ?? [])]} />
              ) : (
                <input className={INPUT} type={f.type ?? 'text'} placeholder={f.placeholder}
                  value={vals[f.key] == null ? '' : String(vals[f.key])} onChange={(e) => set(f, e.target.value)} />
              )}
          </Label>
        ))}
      </div>
      {!readOnly && (
        <div className="mt-3 flex items-center gap-3">
          <button className={`h-8 px-3 ${BTN.secondary}`} disabled={!dirty || busy}>{busy ? 'Saving…' : 'Save'}</button>
          {dirty && <button type="button" className={`h-8 px-2 ${BTN.tertiary}`} onClick={() => setVals(record)}>Undo changes</button>}
          {saved && !dirty && <span className="text-sm text-status-ok-ink">Saved</span>}
          <ErrorText>{error}</ErrorText>
        </div>
      )}
    </form>
  )
}
