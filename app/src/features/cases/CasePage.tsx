import { useState, type FormEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { Copy } from '@phosphor-icons/react'
import { useMe, useMeta } from '@/lib/staff'
import { fmtDate, fmtPhone } from '@/lib/format'
import { NTCI_APPLICATION_URL } from '@/lib/config'
import type { OnboardingCase } from '@/lib/types'
import { useCase, useUpdate } from '@/features/cases/api'
import { CASE_STATUS_CHIP } from '@/features/cases/BoardPage'
import { Checklist } from '@/features/cases/Checklist'
import { PeoplePanel } from '@/features/cases/PeoplePanel'
import { ChecksPanel } from '@/features/cases/ChecksPanel'
import { EmployersPanel } from '@/features/cases/EmployersPanel'
import { DocumentsPanel } from '@/features/cases/DocumentsPanel'
import { Activity } from '@/features/cases/Activity'
import { Tabs } from '@/ui/atoms/Tabs'
import { StatusChip } from '@/ui/atoms/StatusChip'
import { BTN, BTN_INTENT } from '@/ui/atoms/buttonStyles'
import { ErrorText, INPUT, Label, Select } from '@/ui/forms/fields'

type Tab = 'checklist' | 'people' | 'checks' | 'employers' | 'documents' | 'activity'

export function CasePage({ caseId }: { caseId: string }) {
  const { staff, canEdit, is } = useMe()
  const { data: meta } = useMeta()
  const [tab, setTab] = useState<Tab>('checklist')
  const { data, error, isLoading } = useCase(caseId)
  const updCase = useUpdate(caseId, 'onboarding_cases')

  if (error) return <p className="text-status-danger-ink">{error.message}</p>
  if (isLoading || !data) return <p className="text-fg-muted">Loading…</p>

  const { c, reqs, drivers, trucks, docs, checks, employers, events } = data
  const lead = c.leads
  const locked = c.status === 'withdrawn' || c.status === 'disqualified'
  const stage = meta?.stages.find((s) => s.code === c.stage)
  const done = reqs.filter((r) => r.status === 'verified' || r.status === 'waived').length
  const updateCase = (patch: Partial<OnboardingCase>) => updCase.mutateAsync({ id: c.id, patch })

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-2 text-sm text-fg-muted">
        <Link to="/" className="hover:text-fg">Cases</Link> / {lead.full_name || 'No name'}
      </nav>
      <header className="mb-4 grid gap-3 rounded-lg border border-border-subtle bg-surface-card p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-semibold">{lead.full_name || 'No name'}</h1>
          <StatusChip {...CASE_STATUS_CHIP[c.status]} />
          {c.status === 'active' && stage && <StatusChip token="neutral" label={`${stage.seq}. ${stage.label}`} />}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-fg-muted">
          {lead.phone && <a className="text-accent" href={`tel:${lead.phone}`}>{fmtPhone(lead.phone)}</a>}
          {lead.email && <a className="text-accent" href={`mailto:${lead.email}`}>{lead.email}</a>}
          <span>Program {c.program}</span>
          <span>Source {lead.source}{lead.score != null && ` · score ${lead.score}`}</span>
          <span>Opened {fmtDate(c.created_at)}</span>
          {c.completed_at && <span>Onboarded {fmtDate(c.completed_at)}</span>}
          <span>{done} of {reqs.length} items verified or waived</span>
        </div>
        {c.end_reason && <p className="text-sm text-status-danger-ink">Reason: {c.end_reason}</p>}
        <div className="flex flex-wrap items-end gap-3">
          <Label label="Assigned to">
            <Select ariaLabel="Assigned to" className="w-48" disabled={!canEdit} value={c.assigned_to ?? ''} placeholder="Nobody"
              onChange={(v) => void updateCase({ assigned_to: v || null }).catch(() => {})}
              options={[{ value: '', label: 'Nobody' }, ...staff.filter((s) => s.is_active && s.role !== 'viewer').map((s) => ({ value: s.user_id, label: s.full_name || s.email }))]} />
          </Label>
          <Label label="Target start">
            <input type="date" className={`${INPUT} !w-40`} disabled={!canEdit} value={c.target_start_on ?? ''}
              onChange={(e) => void updateCase({ target_start_on: e.target.value || null }).catch(() => {})} />
          </Label>
          <div className="flex-1" />
          <CopyLink />
          {canEdit && <EndCase c={c} isAdmin={is('admin')} onUpdate={updateCase} />}
        </div>
        <ErrorText>{updCase.error?.message}</ErrorText>
        {lead.notes && <p className="text-xs text-fg-subtle">Lead notes: {lead.notes}</p>}
      </header>

      <Tabs
        ariaLabel="Case sections"
        selected={tab}
        onChange={(t) => setTab(t as Tab)}
        className="mb-4"
        items={[
          { id: 'checklist', label: 'Checklist' },
          { id: 'people', label: `Driver${drivers.length > 1 ? 's' : ''} and truck${trucks.length > 1 ? 's' : ''}` },
          { id: 'checks', label: `Checks (${checks.length})` },
          { id: 'employers', label: `Previous employers (${employers.length})` },
          { id: 'documents', label: `Files (${docs.length})` },
          { id: 'activity', label: 'Activity' },
        ]}
      />
      {tab === 'checklist' && <Checklist data={data} locked={locked} />}
      {tab === 'people' && <PeoplePanel data={data} locked={locked} />}
      {tab === 'checks' && <ChecksPanel data={data} locked={locked} />}
      {tab === 'employers' && <EmployersPanel data={data} locked={locked} />}
      {tab === 'documents' && <DocumentsPanel data={data} locked={locked} />}
      {tab === 'activity' && <Activity events={events} />}
    </div>
  )
}

