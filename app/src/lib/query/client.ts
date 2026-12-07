import { QueryClient } from '@tanstack/react-query'

// Server state lives in TanStack Query, as in tandem-tms (lib/query/client.ts there).
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
  },
})
