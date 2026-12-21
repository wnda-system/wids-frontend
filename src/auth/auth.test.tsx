import { render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { makeQueryClient } from '@/api/queryClient'
import { AppRoutes } from '@/App'
import { AuthProvider } from '@/auth/AuthContext'
import { ThemeProvider } from '@/lib/theme'

function renderAt(path: string) {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <ThemeProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[path]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  )
}

const problem = (status: number, title: string) =>
  new Response(JSON.stringify({ title, status }), { status, headers: { 'Content-Type': 'application/problem+json' } })

afterEach(() => vi.unstubAllGlobals())

describe('auth redirect', () => {
  it('sends an unauthenticated user to /login when GET /auth/me returns 401', async () => {
    const fetchMock = vi.fn().mockResolvedValue(problem(401, 'Unauthorized'))
    vi.stubGlobal('fetch', fetchMock)

    renderAt('/alerts')

    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByLabelText('Username')).toBeInTheDocument()
    const req = fetchMock.mock.calls[0][0] as Request
    expect(new URL(req.url).pathname).toBe('/api/v1/auth/me')
  })

  it.each(['/admin', '/captures'])('shows the 403 page to viewers on %s', async (path) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (req: Request) => {
        const path = new URL(req.url).pathname
        if (path.endsWith('/auth/me')) {
          return new Response(JSON.stringify({ id: 2, username: 'v', role: 'viewer' }), { headers: { 'Content-Type': 'application/json' } })
        }
        return problem(404, 'Not found')
      }),
    )
    vi.stubGlobal('EventSource', class { addEventListener() {} close() {} })
    renderAt(path)
    await waitFor(() => expect(screen.getByText('403')).toBeInTheDocument())
  })
})
