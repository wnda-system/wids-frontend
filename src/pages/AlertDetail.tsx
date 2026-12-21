import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { EChartsOption } from 'echarts'
import { blobDownloadUrl, errorText } from '@/api/client'
import { useAlert, useEvidence, useSetAlertStatus, useTimeseries } from '@/api/hooks'
import type { AlertDetail, AlertStatus } from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { ConfidenceBadge, StatusChip } from '@/components/badges'
import { Chart } from '@/components/Chart'
import { Empty, ErrorBox, Loading } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/input'
import { Table, Td, Th } from '@/components/ui/table'
import { timeseriesOption } from '@/lib/charts'
import { formatBytes, formatDateTime, formatDuration, formatTime } from '@/lib/format'

const BASE_METRICS = ['frames', 'deauth', 'probe_req', 'a_score']
const MAX_METRICS = 8
const PAD_MS = 5 * 60_000

const ACTIONS: Record<AlertStatus, { to: AlertStatus; label: string; danger?: boolean }[]> = {
  open: [
    { to: 'acknowledged', label: 'Acknowledge' },
    { to: 'resolved', label: 'Resolve' },
    { to: 'false_positive', label: 'False positive' },
  ],
  acknowledged: [
    { to: 'resolved', label: 'Resolve' },
    { to: 'false_positive', label: 'False positive' },
    { to: 'open', label: 'Reopen' },
  ],
  resolved: [{ to: 'open', label: 'Reopen' }],
  false_positive: [{ to: 'open', label: 'Reopen' }],
}

export default function AlertDetailPage() {
  const id = Number(useParams().id)
  const q = useAlert(id)
  if (!Number.isFinite(id)) return <ErrorBox error={new Error('Invalid alert id')} />
  if (q.isPending) return <Loading />
  if (q.isError) return <ErrorBox error={q.error} onRetry={() => void q.refetch()} />
  return <Detail alert={q.data} />
}

