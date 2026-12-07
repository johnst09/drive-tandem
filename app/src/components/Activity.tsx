import { useSession } from '../lib/session'
import { fmtDateTime, STATUS_LABEL } from '../lib/format'
import type { CaseEvent, RequirementStatus } from '../lib/types'

export default function Activity({ events }: { events: CaseEvent[] }) {
  const { reqTypes, stages, staffName } = useSession()
  const stageLabel = (c: unknown) => stages.find((s) => s.code === c)?.label ?? String(c)

  function describe(e: CaseEvent): string {
    const d = e.detail as Record<string, string | null>
    switch (e.kind) {
      case 'case_opened': return 'Opened the case'
      case 'stage_changed': return `Stage: ${stageLabel(d.from)} → ${stageLabel(d.to)}`
      case 'status_changed': return `Case ${d.from} → ${d.to}${d.reason ? ` (${d.reason})` : ''}`
      case 'requirement_changed': {
        const label = reqTypes[d.requirement ?? '']?.label ?? d.requirement
        return `${label}: ${STATUS_LABEL[d.from as RequirementStatus] ?? d.from} → ${STATUS_LABEL[d.to as RequirementStatus] ?? d.to}`
      }
      default: return e.kind
    }
  }

  return (
    <ol className="timeline">
      {events.map((e) => (
        <li key={e.id}>
          <span className="when">{fmtDateTime(e.at)}</span>
          <span className="what">{describe(e)}</span>
          <span className="muted">{e.actor ? staffName(e.actor) : 'System'}</span>
        </li>
      ))}
      {events.length === 0 && <li className="empty">No activity yet.</li>}
    </ol>
  )
}
