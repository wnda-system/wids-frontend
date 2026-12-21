import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { API_BASE } from '@/api/client'
import type { Alert } from '@/api/types'
import { applyAlertEvent, isAlertCached } from './alertCache'
import { markFresh } from './highlight'

const OVERVIEW_DEBOUNCE_MS = 2000
const NEW_WINDOW_MS = 2 * 60_000

/** One EventSource for the whole app; keeps the TanStack Query caches in sync. */
export function useAlertStream() {
  const qc = useQueryClient()

  useEffect(() => {
    const seen = new Set<number>()
    let overviewTimer: ReturnType<typeof setTimeout> | undefined
    let hadError = false

    const scheduleOverview = () => {
      clearTimeout(overviewTimer)
      overviewTimer = setTimeout(() => {
        void qc.invalidateQueries({ queryKey: ['overview'] })
      }, OVERVIEW_DEBOUNCE_MS)
    }

    const es = new EventSource(`${API_BASE}/alerts/stream`, { withCredentials: true })

    es.addEventListener('alert', (ev) => {
      let alert: Alert
      try {
        alert = JSON.parse((ev as MessageEvent<string>).data) as Alert
      } catch {
        return
      }
      const known = isAlertCached(qc, alert.id) || seen.has(alert.id)
      seen.add(alert.id)
      applyAlertEvent(qc, alert)
      markFresh(alert.id)
      scheduleOverview()

      const isNew = !known && Date.now() - Date.parse(alert.created_at) < NEW_WINDOW_MS
      if (isNew && (alert.confidence === 'rule' || alert.confidence === 'info')) {
        const fn = alert.confidence === 'rule' ? toast.error : toast.warning
        fn(`New ${alert.confidence} alert: ${alert.types.join(', ') || 'unknown'}`, {
          description: alert.device_name,
        })
      }
    })

    es.onerror = () => {
      // The browser reconnects by itself; remember to resync once it is back.
      hadError = true
    }
    es.onopen = () => {
      if (hadError) {
        hadError = false
        void qc.invalidateQueries({ queryKey: ['alerts'] })
        void qc.invalidateQueries({ queryKey: ['alert'] })
        scheduleOverview()
      }
    }

    return () => {
      clearTimeout(overviewTimer)
      es.close()
    }
  }, [qc])
}
