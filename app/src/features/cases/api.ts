// Case reads and writes. Reads are PostgREST-direct against RLS-scoped tables and security_invoker views
// (tandem-tms ADR-010's SIMPLE reads); writes go straight to the tables, where RLS and the triggers in the
// phase 1 migration enforce roles. (tandem-tms routes writes through invoke_action; OO_Recruiting has none.)
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, must } from '@/lib/supabase'
import type {
  BackgroundCheck, CaseBoardRow, CaseEvent, CaseRequirement, CaseStatus, Document, Driver, EmploymentHistory, Lead,
  OnboardingCase, Truck,
} from '@/lib/types'

export const caseKeys = {
  board: (statuses: CaseStatus[]) => ['case-board', statuses.join(',')] as const,
  detail: (id: string) => ['case', id] as const,
  leads: (stages: string) => ['leads', stages] as const,
  queue: ['queue'] as const,
}

export interface CaseData {
  c: OnboardingCase & { leads: Lead }
  reqs: CaseRequirement[]
  drivers: Driver[]
  trucks: Truck[]
  docs: Document[]
  checks: BackgroundCheck[]
  employers: EmploymentHistory[]
  events: CaseEvent[]
}

export function useBoard(statuses: CaseStatus[]) {
  return useQuery({
    queryKey: caseKeys.board(statuses),
    queryFn: async () =>
      must(await supabase.from('case_board').select('*').in('status', statuses).order('updated_at', { ascending: false })) as CaseBoardRow[],
  })
}

export function useCase(id: string) {
  return useQuery({
    queryKey: caseKeys.detail(id),
    queryFn: async (): Promise<CaseData> => {
      const [c, reqs, drivers, trucks, docs, checks, events] = await Promise.all([
        supabase.from('onboarding_cases').select('*, leads(*)').eq('id', id).single(),
        supabase.from('case_requirements').select('*').eq('case_id', id),
        supabase.from('ob_drivers').select('*').eq('case_id', id).order('created_at'),
        supabase.from('ob_trucks').select('*').eq('case_id', id).order('created_at'),
        supabase.from('ob_documents').select('*').eq('case_id', id).order('created_at', { ascending: false }),
        supabase.from('background_checks').select('*').eq('case_id', id).order('created_at'),
        supabase.from('case_events').select('*').eq('case_id', id).order('at', { ascending: false }).limit(200),
      ])
      const ds = must(drivers) as Driver[]
      const employers = ds.length
        ? (must(await supabase.from('employment_history').select('*').in('driver_id', ds.map((d) => d.id))
            .order('from_on', { ascending: false, nullsFirst: false })) as EmploymentHistory[])
        : []
      return {
        c: must(c) as CaseData['c'],
        reqs: must(reqs) as CaseRequirement[],
        drivers: ds,
        trucks: must(trucks) as Truck[],
        docs: must(docs) as Document[],
        checks: must(checks) as BackgroundCheck[],
        employers,
        events: must(events) as CaseEvent[],
      }
    },
  })
}

type Table =
  | 'onboarding_cases' | 'case_requirements' | 'ob_drivers' | 'ob_trucks' | 'background_checks' | 'employment_history'

/** Update one row by id, then refresh the case (and the board, whose counts move with it). */
export function useUpdate(caseId: string, table: Table) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Record<string, unknown> }) => {
      must(await supabase.from(table).update(patch).eq('id', id).select('id'))
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: caseKeys.detail(caseId) })
      void qc.invalidateQueries({ queryKey: ['case-board'] })
      void qc.invalidateQueries({ queryKey: caseKeys.queue })
    },
  })
}

/** Insert one row, then refresh the case. */
export function useInsert(caseId: string, table: Table) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (row: Record<string, unknown>) => {
      must(await supabase.from(table).insert(row).select('id'))
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: caseKeys.detail(caseId) })
      void qc.invalidateQueries({ queryKey: ['case-board'] })
    },
  })
}

export function useRefreshCase(caseId: string) {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: caseKeys.detail(caseId) })
    void qc.invalidateQueries({ queryKey: ['case-board'] })
    void qc.invalidateQueries({ queryKey: caseKeys.queue })
  }
}
