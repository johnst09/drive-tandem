import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useBoard } from '@/features/cases/api'
import { useMe, useMeta } from '@/lib/staff'
import { fmtDate, fmtPhone } from '@/lib/format'
import type { CaseBoardRow, CaseStatus } from '@/lib/types'
import { PageHeader } from '@/ui/AppShell'
import { StatusChip } from '@/ui/atoms/StatusChip'
import { Checkbox, INPUT } from '@/ui/forms/fields'
import { DataTable, type Column } from '@/ui/DataTable'
import { SegmentedControl } from '@/ui/atoms/SegmentedControl'

type View = 'active' | 'onboarded' | 'ended'
const VIEW_STATUSES: Record<View, CaseStatus[]> = {
  active: ['active'],
  onboarded: ['onboarded'],
  ended: ['withdrawn', 'disqualified'],
}
export const CASE_STATUS_CHIP: Record<CaseStatus, { token: 'ok' | 'info' | 'warn' | 'danger' | 'neutral'; label: string }> = {
  active: { token: 'info', label: 'Active' },
  onboarded: { token: 'ok', label: 'Onboarded' },
  withdrawn: { token: 'warn', label: 'Withdrawn' },
  disqualified: { token: 'danger', label: 'Disqualified' },
}

export function BoardPage() {
  const { me, staffName } = useMe()
  const { data: meta } = useMeta()
  const [view, setView] = useState<View>('active')
  const [mine, setMine] = useState(false)
  const [q, setQ] = useState('')
  const { data, error, isLoading } = useBoard(VIEW_STATUSES[view])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const digits = needle.replace(/\D/g, '')
    return (data ?? []).filter((r) =>
      (!mine || r.assigned_to === me?.user_id) &&
      (!needle || (r.full_name ?? '').toLowerCase().includes(needle) || (!!digits && (r.phone ?? '').includes(digits))),
    )
  }, [data, mine, q, me])

  const columns: Column<CaseBoardRow>[] = [
    { id: 'name', header: 'Name', cell: (r) => <Link to="/cases/$caseId" params={{ caseId: r.id }} className="font-medium text-fg hover:text-accent">{r.full_name || 'No name'}</Link>, sub: (r) => fmtPhone(r.phone) },
    { id: 'program', header: 'Program', cell: (r) => r.program },
    { id: 'status', header: 'Status', cell: (r) => <StatusChip {...CASE_STATUS_CHIP[r.status]} /> },
    { id: 'assigned', header: 'Assigned', cell: (r) => staffName(r.assigned_to) },
    { id: 'updated', header: 'Updated', cell: (r) => fmtDate(r.updated_at) },
  ]

  return (
    <div>
      <PageHeader title="Cases">
        <SegmentedControl
          ariaLabel="Which cases"
          value={view}
          onChange={(v) => setView(v as View)}
          options={[
            { value: 'active', label: 'In progress' },
            { value: 'onboarded', label: 'Onboarded' },
            { value: 'ended', label: 'Withdrawn or disqualified' },
          ]}
        />
        <Checkbox checked={mine} onChange={setMine}>Assigned to me</Checkbox>
        <input className={`${INPUT} !w-56`} placeholder="Search name or phone" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      </PageHeader>

      {error && <p className="text-status-danger-ink">{error.message}</p>}
      {isLoading && <p className="text-fg-muted">Loading…</p>}

      {view === 'active' ? (
        <>
          <div className="grid auto-cols-[minmax(200px,1fr)] grid-flow-col gap-2.5 overflow-x-auto pb-2">
            {(meta?.stages ?? []).filter((s) => s.code !== 'ready').map((s) => {
              const col = rows.filter((r) => r.stage === s.code)
              return (
                <section key={s.code} aria-label={s.label} className="min-h-40 rounded-lg bg-surface-sunken p-2.5">
                  <h2 className="mb-2 text-xs font-semibold text-fg-muted">
                    {s.seq}. {s.label} <span className="font-normal text-fg-subtle">{col.length}</span>
                  </h2>
                  {col.map((r) => <CaseCard key={r.id} r={r} assignee={staffName(r.assigned_to)} />)}
                  {col.length === 0 && <p className="text-xs text-fg-subtle">None</p>}
                </section>
              )
            })}
          </div>
          {!isLoading && (data ?? []).length === 0 && (
            <p className="mt-3 text-sm text-fg-muted">No cases yet. Open one from <Link to="/leads" className="text-accent">Qualified leads</Link>.</p>
          )}
        </>
      ) : (
        <DataTable rows={rows} columns={columns} rowKey={(r) => r.id} empty={isLoading ? 'Loading…' : 'No cases'} />
      )}
    </div>
  )
}

function CaseCard({ r, assignee }: { r: CaseBoardRow; assignee: string }) {
  const pct = r.required_items ? Math.round((r.done_items / r.required_items) * 100) : 0
  return (
    <Link to="/cases/$caseId" params={{ caseId: r.id }}
      className="mb-2 block rounded-md border border-border-subtle bg-surface p-2.5 hover:bg-row-hover focus-visible:outline-2 focus-visible:outline-accent">
      <div className="text-sm font-medium">{r.full_name || 'No name'}</div>
      <div className="text-xs text-fg-muted">{fmtPhone(r.phone)}{r.program !== 'us1-chicago' && ` · ${r.program}`}</div>
      <div className="mt-2 h-1 overflow-hidden rounded bg-border-subtle" title={`${r.done_items} of ${r.required_items} required items done`}>
        <div className="h-full bg-status-ok" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-fg-muted">
        <span>{r.done_items}/{r.required_items}</span>
        {r.problem_items > 0 && <StatusChip token="danger" label={`${r.problem_items} issue${r.problem_items > 1 ? 's' : ''}`} />}
        {r.target_start_on && <span title="Target start">Start {fmtDate(r.target_start_on)}</span>}
        {assignee && <span className="text-fg-subtle">{assignee}</span>}
      </div>
    </Link>
  )
}
