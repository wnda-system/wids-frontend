import { useState } from 'react'
import { errorText } from '@/api/client'
import { useCaptureMutations } from '@/api/hooks'
import { CAPTURE_ATTACKS, CAPTURE_PMFS, type Capture, type CaptureAttack, type CapturePmf } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'
import { Table, Td, Th } from '@/components/ui/table'
import { formatDateTime, formatDuration, formatNumber } from '@/lib/format'
import { Pill } from '../sensor/shared'
import { STATE_LABEL, WIDTH_LABEL } from './shared'

export function InProgress({ capture: c, now }: { capture: Capture; now: number }) {
  const { stop } = useCaptureMutations()
  const started = c.started_at ? Date.parse(c.started_at) : null
  const elapsed = started == null ? 0 : Math.max(0, Math.min(c.duration_s, Math.round((now - started) / 1000)))
  const pct = Math.round((elapsed / c.duration_s) * 100)
  const queued = c.state === 'queued'
  const stopping = c.stop_requested
  const canStop = !stopping && c.state !== 'saving'

  return (
    <Card>
      <CardHeader
        title={`#${c.id} ${c.device_name} - ${c.profile === 'field' ? 'Field test' : 'Quick capture'}`}
        actions={<Pill tone={c.state === 'capturing' ? 'green' : 'amber'}>{STATE_LABEL[c.state]}</Pill>}
      />
      <div className="space-y-3 p-3">
        {c.profile === 'field' && c.experiment && <div className="text-xs text-muted-foreground">Experiment: {c.experiment}</div>}
        <div className="text-xs text-muted-foreground">
          Channel {c.channel}, {WIDTH_LABEL[c.width]}
        </div>
        <div>
          <div className="flex flex-wrap justify-between gap-2 text-xs">
            <span className="tabular-nums">
              {formatDuration(elapsed)} / {formatDuration(c.duration_s)}
              {c.max_packets != null && ` (or ${formatNumber(c.max_packets)} packets)`}
            </span>
            <span className="tabular-nums">{formatNumber(c.packets)} packets</span>
          </div>
          <div
            className="mt-1 h-2 overflow-hidden rounded bg-muted"
            role="progressbar"
            aria-label="Recording progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <div className="h-full rounded bg-primary" style={{ width: `${pct}%` }} />
          </div>
        </div>
        {stop.isError && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{errorText(stop.error)}</p>}
        <Button
          variant={queued ? 'outline' : 'danger'}
          disabled={!canStop || stop.isPending}
          onClick={() => stop.mutate(c.id)}
        >
          {stopping ? 'Stopping...' : queued ? 'Cancel' : 'Stop and save'}
        </Button>
        {c.profile === 'field' && c.state === 'capturing' && <MarkPanel capture={c} />}
      </div>
    </Card>
  )
}

function MarkPanel({ capture: c }: { capture: Capture }) {
  const { startMark, endMark, deleteMark } = useCaptureMutations()
  const [attack, setAttack] = useState<CaptureAttack>('Deauth')
  const [pmf, setPmf] = useState<CapturePmf>('off')
  const [notes, setNotes] = useState('')
  const running = c.marks.some((m) => !m.end)
  const err = startMark.error ?? endMark.error ?? deleteMark.error
  const pending = startMark.isPending || endMark.isPending

  return (
    <div className="space-y-3 rounded-md border p-3">
      <h3 className="text-xs font-semibold">Mark attacks</h3>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Attack</span>
          <Select value={attack} onChange={(e) => setAttack(e.target.value as CaptureAttack)}>
            {CAPTURE_ATTACKS.map((a) => <option key={a} value={a}>{a}</option>)}
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">PMF</span>
          <Select value={pmf} onChange={(e) => setPmf(e.target.value as CapturePmf)}>
            {CAPTURE_PMFS.map((p) => <option key={p} value={p}>PMF {p}</option>)}
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Notes</span>
          <Input value={notes} maxLength={200} onChange={(e) => setNotes(e.target.value)} />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          className="h-10 flex-1 text-sm"
          disabled={running || pending}
          onClick={() => startMark.mutate({ id: c.id, body: { attack, pmf, notes: notes.trim() || undefined } }, { onSuccess: () => setNotes('') })}
        >
          Attack started
        </Button>
        <Button variant="outline" className="h-10 flex-1 text-sm" disabled={!running || pending} onClick={() => endMark.mutate(c.id)}>
          Attack ended
        </Button>
      </div>
      {err && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{errorText(err)}</p>}
      <p className="text-xs text-muted-foreground">No marks = the whole recording is normal traffic.</p>
      {c.marks.length > 0 && (
        <Table className="text-xs">
          <thead><tr><Th>Start</Th><Th>End</Th><Th>Attack</Th><Th>PMF</Th><Th>Notes</Th><Th><span className="sr-only">Delete</span></Th></tr></thead>
          <tbody>
            {c.marks.map((m) => (
              <tr key={m.id}>
                <Td className="whitespace-nowrap">{formatDateTime(m.start)}</Td>
                <Td className="whitespace-nowrap">{m.end ? formatDateTime(m.end) : <Pill tone="amber">running</Pill>}</Td>
                <Td>{m.attack}</Td>
                <Td>{m.pmf}</Td>
                <Td className="break-words">{m.notes || '-'}</Td>
                <Td>
                  <Button size="sm" variant="ghost" disabled={deleteMark.isPending} aria-label={`Delete mark ${m.id}`} onClick={() => deleteMark.mutate({ id: c.id, markId: m.id })}>
                    Delete
                  </Button>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  )
}
