import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, api, unwrap } from './client'
import type {
  AlertDetail,
  AlertFilters,
  AlertStatus,
  ApClassification,
  Capture,
  CaptureCreate,
  CaptureMarkCreate,
  Role,
  Settings,
} from './types'
import { isOpenCapture } from './types'

export const keys = {
  alerts: ['alerts'] as const,
  alertList: (f: AlertFilters) => ['alerts', 'list', f] as const,
  alert: (id: number) => ['alert', id] as const,
  evidence: (id: number) => ['alert', id, 'evidence'] as const,
  overview: ['overview'] as const,
  devices: ['devices'] as const,
  aps: (classification?: string, q?: string) => ['access-points', { classification, q }] as const,
  users: ['users'] as const,
  settings: ['settings'] as const,
  captures: ['captures'] as const,
  audit: (limit: number, offset: number) => ['audit-log', { limit, offset }] as const,
}

export function useOverview() {
  return useQuery({
    queryKey: keys.overview,
    queryFn: () => unwrap(api.GET('/overview')),
    refetchInterval: 30_000,
  })
}

export function useAlerts(filters: AlertFilters) {
  return useQuery({
    queryKey: keys.alertList(filters),
    queryFn: () => unwrap(api.GET('/alerts', { params: { query: filters } })),
    placeholderData: keepPreviousData,
  })
}

export function useAlert(id: number) {
  return useQuery({
    queryKey: keys.alert(id),
    queryFn: () => unwrap(api.GET('/alerts/{alertId}', { params: { path: { alertId: id } } })),
  })
}

export function useEvidence(id: number) {
  return useQuery({
    queryKey: keys.evidence(id),
    queryFn: () =>
      unwrap(api.GET('/alerts/{alertId}/evidence', { params: { path: { alertId: id } } })),
  })
}

export function useTimeseries(args: {
  device_id: number
  from: string
  to: string
  metrics: string[]
  step?: number
  enabled?: boolean
  refetchInterval?: number
  /** Keep showing the previous window while the next one loads. */
  keepPrevious?: boolean
}) {
  const { enabled = true, refetchInterval, keepPrevious, ...query } = args
  return useQuery({
    queryKey: ['timeseries', query],
    queryFn: () => unwrap(api.GET('/timeseries', { params: { query } })),
    enabled,
    refetchInterval,
    placeholderData: keepPrevious ? keepPreviousData : undefined,
  })
}

export function useDevices() {
  return useQuery({
    queryKey: keys.devices,
    queryFn: () => unwrap(api.GET('/devices')),
    refetchInterval: 15_000,
  })
}

const noRetry404 = (n: number, err: unknown) => !(err instanceof ApiError && err.status < 500) && n < 2

export function useDevice(id: number, enabled = true) {
  return useQuery({
    queryKey: ['device', id] as const,
    queryFn: () => unwrap(api.GET('/devices/{deviceId}', { params: { path: { deviceId: id } } })),
    refetchInterval: 15_000,
    retry: noRetry404,
    enabled,
  })
}

export function useDeviceStatus(id: number, enabled = true) {
  return useQuery({
    queryKey: ['device', id, 'status'] as const,
    queryFn: () => unwrap(api.GET('/devices/{deviceId}/status', { params: { path: { deviceId: id } } })),
    refetchInterval: 30_000,
    retry: noRetry404,
    enabled,
  })
}

export function useDeviceTraining(id: number, enabled = true) {
  return useQuery({
    queryKey: ['device', id, 'training'] as const,
    queryFn: () => unwrap(api.GET('/devices/{deviceId}/training', { params: { path: { deviceId: id } } })),
    refetchInterval: 300_000,
    retry: noRetry404,
    enabled,
  })
}

export function useAccessPoints(classification?: ApClassification, q?: string) {
  return useQuery({
    queryKey: keys.aps(classification, q),
    queryFn: () =>
      unwrap(
        api.GET('/access-points', {
          params: { query: { classification, q: q || undefined } },
        }),
      ),
    placeholderData: keepPreviousData,
  })
}

