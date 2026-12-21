import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { makeQueryClient } from '@/api/queryClient'
import type { Capture } from '@/api/types'
import { captures as fixtureCaptures, devices } from '@/mocks/fixtures'
import Captures from './Captures'

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } })

const mkCapture = (p: Partial<Capture>): Capture => ({ ...structuredClone(fixtureCaptures[0]), ...p })

function setup(initial: Capture[]) {
  const posts: { path: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (req: Request) => {
      const p = new URL(req.url).pathname.replace('/api/v1', '')
      if (p === '/devices') return json(devices)
      if (p === '/captures' && req.method === 'GET') return json(initial)
      if (req.method === 'POST') {
        posts.push({ path: p, body: await req.json().catch(() => null) })
        return json(mkCapture({ id: 99, state: 'queued', profile: 'quick', file_available: false, ground_truth_csv: null }), 201)
      }
      return json({ title: 'Not found', status: 404 }, 404)
    }),
  )
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter>
        <Captures />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return posts
}

afterEach(() => vi.unstubAllGlobals())

describe('Captures page', () => {
  it('sends the right payload after the user confirms', async () => {
    const posts = setup([])
    await screen.findByRole('button', { name: 'Start capture' })
    await waitFor(() => expect(screen.getByLabelText('Sensor')).toHaveValue('1'))
    expect(screen.getByLabelText('Channel number')).toHaveValue(100)
    await userEvent.click(screen.getByRole('button', { name: 'Start capture' }))
    expect(screen.getByText(/Detection on sensor-lobby will be paused for up to 1 minute/)).toBeInTheDocument()
    expect(posts).toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: 'Pause detection and record' }))
    await waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]).toEqual({
      path: '/captures',
      body: { device_id: 1, profile: 'quick', channel: 100, width: 'HT40+', duration_s: 60 },
    })
  })

  it('blocks starting while the sensor has an open capture', async () => {
    setup([mkCapture({ id: 5, device_id: 1, state: 'capturing', profile: 'quick', file_available: false, ground_truth_csv: null })])
    expect(await screen.findByText(/already has a capture in progress/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start capture' })).toBeDisabled()
  })

  it('enables the mark buttons by whether a mark is running', async () => {
    const running = mkCapture({
      id: 6, state: 'capturing', profile: 'field', file_available: false, ground_truth_csv: null,
      marks: [{ id: 1, start: new Date().toISOString(), end: null, attack: 'Deauth', pmf: 'off', notes: '' }],
    })
    setup([running])
    expect(await screen.findByRole('button', { name: 'Attack ended' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Attack started' })).toBeDisabled()
    expect(screen.getByText('running')).toBeInTheDocument()
  })

  it('enables "Attack started" when no mark is running', async () => {
    setup([mkCapture({ id: 7, state: 'capturing', profile: 'field', marks: [], file_available: false, ground_truth_csv: null })])
    expect(await screen.findByRole('button', { name: 'Attack started' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Attack ended' })).toBeDisabled()
  })

  it('shows download links and the paused-detection banner', async () => {
    setup([
      mkCapture({ id: 8, detection_resumed: false }),
      mkCapture({ id: 3, detection_resumed: false }),
    ])
    const table = await screen.findByRole('table')
    expect(within(table).getAllByText('Ground truth (.csv)').length).toBeGreaterThan(0)
    const link = within(table).getAllByText(/Packets \(\.csv\.gz, 46\.1 MB\)/)[0]
    expect(link).toHaveAttribute('href', expect.stringMatching(/\/api\/v1\/captures\/8\/file$/))
    // Only the newest capture of the sensor is reported.
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.getByRole('alert')).toHaveTextContent('after capture #8')
  })
})
