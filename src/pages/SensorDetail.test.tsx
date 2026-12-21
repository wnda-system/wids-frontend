import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { makeQueryClient } from '@/api/queryClient'
import type { SensorStatus, ShadowModel } from '@/api/types'
import { devices, sensorStatus, trainingInfo } from '@/mocks/fixtures'
import SensorDetail from './SensorDetail'

const json = (b: unknown) => new Response(JSON.stringify(b), { headers: { 'Content-Type': 'application/json' } })
const problem = (status: number) =>
  new Response(JSON.stringify({ title: 'Not found', status }), { status, headers: { 'Content-Type': 'application/problem+json' } })

function withShadowStates(s: SensorStatus, states: Record<string, string>): SensorStatus {
  return { ...s, shadow_models: s.shadow_models?.map((m) => ({ ...m, state: (states[m.key] ?? m.state) as ShadowModel['state'] })) }
}

function setup(path: string, opts: { online?: boolean; status?: 'ok' | 404; shadowStates?: Record<string, string> } = {}) {
  const { online = true, status = 'ok', shadowStates = {} } = opts
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (req: Request) => {
      const p = new URL(req.url).pathname
      if (p.endsWith('/status')) return status === 404 ? problem(404) : json(withShadowStates(sensorStatus(), shadowStates))
      if (p.endsWith('/alerts')) return json({ items: [], total: 0 })
      if (p.endsWith('/timeseries')) return json({ step: 1, metrics: [], points: [] })
      if (p.endsWith('/training')) return json(trainingInfo())
      return json({ id: 1, name: 'sensor-lobby', online, last_seen: new Date().toISOString(), created_at: new Date().toISOString(), last_heartbeat: devices[0].last_heartbeat })
    }),
  )
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/sensors/:id" element={<SensorDetail />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('SensorDetail', () => {
  it('renders power, level, threshold and LightGBM classes on the Model tab', async () => {
    setup('/sensors/1?tab=model')
    expect(await screen.findByText('87.4%')).toBeInTheDocument()
    expect(screen.getByText('Strong')).toBeInTheDocument()
    expect(screen.getByText('0.44')).toBeInTheDocument()
    expect(screen.getByText('LightGBM')).toBeInTheDocument()
    expect(screen.getByText('deauth_flood')).toBeInTheDocument()
    expect(screen.getByText('Model A trusted')).toBeInTheDocument()
  })

  it('opens on the Live tab and renders KPI tiles', async () => {
    setup('/sensors/1')
    expect(await screen.findByText('612.4')).toBeInTheDocument()
    expect(screen.getByText('Frames / s')).toBeInTheDocument()
    expect(screen.getByText('Transmitters / min')).toBeInTheDocument()
    expect(screen.getByText('Latest alerts')).toBeInTheDocument()
  })

  it('Live tab still works when the sensor has no status yet (404)', async () => {
    setup('/sensors/1', { status: 404 })
    expect(await screen.findByText('Latest alerts')).toBeInTheDocument()
    expect(screen.getByText('Traffic, last 10 minutes')).toBeInTheDocument()
    expect(screen.getByText('Frames / s')).toBeInTheDocument()
  })

  it('hides shadow models that are not configured', async () => {
    setup('/sensors/1?tab=model', { shadowStates: { model_c: 'not_configured' } })
    expect(await screen.findByText('LightGBM')).toBeInTheDocument()
    expect(screen.queryByText('Model C')).not.toBeInTheDocument()
  })

  it('shows the sensor log on the Health tab, not the Model tab', async () => {
    setup('/sensors/1?tab=health')
    expect(await screen.findByText(/capture started on wlan1/)).toBeInTheDocument()
    expect(screen.getByText('Software')).toBeInTheDocument()
  })

  it('shows an empty state on 404', async () => {
    setup('/sensors/1?tab=model', { status: 404 })
    expect(await screen.findByText('Sensor has not sent this data yet.')).toBeInTheDocument()
  })

  it('renders policy and held-out hours on the Training tab', async () => {
    setup('/sensors/1?tab=training')
    expect(await screen.findByText('Rolling: the latest 7 days')).toBeInTheDocument()
    expect(screen.getByText('Held out / not fitted')).toBeInTheDocument()
    expect(screen.getByText('12.1 h')).toBeInTheDocument()
  })

  it('switches tabs', async () => {
    setup('/sensors/1?tab=model')
    await screen.findByText('87.4%')
    await userEvent.click(screen.getByRole('tab', { name: 'Training' }))
    expect(await screen.findByText('Rolling: the latest 7 days')).toBeInTheDocument()
  })

  it('warns that values are last known when the sensor is offline', async () => {
    setup('/sensors/1?tab=model', { online: false })
    expect(await screen.findByText('Last known values')).toBeInTheDocument()
  })

  it('rejects an invalid id', async () => {
    setup('/sensors/abc')
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid sensor id.')
  })
})
