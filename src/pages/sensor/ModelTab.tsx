import type { BrainStatus, DetectorRule, PendingAp, SensorStatus, ShadowModel } from '@/api/types'
import { Empty } from '@/components/states'
import { Card, CardHeader } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { formatDateTime, formatNumber, formatRelative } from '@/lib/format'
import { cn } from '@/lib/utils'
import { humanise, Pill, secToMs, Stat, StatGrid, type Tone } from './shared'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function ModelTab({ status, now }: { status: SensorStatus; now: number }) {
  const pending = status.pending_aps ?? []
  const shadows = (status.shadow_models ?? []).filter((m) => m.state !== 'not_configured')
  return (
    <div className="space-y-4">
      <BrainCard brain={status.brain} hasDetector={!!status.detector} now={now} />
      <CoverageCard grid={status.brain?.coverage_grid} />
      <RulesCard status={status} />
      {shadows.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          {shadows.map((m) => (
            <ShadowCard key={m.key} model={m} now={now} />
          ))}
        </div>
      )}
      {pending.length > 0 && <PendingCard aps={pending} />}
    </div>
  )
}

function powerTone(p: number): { stroke: string; text: string } {
  if (p >= 95) return { stroke: 'stroke-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' }
  if (p >= 50) return { stroke: 'stroke-primary', text: 'text-primary' }
  return { stroke: 'stroke-amber-500', text: 'text-amber-600 dark:text-amber-400' }
}

function Gauge({ power, level }: { power: number; level: string }) {
  const v = Math.max(0, Math.min(100, power))
  const r = 52
  const c = 2 * Math.PI * r
  const t = powerTone(v)
  return (
    <div className="relative size-36 shrink-0">
      <svg viewBox="0 0 128 128" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="64" cy="64" r={r} fill="none" strokeWidth="12" className="stroke-muted" />
        <circle cx="64" cy="64" r={r} fill="none" strokeWidth="12" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} className={t.stroke} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn('text-2xl font-semibold tabular-nums', t.text)}>{formatNumber(power, 1)}%</span>
        <span className="text-xs text-muted-foreground">{level}</span>
      </div>
    </div>
  )
}

function Bar({ label, value, extra }: { label: string; value: number | undefined; extra?: string }) {
  const v = value == null ? null : Math.max(0, Math.min(100, value))
  return (
    <div>
      <div className="flex justify-between gap-2 text-xs">
        <span>{label}{extra}</span>
        <span className="tabular-nums">{v == null ? '-' : `${formatNumber(v, 1)}%`}</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded bg-muted" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v ?? undefined}>
        <div className="h-full rounded bg-primary" style={{ width: `${v ?? 0}%` }} />
      </div>
    </div>
  )
}

function trustLine(b: BrainStatus): { tone: Tone; text: string } {
  if (!b.a_trusted) return { tone: 'grey', text: 'Model A still learning - its alerts are shown as low confidence' }
  if (b.a_distrust_since == null) return { tone: 'green', text: 'Model A trusted' }
  return { tone: 'amber', text: `Model A trusted - criteria failing since ${formatDateTime(secToMs(b.a_distrust_since))} (revoked after 24 h)` }
}

function BrainCard({ brain, hasDetector, now }: { brain: BrainStatus | undefined; hasDetector: boolean; now: number }) {
  if (!brain || (!hasDetector && !brain.train_windows)) {
    return (
      <Card>
        <CardHeader title="Brain Power" />
        <Empty>no model yet</Empty>
      </Card>
    )
  }
  const trust = trustLine(brain)
  const fa = brain.fa_events_per_hour != null ? ` · median ${formatNumber(brain.fa_events_per_hour, 1)}/h` : ''
  const tw = brain.train_windows
  const lastFit = secToMs(brain.last_fit)
  const next = brain.next_retrain_in == null ? '-' : `in ${Math.ceil(brain.next_retrain_in / 60)} min`
  return (
    <Card>
      <CardHeader title="Brain Power" />
      <div className="flex flex-col gap-4 p-3 sm:flex-row sm:items-center">
        <Gauge power={brain.power} level={brain.level} />
        <div className="min-w-0 flex-1 space-y-2.5">
          <Bar label="Coverage of the week (50%)" value={brain.coverage} />
          <Bar label="Threshold stability (25%)" value={brain.stability} />
          <Bar label="False alarms on unseen data (25%)" value={brain.fa_score} extra={fa} />
        </div>
      </div>
      <div className="px-3 pb-1"><Pill tone={trust.tone} className="whitespace-normal leading-snug">{trust.text}</Pill></div>
      <StatGrid>
        <Stat label="Baseline data" value={brain.hours_of_data == null ? '-' : `${formatNumber(brain.hours_of_data, 1)} h`} />
        <Stat label="Fitted on" value={tw == null ? '-' : `${formatNumber(tw)} s (${formatNumber(tw / 3600, 1)} h)`} />
        <Stat label="Training policy" value={brain.train_policy ?? '-'} />
        <Stat label="Last refit" value={lastFit == null ? '-' : `${formatDateTime(lastFit)} (${formatRelative(lastFit, now)})`} />
        <Stat label="Next refit" value={next} />
        <Stat label="Learning" value={brain.learning_paused == null ? '-' : brain.learning_paused ? 'paused' : 'active'} />
      </StatGrid>
    </Card>
  )
}