function CopyLink() {
  const [copied, setCopied] = useState(false)
  return (
    <button className={`inline-flex h-8 items-center gap-1.5 px-3 ${BTN.secondary}`} title={NTCI_APPLICATION_URL}
      onClick={() => { void navigator.clipboard.writeText(NTCI_APPLICATION_URL); setCopied(true); setTimeout(() => setCopied(false), 2000) }}>
      <Copy aria-hidden size={14} /> {copied ? 'Copied' : 'Copy NTCI application link'}
    </button>
  )
}

function EndCase({ c, isAdmin, onUpdate }: { c: OnboardingCase; isAdmin: boolean; onUpdate: (p: Partial<OnboardingCase>) => Promise<void> }) {
  const [mode, setMode] = useState<'withdrawn' | 'disqualified' | null>(null)
  const [reason, setReason] = useState('')

  if (c.status === 'withdrawn' || c.status === 'disqualified') {
    return isAdmin ? <button className={`h-8 px-3 ${BTN.secondary}`} onClick={() => void onUpdate({ status: 'active', end_reason: null }).catch(() => {})}>Reopen case</button> : null
  }
  if (c.status !== 'active') return null
  if (!mode) {
    return (
      <>
        <button className={`h-8 px-3 ${BTN.outline}`} onClick={() => setMode('withdrawn')}>Withdraw…</button>
        <button className={`h-8 px-3 ${BTN.outline}`} onClick={() => setMode('disqualified')}>Disqualify…</button>
      </>
    )
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    await onUpdate({ status: mode!, end_reason: reason.trim() })
    setMode(null)
  }
  return (
    <form className="flex items-center gap-2" onSubmit={(e) => void submit(e).catch(() => {})}>
      <input required autoFocus className={`${INPUT} !w-64`} aria-label="Reason" placeholder={mode === 'withdrawn' ? 'Why did they withdraw?' : 'Why disqualified?'}
        value={reason} onChange={(e) => setReason(e.target.value)} />
      <button className={`h-8 px-3 ${BTN.outline} ${BTN_INTENT.danger}`}>{mode === 'withdrawn' ? 'Withdraw' : 'Disqualify'}</button>
      <button type="button" className={`h-8 px-2 ${BTN.tertiary}`} onClick={() => setMode(null)}>Cancel</button>
    </form>
  )
}