function Detail({ alert }: { alert: AlertDetail }) {
  const { isAdmin } = useAuth()
  const evidence = useEvidence(alert.id)
  const featureEntries = Object.entries(alert.features)
  const newBssids = Array.isArray(alert.details.new_bssids) ? (alert.details.new_bssids as string[]) : []
  const otherDetails = Object.entries(alert.details).filter(([k]) => k !== 'new_bssids')

  return (
    <div className="space-y-4">
      <div>
        <Link to="/alerts" className="text-xs text-muted-foreground hover:underline">&larr; Alerts</Link>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h1 className="text-lg font-semibold">{alert.types.join(', ') || 'Alert'}</h1>
          <ConfidenceBadge confidence={alert.confidence} />
          <StatusChip status={alert.status} />
        </div>
      </div>

      <Card className="grid grid-cols-2 gap-x-6 gap-y-2 p-3 md:grid-cols-4">
        <Meta label="Detector" value={alert.detector} />
        <Meta label="Device" value={alert.device_name} />
        <Meta label="Start" value={formatDateTime(alert.start)} />
        <Meta label="End" value={formatDateTime(alert.end)} />
        <Meta label="Duration" value={formatDuration(alert.seconds)} />
        <Meta label="Peak score" value={alert.peak_score == null ? '-' : alert.peak_score.toFixed(3)} />
        <Meta label="Event" value={alert.edge_event_id} mono />
        <Meta label="Updated" value={formatDateTime(alert.updated_at)} />
      </Card>

      {isAdmin && <StatusControls alert={alert} />}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Explanation" />
          {alert.explain.length === 0 ? (
            <Empty>No explanation recorded.</Empty>
          ) : (
            <ul className="list-disc space-y-1 py-2 pr-3 pl-7">
              {alert.explain.map((l, i) => <li key={i}>{l}</li>)}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="Features" />
          {featureEntries.length === 0 ? (
            <Empty>No features.</Empty>
          ) : (
            <Table>
              <thead><tr><Th>Feature</Th><Th className="text-right">Value</Th></tr></thead>
              <tbody>
                {featureEntries.map(([k, v]) => (
                  <tr key={k}><Td className="font-mono">{k}</Td><Td className="text-right tabular-nums">{Number(v.toFixed(4))}</Td></tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </div>

      {(newBssids.length > 0 || otherDetails.length > 0) && (
        <Card>
          <CardHeader title="Details" />
          <div className="space-y-2 p-3">
            {newBssids.length > 0 && (
              <div>
                <div className="mb-1 text-xs text-muted-foreground">new_bssids</div>
                <div className="flex flex-wrap gap-2">
                  {newBssids.map((b) => (
                    <Link key={b} to={`/access-points?q=${encodeURIComponent(b)}`} className="rounded border px-1.5 py-0.5 font-mono text-primary hover:bg-muted">{b}</Link>
                  ))}
                </div>
              </div>
            )}
            {otherDetails.map(([k, v]) => (
              <div key={k}>
                <div className="mb-1 text-xs text-muted-foreground">{k}</div>
                <pre className="overflow-x-auto rounded bg-muted p-2 font-mono text-xs">{typeof v === 'string' ? v : JSON.stringify(v, null, 2)}</pre>
              </div>
            ))}
          </div>
        </Card>
      )}

      <AlertChart alert={alert} />

      <Card>
        <CardHeader title={`Evidence (${alert.evidence_count})`} />
        {evidence.isPending ? (
          <Loading />
        ) : evidence.isError ? (
          <ErrorBox error={evidence.error} onRetry={() => void evidence.refetch()} />
        ) : evidence.data.length === 0 ? (
          <Empty>No evidence files uploaded.</Empty>
        ) : (
          <Table>
            <thead><tr><Th>Chunk</Th><Th>Window</Th><Th className="text-right">Size</Th><Th>SHA-256</Th><Th>Expires</Th><Th /></tr></thead>
            <tbody>
              {evidence.data.map((b) => (
                <tr key={b.id}>
                  <Td className="font-mono">{b.chunk_id ?? `blob ${b.id}`}</Td>
                  <Td className="whitespace-nowrap">{formatTime(b.start)} - {formatTime(b.end)}</Td>
                  <Td className="text-right tabular-nums">{formatBytes(b.size)}</Td>
                  <Td className="font-mono text-xs" title={b.sha256}>{b.sha256.slice(0, 12)}...</Td>
                  <Td className="whitespace-nowrap">{b.expires_at ? formatDateTime(b.expires_at) : '-'}</Td>
                  <Td><a className="text-primary hover:underline" href={blobDownloadUrl(b.id)} download>Download</a></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Card>
        <CardHeader title="Action history" />
        {alert.actions.length === 0 ? (
          <Empty>No actions yet.</Empty>
        ) : (
          <Table>
            <thead><tr><Th>When</Th><Th>User</Th><Th>Change</Th><Th>Comment</Th></tr></thead>
            <tbody>
              {alert.actions.map((a) => (
                <tr key={a.id}>
                  <Td className="whitespace-nowrap">{formatDateTime(a.at)}</Td>
                  <Td>{a.username}</Td>
                  <Td className="whitespace-nowrap"><StatusChip status={a.from_status} /> &rarr; <StatusChip status={a.to_status} /></Td>
                  <Td>{a.comment ?? ''}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  )
}

function Meta({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className={mono ? 'truncate font-mono text-xs' : 'truncate'} title={value}>{value}</div>
    </div>
  )
}

function StatusControls({ alert }: { alert: AlertDetail }) {
  const mutation = useSetAlertStatus(alert.id)
  const [pending, setPending] = useState<{ to: AlertStatus; label: string } | null>(null)
  const [comment, setComment] = useState('')

  const close = () => {
    setPending(null)
    setComment('')
    mutation.reset()
  }
  const submit = () => {
    if (!pending) return
    mutation.mutate(
      { status: pending.to, comment: comment.trim() || undefined },
      { onSuccess: close },
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground">Set status:</span>
      {ACTIONS[alert.status].map((a) => (
        <Button key={a.to} size="sm" onClick={() => setPending(a)}>{a.label}</Button>
      ))}
      <Dialog
        open={pending !== null}
        title={pending?.label ?? ''}
        onClose={close}
        footer={
          <>
            <Button onClick={close}>Cancel</Button>
            <Button variant="primary" onClick={submit} disabled={mutation.isPending}>Confirm</Button>
          </>
        }
      >
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Comment (optional)</span>
          <Textarea rows={3} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} />
        </label>
        {mutation.isError && <div role="alert" className="text-red-600 dark:text-red-400">{errorText(mutation.error)}</div>}
      </Dialog>
    </div>
  )
}

function AlertChart({ alert }: { alert: AlertDetail }) {
  const metrics = useMemo(() => {
    const extra = Object.keys(alert.features).filter((k) => !BASE_METRICS.includes(k))
    return [...BASE_METRICS, ...extra].slice(0, MAX_METRICS)
  }, [alert.features])

  const startMs = Date.parse(alert.start)
  const endMs = Date.parse(alert.end)
  const from = new Date(startMs - PAD_MS).toISOString()
  const to = new Date(endMs + PAD_MS).toISOString()
  const ts = useTimeseries({ device_id: alert.device_id, from, to, metrics })

  const option = useMemo<EChartsOption | null>(
    () => (ts.data ? timeseriesOption(ts.data, { window: [startMs, endMs] }) : null),
    [ts.data, startMs, endMs],
  )

  return (
    <Card>
      <CardHeader title="Timeseries (alert window +/- 5 min)" />
      <div className="p-2">
        {ts.isPending ? <Loading /> : ts.isError ? <ErrorBox error={ts.error} onRetry={() => void ts.refetch()} /> : ts.data.points.length === 0 ? <Empty>No samples in this window.</Empty> : option && <Chart option={option} height={300} />}
      </div>
    </Card>
  )
}
