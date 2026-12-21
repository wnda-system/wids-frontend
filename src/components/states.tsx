import { errorText } from '@/api/client'
import { Button } from '@/components/ui/button'

export function Loading({ label = 'Loading...' }: { label?: string }) {
  return <div className="p-4 text-muted-foreground">{label}</div>
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="m-3 flex items-center justify-between gap-3 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-red-600 dark:text-red-400">
      <span>{errorText(error)}</span>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  )
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="p-6 text-center text-muted-foreground">{children}</div>
}
