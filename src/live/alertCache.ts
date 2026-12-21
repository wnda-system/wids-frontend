import type { QueryClient } from '@tanstack/react-query'
import type { Alert, AlertDetail, AlertFilters, AlertPage } from '@/api/types'

/** Does the alert satisfy the list filters? (limit/offset are ignored.) */
export function alertMatchesFilters(a: Alert, f: AlertFilters): boolean {
  if (f.status && a.status !== f.status) return false
  if (f.confidence && a.confidence !== f.confidence) return false
  if (f.detector && a.detector !== f.detector) return false
  if (f.type) {
    const q = f.type.toLowerCase()
    if (!a.types.some((t) => t.toLowerCase().includes(q))) return false
  }
  if (f.device_id !== undefined && a.device_id !== f.device_id) return false
  if (f.from && Date.parse(a.start) < Date.parse(f.from)) return false
  if (f.to && Date.parse(a.start) > Date.parse(f.to)) return false
  return true
}

/**
 * Pure: fold one SSE alert into a cached list page.
 * - known alert: replaced in place (or dropped if it no longer matches the filters)
 * - unknown alert on the first page that matches: inserted at the top
 */
export function mergeAlertIntoPage(page: AlertPage, alert: Alert, f: AlertFilters): AlertPage {
  const matches = alertMatchesFilters(alert, f)
  const idx = page.items.findIndex((x) => x.id === alert.id)
  if (idx >= 0) {
    if (!matches) {
      return { items: page.items.filter((x) => x.id !== alert.id), total: Math.max(0, page.total - 1) }
    }
    const items = page.items.slice()
    items[idx] = alert
    return { ...page, items }
  }
  if (!matches) return page
  if (f.offset > 0) return { ...page, total: page.total + 1 }
  const items = [alert, ...page.items].slice(0, f.limit)
  return { items, total: page.total + 1 }
}

type ListEntry = readonly [readonly unknown[], AlertPage | undefined]

/** Is this alert already present in any cached list? */
function isKnown(qc: QueryClient, id: number): boolean {
  const lists = qc.getQueriesData<AlertPage>({ queryKey: ['alerts', 'list'] }) as ListEntry[]
  return lists.some(([, p]) => p?.items.some((x) => x.id === id))
}

export { isKnown as isAlertCached }

/** Update every alert cache from one SSE event. Overview invalidation is debounced separately. */
export function applyAlertEvent(qc: QueryClient, alert: Alert): void {
  const lists = qc.getQueriesData<AlertPage>({ queryKey: ['alerts', 'list'] }) as ListEntry[]
  for (const [key, page] of lists) {
    if (!page) continue
    const filters = key[2] as AlertFilters
    const next = mergeAlertIntoPage(page, alert, filters)
    if (next !== page) qc.setQueryData(key, next)
  }
  const detail = qc.getQueryData<AlertDetail>(['alert', alert.id])
  if (detail) {
    qc.setQueryData<AlertDetail>(['alert', alert.id], { ...detail, ...alert, actions: detail.actions })
    // Evidence may have arrived with this update.
    if (alert.evidence_count !== detail.evidence_count) {
      void qc.invalidateQueries({ queryKey: ['alert', alert.id, 'evidence'] })
    }
  }
}
