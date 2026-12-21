import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError, unwrap } from '@/api/client'
import { ME_KEY } from '@/api/queryClient'
import type { Me, Role } from '@/api/types'

interface AuthState {
  user: Me | null
  role: Role | null
  isAdmin: boolean
  loading: boolean
  error: Error | null
  login: (username: string, password: string) => Promise<Me>
  logout: () => Promise<void>
  retry: () => void
}

const AuthContext = createContext<AuthState | null>(null)

async function fetchMe(): Promise<Me | null> {
  try {
    return await unwrap(api.GET('/auth/me'))
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null
    throw e
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ME_KEY, queryFn: fetchMe, retry: false, staleTime: Infinity })

  const login = useCallback(
    async (username: string, password: string) => {
      const me = await unwrap(api.POST('/auth/login', { body: { username, password } }))
      qc.setQueryData(ME_KEY, me)
      return me
    },
    [qc],
  )

  const logout = useCallback(async () => {
    try {
      await unwrap(api.POST('/auth/logout'))
    } finally {
      qc.clear()
      qc.setQueryData(ME_KEY, null)
    }
  }, [qc])

  const value = useMemo<AuthState>(() => {
    const user = q.data ?? null
    return {
      user,
      role: user?.role ?? null,
      isAdmin: user?.role === 'admin',
      loading: q.isPending,
      error: q.error,
      login,
      logout,
      retry: () => void q.refetch(),
    }
  }, [q, login, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth outside AuthProvider')
  return ctx
}
