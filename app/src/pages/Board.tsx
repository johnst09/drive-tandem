import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, must } from '../lib/supabase'
import { useSession } from '../lib/session'
import { useAsync } from '../lib/useAsync'
import { fmtDate, fmtPhone } from '../lib/format'
import type { CaseBoardRow, CaseStatus } from '../lib/types'

type View = 'active' | 'onboarded' | 'ended'
const VIEW_STATUSES: Record<View, CaseStatus[]> = {
  active: ['active'],
  onboarded: ['onboarded'],
  ended: ['withdrawn', 'disqualified'],
}

export default function Board() {
  const { stages, me, staffName } = useSession()
  const [view, setView] = useState<View>('active')
  const [mine, setMine] = useState(false)
  const [q, setQ] = useState('')

  const { data, error, loading } = useAsync(async () => {
    return must(
      await supabase.from('case_board').select('*').in('status', VIEW_STATUSES[view]).order('updated_at', { ascending: false }),
    ) as CaseBoardRow[]
  }, [view])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (data ?? []).filter((r) =>
      (!mine || r.assigned_to === me?.user_id) &&
      (!needle || (r.full_name ?? '').toLowerCase().includes(needle) || (r.phone ?? '').includes(needle.replace(/\D/g, '') || '~')),
    )
  }, [data, mine, q, me])

  return (
    <div>
      <div className="toolbar">
        <h1>Cases</h1>
        <div className="seg">
          {(['active', 'onboarded', 'ended'] as View[]).map((v) => (
            <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>
              {v === 'active' ? 'In progress' : v === 'onboarded' ? 'Onboarded' : 'Withdrawn or disqualified'}
            </button>
          ))}
        </div>
        <label className="check"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Assigned to me</label>
        <input className="search" placeholder="Search name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {error && <p className="error">{error}</p>}
      {loading && !data && <p className="muted">Loading…</p>}

      {view === 'active' ? (
        <div className="kanban">
          {stages.filter((s) => s.code !== 'ready').map((s) => {
            const col = rows.filter((r) => r.stage === s.code)
            return (
              <section key={s.code} className="col">
                <h2>{s.seq}. {s.label} <span className="count">{col.length}</span></h2>
                {col.map((r) => <CaseCard key={r.id} r={r} assignee={staffName(r.assigned_to)} />)}
                {col.length === 0 && <p className="empty">None</p>}
              </section>
            )
          })}
        </div>
      ) : (
        <table className="grid">
          <thead><tr><th>Name</th><th>Phone</th><th>Program</th><th>Status</th><th>Assigned</th><th>Updated</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><Link to={`/cases/${r.id}`}>{r.full_name || 'No name'}</Link></td>
                <td>{fmtPhone(r.phone)}</td>
                <td>{r.program}</td>
                <td><span className={`pill case-${r.status}`}>{r.status}</span></td>
                <td>{staffName(r.assigned_to)}</td>
                <td>{fmtDate(r.updated_at)}</td>
              </tr>
            ))}
            {rows.length === 0 && !loading && <tr><td colSpan={6} className="empty">No cases</td></tr>}
          </tbody>
        </table>
      )}
      {view === 'active' && !loading && (data ?? []).length === 0 && (
        <p className="muted">No cases yet. Open one from <Link to="/leads">Qualified leads</Link>.</p>
      )}
    </div>
  )
}

function CaseCard({ r, assignee }: { r: CaseBoardRow; assignee: string }) {
  const pct = r.required_items ? Math.round((r.done_items / r.required_items) * 100) : 0
  return (
    <Link to={`/cases/${r.id}`} className="case-card">
      <div className="cc-name">{r.full_name || 'No name'}</div>
      <div className="cc-meta">{fmtPhone(r.phone)}{r.program !== 'us1-chicago' && ` · ${r.program}`}</div>
      <div className="bar" title={`${r.done_items} of ${r.required_items} required items done`}>
        <span style={{ width: `${pct}%` }} />
      </div>
      <div className="cc-foot">
        <span>{r.done_items}/{r.required_items}</span>
        {r.problem_items > 0 && <span className="pill bad">{r.problem_items} issue{r.problem_items > 1 ? 's' : ''}</span>}
        {r.target_start_on && <span title="Target start">Start {fmtDate(r.target_start_on)}</span>}
        {assignee && <span className="muted">{assignee}</span>}
      </div>
    </Link>
  )
}
