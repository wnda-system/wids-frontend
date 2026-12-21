import { API_BASE } from '@/api/client'
import type { Capture, CaptureState } from '@/api/types'
import { Empty } from '@/components/states'
import { Card, CardHeader } from '@/components/ui/card'
import { Table, Td, Th } from '@/components/ui/table'
import { formatBytes, formatDateTime, formatDuration, formatNumber } from '@/lib/format'
import { Pill, type Tone } from '../sensor/shared'
import { STATE_LABEL, WIDTH_LABEL } from './shared'

const TONE: Partial<Record<CaptureState, Tone>> = { done: 'green', failed: 'red', cancelled: 'grey' }

function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function Recordings({ captures }: { captures: Capture[] }) {
  return (
    <Card>
      <CardHeader title="Recordings" />
      {captures.length === 0 ? (
        <Empty>No recordings yet.</Empty>
      ) : (
        <Table className="text-xs">
          <thead>
            <tr>
              <Th>When</Th><Th>Sensor</Th><Th>Type</Th><Th>Channel</Th><Th>Length</Th>
              <Th className="text-right">Packets</Th><Th>State</Th><Th>By</Th><Th>Download</Th>
            </tr>
          </thead>
          <tbody>
            {captures.map((c) => (
              <Row key={c.id} c={c} />
            ))}
          </tbody>
        </Table>
      )}
      <p className="border-t px-3 py-2 text-xs text-muted-foreground">
        Phone and laptop MAC addresses are replaced by codes in downloads. The original file stays on the sensor.
      </p>
    </Card>
  )
}

function Row({ c }: { c: Capture }) {
  const length = c.started_at && c.finished_at ? (Date.parse(c.finished_at) - Date.parse(c.started_at)) / 1000 : null
  const failed = c.state === 'failed'
  return (
    <>
      <tr>
        <Td className="whitespace-nowrap">{formatDateTime(c.created_at)}</Td>
        <Td>{c.device_name}</Td>
        <Td>
          {c.profile === 'field' ? 'Field' : 'Quick'}
          {c.profile === 'field' && c.experiment && <div className="text-muted-foreground">{c.experiment}</div>}
        </Td>
        <Td className="whitespace-nowrap">{c.channel}, {WIDTH_LABEL[c.width]}</Td>
        <Td className="whitespace-nowrap tabular-nums">{length == null ? '-' : formatDuration(length)}</Td>
        <Td className="text-right tabular-nums">{formatNumber(c.packets)}</Td>
        <Td><Pill tone={TONE[c.state] ?? 'grey'}>{STATE_LABEL[c.state].toLowerCase()}</Pill></Td>
        <Td>{c.username}</Td>
        <Td>
          <div className="flex flex-col gap-0.5">
            {c.file_available && (
              <a className="text-primary hover:underline" href={`${API_BASE}/captures/${c.id}/file`}>
                Packets (.csv.gz{c.file_size != null ? `, ${formatBytes(c.file_size)}` : ''})
              </a>
            )}
            {c.ground_truth_csv && (
              <a
                className="text-primary hover:underline"
                href="#"
                onClick={(e) => {
                  e.preventDefault()
                  downloadText(`capture-${c.id}-ground-truth.csv`, c.ground_truth_csv ?? '')
                }}
              >
                Ground truth (.csv)
              </a>
            )}
            {!c.file_available && !c.ground_truth_csv && <span className="text-muted-foreground">-</span>}
          </div>
        </Td>
      </tr>
      {c.message && (
        <tr>
          <td colSpan={9} className={`border-b px-2.5 pb-1.5 text-xs ${failed ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground'}`}>
            #{c.id}: {c.message}
          </td>
        </tr>
      )}
    </>
  )
}
