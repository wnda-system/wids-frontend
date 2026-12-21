import { Link } from 'react-router-dom'
import type { EChartsOption } from 'echarts'
import { useAlerts, useOverview } from '@/api/hooks'
import type { AlertFilters, Confidence, Overview as OverviewData } from '@/api/types'
import { ConfidenceBadge } from '@/components/badges'
import { Chart } from '@/components/Chart'
import { Empty, ErrorBox, Loading } from '@/components/states'
import { Card, CardHeader } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { formatDateTime, formatDay, formatNumber, formatTime } from '@/lib/format'

const LATEST: AlertFilters = { status: 'open', limit: 10, offset: 0 }

function Kpi({ label, value, children }: { label: string; value: React.ReactNode; children?: React.ReactNode }) {
  return (
    <Card className="p-3">
      <div className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      {children && <div className="mt-1.5 flex flex-wrap gap-1">{children}</div>}
    </Card>
  )
}

const barBase = { type: 'bar' as const, itemStyle: { color: '#22d3ee', borderRadius: [2, 2, 0, 0] }, barMaxWidth: 22 }

function hourlyOption(o: OverviewData): EChartsOption {
  return {
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: o.alerts_hourly_24h.map((p) => formatTime(p.t)) },
    yAxis: { type: 'value', minInterval: 1 },
    series: [{ ...barBase, data: o.alerts_hourly_24h.map((p) => p.count) }],
  }
}
function dailyOption(o: OverviewData): EChartsOption {
  return {
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: o.alerts_daily_7d.map((p) => formatDay(p.t)) },
    yAxis: { type: 'value', minInterval: 1 },
    series: [{ ...barBase, data: o.alerts_daily_7d.map((p) => p.count) }],
  }
}
function typesOption(o: OverviewData): EChartsOption {
  const rows = [...o.top_types_7d].reverse() // largest on top
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 8, right: 24, top: 8, bottom: 8, containLabel: true },
    xAxis: { type: 'value', minInterval: 1 },
    yAxis: { type: 'category', data: rows.map((r) => r.key) },
    series: [
      {
        type: 'bar',
        data: rows.map((r) => r.count),
        itemStyle: { color: '#f59e0b', borderRadius: [0, 2, 2, 0] },
        barMaxWidth: 16,
      },
    ],
  }
}

export default function Overview() {
  const ov = useOverview()
  const latest = useAlerts(LATEST)

  if (ov.isPending) return <Loading />
  if (ov.isError) return <ErrorBox error={ov.error} onRetry={() => void ov.refetch()} />
  const o = ov.data

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold">Overview</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Open alerts" value={formatNumber(o.open_alerts)}>
          {o.open_by_confidence.map((c) => (
            <span key={c.key} className="inline-flex items-center gap-1 text-[11px]">
              <ConfidenceBadge confidence={c.key as Confidence} />
              <span className="tabular-nums">{c.count}</span>
            </span>
          ))}
        </Kpi>
        <Kpi label="Alerts (24 h)" value={formatNumber(o.alerts_24h)} />
        <Kpi label="Sensors online" value={`${o.devices_online} / ${o.devices_total}`} />
        <Kpi label="Frames / s" value={formatNumber(o.frames_per_sec, 1)} />
        <Kpi label="New APs (24 h)" value={formatNumber(o.new_aps_24h)} />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader title="Alerts per hour (24 h)" />
          <div className="p-2"><Chart option={hourlyOption(o)} /></div>
        </Card>
        <Card>
          <CardHeader title="Alerts per day (7 d)" />
          <div className="p-2"><Chart option={dailyOption(o)} /></div>
        </Card>
      </div>
      <Card>
        <CardHeader title="Top attack types (7 d)" />
        <div className="p-2">
          {o.top_types_7d.length === 0 ? <Empty>No alerts in the last 7 days.</Empty> : <Chart option={typesOption(o)} height={Math.max(140, o.top_types_7d.length * 28 + 40)} />}
        </div>
      </Card>

      <Card>
        <CardHeader title="Latest open alerts" actions={<Link to="/alerts?status=open" className="text-xs text-primary hover:underline">View all</Link>} />
        {latest.isPending ? (
          <Loading />
        ) : latest.isError ? (
          <ErrorBox error={latest.error} onRetry={() => void latest.refetch()} />
        ) : latest.data.items.length === 0 ? (
          <Empty>No open alerts.</Empty>
        ) : (
          <Table>
            <thead>
              <tr><Th>Start</Th><Th>Device</Th><Th>Types</Th><Th>Confidence</Th><Th className="text-right">Peak</Th></tr>
            </thead>
            <tbody>
              {latest.data.items.map((a) => (
                <tr key={a.id} className="hover:bg-muted/50">
                  <Td className="whitespace-nowrap"><Link className="text-primary hover:underline" to={`/alerts/${a.id}`}>{formatDateTime(a.start)}</Link></Td>
                  <Td>{a.device_name}</Td>
                  <Td>{a.types.join(', ')}</Td>
                  <Td><ConfidenceBadge confidence={a.confidence} /></Td>
                  <Td className="text-right tabular-nums">{a.peak_score == null ? '-' : a.peak_score.toFixed(2)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  )
}

