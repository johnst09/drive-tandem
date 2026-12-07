// Who is signed in, the staff list and the onboarding rules (stages, requirement types), as queries.
// Roles come from the OO_Recruiting `staff` table; RLS enforces them, these helpers only shape the UI.
import { useQuery } from '@tanstack/react-query'
import { supabase, must } from '@/lib/supabase'
import { useAuthStore } from '@/lib/auth/store'
import type { RequirementType, Stage, Staff, StaffRole } from '@/lib/types'

export const staffKeys = { all: ['staff'] as const, meta: ['onboarding-meta'] as const }

export function useStaffList() {
  const uid = useAuthStore((s) => s.user?.id)
  return useQuery({
    queryKey: [...staffKeys.all, uid],
    enabled: !!uid,
    queryFn: async () => must(await supabase.from('staff').select('*').order('full_name')) as Staff[],
  })
}

export function useMeta() {
  return useQuery({
    queryKey: staffKeys.meta,
    staleTime: Infinity,
    queryFn: async () => {
      const [st, rt] = await Promise.all([
        supabase.from('onboarding_stages').select('*').order('seq'),
        supabase.from('requirement_types').select('*').order('sort'),
      ])
      const types = must(rt) as RequirementType[]
      return {
        stages: must(st) as Stage[],
        reqTypes: Object.fromEntries(types.map((r) => [r.code, r])) as Record<string, RequirementType>,
      }
    },
  })
}

/** The signed-in staff member and role helpers. `me` is null for a login with no active staff row. */
export function useMe() {
  const uid = useAuthStore((s) => s.user?.id)
  const { data: staff = [], isLoading, error } = useStaffList()
  const me = staff.find((s) => s.user_id === uid && s.is_active) ?? null
  const is = (...roles: StaffRole[]) => !!me && roles.includes(me.role)
  return {
    me,
    staff,
    isLoading,
    error,
    is,
    canEdit: is('admin', 'recruiter', 'safety'),
    staffName: (id: string | null | undefined) => {
      if (!id) return ''
      const s = staff.find((x) => x.user_id === id)
      return s ? s.full_name || s.email : 'Unknown staff'
    },
  }
}
