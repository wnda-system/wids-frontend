import type { TrainingInfo } from '@/api/types'
import { Empty } from '@/components/states'
import { Card, CardHeader } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { formatBytes, formatDateTime, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Pill, secToMs, Stat, StatGrid } from './shared'

type Day = TrainingInfo['days'][number]
const hours = (s: number) => formatNumber(s / 3600, 1)
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function TrainingTab({ training: t, now }: { training: TrainingInfo; now: number }) {
  const selected = t.selected_seconds
  const held = selected == null || t.trained_on == null ? null : Math.max(0, selected - t.trained_on)
  const daysUsed = t.days.filter((d) => d.selected > 0).length
  const pauseMs = secToMs(t.policy.pause_until)
  const paused = t.paused ?? (pauseMs != null && pauseMs > now)
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Summary" />
        <StatGrid>
          <Stat label="Policy" value={t.policy_text ?? t.policy.mode} />
          <Stat label="Learning" value={paused ? `paused${pauseMs != null ? ` until ${formatDateTime(pauseMs)}` : ''}` : 'active'} />
          <Stat label="Selected data" value={selected == null ? '-' : `${hours(selected)} h`} />
          <Stat label="Fitted on" value={t.trained_on == null ? '-' : `${hours(t.trained_on)} h`} />
          <Stat label="Held out / not fitted" value={held == null ? '-' : `${hours(held)} h`} hint="Newest data kept aside to calibrate the threshold" />
          <Stat label="Week coverage" value={t.coverage == null ? '-' : `${formatNumber(t.coverage, 1)}%`} />
          <Stat label="Days used" value={`${daysUsed} / ${t.days.length}`} />
        </StatGrid>
      </Card>
      <DaysCard days={t.days} />
      <Card>
        <CardHeader title="Never train on these periods" />
        {t.policy.excludes.length === 0 ? (
          <Empty>None.</Empty>
        ) : (
          <Table className="text-xs">
            <thead><tr><Th>Start</Th><Th>End</Th><Th>Reason</Th><Th>Auto</Th></tr></thead>
            <tbody>
              {t.policy.excludes.map((e, i) => (
                <tr key={i}>
                  <Td className="whitespace-nowrap">{formatDateTime(secToMs(e.start))}</Td>
                  <Td className="whitespace-nowrap">{formatDateTime(secToMs(e.end))}</Td>
                  <Td>{e.reason || '-'}</Td>
                  <Td>{e.auto ? <Pill tone="amber">auto</Pill> : 'manual'}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <RetentionCard t={t} />
      <p className="text-xs text-muted-foreground">Training runs on the sensor. Settings can be changed on the sensor&apos;s own page.</p>
    </div>
  )
}

const retention = (r: { enabled: boolean; days: number }) => (r.enabled ? `kept ${r.days} days` : 'kept forever (no limit)')

function RetentionCard({ t }: { t: TrainingInfo }) {
  const p = t.policy
  return (
    <Card>
      <CardHeader title="Data kept on the sensor" />
      <StatGrid>
        <Stat label="Raw frames" value={retention(p.raw_retention)} hint={`${formatNumber(t.raw_files)} files, ${t.raw_bytes == null ? '-' : formatBytes(t.raw_bytes)}`} />
        <Stat label="Per-second features" value={retention(p.feat_retention)} hint={t.features_bytes == null ? undefined : formatBytes(t.features_bytes)} />
        <Stat
          label={`Next cleanup would delete${t.cleanup_hour == null ? '' : ` (at ${String(t.cleanup_hour).padStart(2, '0')}:00)`}`}
          value={`${formatNumber(t.would_delete_files)} files, ${t.would_delete_bytes == null ? '-' : formatBytes(t.would_delete_bytes)}, ${formatNumber(t.would_delete_rows)} rows`}
        />
        <Stat label="Last cleanup day" value={t.last_cleanup_day ?? '-'} />
      </StatGrid>
    </Card>
  )
}

function dayTitle(d: Day): string {
  const parts = [`${d.date} - ${hours(d.seconds)} h of data`]
  if (d.flagged > 0) parts.push(`${formatNumber(d.flagged)} s flagged`)
  parts.push(d.selected > 0 ? 'used for training' : 'not used for training')
  return parts.join(', ')
}

/** Monday of the week containing the ISO date, as a UTC timestamp. */
function weekStart(d: Day): number {
  return Date.parse(`${d.date}T00:00:00Z`) - d.weekday * 86_400_000
}

function DaysCard({ days }: { days: Day[] }) {
  const weeks = new Map<number, Day[]>()
  for (const d of days) {
    const k = weekStart(d)
    weeks.set(k, [...(weeks.get(k) ?? []), d])
  }
  const ordered = [...weeks.entries()].sort((a, b) => b[0] - a[0])
  return (
    <Card>
      <CardHeader title="Training days" />
      {days.length === 0 ? (
        <Empty>No data days yet.</Empty>
      ) : (
        <div className="space-y-2 p-3">
          <div className="overflow-x-auto">
            <div className="min-w-[420px] space-y-1">
              <div className="grid grid-cols-[3rem_repeat(7,minmax(0,1fr))] gap-1 text-[10px] text-muted-foreground">
                <span />
                {WEEKDAYS.map((w) => <span key={w} className="text-center">{w}</span>)}
              </div>
              {ordered.map(([ws, ds], i) => {
                const m = new Date(ws).getUTCMonth()
                const prev = i > 0 ? new Date(ordered[i - 1][0]).getUTCMonth() : -1
                return (
                  <div key={ws} className="grid grid-cols-[3rem_repeat(7,minmax(0,1fr))] gap-1">
                    <span className="self-center text-[11px] text-muted-foreground">{m !== prev ? MONTHS[m] : ''}</span>
                    {Array.from({ length: 7 }, (_, wd) => {
                      const d = ds.find((x) => x.weekday === wd)
                      return d ? <DayCell key={wd} d={d} /> : <span key={wd} />
                    })}
                  </div>
                )
              })}
            </div>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1"><span className="size-3 rounded-sm border bg-primary/50" /> Fill = share of the day with data</span>
            <span className="flex items-center gap-1"><span className="size-3 rounded-sm border-2 border-primary" /> Used for training</span>
            <span className="flex items-center gap-1"><span className="size-3 rounded-sm border bg-red-500/70" /> Flagged (attack) seconds</span>
          </div>
        </div>
      )}
    </Card>
  )
}

function DayCell({ d }: { d: Day }) {
  const fill = Math.max(0, Math.min(1, d.seconds / 86_400))
  return (
    <div
      title={dayTitle(d)}
      aria-label={dayTitle(d)}
      className={cn('relative min-h-11 overflow-hidden rounded border bg-muted/40 px-1 py-0.5 text-[10px] leading-tight', d.selected > 0 && 'border-2 border-primary')}
    >
      <div className="absolute inset-x-0 bottom-0 bg-primary/30" style={{ height: `${fill * 100}%` }} />
      {d.flagged > 0 && <span className="absolute top-0.5 right-0.5 size-1.5 rounded-full bg-red-500" />}
      <div className="relative font-semibold">{Number(d.date.slice(8, 10))}</div>
      <div className="relative tabular-nums text-muted-foreground">{hours(d.seconds)} h</div>
    </div>
  )
}
