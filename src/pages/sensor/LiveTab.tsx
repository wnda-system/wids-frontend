import { Link } from 'react-router-dom'
import { useAlerts, useTimeseries } from '@/api/hooks'
import type { Device, SensorStatus } from '@/api/types'
import { ConfidenceBadge, StatusChip } from '@/components/badges'
import { Chart } from '@/components/Chart'
import { Empty, ErrorBox, Loading } from '@/components/states'
import { Card, CardHeader } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { scoreOption, trafficOption } from '@/lib/charts'
import { formatDateTime, formatNumber } from '@/lib/format'
import { useNow } from '@/lib/hooks'
import { cn } from '@/lib/utils'
import { Stat, TONE } from './shared'

const WINDOW_MS = 10 * 60_000
const METRICS = ['data', 'mgmt', 'ctrl', 'deauth', 'a_score']

function Banner({ tone, children }: { tone: 'amber' | 'red'; children: React.ReactNode }) {
  return (
    <div role="status" className={cn('rounded-md border px-3 py-2 text-xs break-words', TONE[tone])}>
      {children}
    </div>
  )
}

export function LiveTab({ device, status, stale }: { device: Device; status: SensorStatus | undefined; stale: boolean }) {
  const hb = device.last_heartbeat
  const kpi = status?.kpi
  const num = (v: number | undefined, digits = 1) => (v == null ? '-' : formatNumber(v, digits))
  return (
    <div className="space-y-4">
      {hb?.error && <Banner tone="red">{hb.error}</Banner>}
      {hb?.running === false && <Banner tone="amber">Live detection is paused or stopped on this sensor.</Banner>}
      {hb?.dfs_warning && <Banner tone="amber">None of the protected networks was seen in the last minute.</Banner>}
      <div className={cn('space-y-4', stale && 'opacity-60')}>
        <Card>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-3 p-3 sm:grid-cols-3 lg:grid-cols-6">
            <Stat label="Frames / s" value={num(kpi?.frames_per_s)} />
            <Stat label="Data frames / s" value={num(kpi?.data_per_s)} />
            <Stat label="Encrypted %" value={num(kpi?.encrypted_pct)} />
            <Stat label="Retries %" value={num(kpi?.retry_pct)} />
            <Stat label="Avg signal dBm" value={num(kpi?.signal_dbm, 0)} />
            <Stat label="Transmitters / min" value={num(status?.transmitters_last_min ?? undefined, 0)} />
          </dl>
        </Card>
        <Charts deviceId={device.id} threshold={status?.detector?.a_threshold} />
        <LatestAlerts deviceId={device.id} />
      </div>
    </div>
  )
}

function Charts({ deviceId, threshold }: { deviceId: number; threshold: number | undefined }) {
  // Anchor the window to 10 s so the query key is stable between refreshes.
  const now = useNow(10_000)
  const to = Math.floor(now / 10_000) * 10_000
  const ts = useTimeseries({
    device_id: deviceId,
    from: new Date(to - WINDOW_MS).toISOString(),
    to: new Date(to).toISOString(),
    metrics: METRICS,
    step: 1,
    refetchInterval: 10_000,
    keepPrevious: true,
  })
  const body = (render: () => React.ReactNode) =>
    ts.isPending ? <Loading /> : ts.isError ? <ErrorBox error={ts.error} onRetry={() => void ts.refetch()} /> : ts.data.points.length === 0 ? <Empty>No samples in the last 10 minutes.</Empty> : render()
  return (
    <>
      <Card>
        <CardHeader title="Traffic, last 10 minutes" />
        <div className="p-2">{body(() => ts.data && <Chart option={trafficOption(ts.data)} />)}</div>
      </Card>
      <Card>
        <CardHeader title="Anomaly score (Model A)" />
        <div className="p-2">{body(() => ts.data && <Chart option={scoreOption(ts.data, threshold)} />)}</div>
      </Card>
    </>
  )
}

function LatestAlerts({ deviceId }: { deviceId: number }) {
  const q = useAlerts({ device_id: deviceId, limit: 10, offset: 0 })
  return (
    <Card>
      <CardHeader
        title="Latest alerts"
        actions={<Link to={`/alerts?device_id=${deviceId}`} className="text-xs text-primary hover:underline">All alerts</Link>}
      />
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorBox error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.items.length === 0 ? (
        <Empty>No alerts for this sensor.</Empty>
      ) : (
        <Table className="text-xs">
          <thead><tr><Th>Start</Th><Th>Types</Th><Th>Confidence</Th><Th>Status</Th></tr></thead>
          <tbody>
            {q.data.items.map((a) => (
              <tr key={a.id} className="hover:bg-muted/50">
                <Td className="whitespace-nowrap"><Link className="text-primary hover:underline" to={`/alerts/${a.id}`}>{formatDateTime(a.start)}</Link></Td>
                <Td>{a.types.join(', ')}</Td>
                <Td><ConfidenceBadge confidence={a.confidence} /></Td>
                <Td><StatusChip status={a.status} /></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  )
}
