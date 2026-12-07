import { useMe, useMeta } from '@/lib/staff'
import { fmtDateTime, STATUS_LABEL } from '@/lib/format'
import type { CaseEvent, RequirementStatus } from '@/lib/types'

export function Activity({ events }: { events: CaseEvent[] }) {
  const { staffName } = useMe()
  const { data: meta } = useMeta()
  const stageLabel = (c: unknown) => meta?.stages.find((s) => s.code === c)?.label ?? String(c)
  const status = (s: string | null | undefined) => STATUS_LABEL[s as RequirementStatus] ?? s

  function describe(e: CaseEvent): string {
    const d = e.detail as Record<string, string | null>
    switch (e.kind) {
      case 'case_opened': return 'Opened the case'
      case 'stage_changed': return `Stage: ${stageLabel(d.from)} → ${stageLabel(d.to)}`
      case 'status_changed': return `Case ${d.from} → ${d.to}${d.reason ? ` (${d.reason})` : ''}`
      case 'requirement_changed': return `${meta?.reqTypes[d.requirement ?? '']?.label ?? d.requirement}: ${status(d.from)} → ${status(d.to)}`
      default: return e.kind
    }
  }

  if (events.length === 0) return <p className="text-sm text-fg-subtle">No activity yet.</p>
  return (
    <ol className="divide-y divide-border-subtle border-y border-border-subtle">
      {events.map((e) => (
        <li key={e.id} className="grid grid-cols-[9rem_1fr_auto] gap-3 py-2 text-sm">
          <span className="text-xs text-fg-subtle">{fmtDateTime(e.at)}</span>
          <span>{describe(e)}</span>
          <span className="text-fg-muted">{e.actor ? staffName(e.actor) : 'System'}</span>
        </li>
      ))}
    </ol>
  )
}
