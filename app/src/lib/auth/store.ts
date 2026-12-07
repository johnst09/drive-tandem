// Auth session as a Zustand store, readable inside React and from TanStack Router `beforeLoad` guards
// (the same pattern as tandem-tms lib/auth/store.ts). supabase-js owns the session; this mirrors it.
import { create } from 'zustand'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { queryClient } from '@/lib/query/client'

export type AuthStatus = 'loading' | 'authed' | 'anon'

interface AuthState {
  status: AuthStatus
  session: Session | null
  user: User | null
  setSession: (session: Session | null) => void
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'loading',
  session: null,
  user: null,
  setSession: (session) => set({ session, user: session?.user ?? null, status: session ? 'authed' : 'anon' }),
}))

/** Resolves the session before the first render, then keeps the store in sync. A change of user drops
 *  every cached query so nothing from the previous login paints for the next one. */
export async function initAuth(onSessionChange: () => void): Promise<void> {
  const { data } = await supabase.auth.getSession()
  useAuthStore.getState().setSession(data.session)
  supabase.auth.onAuthStateChange((_event, session) => {
    const prev = useAuthStore.getState().user?.id ?? null
    const next = session?.user.id ?? null
    if (prev !== next) queryClient.clear()
    useAuthStore.getState().setSession(session)
    if (prev !== next) onSessionChange()
  })
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut()
}
