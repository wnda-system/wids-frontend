import type { CaptureState, CaptureWidth, Device } from '@/api/types'
import { CAPTURE_WIDTHS } from '@/api/types'

export const MIN_SECONDS = 5
export const MAX_SECONDS = 24 * 3600
export const QUICK_MAX_SECONDS = 3600
export const MAX_PACKETS = 100_000

export const STATE_LABEL: Record<CaptureState, string> = {
  queued: 'Waiting for the sensor',
  starting: 'Preparing the adapter',
  capturing: 'Recording',
  saving: 'Saving and uploading',
  done: 'Done',
  failed: 'Failed',
  cancelled: 'Cancelled',
}

export const WIDTH_LABEL: Record<CaptureWidth, string> = {
  'HT40+': '40 MHz (HT40+)',
  'HT40-': '40 MHz (HT40-)',
  HT20: '20 MHz (HT20)',
  '80MHz': '80 MHz',
}

export const UNITS = { seconds: 1, minutes: 60, hours: 3600 } as const
export type Unit = keyof typeof UNITS

/** "100 HT40+" -> 100, else 100. Always within 1-233. */
export function defaultChannel(device: Device | undefined): number {
  const m = /^\s*(\d+)/.exec(device?.last_heartbeat?.channel ?? '')
  const n = m ? Number(m[1]) : 100
  return n >= 1 && n <= 233 ? n : 100
}

export function defaultWidth(device: Device | undefined): CaptureWidth {
  const w = device?.last_heartbeat?.width
  return CAPTURE_WIDTHS.find((x) => x === w) ?? 'HT40+'
}

/** "90 seconds", "10 minutes", "1 hour 30 minutes". */
export function longDuration(s: number): string {
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
  if (s < 60) return plural(s, 'second')
  if (s < 3600) {
    const m = Math.floor(s / 60)
    const r = s % 60
    return r ? `${plural(m, 'minute')} ${plural(r, 'second')}` : plural(m, 'minute')
  }
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return m ? `${plural(h, 'hour')} ${plural(m, 'minute')}` : plural(h, 'hour')
}
