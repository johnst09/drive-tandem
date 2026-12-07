import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ClipboardText, Kanban, SignOut, UserPlus, UsersThree } from '@phosphor-icons/react'
import { TandemMark } from '@/ui/brand/TandemMark'
import { BTN } from '@/ui/atoms/buttonStyles'
import { signOut } from '@/lib/auth/store'
import { useMe } from '@/lib/staff'

const ROLE_LABEL = { admin: 'Admin', recruiter: 'Recruiter', safety: 'Safety', viewer: 'Viewer' } as const

const NAV = [
  { to: '/', label: 'Board', icon: Kanban, exact: true },
  { to: '/leads', label: 'Qualified leads', icon: UserPlus, exact: false },
  { to: '/queue', label: 'Review and expiry', icon: ClipboardText, exact: false },
] as const

/** Header + left rail + content, in the shape of tandem-tms ui/AppShell (grid, h-dvh, bg-bg). */
export function AppShell({ children }: { children: ReactNode }) {
  const { me, is } = useMe()
  const navClass = 'flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm text-fg-muted hover:bg-row-hover hover:text-fg'
  const activeProps = { className: `${navClass} !bg-surface-raised !text-fg font-medium` }
  return (
    <div className="grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] overflow-clip bg-bg text-fg">
      <header className="flex h-12 items-center gap-3 border-b border-border px-4">
        <TandemMark className="h-4 w-auto text-fg" />
        <span className="text-sm font-semibold">Tandem</span>
        <span className="text-sm text-fg-muted">Onboarding</span>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="text-fg-muted" title={me?.email}>{me?.full_name || me?.email}</span>
          {me && <span className="rounded-full bg-btn-secondary px-2 py-0.5 text-xs">{ROLE_LABEL[me.role]}</span>}
          <button className={`${BTN.tertiary} inline-flex h-8 items-center gap-1.5 px-2`} onClick={() => void signOut()}>
            <SignOut aria-hidden size={14} /> Sign out
          </button>
        </div>
      </header>
      <div className="grid min-h-0 grid-cols-[auto_minmax(0,1fr)]">
        <nav aria-label="Main" className="flex w-52 flex-col gap-0.5 border-r border-border p-2">
          {NAV.map(({ to, label, icon: Icon, exact }) => (
            <Link key={to} to={to} activeOptions={{ exact }} className={navClass} activeProps={activeProps}>
              <Icon aria-hidden size={16} /> {label}
            </Link>
          ))}
          {is('admin') && (
            <Link to="/staff" className={navClass} activeProps={activeProps}>
              <UsersThree aria-hidden size={16} /> Staff
            </Link>
          )}
        </nav>
        <main className="min-h-0 min-w-0 overflow-auto">
          <div className="mx-auto max-w-[1500px] p-5 text-sm">{children}</div>
        </main>
      </div>
    </div>
  )
}

/** Page title row. */
export function PageHeader({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <h1 className="text-lg font-semibold">{title}</h1>
      {children}
    </div>
  )
}
