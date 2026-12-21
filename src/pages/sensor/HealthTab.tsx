import type { Device, SensorStatus } from '@/api/types'
import { Empty } from '@/components/states'
import { Card, CardHeader } from '@/components/ui/card'
import { formatNumber, formatUptime } from '@/lib/format'
import { Stat, StatGrid } from './shared'

type Row = [string, string | null]

function rows(d: Device, status: SensorStatus | undefined): Row[] {
  const h = d.last_heartbeat
  if (!h) return []
  const n = (v: number | null | undefined, digits: number, unit = ''): string | null =>
    v == null ? null : `${formatNumber(v, digits)}${unit}`
  const yn = (b: boolean | null | undefined): string | null => (b == null ? null : b ? 'yes' : 'no')
  const all: Row[] = [
    ['Detection', h.running ? 'running' : 'paused'],
    ['Interface', h.iface ?? null],
    ['Channel', h.channel ?? null],
    ['CPU', n(h.cpu_percent, 1, ' %')],
    ['Temp', n(h.temp_c, 1, ' C')],
    ['Disk free', n(h.disk_free_gb, 1, ' GB')],
    ['Raw dir', n(h.raw_dir_mb, 0, ' MB')],
    ['Uptime', h.uptime_s == null ? null : formatUptime(h.uptime_s)],
    ['Frames total', n(h.frames_total, 0)],
    ['Restarts', n(h.restarts, 0)],
    ['Clock offset', n(h.clock_offset_ms, 0, ' ms')],
    ['Spool pending', n(h.spool_pending, 0)],
    ['DFS warning', yn(h.dfs_warning)],
    ['Model ready', yn(h.model_ready)],
    ['Model trusted', yn(h.model_trusted)],
    ['Software', h.software_version ?? null],
    ['Model version', h.model_version ?? null],
    ['Raw file', status?.raw_file ?? null],
  ]
  return all.filter(([, v]) => v != null && v !== '')
}

export function HealthTab({ device, status }: { device: Device; status: SensorStatus | undefined }) {
  const list = rows(device, status)
  const log = status?.log ?? []
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Sensor health" />
        {list.length === 0 ? (
          <Empty>No heartbeat received yet.</Empty>
        ) : (
          <StatGrid>
            {list.map(([k, v]) => <Stat key={k} label={k} value={v} />)}
          </StatGrid>
        )}
      </Card>
      <Card>
        <CardHeader title="Sensor log" />
        {log.length === 0 ? (
          <Empty>No log lines.</Empty>
        ) : (
          <pre tabIndex={0} className="max-h-72 overflow-auto p-3 font-mono text-xs break-words whitespace-pre-wrap">{log.join('\n')}</pre>
        )}
      </Card>
    </div>
  )
}
