import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ApiError } from '@/api/client'
import { useDevice, useDeviceStatus, useDeviceTraining } from '@/api/hooks'
import type { Device } from '@/api/types'
import { OnlineBadge } from '@/components/badges'
import { Empty, ErrorBox, Loading } from '@/components/states'
import { Tabs } from '@/components/ui/tabs'
import { formatDateTime, formatRelative } from '@/lib/format'
import { useNow } from '@/lib/hooks'
import { cn } from '@/lib/utils'
import { HealthTab } from './sensor/HealthTab'
import { LiveTab } from './sensor/LiveTab'
import { ModelTab } from './sensor/ModelTab'
import { secToMs, StaleNotice } from './sensor/shared'
import { TrainingTab } from './sensor/TrainingTab'

type Tab = 'live' | 'model' | 'training' | 'health'
const TABS: { id: Tab; label: string }[] = [
  { id: 'live', label: 'Live' },
  { id: 'model', label: 'Model' },
  { id: 'training', label: 'Training' },
  { id: 'health', label: 'Health' },
]
const STATUS_STALE_MS = 5 * 60_000
const TRAINING_STALE_MS = 3 * 3600_000

const is404 = (e: unknown) => e instanceof ApiError && e.status === 404

export default function SensorDetail() {
  const { id: raw } = useParams()
  const id = raw && /^\d+$/.test(raw) ? Number(raw) : NaN
  const valid = Number.isSafeInteger(id) && id > 0
  const [params, setParams] = useSearchParams()
  const tab: Tab = TABS.find((t) => t.id === params.get('tab'))?.id ?? 'live'
  const now = useNow(30_000)
  const device = useDevice(id, valid)

  if (!valid) return <ErrorBox error={new Error('Invalid sensor id.')} />
  if (device.isPending) return <Loading />
  if (device.isError) return <ErrorBox error={device.error} onRetry={() => void device.refetch()} />
  const d = device.data

  const setTab = (t: Tab) => {
    const next = new URLSearchParams(params)
    if (t === 'live') next.delete('tab')
    else next.set('tab', t)
    setParams(next, { replace: true })
  }

  return (
    <div className="space-y-4">
      <div>
        <Link to="/sensors" className="text-xs text-primary hover:underline">&larr; Sensors</Link>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-lg font-semibold">{d.name}</h1>
          <OnlineBadge online={d.online} />
          <span className="text-xs text-muted-foreground">Last seen {formatRelative(d.last_seen, now)}</span>
        </div>
      </div>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {tab === 'live' && <LivePane device={d} now={now} />}
      {tab === 'model' && <ModelPane id={id} online={d.online} now={now} />}
      {tab === 'training' && <TrainingPane id={id} online={d.online} now={now} />}
      {tab === 'health' && <HealthPane device={d} />}
    </div>
  )
}

function Pane({ updated, stale, children }: { updated: number; stale: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <div className="text-xs text-muted-foreground">Updated {formatDateTime(updated)}</div>
      <StaleNotice show={stale} />
      <div className={cn(stale && 'opacity-60')}>{children}</div>
    </div>
  )
}

/** Works without a status report: the sensor may not have sent one yet (404). */
function LivePane({ device, now }: { device: Device; now: number }) {
  const q = useDeviceStatus(device.id)
  const status = q.data
  const at = secToMs(status?.sent_at) ?? 0
  const stale = !device.online || (status != null && now - at > STATUS_STALE_MS)
  return (
    <div className="space-y-3">
      <StaleNotice show={stale} />
      {q.isError && !is404(q.error) && <ErrorBox error={q.error} onRetry={() => void q.refetch()} />}
      <LiveTab device={device} status={status} stale={stale} />
    </div>
  )
}

function HealthPane({ device }: { device: Device }) {
  const q = useDeviceStatus(device.id)
  return (
    <div className="space-y-3">
      {q.isError && !is404(q.error) && <ErrorBox error={q.error} onRetry={() => void q.refetch()} />}
      <HealthTab device={device} status={q.data} />
    </div>
  )
}

function ModelPane({ id, online, now }: { id: number; online: boolean; now: number }) {
  const q = useDeviceStatus(id)
  if (q.isPending) return <Loading />
  if (q.isError) return is404(q.error) ? <Empty>Sensor has not sent this data yet.</Empty> : <ErrorBox error={q.error} onRetry={() => void q.refetch()} />
  const at = secToMs(q.data.sent_at) ?? 0
  return (
    <Pane updated={at} stale={!online || now - at > STATUS_STALE_MS}>
      <ModelTab status={q.data} now={now} />
    </Pane>
  )
}

function TrainingPane({ id, online, now }: { id: number; online: boolean; now: number }) {
  const q = useDeviceTraining(id)
  if (q.isPending) return <Loading />
  if (q.isError) return is404(q.error) ? <Empty>Sensor has not sent this data yet.</Empty> : <ErrorBox error={q.error} onRetry={() => void q.refetch()} />
  const at = secToMs(q.data.now) ?? 0
  return (
    <Pane updated={at} stale={!online || now - at > TRAINING_STALE_MS}>
      <TrainingTab training={q.data} now={now} />
    </Pane>
  )
}
