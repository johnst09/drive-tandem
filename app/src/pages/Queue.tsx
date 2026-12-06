import { Link } from 'react-router-dom'
import { supabase, must } from '../lib/supabase'
import { useSession } from '../lib/session'
import { useAsync } from '../lib/useAsync'
import { fmtDate, fmtDateTime, STATUS_LABEL, todayISO } from '../lib/format'
import type { CaseRequirement, ExpiringRow } from '../lib/types'

type Row = CaseRequirement & { onboarding_cases: { id: string; status: string; leads: { full_name: string | null } | null } | null }

const CASE_SELECT = '*, onboarding_cases(id, status, leads(full_name))'

export default function Queue() {
  const { me, reqTypes } = useSession()

  const { data, error, loading } = useAsync(async () => {
    const [received, overdue, expiring] = await Promise.all([
      supabase.from('case_requirements').select(CASE_SELECT).eq('status', 'received').order('updated_at'),
      supabase.from('case_requirements').select(CASE_SELECT).lt('due_on', todayISO())
        .not('status', 'in', '(verified,waived)').order('due_on'),
      supabase.from('expiring_requirements').select('*'),
    ])
    const exp = must(expiring) as ExpiringRow[]
    const expCases = exp.length
      ? (must(await supabase.from('onboarding_cases').select('id, status, leads(full_name)').in('id', [...new Set(exp.map((e) => e.case_id))])) as unknown as Row['onboarding_cases'][])
      : []
    return {
      received: (must(received) as unknown as Row[]).filter((r) => r.onboarding_cases?.status === 'active' || r.onboarding_cases?.status === 'onboarded'),
      overdue: (must(overdue) as unknown as Row[]).filter((r) => r.onboarding_cases?.status === 'active'),
      expiring: exp,
      caseName: Object.fromEntries(expCases.filter(Boolean).map((c) => [c!.id, c!.leads?.full_name ?? 'No name'])) as Record<string, string>,
    }
  }, [])

  if (error) return <p className="error">{error}</p>
  if (!data) return <p className="muted">{loading ? 'Loading…' : ''}</p>

  const mineToVerify = data.received.filter((r) => me && reqTypes[r.requirement_code]?.verify_roles.includes(me.role))
  const othersToVerify = data.received.filter((r) => !mineToVerify.includes(r))

  return (
    <div className="queue">
      <h1>Review and expiry</h1>

      <section>
        <h2>Ready for you to verify <span className="count">{mineToVerify.length}</span></h2>
        <p className="muted">Items with a file received and waiting for sign-off by your role. DQ items are signed by the qualifications team.</p>
        <ReqTable rows={mineToVerify} when={(r) => `Received ${fmtDateTime(r.updated_at)}`} />
        {othersToVerify.length > 0 && (
          <p className="muted small">{othersToVerify.length} more received item{othersToVerify.length > 1 ? 's' : ''} wait for another role.</p>
        )}
      </section>

      <section>
        <h2>Past due <span className="count">{data.overdue.length}</span></h2>
        <ReqTable rows={data.overdue} when={(r) => `Due ${fmtDate(r.due_on)} · ${STATUS_LABEL[r.status]}`} />
      </section>

      <section>
        <h2>Expiring in 30 days or expired <span className="count">{data.expiring.length}</span></h2>
        <table className="grid">
          <thead><tr><th>Driver or case</th><th>Item</th><th>Expires</th><th>Days left</th></tr></thead>
          <tbody>
            {data.expiring.map((e) => (
              <tr key={e.id} className={e.days_left < 0 ? 'row-bad' : e.days_left <= 7 ? 'row-warn' : ''}>
                <td><Link to={`/cases/${e.case_id}`}>{data.caseName[e.case_id] ?? 'Case'}</Link></td>
                <td>{e.label}</td>
                <td>{fmtDate(e.expires_on)}</td>
                <td>{e.days_left < 0 ? `${-e.days_left} days ago` : e.days_left}</td>
              </tr>
            ))}
            {data.expiring.length === 0 && <tr><td colSpan={4} className="empty">Nothing expiring.</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  )
}

function ReqTable({ rows, when }: { rows: Row[]; when: (r: Row) => string }) {
  const { reqTypes } = useSession()
  return (
    <table className="grid">
      <thead><tr><th>Driver or case</th><th>Item</th><th></th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <td><Link to={`/cases/${r.case_id}`}>{r.onboarding_cases?.leads?.full_name ?? 'No name'}</Link></td>
            <td>
              {reqTypes[r.requirement_code]?.label ?? r.requirement_code}
              {reqTypes[r.requirement_code]?.dq_file && <span className="tag dq">DQ</span>}
            </td>
            <td className="muted">{when(r)}</td>
          </tr>
        ))}
        {rows.length === 0 && <tr><td colSpan={3} className="empty">Nothing here.</td></tr>}
      </tbody>
    </table>
  )
}
