import { QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError } from './client'

export const ME_KEY = ['me'] as const

export function makeQueryClient(): QueryClient {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => {
        // Session expired while using the app: drop the user, the router redirects to /login.
        if (error instanceof ApiError && error.status === 401) {
          client.setQueryData(ME_KEY, null)
        }
      },
    }),
    defaultOptions: {
      queries: {
        retry: (n, err) => !(err instanceof ApiError && err.status < 500) && n < 2,
        refetchOnWindowFocus: false,
        staleTime: 10_000,
      },
    },
  })
  return client
}
