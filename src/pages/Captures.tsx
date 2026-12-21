import { useCaptures } from '@/api/hooks'
import { isOpenCapture, type Capture } from '@/api/types'
import { ErrorBox, Loading } from '@/components/states'
import { useNow } from '@/lib/hooks'
import { InProgress } from './captures/InProgress'
import { NewCaptureForm } from './captures/NewCaptureForm'
import { Recordings } from './captures/Recordings'

/** Newest capture per sensor whose detection did not come back. */
function stuckSensors(captures: Capture[]): Capture[] {
  const newest = new Map<number, Capture>()
  for (const c of captures) {
    const cur = newest.get(c.device_id)
    if (!cur || c.id > cur.id) newest.set(c.device_id, c)
  }
  return [...newest.values()].filter((c) => c.detection_resumed === false)
}

export default function Captures() {
  const q = useCaptures()
  const now = useNow(1000)

  if (q.isPending) return <Loading />
  if (q.isError) return <ErrorBox error={q.error} onRetry={() => void q.refetch()} />
  const open = q.data.filter(isOpenCapture)
  const done = q.data.filter((c) => !isOpenCapture(c))

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold">Packet capture</h1>
      {stuckSensors(q.data).map((c) => (
        <div key={c.id} role="alert" className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-red-600 dark:text-red-400">
          Live detection on {c.device_name} is still paused after capture #{c.id}. It is being restarted; if this stays, start it on the sensor&apos;s own page.
        </div>
      ))}
      <NewCaptureForm captures={q.data} />
      {open.length > 0 && (
        <section className="space-y-3" aria-label="In progress">
          <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">In progress</h2>
          {open.map((c) => <InProgress key={c.id} capture={c} now={now} />)}
        </section>
      )}
      <Recordings captures={done} />
    </div>
  )
}
