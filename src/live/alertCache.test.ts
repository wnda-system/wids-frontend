import { QueryClient } from '@tanstack/react-query'
import { alertMatchesFilters, applyAlertEvent, mergeAlertIntoPage } from './alertCache'
import type { Alert, AlertDetail, AlertFilters, AlertPage } from '@/api/types'

const mk = (id: number, p: Partial<Alert> = {}): Alert => ({
  id, device_id: 1, device_name: 'd', edge_event_id: `e${id}`, start: '2026-12-20T10:00:00Z',
  end: '2026-12-20T10:00:05Z', seconds: 5, detector: 'B', types: ['deauth_flood'], confidence: 'rule',
  peak_score: 1, status: 'open', explain: [], features: {}, details: {}, evidence_count: 0,
  created_at: '2026-12-20T10:00:00Z', updated_at: '2026-12-20T10:00:05Z', ...p,
})
const filters = (p: Partial<AlertFilters> = {}): AlertFilters => ({ limit: 3, offset: 0, ...p })

describe('alertMatchesFilters type', () => {
  it('matches partially and ignoring case', () => {
    expect(alertMatchesFilters(mk(1), filters({ type: 'DEAUTH' }))).toBe(true)
    expect(alertMatchesFilters(mk(1), filters({ type: 'flood' }))).toBe(true)
    expect(alertMatchesFilters(mk(1), filters({ type: 'probe' }))).toBe(false)
  })
})

describe('mergeAlertIntoPage', () => {
  const page: AlertPage = { items: [mk(3), mk(2), mk(1)], total: 3 }

  it('prepends a new matching alert and respects the page size', () => {
    const next = mergeAlertIntoPage(page, mk(4), filters())
    expect(next.items.map((a) => a.id)).toEqual([4, 3, 2])
    expect(next.total).toBe(4)
  })
  it('replaces a known alert in place without changing the total', () => {
    const next = mergeAlertIntoPage(page, mk(2, { seconds: 99 }), filters())
    expect(next.items.map((a) => a.id)).toEqual([3, 2, 1])
    expect(next.items[1].seconds).toBe(99)
    expect(next.total).toBe(3)
  })
  it('ignores alerts that do not match the filters', () => {
    expect(mergeAlertIntoPage(page, mk(4, { confidence: 'low' }), filters({ confidence: 'rule' }))).toBe(page)
  })
  it('drops a known alert that no longer matches (status changed)', () => {
    const next = mergeAlertIntoPage(page, mk(2, { status: 'resolved' }), filters({ status: 'open' }))
    expect(next.items.map((a) => a.id)).toEqual([3, 1])
    expect(next.total).toBe(2)
  })
  it('only bumps the total on later pages', () => {
    const next = mergeAlertIntoPage(page, mk(9), filters({ offset: 3 }))
    expect(next.items).toEqual(page.items)
    expect(next.total).toBe(4)
  })
  it('does not mutate its input', () => {
    const copy = structuredClone(page)
    mergeAlertIntoPage(page, mk(4), filters())
    expect(page).toEqual(copy)
  })
})

describe('applyAlertEvent', () => {
  it('updates list caches and an open detail cache', () => {
    const qc = new QueryClient()
    const f = filters({ status: 'open' })
    qc.setQueryData(['alerts', 'list', f], { items: [mk(1)], total: 1 })
    const detail: AlertDetail = { ...mk(1), actions: [] }
    qc.setQueryData(['alert', 1], detail)

    applyAlertEvent(qc, mk(1, { seconds: 42 }))
    applyAlertEvent(qc, mk(2))

    const list = qc.getQueryData<AlertPage>(['alerts', 'list', f])!
    expect(list.items.map((a) => a.id)).toEqual([2, 1])
    expect(list.items[1].seconds).toBe(42)
    expect(qc.getQueryData<AlertDetail>(['alert', 1])!.seconds).toBe(42)
    expect(qc.getQueryData(['alert', 2])).toBeUndefined()
  })
})
