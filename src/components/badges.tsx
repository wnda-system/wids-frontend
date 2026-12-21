import type { AlertStatus, ApClassification, Confidence } from '@/api/types'
import { cn } from '@/lib/utils'

/** Static class strings so Tailwind can see them. */
export const CONFIDENCE_CLASSES: Record<Confidence, string> = {
  rule: 'border-red-500/40 bg-red-500/15 text-red-600 dark:text-red-400',
  info: 'border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-400',
  low: 'border-slate-500/40 bg-slate-500/15 text-slate-600 dark:text-slate-400',
  normal: 'border-blue-500/40 bg-blue-500/15 text-blue-600 dark:text-blue-400',
  system: 'border-purple-500/40 bg-purple-500/15 text-purple-600 dark:text-purple-400',
}

/** Same palette for charts. */
export const CONFIDENCE_HEX: Record<Confidence, string> = {
  rule: '#ef4444',
  info: '#f59e0b',
  low: '#64748b',
  normal: '#3b82f6',
  system: '#a855f7',
}

const STATUS_CLASSES: Record<AlertStatus, string> = {
  open: 'border-red-500/40 text-red-600 dark:text-red-400',
  acknowledged: 'border-amber-500/40 text-amber-600 dark:text-amber-400',
  resolved: 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400',
  false_positive: 'border-slate-500/40 text-slate-500',
}

const AP_CLASSES: Record<ApClassification, string> = {
  unknown: 'border-slate-500/40 text-slate-500',
  authorized: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  neighbor: 'border-blue-500/40 text-blue-600 dark:text-blue-400',
  suspected_rogue: 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400',
}

const pill = 'inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] leading-none font-medium whitespace-nowrap'

/** Display names. API values stay unchanged. */
export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  rule: 'rule',
  info: 'info',
  low: 'learning',
  normal: 'model',
  system: 'system',
}

export const CONFIDENCE_TITLE: Partial<Record<Confidence, string>> = {
  normal: 'Found by Model A alone (trusted model)',
  low: 'Found by Model A alone while it was still learning',
}

export function ConfidenceBadge({ confidence, className }: { confidence: Confidence; className?: string }) {
  return (
    <span
      data-confidence={confidence}
      title={CONFIDENCE_TITLE[confidence]}
      className={cn(pill, 'uppercase', CONFIDENCE_CLASSES[confidence], className)}
    >
      {CONFIDENCE_LABEL[confidence]}
    </span>
  )
}

export function StatusChip({ status }: { status: AlertStatus }) {
  return (
    <span data-status={status} className={cn(pill, 'rounded-full', STATUS_CLASSES[status])}>
      {status.replace('_', ' ')}
    </span>
  )
}

export function ClassificationBadge({ value }: { value: ApClassification }) {
  return <span className={cn(pill, AP_CLASSES[value])}>{value.replace('_', ' ')}</span>
}

export function OnlineBadge({ online }: { online: boolean }) {
  return (
    <span
      className={cn(
        pill,
        'gap-1',
        online
          ? 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
          : 'border-slate-500/40 text-slate-500',
      )}
    >
      <span className={cn('size-1.5 rounded-full', online ? 'bg-emerald-500' : 'bg-slate-500')} />
      {online ? 'online' : 'offline'}
    </span>
  )
}