export function useUpdateAccessPoint() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { bssid: string; classification?: ApClassification; note?: string | null }) =>
      unwrap(
        api.PATCH('/access-points/{bssid}', {
          params: { path: { bssid: v.bssid } },
          body: { classification: v.classification, note: v.note },
        }),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['access-points'] }),
  })
}

export function useSetAlertStatus(id: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { status: AlertStatus; comment?: string }) =>
      unwrap(
        api.POST('/alerts/{alertId}/status', {
          params: { path: { alertId: id } },
          body: v,
        }),
      ),
    onSuccess: (data: AlertDetail) => {
      qc.setQueryData(keys.alert(id), data)
      void qc.invalidateQueries({ queryKey: keys.alerts })
      void qc.invalidateQueries({ queryKey: keys.overview })
    },
  })
}

// ---- admin

export function useUsers() {
  return useQuery({ queryKey: keys.users, queryFn: () => unwrap(api.GET('/users')) })
}

export function useUserMutations() {
  const qc = useQueryClient()
  const done = () => qc.invalidateQueries({ queryKey: keys.users })
  return {
    create: useMutation({
      mutationFn: (body: { username: string; password: string; role: Role }) =>
        unwrap(api.POST('/users', { body })),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: (v: { id: number; role?: Role; password?: string; disabled?: boolean }) => {
        const { id, ...body } = v
        return unwrap(api.PATCH('/users/{userId}', { params: { path: { userId: id } }, body }))
      },
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (id: number) =>
        unwrap(api.DELETE('/users/{userId}', { params: { path: { userId: id } } })),
      onSuccess: done,
    }),
  }
}

export function useSettings() {
  return useQuery({ queryKey: keys.settings, queryFn: () => unwrap(api.GET('/settings')) })
}

export function useUpdateSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Settings) => unwrap(api.PUT('/settings', { body })),
    onSuccess: (data) => qc.setQueryData(keys.settings, data),
  })
}

export function useAuditLog(limit: number, offset: number) {
  return useQuery({
    queryKey: keys.audit(limit, offset),
    queryFn: () => unwrap(api.GET('/audit-log', { params: { query: { limit, offset } } })),
    placeholderData: keepPreviousData,
  })
}

// ---- packet captures (admin)

export function useCaptures() {
  return useQuery({
    queryKey: keys.captures,
    queryFn: () => unwrap(api.GET('/captures')),
    refetchInterval: (q) => (q.state.data?.some(isOpenCapture) ? 2_000 : 15_000),
  })
}

export function useCaptureMutations() {
  const qc = useQueryClient()
  const put = (c: Capture) => {
    qc.setQueryData<Capture[]>(keys.captures, (old) => {
      if (!old) return [c]
      return old.some((x) => x.id === c.id) ? old.map((x) => (x.id === c.id ? c : x)) : [c, ...old]
    })
    void qc.invalidateQueries({ queryKey: keys.captures })
  }
  return {
    create: useMutation({
      mutationFn: (body: CaptureCreate) => unwrap(api.POST('/captures', { body })),
      onSuccess: put,
    }),
    stop: useMutation({
      mutationFn: (id: number) => unwrap(api.POST('/captures/{captureId}/stop', { params: { path: { captureId: id } } })),
      onSuccess: put,
    }),
    startMark: useMutation({
      mutationFn: (v: { id: number; body: CaptureMarkCreate }) =>
        unwrap(api.POST('/captures/{captureId}/marks', { params: { path: { captureId: v.id } }, body: v.body })),
      onSuccess: put,
    }),
    endMark: useMutation({
      mutationFn: (id: number) =>
        unwrap(api.POST('/captures/{captureId}/marks/end', { params: { path: { captureId: id } } })),
      onSuccess: put,
    }),
    deleteMark: useMutation({
      mutationFn: (v: { id: number; markId: number }) =>
        unwrap(api.DELETE('/captures/{captureId}/marks/{markId}', { params: { path: { captureId: v.id, markId: v.markId } } })),
      onSuccess: put,
    }),
  }
}
