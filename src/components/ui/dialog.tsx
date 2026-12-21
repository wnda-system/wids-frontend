import { useEffect, type ReactNode } from 'react'
import { Button } from './button'

export function Dialog({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-md rounded-lg border bg-card shadow-xl">
        <div className="border-b px-4 py-3 font-semibold">{title}</div>
        <div className="space-y-3 px-4 py-3">{children}</div>
        <div className="flex justify-end gap-2 border-t px-4 py-3">
          {footer ?? <Button onClick={onClose}>Close</Button>}
        </div>
      </div>
    </div>
  )
}
