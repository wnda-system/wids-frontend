import { delay, http, HttpResponse, sse } from 'msw'
import type { components } from '@/api/schema'
import * as fx from './fixtures'

type S = components['schemas']
const B = '/api/v1'

// Mutable copies so PATCH/POST/PUT show up in the UI.
const alerts = structuredClone(fx.alerts)
const aps = structuredClone(fx.accessPoints)
const users = structuredClone(fx.users)
let settings = structuredClone(fx.settings)
const actions = new Map<number, S['AlertAction'][]>([[10, structuredClone(fx.actions)]])
const captures = structuredClone(fx.captures)
let nextId = 100

const SESSION = 'wnda-mock-user'
const getUser = (): S['Me'] | null => {
  const raw = sessionStorage.getItem(SESSION)
  return raw ? (JSON.parse(raw) as S['Me']) : null
}
const problem = (status: number, title: string, detail?: string) =>
  HttpResponse.json({ type: 'about:blank', title, status, detail }, { status, headers: { 'Content-Type': 'application/problem+json' } })
const requireUser = () => getUser() ?? null
const requireAdmin = () => getUser()?.role === 'admin'

function series(from: number, to: number, metrics: string[], step: number) {
  const points = []
  for (let t = from; t <= to; t += step * 1000) {
    const values: Record<string, number> = {}
    metrics.forEach((m, i) => {
      const wave = 1 + 0.4 * Math.sin(t / 60000 + i)
      values[m] = m === 'deauth' ? (Math.floor(t / 60000) % 5 === 0 ? 12 : 0) : m === 'a_score' ? Math.max(0, 0.3 * wave) : m === 'frames' ? 600 * wave : 20 * wave * (i + 1)
    })
    points.push({ t: new Date(t).toISOString(), values })
  }
  return { step, metrics, points }
}

function overview(): S['Overview'] {
  const open = alerts.filter((a) => a.status === 'open')
  const by = new Map<string, number>()
  open.forEach((a) => by.set(a.confidence, (by.get(a.confidence) ?? 0) + 1))
  const hour = 3600_000
  const top = new Map<string, number>()
  alerts.forEach((a) => a.types.forEach((t) => top.set(t, (top.get(t) ?? 0) + 1)))
  const nowH = Math.floor(Date.now() / hour) * hour
  return {
    open_alerts: open.length,
    open_by_confidence: [...by].map(([key, count]) => ({ key, count })),
    alerts_24h: alerts.length,
    devices_online: fx.devices.filter((d) => d.online).length,
    devices_total: fx.devices.length,
    frames_per_sec: 612.4,
    new_aps_24h: 2,
    top_types_7d: [...top].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count),
    alerts_hourly_24h: Array.from({ length: 24 }, (_, i) => ({
      t: new Date(nowH - (23 - i) * hour).toISOString(),
      count: (i * 7) % 5 === 0 ? 3 : i % 3,
    })),
    alerts_daily_7d: Array.from({ length: 7 }, (_, i) => ({
      t: new Date(nowH - (6 - i) * 24 * hour).toISOString(),
      count: 2 + ((i * 5) % 9),
    })),
  }
}

/** Moves a capture through its states by wall-clock time, like a real sensor would. */
function advance(c: S['Capture']): S['Capture'] {
  if (['done', 'failed', 'cancelled'].includes(c.state)) return c
  const age = (Date.now() - Date.parse(c.created_at)) / 1000
  if (c.state === 'queued' && age > 3) {
    c.state = c.stop_requested ? 'cancelled' : 'starting'
    if (c.state === 'cancelled') c.finished_at = new Date().toISOString()
  }
  if (c.state === 'starting' && age > 6) {
    c.state = 'capturing'
    c.started_at = new Date(Date.parse(c.created_at) + 6000).toISOString()
  }
  if (c.state === 'capturing') {
    const run = (Date.now() - Date.parse(c.started_at!)) / 1000
    c.packets = Math.floor(Math.min(run, c.duration_s) * 520)
    if (c.max_packets != null && c.packets >= c.max_packets) {
      c.packets = c.max_packets
      c.stop_requested = true
    }
    if (c.stop_requested || run >= c.duration_s) {
      c.state = 'saving'
      c.finished_at = new Date().toISOString()
      c.marks.forEach((m) => { m.end ??= c.finished_at })
    }
  }
  if (c.state === 'saving' && Date.now() - Date.parse(c.finished_at!) > 3000) {
    c.state = 'done'
    c.file_available = true
    c.file_size = c.packets * 40
    c.filename = `capture-${c.id}.pcap`
    c.detection_resumed = true
    if (c.profile === 'field') c.ground_truth_csv = 'start,end,attack,pmf,notes\n' + c.marks.map((m) => `${m.start},${m.end},${m.attack},${m.pmf},${m.notes}`).join('\n') + '\n'
  }
  return c
}
const findCapture = (id: unknown) => captures.find((x) => x.id === Number(id))

