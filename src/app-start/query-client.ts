import { QueryClient } from '@tanstack/react-query'

const ONE_MINUTE = 1000 * 60

/** One for the whole app, the share sheet's React root too: what is added there then shows on Home. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: ONE_MINUTE,
      retry: 1,
    },
  },
})
