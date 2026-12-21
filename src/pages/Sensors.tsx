import { Link } from 'react-router-dom'
import { useDevices } from '@/api/hooks'
import type { Device } from '@/api/types'
import { OnlineBadge } from '@/components/badges'
import { Empty, ErrorBox, Loading } from '@/components/states'
import { Card } from '@/components/ui/card'
import { formatNumber, formatRelative, formatUptime } from '@/lib/format'
import { useNow } from '@/lib/hooks'
import { Pill, Stat } from './sensor/shared'

export default function Sensors() {
  const devices = useDevices()
  const now = useNow(30_000)

  if (devices.isPending) return <Loading />
  if (devices.isError) return <ErrorBox error={devices.error} onRetry={() => void devices.refetch()} />
  if (devices.data.length === 0) return <Empty>No sensors registered yet.</Empty>

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold">Sensors</h1>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {devices.data.map((d) => (
          <SensorCard key={d.id} device={d} now={now} />
        ))}
      </div>
    </div>
  )
}

function SensorCard({ device, now }: { device: Device; now: number }) {
  const hb = device.last_heartbeat
  return (
    <Link to={`/sensors/${device.id}`} className="block rounded-lg focus-visible:outline-2 focus-visible:outline-primary">
      <Card className="h-full transition-colors hover:border-primary/60">
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
          <span className="min-w-0 truncate font-semibold">{device.name}</span>
          <OnlineBadge online={device.online} />
        </div>
        <div className="px-3 py-2 text-xs text-muted-foreground">Last seen {formatRelative(device.last_seen, now)}</div>
        {hb ? (
          <>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 px-3 pb-3 sm:grid-cols-3">
              <Stat label="Detection" value={<Pill tone={hb.running ? 'green' : 'amber'}>{hb.running ? 'running' : 'paused'}</Pill>} />
              {hb.channel && <Stat label="Channel" value={hb.channel} />}
              {hb.uptime_s != null && <Stat label="Uptime" value={formatUptime(hb.uptime_s)} />}
              {hb.disk_free_gb != null && <Stat label="Disk free" value={`${formatNumber(hb.disk_free_gb, 1)} GB`} />}
              {hb.model_trusted != null && <Stat label="Model trusted" value={hb.model_trusted ? 'yes' : 'no'} />}
            </dl>
            {hb.error && (
              <div className="mx-3 mb-3 rounded border border-red-500/40 bg-red-500/10 px-2 py-1 text-xs break-words text-red-600 dark:text-red-400">{hb.error}</div>
            )}
          </>
        ) : (
          <div className="px-3 pb-3 text-muted-foreground">No heartbeat received yet.</div>
        )}
      </Card>
    </Link>
  )
}
