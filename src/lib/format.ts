const TZ = 'Asia/Bangkok'

const dateTimeFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})
const timeFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
const dayFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: 'short' })
const relFmt = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

type DateInput = string | number | Date | null | undefined

function toDate(v: DateInput): Date | null {
  if (v === null || v === undefined || v === '') return null
  const d = v instanceof Date ? v : new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

/** "20 Dec 2026, 19:05:09" in Asia/Bangkok. */
export function formatDateTime(v: DateInput): string {
  const d = toDate(v)
  return d ? dateTimeFmt.format(d) : '-'
}

/** "19:05" in Asia/Bangkok. */
export function formatTime(v: DateInput): string {
  const d = toDate(v)
  return d ? timeFmt.format(d) : '-'
}

/** "20 Dec" in Asia/Bangkok. */
export function formatDay(v: DateInput): string {
  const d = toDate(v)
  return d ? dayFmt.format(d) : '-'
}

export function formatRelative(v: DateInput, now: number = Date.now()): string {
  const d = toDate(v)
  if (!d) return 'never'
  const diff = Math.round((d.getTime() - now) / 1000)
  const abs = Math.abs(diff)
  if (abs < 5) return 'just now'
  if (abs < 60) return relFmt.format(diff, 'second')
  if (abs < 3600) return relFmt.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return relFmt.format(Math.round(diff / 3600), 'hour')
  return relFmt.format(Math.round(diff / 86400), 'day')
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`
  if (m > 0) return `${m}m ${String(r).padStart(2, '0')}s`
  return `${r}s`
}

export function formatUptime(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return '-'
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`
  return `${(n / 1024 ** 3).toFixed(1)} GB`
}

export function formatNumber(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined) return '-'
  return n.toLocaleString('en-GB', { maximumFractionDigits: digits })
}

/** Bangkok has no DST (UTC+7), so a date input maps to a fixed offset. */
export function dayStartIso(day: string): string {
  return `${day}T00:00:00+07:00`
}
export function dayEndIso(day: string): string {
  return `${day}T23:59:59+07:00`
}
