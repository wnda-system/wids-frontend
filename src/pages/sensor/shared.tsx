import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const pill = 'inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] leading-none font-medium whitespace-nowrap'

export const TONE = {
  green: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  amber: 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400',
  red: 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400',
  grey: 'border-slate-500/40 bg-slate-500/10 text-slate-600 dark:text-slate-400',
  primary: 'border-primary/40 bg-primary/10 text-primary',
} as const
export type Tone = keyof typeof TONE

export function Pill({ tone = 'grey', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn(pill, TONE[tone], className)}>{children}</span>
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="tabular-nums break-words">{value}</dd>
      {hint && <div className="text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  )
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 p-3 sm:grid-cols-3">{children}</dl>
}

export function StaleNotice({ show }: { show: boolean }) {
  if (!show) return null
  return (
    <div role="status" className={cn('rounded-md border px-3 py-2 text-xs', TONE.amber)}>
      Last known values
    </div>
  )
}

/** Epoch seconds -> ms. */
export const secToMs = (s: number | null | undefined): number | null => (s == null ? null : s * 1000)

/** "snake_case_key" -> "Snake case key". */
export function humanise(k: string): string {
  const t = k.replace(/_/g, ' ')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export const pct = (v: number, digits = 0) => `${(v * 100).toFixed(digits)}%`
