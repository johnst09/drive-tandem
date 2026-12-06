import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, must } from './supabase'
import type { RequirementType, Stage, Staff, StaffRole } from './types'

interface Ctx {
  session: Session | null
  me: Staff | null
  staff: Staff[]
  stages: Stage[]
  reqTypes: Record<string, RequirementType>
  /** True once the session and staff row have been looked up. */
  ready: boolean
  loadError: string | null
  is: (...roles: StaffRole[]) => boolean
  canEdit: boolean
  staffName: (id: string | null | undefined) => string
  refreshStaff: () => Promise<void>
}

const SessionContext = createContext<Ctx | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [me, setMe] = useState<Staff | null>(null)
  const [staff, setStaff] = useState<Staff[]>([])
  const [stages, setStages] = useState<Stage[]>([])
  const [reqTypes, setReqTypes] = useState<Record<string, RequirementType>>({})
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthChecked(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      setAuthChecked(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id

  async function loadStaff(uid: string) {
    const rows = must(await supabase.from('staff').select('*').order('full_name')) as Staff[]
    setStaff(rows)
    setMe(rows.find((s) => s.user_id === uid && s.is_active) ?? null)
    return rows
  }

  useEffect(() => {
    if (!userId) { setMe(null); setLoaded(authChecked); return }
    let cancelled = false
    setLoaded(false)
    ;(async () => {
      try {
        const rows = await loadStaff(userId)
        // Non-staff see no rows at all (RLS), so there is nothing more to load.
        if (rows.some((s) => s.user_id === userId && s.is_active)) {
          const [st, rt] = await Promise.all([
            supabase.from('onboarding_stages').select('*').order('seq'),
            supabase.from('requirement_types').select('*').order('sort'),
          ])
          if (cancelled) return
          setStages(must(st) as Stage[])
          setReqTypes(Object.fromEntries((must(rt) as RequirementType[]).map((r) => [r.code, r])))
        }
        if (!cancelled) setLoadError(null)
      } catch (e) {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : String(e))
      } finally {
        if (!cancelled) setLoaded(true)
      }
    })()
    return () => { cancelled = true }
  }, [userId, authChecked])

  const is = (...roles: StaffRole[]) => !!me && roles.includes(me.role)
  const value: Ctx = {
    session,
    me,
    staff,
    stages,
    reqTypes,
    ready: authChecked && loaded,
    loadError,
    is,
    canEdit: is('admin', 'recruiter', 'safety'),
    staffName: (id) => {
      if (!id) return ''
      const s = staff.find((x) => x.user_id === id)
      return s ? s.full_name || s.email : 'Unknown staff'
    },
    refreshStaff: async () => { if (userId) await loadStaff(userId) },
  }
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): Ctx {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession outside SessionProvider')
  return ctx
}
