import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { routeTree } from './routeTree.gen'
import { queryClient } from '@/lib/query/client'
import { initAuth } from '@/lib/auth/store'
import './styles/tokens.css'

const router = createRouter({ routeTree, defaultPreload: 'intent', scrollRestoration: true })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

// Resolve the session before the first render so the guard sees a settled status.
async function bootstrap() {
  await initAuth(() => { void router.invalidate() })
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <Toaster theme="system" position="bottom-right" />
      </QueryClientProvider>
    </StrictMode>,
  )
}

void bootstrap()
