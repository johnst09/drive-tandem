import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase, must } from '../lib/supabase'
import { useSession } from '../lib/session'
import { useAsync } from '../lib/useAsync'
import { errMsg, fmtDate, fmtPhone } from '../lib/format'
import type { Lead, LeadStage } from '../lib/types'

type LeadWithCase = Lead & { onboarding_cases: { id: string } | { id: string }[] | null }

function caseIdOf(l: LeadWithCase): string | null {
  const c = l.onboarding_cases
  if (!c) return null
  return Array.isArray(c) ? (c[0]?.id ?? null) : c.id
}

export default function Leads() {
  const { is } = useSession()
  const nav = useNavigate()
  const [stages, setStages] = useState<LeadStage[]>(['qualified'])
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const canOpen = is('admin', 'recruiter')

  const { data, error, loading } = useAsync(async () => {
    return must(
      await supabase
        .from('leads')
        .select('id, full_name, phone, email, source, stage, score, program, home_city, home_zip, truck_year, truck_make, truck_count, tt_experience_months, dot_number, notes, created_at, onboarding_cases(id)')
        .in('stage', stages)
        .order('score', { ascending: false, nullsFirst: false })
        .limit(300),
    ) as LeadWithCase[]
  }, [stages.join(',')])

  const rows = useMemo(() => (data ?? []).filter((l) => !caseIdOf(l)), [data])

  async function open(lead: LeadWithCase) {
    setBusy(lead.id)
    setErr(null)
    try {
      const id = must(await supabase.rpc('open_case', { p_lead: lead.id })) as string
      nav(`/cases/${id}`)
    } catch (e) {
      setErr(errMsg(e))
      setBusy(null)
    }
  }

  function toggle(s: LeadStage) {
    setStages((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]))
  }

  return (
    <div>
      <div className="toolbar">
        <h1>Qualified leads</h1>
        <span className="muted">Leads from the call queue without an onboarding case.</span>
        <div className="seg caps">
          {(['qualified', 'contacted', 'new'] as LeadStage[]).map((s) => (
            <button key={s} className={stages.includes(s) ? 'on' : ''} onClick={() => toggle(s)}>{s}</button>
          ))}
        </div>
      </div>
      {(error || err) && <p className="error">{error || err}</p>}
      <table className="grid">
        <thead>
          <tr><th>Name</th><th>Phone</th><th>Score</th><th>Stage</th><th>Source</th><th>Home</th><th>Truck</th><th>T/T exp.</th><th>Came in</th><th></th></tr>
        </thead>
        <tbody>
          {rows.map((l) => (
            <tr key={l.id}>
              <td><b>{l.full_name || 'No name'}</b>{l.notes && <div className="muted small clip" title={l.notes}>{l.notes}</div>}</td>
              <td>{fmtPhone(l.phone)}</td>
              <td>{l.score ?? ''}</td>
              <td>{l.stage}</td>
              <td>{l.source}</td>
              <td>{[l.home_city, l.home_zip].filter(Boolean).join(' ')}</td>
              <td>{[l.truck_year, l.truck_make].filter(Boolean).join(' ')}{l.truck_count && l.truck_count > 1 ? ` (${l.truck_count})` : ''}</td>
              <td>{l.tt_experience_months != null ? `${l.tt_experience_months} mo` : ''}</td>
              <td>{fmtDate(l.created_at)}</td>
              <td>
                {canOpen && (
                  <button className="primary small" disabled={busy !== null} onClick={() => open(l)}>
                    {busy === l.id ? 'Opening…' : 'Open case'}
                  </button>
                )}
              </td>
            </tr>
          ))}
          {!loading && rows.length === 0 && <tr><td colSpan={10} className="empty">No leads waiting at these stages.</td></tr>}
          {loading && !data && <tr><td colSpan={10} className="muted">Loading…</td></tr>}
        </tbody>
      </table>
      {!canOpen && <p className="muted">Only recruiters and admins can open a case.</p>}
    </div>
  )
}