function CoverageCard({ grid }: { grid: number[][] | undefined }) {
  const rows = grid && grid.length > 0 ? grid : null
  return (
    <Card>
      <CardHeader title="Baseline coverage by hour" />
      {!rows ? (
        <Empty>No coverage data yet.</Empty>
      ) : (
        <div className="p-3">
          <p className="sr-only">
            {`Baseline coverage by weekday and hour. ${rows
              .slice(0, 7)
              .map((r, d) => `${DAYS[d]}: average ${Math.round((r.reduce((a, b) => a + b, 0) / Math.max(1, r.length)) * 100)}%`)
              .join(', ')}.`}
          </p>
          <div className="overflow-x-auto">
            <div role="img" aria-label="Baseline coverage heatmap" className="grid min-w-[420px] gap-px" style={{ gridTemplateColumns: '2.25rem repeat(24, minmax(0, 1fr))' }}>
              <div />
              {Array.from({ length: 24 }, (_, h) => (
                <div key={h} className="text-[10px] text-muted-foreground">{h % 6 === 0 ? String(h).padStart(2, '0') : ''}</div>
              ))}
              {rows.slice(0, 7).map((row, d) => (
                <div key={d} className="contents">
                  <div className="pr-1 text-[11px] leading-5 text-muted-foreground">{DAYS[d]}</div>
                  {Array.from({ length: 24 }, (_, h) => {
                    const v = Math.max(0, Math.min(1, row[h] ?? 0))
                    return (
                      <div
                        key={h}
                        title={`${DAYS[d]} ${String(h).padStart(2, '0')}:00 - ${Math.round(v * 100)}%`}
                        className="h-5 rounded-[2px] border border-border bg-primary"
                        style={{ opacity: 0.08 + v * 0.92 }}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">A full cell means at least 30 minutes of data.</p>
        </div>
      )}
    </Card>
  )
}

type RuleRow = DetectorRule & { kind: 'single' | 'flood' }

function RuleTable({ rows }: { rows: RuleRow[] }) {
  return (
    <Table className="text-xs">
      <thead>
        <tr><Th>Feature</Th><Th>Meaning</Th><Th>Limit</Th></tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={`${r.kind}:${r.feature}`}>
            <Td className="font-mono">{r.feature}</Td>
            <Td>{r.meaning}</Td>
            <Td className="tabular-nums">{r.kind === 'single' ? 'Alerts on first occurrence' : r.limit == null ? '-' : `> ${formatNumber(r.limit, 2)}`}</Td>
          </tr>
        ))}
      </tbody>
    </Table>
  )
}

function RulesCard({ status }: { status: SensorStatus }) {
  const d = status.detector
  const ssids = status.brain?.protected_ssids ?? []
  const rules: RuleRow[] = d
    ? [
        ...d.single_occurrence.map((r) => ({ ...r, kind: 'single' as const })),
        ...d.flood_limits.map((r) => ({ ...r, kind: 'flood' as const })),
      ]
    : []
  return (
    <Card>
      <CardHeader title="Detection rules" />
      {!d ? (
        <Empty>No detector information yet.</Empty>
      ) : (
        <div className="space-y-3 p-3">
          <StatGridInline>
            <Stat label="Model A threshold" value={d.a_threshold.toFixed(2)} />
            <Stat label="Threshold source" value={d.a_threshold_source ?? '-'} />
          </StatGridInline>
          <div>
            <h3 className="mb-1 text-xs font-semibold">Detector B rules</h3>
            {rules.length === 0 ? <Empty>No rules.</Empty> : <RuleTable rows={rules} />}
          </div>
          <div>
            <h3 className="mb-1 text-xs font-semibold">Protected SSIDs</h3>
            {ssids.length === 0 ? (
              <span className="text-muted-foreground">-</span>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {ssids.map((s, i) => (
                  <span key={i} className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs whitespace-pre">{s}</span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  )
}

function StatGridInline({ children }: { children: React.ReactNode }) {
  return <dl className="grid grid-cols-2 gap-x-3 gap-y-2">{children}</dl>
}

const STATE: Record<ShadowModel['state'], { tone: Tone; label: string }> = {
  running: { tone: 'green', label: 'running' },
  failing: { tone: 'red', label: 'failing' },
  waiting: { tone: 'amber', label: 'waiting' },
  not_configured: { tone: 'grey', label: 'not configured' },
}
const SHADOW_NAME: Record<ShadowModel['key'], string> = { lightgbm: 'LightGBM', model_c: 'Model C' }

function ShadowCard({ model: m, now }: { model: ShadowModel; now: number }) {
  const st = STATE[m.state]
  const classes = Object.entries(m.by_class_24h ?? {}).sort((a, b) => b[1] - a[1])
  const total = classes.reduce((a, [, n]) => a + n, 0)
  const stats = Object.entries(m.stats ?? {})
  const lastRun = secToMs(m.last_run)
  return (
    <Card>
      <CardHeader
        title={SHADOW_NAME[m.key]}
        actions={
          <span className="flex gap-1.5">
            <Pill tone="primary">SHADOW</Pill>
            <Pill tone={st.tone}>{st.label}</Pill>
          </span>
        }
      />
      <p className="px-3 pt-2 text-xs text-muted-foreground">Shadow mode: results are recorded for comparison and never create alerts.</p>
      <StatGrid>
        <Stat label="Model" value={m.model ? `${m.model}${m.revision ? ` @ ${m.revision}` : ''}` : '-'} />
        <Stat label="Last run" value={lastRun == null ? '-' : `${formatDateTime(lastRun)} (${formatRelative(lastRun, now)})`} />
        <Stat label="Windows (24 h)" value={formatNumber(m.windows_24h)} />
        <Stat label="Non-normal share (24 h)" value={m.non_normal_share_24h == null ? '-' : `${formatNumber(m.non_normal_share_24h * 100, 2)}%`} />
      </StatGrid>
      {m.last_error && (
        <div className="mx-3 mb-3 rounded border border-red-500/40 bg-red-500/10 px-2 py-1 text-xs text-red-600 break-words dark:text-red-400">
          {m.last_error}{m.last_error_at != null && ` (${formatDateTime(secToMs(m.last_error_at))})`}
        </div>
      )}
      {stats.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-t p-3 sm:grid-cols-3">
          {stats.map(([k, v]) => <Stat key={k} label={humanise(k)} value={formatNumber(v, 2)} />)}
        </dl>
      )}
      <div className="border-t">
        {classes.length === 0 ? (
          <Empty>No classified windows in the last 24 h.</Empty>
        ) : (
          <Table className="text-xs">
            <thead><tr><Th>Class</Th><Th className="text-right">Count (24 h)</Th><Th className="text-right">Share</Th></tr></thead>
            <tbody>
              {classes.map(([k, n]) => (
                <tr key={k}>
                  <Td>{k}</Td>
                  <Td className="text-right tabular-nums">{formatNumber(n)}</Td>
                  <Td className="text-right tabular-nums">{total ? `${formatNumber((n / total) * 100, 3)}%` : '-'}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </Card>
  )
}

function PendingCard({ aps }: { aps: PendingAp[] }) {
  return (
    <Card>
      <CardHeader title="New access points waiting for approval" />
      <Table className="text-xs">
        <thead>
          <tr><Th>BSSID</Th><Th>SSIDs</Th><Th>Signal</Th><Th>Heard (seconds)</Th><Th>First seen</Th><Th>Last seen</Th><Th>MAC type</Th></tr>
        </thead>
        <tbody>
          {aps.map((a) => (
            <tr key={a.bssid}>
              <Td className="font-mono">{a.bssid}</Td>
              <Td className="whitespace-pre">{a.ssids.join(', ') || '-'}</Td>
              <Td className="tabular-nums">{a.signal == null ? '-' : `${formatNumber(a.signal, 0)} dBm`}</Td>
              <Td className="tabular-nums">{formatNumber(a.seconds)}</Td>
              <Td className="whitespace-nowrap">{formatDateTime(secToMs(a.first_seen))}</Td>
              <Td className="whitespace-nowrap">{formatDateTime(secToMs(a.last_seen))}</Td>
              <Td>{a.local_admin ? <Pill tone="red">random</Pill> : <Pill>vendor</Pill>}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <p className="px-3 py-2 text-xs text-muted-foreground">Approval is still done on the sensor&apos;s own page.</p>
    </Card>
  )
}
