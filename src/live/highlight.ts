import { useSyncExternalStore } from 'react'

const HIGHLIGHT_MS = 2500
const fresh = new Map<number, number>()
const listeners = new Set<() => void>()
let version = 0

function emit() {
  version++
  listeners.forEach((l) => l())
}

export function markFresh(id: number) {
  fresh.set(id, Date.now() + HIGHLIGHT_MS)
  emit()
  setTimeout(() => {
    const until = fresh.get(id)
    if (until !== undefined && until <= Date.now()) {
      fresh.delete(id)
      emit()
    }
  }, HIGHLIGHT_MS + 50)
}

export function isFresh(id: number): boolean {
  return (fresh.get(id) ?? 0) > Date.now()
}

/** Re-renders the caller whenever the highlight set changes. */
export function useFreshVersion(): number {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => version,
  )
}
