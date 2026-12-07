import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { supabase, must } from '@/lib/supabase'
import { useMe, useMeta } from '@/lib/staff'
import { caseKeys } from '@/features/cases/api'
import { fmtDate, fmtDateTime, STATUS_LABEL, todayISO } from '@/lib/format'
import type { CaseRequirement, ExpiringRow } from '@/lib/types'
import { PageHeader } from '@/ui/AppShell'
import { DataTable } from '@/ui/DataTable'
import { Tag } from '@/ui/atoms/StatusChip'

type Row = CaseRequirement & { onboarding_cases: { id: string; status: string; leads: { full_name: string | null } | null } | null }
const CASE_SELECT = '*, onboarding_cases(id, status, leads(full_name))'

export function QueuePage() {
  const { me } = useMe()
  const { data: meta } = useMeta()
  const reqTypes = meta?.reqTypes ?? {}

  const { data, error, isLoading } = useQuery({
    queryKey: caseKeys.queue,
    queryFn: async () => {
      const [received, overdue, expiring] = await Promise.all([
        supabase.from('case_requirements').select(CASE_SELECT).eq('status', 'received').order('updated_at'),
        supabase.from('case_requirements').select(CASE_SELECT).lt('due_on', todayISO()).not('status', 'in', '(verified,waived)').order('due_on'),
        supabase.from('expiring_requirements').select('*'),
      ])
      const exp = must(expiring) as ExpiringRow[]
      const names = exp.length
        ? (must(await supabase.from('onboarding_cases').select('id, leads(full_name)').in('id', [...new Set(exp.map((e) => e.case_id))])) as unknown as { id: string; leads: { full_name: string | null } | null }[])
        : []
      return {
        received: (must(received) as unknown as Row[]).filter((r) => ['active', 'onboarded'].includes(r.onboarding_cases?.status ?? '')),
        overdue: (must(overdue) as unknown as Row[]).filter((r) => r.onboarding_cases?.status === 'active'),
        expiring: exp,
        caseName: Object.fromEntries(names.map((c) => [c.id, c.leads?.full_name ?? 'No name'])) as Record<string, string>,
      }
    },
  })

  if (error) return <p className="text-status-danger-ink">{error.message}</p>
  if (isLoading || !data) return <p className="text-fg-muted">Loading…</p>

  const mine = data.received.filter((r) => me && reqTypes[r.requirement_code]?.verify_roles.includes(me.role))
  const others = data.received.length - mine.length

  const reqColumns = (when: (r: Row) => string) => [
    { id: 'who', header: 'Driver or case', cell: (r: Row) => <Link to="/cases/$caseId" params={{ caseId: r.case_id }} className="text-accent">{r.onboarding_cases?.leads?.full_name ?? 'No name'}</Link> },
    { id: 'item', header: 'Item', cell: (r: Row) => <span className="inline-flex items-center gap-2">{reqTypes[r.requirement_code]?.label ?? r.requirement_code}{reqTypes[r.requirement_code]?.dq_file && <Tag tone="info">DQ</Tag>}</span> },
    { id: 'when', header: '', cell: (r: Row) => <span className="text-fg-muted">{when(r)}</span> },
  ]

  return (
    <div className="grid gap-8">
      <PageHeader title="Review and expiry" />
      <section>
        <h2 className="text-sm font-semibold">Ready for you to verify <span className="font-normal text-fg-subtle">{mine.length}</span></h2>
        <p className="mb-2 text-sm text-fg-muted">Items with a file received and waiting for sign-off by your role. DQ items are signed by the qualifications team.</p>
        <DataTable rows={mine} rowKey={(r) => r.id} columns={reqColumns((r) => `Received ${fmtDateTime(r.updated_at)}`)} />
        {others > 0 && <p className="mt-2 text-xs text-fg-subtle">{others} more received item{others > 1 ? 's' : ''} wait for another role.</p>}
      </section>
      <section>
        <h2 className="mb-2 text-sm font-semibold">Past due <span className="font-normal text-fg-subtle">{data.overdue.length}</span></h2>
        <DataTable rows={data.overdue} rowKey={(r) => r.id} columns={reqColumns((r) => `Due ${fmtDate(r.due_on)} · ${STATUS_LABEL[r.status]}`)} />
      </section>
      <section>
        <h2 className="mb-2 text-sm font-semibold">Expiring in 30 days or expired <span className="font-normal text-fg-subtle">{data.expiring.length}</span></h2>
        <DataTable
          rows={data.expiring}
          rowKey={(e) => e.id}
          empty="Nothing expiring."
          rowClassName={(e) => (e.days_left < 0 ? 'bg-status-danger-bg' : e.days_left <= 7 ? 'bg-status-warn-bg' : '')}
          columns={[
            { id: 'who', header: 'Driver or case', cell: (e) => <Link to="/cases/$caseId" params={{ caseId: e.case_id }} className="text-accent">{data.caseName[e.case_id] ?? 'Case'}</Link> },
            { id: 'item', header: 'Item', cell: (e) => e.label },
            { id: 'exp', header: 'Expires', cell: (e) => fmtDate(e.expires_on) },
            { id: 'left', header: 'Days left', cell: (e) => (e.days_left < 0 ? `${-e.days_left} days ago` : e.days_left) },
          ]}
        />
      </section>
    </div>
  )
}
