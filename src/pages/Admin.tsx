import { useState, type FormEvent } from 'react'
import { errorText } from '@/api/client'
import { useAuditLog, useSettings, useUpdateSettings, useUserMutations, useUsers } from '@/api/hooks'
import type { Role, Settings, User } from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { Pagination } from '@/components/Pagination'
import { Empty, ErrorBox, Loading } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Field, Input, Select } from '@/components/ui/input'
import { Tabs } from '@/components/ui/tabs'
import { Table, Td, Th } from '@/components/ui/table'
import { formatDateTime } from '@/lib/format'

type Tab = 'users' | 'settings' | 'audit'

export default function Admin() {
  const [tab, setTab] = useState<Tab>('users')
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-semibold">Users &amp; Settings</h1>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'users', label: 'Users' },
          { id: 'settings', label: 'Settings' },
          { id: 'audit', label: 'Audit log' },
        ]}
      />
      {tab === 'users' && <UsersTab />}
      {tab === 'settings' && <SettingsTab />}
      {tab === 'audit' && <AuditTab />}
    </div>
  )
}

// ---------------------------------------------------------------- users

type UserDialog = { kind: 'create' } | { kind: 'password'; user: User } | { kind: 'delete'; user: User } | null

function UsersTab() {
  const { user: me } = useAuth()
  const users = useUsers()
  const m = useUserMutations()
  const [dialog, setDialog] = useState<UserDialog>(null)
  const close = () => {
    setDialog(null)
    m.create.reset()
    m.update.reset()
    m.remove.reset()
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button variant="primary" onClick={() => setDialog({ kind: 'create' })}>New user</Button>
      </div>
      {(m.update.isError && !dialog) && <ErrorBox error={m.update.error} />}
      <Card>
        {users.isPending ? (
          <Loading />
        ) : users.isError ? (
          <ErrorBox error={users.error} onRetry={() => void users.refetch()} />
        ) : (
          <Table>
            <thead><tr><Th>Username</Th><Th>Role</Th><Th>Status</Th><Th>Last login</Th><Th>Created</Th><Th>Actions</Th></tr></thead>
            <tbody>
              {users.data.map((u) => {
                const self = u.id === me?.id
                return (
                  <tr key={u.id} className="hover:bg-muted/50">
                    <Td className="font-medium">{u.username}{self && <span className="ml-1 text-xs text-muted-foreground">(you)</span>}</Td>
                    <Td>
                      <Select value={u.role} disabled={self || m.update.isPending} aria-label={`Role of ${u.username}`} className="h-7" onChange={(e) => m.update.mutate({ id: u.id, role: e.target.value as Role })}>
                        <option value="admin">admin</option>
                        <option value="viewer">viewer</option>
                      </Select>
                    </Td>
                    <Td>{u.disabled ? <span className="text-muted-foreground">disabled</span> : 'active'}</Td>
                    <Td className="whitespace-nowrap">{u.last_login_at ? formatDateTime(u.last_login_at) : 'never'}</Td>
                    <Td className="whitespace-nowrap">{formatDateTime(u.created_at)}</Td>
                    <Td>
                      <div className="flex gap-1">
                        <Button size="sm" onClick={() => setDialog({ kind: 'password', user: u })}>Reset password</Button>
                        <Button size="sm" disabled={self || m.update.isPending} onClick={() => m.update.mutate({ id: u.id, disabled: !u.disabled })}>
                          {u.disabled ? 'Enable' : 'Disable'}
                        </Button>
                        <Button size="sm" variant="danger" disabled={self} onClick={() => setDialog({ kind: 'delete', user: u })}>Delete</Button>
                      </div>
                    </Td>
                  </tr>
                )
              })}
            </tbody>
          </Table>
        )}
      </Card>

      <CreateUserDialog open={dialog?.kind === 'create'} onClose={close} />
      {dialog?.kind === 'password' && <PasswordDialog user={dialog.user} onClose={close} />}
      <Dialog
        open={dialog?.kind === 'delete'}
        title="Delete user"
        onClose={close}
        footer={
          <>
            <Button onClick={close}>Cancel</Button>
            <Button
              variant="danger"
              disabled={m.remove.isPending}
              onClick={() => dialog?.kind === 'delete' && m.remove.mutate(dialog.user.id, { onSuccess: close })}
            >
              Delete
            </Button>
          </>
        }
      >
        <p>Delete <b>{dialog?.kind === 'delete' ? dialog.user.username : ''}</b>? This cannot be undone.</p>
        {m.remove.isError && <div role="alert" className="text-red-600 dark:text-red-400">{errorText(m.remove.error)}</div>}
      </Dialog>
    </div>
  )
}

function CreateUserDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { create } = useUserMutations()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('viewer')
  const valid = /^[a-zA-Z0-9_.-]{3,64}$/.test(username) && password.length >= 10

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    create.mutate({ username, password, role }, { onSuccess: () => { setUsername(''); setPassword(''); setRole('viewer'); onClose() } })
  }

  return (
    <Dialog
      open={open}
      title="New user"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="create-user" disabled={!valid || create.isPending}>Create</Button>
        </>
      }
    >
      <form id="create-user" onSubmit={submit} className="space-y-3">
        <Field label="Username" hint="3-64 characters: letters, digits, _ . -">
          <Input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus autoComplete="off" />
        </Field>
        <Field label="Password" hint="At least 10 characters">
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" maxLength={256} />
        </Field>
        <Field label="Role">
          <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
            <option value="viewer">viewer</option>
            <option value="admin">admin</option>
          </Select>
        </Field>
        {create.isError && <div role="alert" className="text-red-600 dark:text-red-400">{errorText(create.error)}</div>}
      </form>
    </Dialog>
  )
}

function PasswordDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const { update } = useUserMutations()
  const [password, setPassword] = useState('')
  const valid = password.length >= 10
  return (
    <Dialog
      open
      title={`Reset password: ${user.username}`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!valid || update.isPending} onClick={() => update.mutate({ id: user.id, password }, { onSuccess: onClose })}>Reset</Button>
        </>
      }
    >
      <Field label="New password" hint="At least 10 characters">
        <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" maxLength={256} autoFocus />
      </Field>
      {update.isError && <div role="alert" className="text-red-600 dark:text-red-400">{errorText(update.error)}</div>}
    </Dialog>
  )
}

// ---------------------------------------------------------------- settings

function SettingsTab() {
  const q = useSettings()
  if (q.isPending) return <Loading />
  if (q.isError) return <ErrorBox error={q.error} onRetry={() => void q.refetch()} />
  return <SettingsForm initial={q.data} />
}

function SettingsForm({ initial }: { initial: Settings }) {
  const save = useUpdateSettings()
  const [s, setS] = useState<Settings>({ ...initial, webhook_url: initial.webhook_url ?? '' })
  const [saved, setSaved] = useState(false)
  const num = (k: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setSaved(false)
    setS({ ...s, [k]: Number(e.target.value) })
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate(
      { ...s, webhook_url: s.webhook_url || null },
      { onSuccess: () => setSaved(true) },
    )
  }

  return (
    <Card className="max-w-xl">
      <form onSubmit={submit} className="space-y-4 p-4">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={s.webhook_enabled} onChange={(e) => { setSaved(false); setS({ ...s, webhook_enabled: e.target.checked }) }} />
          <span>Webhook enabled</span>
        </label>
        <Field label="Webhook URL" hint="Receives a JSON POST for each new alert with confidence rule or info, and when a sensor goes offline.">
          <Input type="url" value={s.webhook_url ?? ''} maxLength={1000} placeholder="https://hooks.example.com/wids" onChange={(e) => { setSaved(false); setS({ ...s, webhook_url: e.target.value }) }} />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Feature retention (days)" hint="1-365">
            <Input type="number" min={1} max={365} value={s.retention_features_days} onChange={num('retention_features_days')} />
          </Field>
          <Field label="Evidence retention (days)" hint="1-365">
            <Input type="number" min={1} max={365} value={s.retention_evidence_days} onChange={num('retention_evidence_days')} />
          </Field>
          <Field label="Offline after (seconds)" hint="60-3600">
            <Input type="number" min={60} max={3600} value={s.offline_after_seconds} onChange={num('offline_after_seconds')} />
          </Field>
        </div>
        {save.isError && <div role="alert" className="text-red-600 dark:text-red-400">{errorText(save.error)}</div>}
        <div className="flex items-center gap-3">
          <Button type="submit" variant="primary" disabled={save.isPending}>Save settings</Button>
          {saved && <span className="text-xs text-emerald-600 dark:text-emerald-400">Saved.</span>}
        </div>
      </form>
    </Card>
  )
}

// ---------------------------------------------------------------- audit

const AUDIT_PAGE = 50

function AuditTab() {
  const [offset, setOffset] = useState(0)
  const q = useAuditLog(AUDIT_PAGE, offset)
  return (
    <Card>
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorBox error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.items.length === 0 ? (
        <Empty>No audit entries.</Empty>
      ) : (
        <>
          <Table>
            <thead><tr><Th>When</Th><Th>User</Th><Th>Action</Th><Th>Target</Th><Th>Details</Th></tr></thead>
            <tbody>
              {q.data.items.map((e) => (
                <tr key={e.id} className="hover:bg-muted/50">
                  <Td className="whitespace-nowrap">{formatDateTime(e.at)}</Td>
                  <Td>{e.username ?? '-'}</Td>
                  <Td className="font-mono">{e.action}</Td>
                  <Td className="font-mono">{e.target}</Td>
                  <Td className="max-w-md truncate font-mono text-xs" title={e.details ? JSON.stringify(e.details) : ''}>{e.details ? JSON.stringify(e.details) : ''}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination offset={offset} limit={AUDIT_PAGE} total={q.data.total} onChange={setOffset} />
        </>
      )}
    </Card>
  )
}
