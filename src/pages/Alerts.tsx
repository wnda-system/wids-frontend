import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAlerts, useDevices } from '@/api/hooks'
import {
  ALERT_STATUSES,
  CONFIDENCES,
  DETECTORS,
  type AlertFilters,
  type AlertStatus,
  type Confidence,
  type Detector,
} from '@/api/types'
import { CONFIDENCE_LABEL, CONFIDENCE_TITLE, ConfidenceBadge, StatusChip } from '@/components/badges'
import { Pagination } from '@/components/Pagination'
import { Empty, ErrorBox, Loading } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'
import { Table, Td, Th } from '@/components/ui/table'
import { isFresh, useFreshVersion } from '@/live/highlight'
import { dayEndIso, dayStartIso, formatDateTime, formatDuration } from '@/lib/format'
import { useDebounced } from '@/lib/hooks'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 50
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

function oneOf<T extends string>(v: string | null, allowed: readonly T[]): T | undefined {
  return v && (allowed as readonly string[]).includes(v) ? (v as T) : undefined
}

export default function Alerts() {
  const [sp, setSp] = useSearchParams()
  const devices = useDevices()
  useFreshVersion()

  const status = oneOf<AlertStatus>(sp.get('status'), ALERT_STATUSES)
  const confidence = oneOf<Confidence>(sp.get('confidence'), CONFIDENCES)
  const detector = oneOf<Detector>(sp.get('detector'), DETECTORS)
  const type = sp.get('type') ?? ''
  const device = sp.get('device_id') ?? ''
  const fromDay = DAY_RE.test(sp.get('from') ?? '') ? sp.get('from')! : ''
  const toDay = DAY_RE.test(sp.get('to') ?? '') ? sp.get('to')! : ''
  const page = Math.max(0, Number(sp.get('page') ?? 0) || 0)

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in patch)) next.delete('page')
    setSp(next, { replace: true })
  }

  // Free text is debounced into the URL.
  const [typeInput, setTypeInput] = useState(type)
  const typeDebounced = useDebounced(typeInput)
  useEffect(() => {
    if (typeDebounced !== type) set({ type: typeDebounced.trim() || null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeDebounced])

  const filters: AlertFilters = {
    status,
    confidence,
    detector,
    type: type || undefined,
    device_id: device ? Number(device) : undefined,
    from: fromDay ? dayStartIso(fromDay) : undefined,
    to: toDay ? dayEndIso(toDay) : undefined,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  }
  const q = useAlerts(filters)
  const hasFilters = [status, confidence, detector, type, device, fromDay, toDay].some(Boolean)

  return (
    <div className="space-y-3">
      <h1 className="text-lg font-semibold">Alerts</h1>
      <Card className="flex flex-wrap items-end gap-2 p-3">
        <Filter label="Status">
          <Select value={status ?? ''} onChange={(e) => set({ status: e.target.value || null })}>
            <option value="">All</option>
            {ALERT_STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </Select>
        </Filter>
        <Filter label="Confidence">
          <Select value={confidence ?? ''} onChange={(e) => set({ confidence: e.target.value || null })}>
            <option value="">All</option>
            {CONFIDENCES.map((s) => <option key={s} value={s} title={CONFIDENCE_TITLE[s]}>{CONFIDENCE_LABEL[s]}</option>)}
          </Select>
        </Filter>
        <Filter label="Detector">
          <Select value={detector ?? ''} onChange={(e) => set({ detector: e.target.value || null })}>
            <option value="">All</option>
            {DETECTORS.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </Filter>
        <Filter label="Type">
          <Input placeholder="e.g. deauth" value={typeInput} onChange={(e) => setTypeInput(e.target.value)} className="w-40" />
        </Filter>
        <Filter label="Device">
          <Select value={device} onChange={(e) => set({ device_id: e.target.value || null })}>
            <option value="">All</option>
            {devices.data?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        </Filter>
        <Filter label="From (Bangkok)">
          <Input type="date" value={fromDay} onChange={(e) => set({ from: e.target.value || null })} />
        </Filter>
        <Filter label="To (Bangkok)">
          <Input type="date" value={toDay} onChange={(e) => set({ to: e.target.value || null })} />
        </Filter>
        {hasFilters && (
          <Button
            variant="ghost"
            onClick={() => {
              setTypeInput('')
              setSp({}, { replace: true })
            }}
          >
            Clear
          </Button>
        )}
      </Card>

      <Card>
        {q.isPending ? (
          <Loading />
        ) : q.isError ? (
          <ErrorBox error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data.items.length === 0 ? (
          <Empty>No alerts match these filters.</Empty>
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Start</Th><Th>Duration</Th><Th>Device</Th><Th>Types</Th><Th>Detector</Th>
                  <Th>Confidence</Th><Th className="text-right">Peak score</Th><Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {q.data.items.map((a) => (
                  <tr key={a.id} className={cn('hover:bg-muted/50', isFresh(a.id) && 'flash-row')}>
                    <Td className="whitespace-nowrap">
                      <Link className="text-primary hover:underline" to={`/alerts/${a.id}`}>{formatDateTime(a.start)}</Link>
                    </Td>
                    <Td className="whitespace-nowrap tabular-nums">{formatDuration(a.seconds)}</Td>
                    <Td>{a.device_name}</Td>
                    <Td>{a.types.join(', ')}</Td>
                    <Td>{a.detector}</Td>
                    <Td><ConfidenceBadge confidence={a.confidence} /></Td>
                    <Td className="text-right tabular-nums">{a.peak_score == null ? '-' : a.peak_score.toFixed(2)}</Td>
                    <Td><StatusChip status={a.status} /></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination offset={filters.offset} limit={PAGE_SIZE} total={q.data.total} onChange={(o) => set({ page: o ? String(o / PAGE_SIZE) : null })} />
          </>
        )}
      </Card>
    </div>
  )
}

function Filter({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}
