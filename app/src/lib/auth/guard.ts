// Route guards for TanStack Router `beforeLoad`. UX only: the real boundary is row-level security.
import { redirect } from '@tanstack/react-router'
import { useAuthStore } from '@/lib/auth/store'

export function requireAuth(href: string): void {
  if (useAuthStore.getState().status !== 'authed') {
    throw redirect({ to: '/signin', search: { redirect: href } })
  }
}
