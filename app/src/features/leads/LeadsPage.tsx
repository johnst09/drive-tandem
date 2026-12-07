import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery } from '@tanstack/react-query'
import { supabase, must } from '@/lib/supabase'
import { useMe } from '@/lib/staff'
import { caseKeys } from '@/features/cases/api'
import { fmtDate, fmtPhone } from '@/lib/format'
import type { Lead, LeadStage } from '@/lib/types'
import { PageHeader } from '@/ui/AppShell'
import { DataTable } from '@/ui/DataTable'
import { SegmentedControl } from '@/ui/atoms/SegmentedControl'
import { BTN } from '@/ui/atoms/buttonStyles'
import { ErrorText } from '@/ui/forms/fields'

type LeadWithCase = Lead & { onboarding_cases: { id: string } | { id: string }[] | null }

function caseIdOf(l: LeadWithCase): string | null {
  const c = l.onboarding_cases
  if (!c) return null
  return Array.isArray(c) ? (c[0]?.id ?? null) : c.id
}

const LEAD_STAGES: { value: LeadStage; label: string }[] = [
  { value: 'qualified', label: 'Qualified' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'new', label: 'New' },
]

export function LeadsPage() {
  const { is } = useMe()
  const nav = useNavigate()
  const [stages, setStages] = useState<LeadStage[]>(['qualified'])
  const canOpen = is('admin', 'recruiter')

  const { data, error, isLoading } = useQuery({
    queryKey: caseKeys.leads(stages.join(',')),
    queryFn: async () =>
      must(await supabase.from('leads')
        .select('id, full_name, phone, email, source, stage, score, program, home_city, home_zip, truck_year, truck_make, truck_count, tt_experience_months, dot_number, notes, created_at, onboarding_cases(id)')
        .in('stage', stages)
        .order('score', { ascending: false, nullsFirst: false })
        .limit(300)) as LeadWithCase[],
  })
  const rows = useMemo(() => (data ?? []).filter((l) => !caseIdOf(l)), [data])

  const open = useMutation({
    mutationFn: async (leadId: string) => must(await supabase.rpc('open_case', { p_lead: leadId })) as string,
    onSuccess: (caseId) => void nav({ to: '/cases/$caseId', params: { caseId } }),
  })

  return (
    <div>
      <PageHeader title="Qualified leads">
        <span className="text-sm text-fg-muted">Leads from the call queue without an onboarding case.</span>
        <SegmentedControl
          ariaLabel="Lead stages"
          multiple
          value={stages}
          options={LEAD_STAGES}
          onChange={(s) => setStages((cur) => cur.includes(s as LeadStage) ? cur.filter((x) => x !== s) : [...cur, s as LeadStage])}
        />
      </PageHeader>
      <ErrorText>{error?.message ?? open.error?.message}</ErrorText>
      <DataTable
        rows={rows}
        rowKey={(l) => l.id}
        empty={isLoading ? 'Loading…' : 'No leads waiting at these stages.'}
        columns={[
          { id: 'name', header: 'Name', cell: (l) => <span className="font-medium">{l.full_name || 'No name'}</span>, sub: (l) => l.notes },
          { id: 'phone', header: 'Phone', cell: (l) => fmtPhone(l.phone), sub: (l) => l.email },
          { id: 'score', header: 'Score', cell: (l) => l.score ?? '' },
          { id: 'source', header: 'Source', cell: (l) => l.source, sub: (l) => l.stage },
          { id: 'home', header: 'Home', cell: (l) => [l.home_city, l.home_zip].filter(Boolean).join(' ') },
          { id: 'truck', header: 'Truck', cell: (l) => [l.truck_year, l.truck_make].filter(Boolean).join(' '), sub: (l) => (l.truck_count && l.truck_count > 1 ? `${l.truck_count} trucks` : '') },
          { id: 'exp', header: 'T/T exp.', cell: (l) => (l.tt_experience_months != null ? `${l.tt_experience_months} mo` : '') },
          { id: 'in', header: 'Came in', cell: (l) => fmtDate(l.created_at) },
          {
            id: 'act', header: '', className: 'text-right',
            cell: (l) => canOpen ? (
              <button className={`h-7 px-3 ${BTN.secondary}`} disabled={open.isPending} onClick={() => open.mutate(l.id)}>
                {open.isPending && open.variables === l.id ? 'Opening…' : 'Open case'}
              </button>
            ) : null,
          },
        ]}
      />
      {!canOpen && <p className="mt-3 text-sm text-fg-muted">Only recruiters and admins can open a case.</p>}
    </div>
  )
}
