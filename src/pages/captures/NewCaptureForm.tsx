import { useState } from 'react'
import { errorText } from '@/api/client'
import { useCaptureMutations, useDevices } from '@/api/hooks'
import { CAPTURE_WIDTHS, isOpenCapture, type Capture, type CaptureCreate, type CaptureProfile, type CaptureWidth } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Field, Input, Select } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { defaultChannel, defaultWidth, longDuration, MAX_PACKETS, MAX_SECONDS, MIN_SECONDS, QUICK_MAX_SECONDS, UNITS, WIDTH_LABEL, type Unit } from './shared'

const PROFILES: { id: CaptureProfile; label: string }[] = [
  { id: 'quick', label: 'Quick capture' },
  { id: 'field', label: 'Field test' },
]

export function NewCaptureForm({ captures }: { captures: Capture[] }) {
  const devices = useDevices()
  const { create } = useCaptureMutations()
  const list = devices.data ?? []

  const [sensorSel, setSensorSel] = useState<number | null>(null)
  const [profile, setProfile] = useState<CaptureProfile>('quick')
  const [experiment, setExperiment] = useState('')
  const [channelSel, setChannelSel] = useState<string | null>(null)
  const [widthSel, setWidthSel] = useState<CaptureWidth | null>(null)
  const [durSel, setDurSel] = useState<{ value: string; unit: Unit } | null>(null)
  const [packets, setPackets] = useState('')
  const [confirm, setConfirm] = useState(false)

  const sensorId = sensorSel ?? list.find((d) => d.online)?.id ?? null
  const device = list.find((d) => d.id === sensorId)
  const channel = channelSel ?? String(defaultChannel(device))
  const width = widthSel ?? defaultWidth(device)
  const dur = durSel ?? (profile === 'quick' ? { value: '60', unit: 'seconds' as Unit } : { value: '10', unit: 'minutes' as Unit })

  const seconds = Math.round(Number(dur.value) * UNITS[dur.unit])
  const channelNum = Number(channel)
  const packetsNum = packets.trim() === '' ? null : Number(packets)

  const busy = sensorId != null && captures.some((c) => c.device_id === sensorId && isOpenCapture(c))
  const problems: string[] = []
  if (!Number.isInteger(channelNum) || channelNum < 1 || channelNum > 233) problems.push('Channel must be 1-233.')
  const maxSeconds = profile === 'quick' ? QUICK_MAX_SECONDS : MAX_SECONDS
  if (!Number.isFinite(seconds) || dur.value === '' || seconds < MIN_SECONDS || seconds > maxSeconds) {
    problems.push(
      profile === 'quick'
        ? 'Recording time must be between 5 seconds and 1 hour. Use a field test for longer recordings.'
        : 'Recording time must be between 5 seconds and 24 hours.',
    )
  }
  if (profile === 'quick' && packetsNum != null && (!Number.isInteger(packetsNum) || packetsNum < 1 || packetsNum > MAX_PACKETS)) problems.push('Packet limit must be 1 to 100,000.')
  const canStart = sensorId != null && !busy && problems.length === 0

  const start = () => {
    if (sensorId == null) return
    const body: CaptureCreate = {
      device_id: sensorId,
      profile,
      channel: channelNum,
      width,
      duration_s: seconds,
    }
    if (profile === 'field' && experiment.trim()) body.experiment = experiment.trim()
    if (profile === 'quick' && packetsNum != null) body.max_packets = packetsNum
    create.mutate(body, { onSettled: () => setConfirm(false) })
  }

  return (
    <Card>
      <CardHeader title="New capture" />
      <div className="space-y-3 p-3">
        <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-600 dark:text-amber-400">
          The sensor has one Wi-Fi adapter. Live detection pauses while it records and starts again by itself.
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Sensor">
            <Select
              value={sensorId ?? ''}
              onChange={(e) => {
                setSensorSel(Number(e.target.value))
                setChannelSel(null)
                setWidthSel(null)
              }}
            >
              {list.length === 0 && <option value="">No sensors</option>}
              {list.map((d) => (
                <option key={d.id} value={d.id} disabled={!d.online}>
                  {d.name}{d.online ? '' : ' (offline)'}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex flex-col gap-1 sm:col-span-2" role="group" aria-label="Type">
            <span className="text-xs text-muted-foreground">Type</span>
            <div className="flex gap-1">
              {PROFILES.map((p) => (
                <Button
                  key={p.id}
                  size="md"
                  variant={profile === p.id ? 'primary' : 'outline'}
                  aria-pressed={profile === p.id}
                  onClick={() => {
                    setProfile(p.id)
                    setDurSel(null)
                  }}
                >
                  {p.label}
                </Button>
              ))}
            </div>
            {profile === 'field' && (
              <span className="text-[11px] text-muted-foreground">
                Continuous recording for experiments, with marked attack periods (AWID3-compatible columns).
              </span>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {profile === 'field' && (
            <Field label="Experiment name">
              <Input value={experiment} maxLength={120} onChange={(e) => setExperiment(e.target.value)} />
            </Field>
          )}
          <Field label="Channel number">
            <Input type="number" min={1} max={233} value={channel} onChange={(e) => setChannelSel(e.target.value)} />
          </Field>
          <Field label="Width">
            <Select value={width} onChange={(e) => setWidthSel(e.target.value as CaptureWidth)}>
              {CAPTURE_WIDTHS.map((w) => <option key={w} value={w}>{WIDTH_LABEL[w]}</option>)}
            </Select>
          </Field>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Record for</span>
            <div className="flex gap-1">
              <Input
                type="number"
                min={1}
                aria-label="Record for"
                className="w-20 min-w-0 flex-1"
                value={dur.value}
                onChange={(e) => setDurSel({ ...dur, value: e.target.value })}
              />
              <Select aria-label="Unit" value={dur.unit} onChange={(e) => setDurSel({ ...dur, unit: e.target.value as Unit })}>
                {(Object.keys(UNITS) as Unit[]).map((u) => <option key={u} value={u}>{u}</option>)}
              </Select>
            </div>
            <span className="text-[11px] text-muted-foreground">
              {profile === 'quick' ? '5 seconds to 1 hour. Use a field test for longer recordings.' : '5 seconds to 24 hours'}
            </span>
          </div>
          {profile === 'quick' && (
            <Field label="Stop after packets" hint="Empty = up to 100,000">
              <Input type="number" min={1} max={MAX_PACKETS} value={packets} onChange={(e) => setPackets(e.target.value)} />
            </Field>
          )}
        </div>

        {problems.map((p) => <p key={p} className="text-xs text-red-600 dark:text-red-400">{p}</p>)}
        {busy && (
          <p className="text-xs text-muted-foreground">
            This sensor already has a capture in progress. Stop it or wait until it finishes.
          </p>
        )}
        {create.isError && (
          <div role="alert" className={cn('rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400')}>
            {errorText(create.error)}
          </div>
        )}
        <Button variant="primary" disabled={!canStart || create.isPending} onClick={() => { create.reset(); setConfirm(true) }}>
          Start capture
        </Button>
      </div>

      <Dialog
        open={confirm}
        title="Start capture?"
        onClose={() => setConfirm(false)}
        footer={
          <>
            <Button onClick={() => setConfirm(false)}>Cancel</Button>
            <Button variant="danger" disabled={create.isPending} onClick={start}>Pause detection and record</Button>
          </>
        }
      >
        <p>
          Detection on {device?.name} will be paused for up to {longDuration(Number.isFinite(seconds) ? seconds : 0)}. Attacks during that time raise no alerts.
        </p>
      </Dialog>
    </Card>
  )
}