export const handlers = [
  http.post(`${B}/auth/login`, async ({ request }) => {
    const { username, password } = (await request.json()) as { username: string; password: string }
    if (password === 'wrong') return problem(401, 'Invalid credentials', 'Username or password is incorrect.')
    const me: S['Me'] = { id: username === 'viewer' ? 2 : 1, username, role: username.startsWith('viewer') ? 'viewer' : 'admin' }
    sessionStorage.setItem(SESSION, JSON.stringify(me))
    return HttpResponse.json(me)
  }),
  http.post(`${B}/auth/logout`, () => {
    sessionStorage.removeItem(SESSION)
    return new HttpResponse(null, { status: 204 })
  }),
  http.get(`${B}/auth/me`, () => requireUser() ? HttpResponse.json(getUser()) : problem(401, 'Unauthorized', 'Sign in first.')),

  http.get(`${B}/overview`, async () => { await delay(150); return HttpResponse.json(overview()) }),
  http.get(`${B}/timeseries`, ({ request }) => {
    const u = new URL(request.url)
    const from = Date.parse(u.searchParams.get('from') ?? '')
    const to = Date.parse(u.searchParams.get('to') ?? '')
    const metrics = (u.searchParams.get('metrics') ?? 'frames').split(',')
    return HttpResponse.json(series(from, to, metrics, Math.max(5, Math.round((to - from) / 1000 / 120))))
  }),

  // Simulates a live detection every 20 s so toasts and row highlights can be demoed.
  sse<{ alert: string }>(`${B}/alerts/stream`, ({ client, request }) => {
    const timer = setInterval(() => {
      const now = new Date().toISOString()
      const a: S['Alert'] = {
        ...fx.alerts[0], id: nextId++, edge_event_id: `live-${nextId}`, start: now, end: now, seconds: 5,
        created_at: now, updated_at: now, status: 'open', evidence_count: 0,
        types: [nextId % 2 ? 'deauth_flood' : 'probe_flood'], confidence: nextId % 3 ? 'rule' : 'info',
      }
      alerts.unshift(a)
      client.send({ event: 'alert', data: JSON.stringify(a) })
    }, 20_000)
    request.signal.addEventListener('abort', () => clearInterval(timer))
  }),
  http.get(`${B}/alerts`, ({ request }) => {
    const u = new URL(request.url)
    const g = (k: string) => u.searchParams.get(k)
    let items = alerts.filter((a) =>
      (!g('status') || a.status === g('status')) &&
      (!g('confidence') || a.confidence === g('confidence')) &&
      (!g('detector') || a.detector === g('detector')) &&
      (!g('type') || a.types.some((t) => t.toLowerCase().includes(g('type')!.toLowerCase()))) &&
      (!g('device_id') || a.device_id === Number(g('device_id'))) &&
      (!g('from') || Date.parse(a.start) >= Date.parse(g('from')!)) &&
      (!g('to') || Date.parse(a.start) <= Date.parse(g('to')!)),
    )
    items = items.sort((a, b) => Date.parse(b.start) - Date.parse(a.start))
    const limit = Number(g('limit') ?? 50)
    const offset = Number(g('offset') ?? 0)
    return HttpResponse.json({ items: items.slice(offset, offset + limit), total: items.length })
  }),
  http.get(`${B}/alerts/:id`, ({ params }) => {
    const a = alerts.find((x) => x.id === Number(params.id))
    return a ? HttpResponse.json({ ...a, actions: actions.get(a.id) ?? [] }) : problem(404, 'Not found', 'No such alert.')
  }),
  http.post(`${B}/alerts/:id/status`, async ({ params, request }) => {
    if (!requireAdmin()) return problem(403, 'Forbidden', 'Administrator role required.')
    const a = alerts.find((x) => x.id === Number(params.id))
    if (!a) return problem(404, 'Not found')
    const body = (await request.json()) as { status: S['AlertStatus']; comment?: string }
    const list = actions.get(a.id) ?? []
    list.push({ id: nextId++, username: getUser()!.username, from_status: a.status, to_status: body.status, comment: body.comment ?? null, at: new Date().toISOString() })
    actions.set(a.id, list)
    a.status = body.status
    a.updated_at = new Date().toISOString()
    return HttpResponse.json({ ...a, actions: list })
  }),
  http.get(`${B}/alerts/:id/evidence`, ({ params }) =>
    HttpResponse.json(fx.evidence.filter((b) => b.alert_id === Number(params.id)))),
  http.get(`${B}/blobs/:id/download`, () =>
    new HttpResponse(new Uint8Array([0x1f, 0x8b]), { headers: { 'Content-Type': 'application/gzip', 'Content-Disposition': 'attachment; filename="mock.csv.gz"' } })),

  http.get(`${B}/access-points`, ({ request }) => {
    const u = new URL(request.url)
    const q = (u.searchParams.get('q') ?? '').toLowerCase()
    const c = u.searchParams.get('classification')
    return HttpResponse.json(aps.filter((a) => (!c || a.classification === c) && (!q || a.bssid.includes(q) || (a.ssid ?? '').toLowerCase().includes(q))))
  }),
  http.patch(`${B}/access-points/:bssid`, async ({ params, request }) => {
    if (!requireAdmin()) return problem(403, 'Forbidden', 'Administrator role required.')
    const ap = aps.find((a) => a.bssid === params.bssid)
    if (!ap) return problem(404, 'Not found')
    Object.assign(ap, await request.json())
    return HttpResponse.json(ap)
  }),

  http.get(`${B}/devices`, () => HttpResponse.json(fx.devices)),
  http.get(`${B}/devices/:id`, ({ params }) => {
    const d = fx.devices.find((x) => x.id === Number(params.id))
    return d ? HttpResponse.json(d) : problem(404, 'Not found')
  }),

  http.get(`${B}/devices/:id/status`, ({ params }) =>
    Number(params.id) === 1 ? HttpResponse.json(fx.sensorStatus()) : problem(404, 'Not found', 'Sensor has not sent this data yet.')),
  http.get(`${B}/devices/:id/training`, ({ params }) =>
    Number(params.id) === 1 ? HttpResponse.json(fx.trainingInfo()) : problem(404, 'Not found', 'Sensor has not sent this data yet.')),

  http.get(`${B}/captures`, () => {
    if (!requireAdmin()) return problem(403, 'Forbidden', 'Administrator role required.')
    return HttpResponse.json(captures.map(advance))
  }),
  http.post(`${B}/captures`, async ({ request }) => {
    if (!requireAdmin()) return problem(403, 'Forbidden', 'Administrator role required.')
    const b = (await request.json()) as S['CaptureCreate']
    const dev = fx.devices.find((d) => d.id === b.device_id)
    if (!dev) return problem(404, 'Not found', 'No such sensor.')
    if (!dev.online) return problem(409, 'Conflict', 'The sensor is offline.')
    if (captures.some((c) => c.device_id === b.device_id && !['done', 'failed', 'cancelled'].includes(advance(c).state))) {
      return problem(409, 'Conflict', 'This sensor already has a capture in progress.')
    }
    const c: S['Capture'] = {
      id: nextId++, device_id: dev.id, device_name: dev.name, profile: b.profile, experiment: b.experiment ?? '', channel: b.channel, width: b.width,
      duration_s: b.duration_s, max_packets: b.max_packets ?? null, state: 'queued', stop_requested: false, packets: 0, filename: null, message: null,
      detection_resumed: null, username: getUser()!.username, created_at: new Date().toISOString(), started_at: null, finished_at: null,
      marks: [], file_available: false,
    }
    captures.unshift(c)
    return HttpResponse.json(c, { status: 201 })
  }),
  http.post(`${B}/captures/:id/stop`, ({ params }) => {
    if (!requireAdmin()) return problem(403, 'Forbidden')
    const c = findCapture(params.id)
    if (!c) return problem(404, 'Not found')
    c.stop_requested = true
    return HttpResponse.json(advance(c))
  }),
  http.post(`${B}/captures/:id/marks`, async ({ params, request }) => {
    if (!requireAdmin()) return problem(403, 'Forbidden')
    const c = findCapture(params.id)
    if (!c) return problem(404, 'Not found')
    if (c.state !== 'capturing') return problem(409, 'Conflict', 'The capture is not recording.')
    if (c.marks.some((m) => !m.end)) return problem(409, 'Conflict', 'An attack mark is already running.')
    const b = (await request.json()) as S['CaptureMarkCreate']
    c.marks.push({ id: nextId++, start: new Date().toISOString(), end: null, attack: b.attack, pmf: b.pmf, notes: b.notes ?? '' })
    return HttpResponse.json(c)
  }),
  http.post(`${B}/captures/:id/marks/end`, ({ params }) => {
    if (!requireAdmin()) return problem(403, 'Forbidden')
    const c = findCapture(params.id)
    if (!c) return problem(404, 'Not found')
    const m = c.marks.find((x) => !x.end)
    if (!m) return problem(409, 'Conflict', 'No attack mark is running.')
    m.end = new Date().toISOString()
    return HttpResponse.json(c)
  }),
  http.delete(`${B}/captures/:id/marks/:markId`, ({ params }) => {
    if (!requireAdmin()) return problem(403, 'Forbidden')
    const c = findCapture(params.id)
    if (!c) return problem(404, 'Not found')
    c.marks = c.marks.filter((m) => m.id !== Number(params.markId))
    return HttpResponse.json(c)
  }),
  http.get(`${B}/captures/:id/file`, () =>
    new HttpResponse(new Uint8Array([0x1f, 0x8b]), { headers: { 'Content-Type': 'application/gzip', 'Content-Disposition': 'attachment; filename="capture.csv.gz"' } })),

  http.get(`${B}/users`, () => requireAdmin() ? HttpResponse.json(users) : problem(403, 'Forbidden')),
  http.post(`${B}/users`, async ({ request }) => {
    if (!requireAdmin()) return problem(403, 'Forbidden')
    const b = (await request.json()) as { username: string; role: S['Role'] }
    if (users.some((u) => u.username === b.username)) return problem(409, 'Conflict', 'That username already exists.')
    const u: S['User'] = { id: nextId++, username: b.username, role: b.role, disabled: false, created_at: new Date().toISOString(), last_login_at: null }
    users.push(u)
    return HttpResponse.json(u, { status: 201 })
  }),
  http.patch(`${B}/users/:id`, async ({ params, request }) => {
    if (!requireAdmin()) return problem(403, 'Forbidden')
    const u = users.find((x) => x.id === Number(params.id))
    if (!u) return problem(404, 'Not found')
    const { password, ...rest } = (await request.json()) as Record<string, unknown>
    void password
    Object.assign(u, rest)
    return HttpResponse.json(u)
  }),
  http.delete(`${B}/users/:id`, ({ params }) => {
    if (!requireAdmin()) return problem(403, 'Forbidden')
    const i = users.findIndex((x) => x.id === Number(params.id))
    if (i >= 0) users.splice(i, 1)
    return new HttpResponse(null, { status: 204 })
  }),
  http.get(`${B}/settings`, () => requireAdmin() ? HttpResponse.json(settings) : problem(403, 'Forbidden')),
  http.put(`${B}/settings`, async ({ request }) => {
    if (!requireAdmin()) return problem(403, 'Forbidden')
    settings = (await request.json()) as S['Settings']
    return HttpResponse.json(settings)
  }),
  http.get(`${B}/audit-log`, ({ request }) => {
    if (!requireAdmin()) return problem(403, 'Forbidden')
    const u = new URL(request.url)
    const limit = Number(u.searchParams.get('limit') ?? 50)
    const offset = Number(u.searchParams.get('offset') ?? 0)
    return HttpResponse.json({ items: fx.audit.slice(offset, offset + limit), total: fx.audit.length })
  }),
]
