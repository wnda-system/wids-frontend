import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAccessPoints, useUpdateAccessPoint } from '@/api/hooks'
import { AP_CLASSES, type AccessPoint, type ApClassification } from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { ClassificationBadge } from '@/components/badges'
import { Empty, ErrorBox, Loading } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'
import { Table, Td, Th } from '@/components/ui/table'
import { formatDateTime } from '@/lib/format'
import { useDebounced } from '@/lib/hooks'

export default function AccessPoints() {
  const { isAdmin } = useAuth()
  const [sp, setSp] = useSearchParams()
  const q = sp.get('q') ?? ''
  const cls = AP_CLASSES.find((c) => c === sp.get('classification'))

  const [qInput, setQInput] = useState(q)
  const qDebounced = useDebounced(qInput)
  // Keep the box in step when the URL changes from outside (e.g. a link from an alert).
  useEffect(() => setQInput(q), [q])
  useEffect(() => {
    if (qDebounced !== q) {
      const next = new URLSearchParams(sp)
      if (qDebounced.trim()) next.set('q', qDebounced.trim())
      else next.delete('q')
      setSp(next, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qDebounced])

  const list = useAccessPoints(cls, q)
  const update = useUpdateAccessPoint()

  return (
    <div className="space-y-3">
      <h1 className="text-lg font-semibold">Access Points</h1>
      <p className="text-xs text-muted-foreground">
        Classification is a label for your team. It does not change detection yet: the sensor keeps its own list of known access points.
      </p>
      <Card className="flex flex-wrap items-end gap-2 p-3">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-muted-foreground">Search SSID / BSSID</span>
          <Input value={qInput} onChange={(e) => setQInput(e.target.value)} className="w-56" placeholder="e.g. Office or aa:bb:" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-muted-foreground">Classification</span>
          <Select
            value={cls ?? ''}
            onChange={(e) => {
              const next = new URLSearchParams(sp)
              if (e.target.value) next.set('classification', e.target.value)
              else next.delete('classification')
              setSp(next, { replace: true })
            }}
          >
            <option value="">All</option>
            {AP_CLASSES.map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
          </Select>
        </label>
      </Card>
      {update.isError && <ErrorBox error={update.error} />}
      <Card>
        {list.isPending ? (
          <Loading />
        ) : list.isError ? (
          <ErrorBox error={list.error} onRetry={() => void list.refetch()} />
        ) : list.data.length === 0 ? (
          <Empty>No access points found.</Empty>
        ) : (
          <Table>
            <thead>
              <tr><Th>BSSID</Th><Th>SSID</Th><Th>Ch</Th><Th className="text-right">Signal</Th><Th>Classification</Th><Th>First seen</Th><Th>Last seen</Th><Th>Note</Th></tr>
            </thead>
            <tbody>
              {list.data.map((ap) => (
                <ApRow key={ap.bssid} ap={ap} admin={isAdmin} busy={update.isPending} onSave={(v) => update.mutate({ bssid: ap.bssid, ...v })} />
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  )
}

function ApRow({
  ap,
  admin,
  busy,
  onSave,
}: {
  ap: AccessPoint
  admin: boolean
  busy: boolean
  onSave: (v: { classification?: ApClassification; note?: string | null }) => void
}) {
  const [editing, setEditing] = useState(false)
  const [note, setNote] = useState(ap.note ?? '')

  return (
    <tr className="hover:bg-muted/50">
      <Td className="font-mono">{ap.bssid}</Td>
      <Td>{ap.ssid || <span className="text-muted-foreground">(hidden)</span>}</Td>
      <Td>{ap.channel ?? '-'}</Td>
      <Td className="text-right tabular-nums">{ap.signal_dbm == null ? '-' : `${ap.signal_dbm} dBm`}</Td>
      <Td>
        {admin ? (
          <Select value={ap.classification} disabled={busy} aria-label={`Classification of ${ap.bssid}`} className="h-7" onChange={(e) => onSave({ classification: e.target.value as ApClassification })}>
            {AP_CLASSES.map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
          </Select>
        ) : (
          <ClassificationBadge value={ap.classification} />
        )}
      </Td>
      <Td className="whitespace-nowrap">{formatDateTime(ap.first_seen)}</Td>
      <Td className="whitespace-nowrap">{formatDateTime(ap.last_seen)}</Td>
      <Td className="min-w-48">
        {editing ? (
          <form
            className="flex gap-1"
            onSubmit={(e) => {
              e.preventDefault()
              onSave({ note: note.trim() || null })
              setEditing(false)
            }}
          >
            <Input value={note} maxLength={500} autoFocus onChange={(e) => setNote(e.target.value)} className="h-7 flex-1" aria-label="Note" />
            <Button size="sm" variant="primary" type="submit">Save</Button>
            <Button size="sm" onClick={() => { setNote(ap.note ?? ''); setEditing(false) }}>Cancel</Button>
          </form>
        ) : (
          <span className="flex items-center gap-2">
            <span>{ap.note}</span>
            {admin && <button className="text-xs text-primary hover:underline" onClick={() => { setNote(ap.note ?? ''); setEditing(true) }}>Edit</button>}
          </span>
        )}
      </Td>
    </tr>
  )
}

