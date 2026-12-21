import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { Toaster } from 'sonner'
import { useAuth } from '@/auth/AuthContext'
import { Button } from '@/components/ui/button'
import { useAlertStream } from '@/live/useAlertStream'
import { useTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'

const NAV = [
  { to: '/', label: 'Overview', end: true },
  { to: '/alerts', label: 'Alerts' },
  { to: '/access-points', label: 'Access Points' },
  { to: '/sensors', label: 'Sensors' },
]

export function Shell({ children }: { children: ReactNode }) {
  const { user, role, isAdmin, logout } = useAuth()
  const { theme, toggle } = useTheme()
  useAlertStream()

  const items = isAdmin
    ? [...NAV, { to: '/captures', label: 'Packet capture' }, { to: '/admin', label: 'Users & Settings' }]
    : NAV

  return (
    <div className="flex h-screen">
      <aside className="flex w-52 shrink-0 flex-col border-r bg-card">
        <div className="border-b px-4 py-3">
          <div className="text-base font-bold tracking-wider text-primary">WNDA</div>
          <div className="text-[11px] text-muted-foreground">Wireless intrusion detection</div>
        </div>
        <nav className="flex flex-col gap-0.5 p-2">
          {items.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                cn(
                  'rounded-md px-3 py-1.5 text-[13px] font-medium',
                  isActive ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                )
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-11 shrink-0 items-center justify-end gap-3 border-b bg-card px-4">
          <Button size="sm" variant="ghost" onClick={toggle} aria-label="Toggle theme">
            {theme === 'dark' ? 'Light theme' : 'Dark theme'}
          </Button>
          <span className="text-[13px]">
            {user?.username} <span className="rounded border px-1.5 py-0.5 text-[11px] text-muted-foreground uppercase">{role}</span>
          </span>
          <Button size="sm" onClick={() => void logout()}>
            Log out
          </Button>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto p-4">
          {children}
        </main>
      </div>
      <Toaster theme={theme} position="bottom-right" richColors closeButton />
    </div>
  )
}
