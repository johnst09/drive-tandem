import { createRootRoute, Link, Outlet } from '@tanstack/react-router'

function NotFound() {
  return (
    <div className="grid h-dvh place-items-center bg-bg text-fg">
      <div className="text-center">
        <p className="text-xl">404</p>
        <p className="mt-2 text-fg-muted">That page doesn't exist.</p>
        <Link to="/" className="mt-4 inline-block text-accent">Go to the board</Link>
      </div>
    </div>
  )
}

export const Route = createRootRoute({ component: () => <Outlet />, notFoundComponent: NotFound })
