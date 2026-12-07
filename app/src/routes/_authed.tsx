import { createFileRoute, Outlet } from '@tanstack/react-router'
import { requireAuth } from '@/lib/auth/guard'
import { signOut, useAuthStore } from '@/lib/auth/store'
import { useMe, useMeta } from '@/lib/staff'
import { AppShell } from '@/ui/AppShell'
import { TandemMark } from '@/ui/brand/TandemMark'
import { BTN } from '@/ui/atoms/buttonStyles'

// Pathless layout for every signed-in page: the guard sends anonymous visitors to /signin, and a login
// with no active staff row sees a "no access yet" card (RLS would return nothing anyway).
export const Route = createFileRoute('/_authed')({
  beforeLoad: ({ location }) => requireAuth(location.href),
  component: Authed,
})

function Authed() {
  const { me, isLoading, error } = useMe()
  const meta = useMeta()
  const email = useAuthStore((s) => s.user?.email)

  if (isLoading || (me && meta.isLoading)) return <div className="grid h-dvh place-items-center bg-bg text-fg-muted">Loading…</div>
  if (error || meta.error) return <div className="grid h-dvh place-items-center bg-bg text-status-danger-ink">Could not load your account: {(error ?? meta.error)?.message}</div>
  if (!me) {
    return (
      <div className="grid h-dvh place-items-center bg-bg text-fg">
        <div className="w-96 rounded-lg border border-border bg-surface p-6">
          <TandemMark className="h-6 w-auto text-fg" />
          <p className="mt-4 text-sm">You are signed in as <b>{email}</b>, but this login has no staff access yet.</p>
          <p className="mt-2 text-sm text-fg-muted">Ask an admin to add you on the Staff page, then reload.</p>
          <div className="mt-5 flex gap-2">
            <button className={`h-8 px-3 ${BTN.secondary}`} onClick={() => window.location.reload()}>Reload</button>
            <button className={`h-8 px-3 ${BTN.tertiary}`} onClick={() => void signOut()}>Sign out</button>
          </div>
        </div>
      </div>
    )
  }
  return <AppShell><Outlet /></AppShell>
}
