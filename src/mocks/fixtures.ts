// Small in-memory dataset for demoing the UI without a backend (VITE_MOCK=1).
import type { components } from '@/api/schema'

type S = components['schemas']
const ago = (s: number) => new Date(Date.now() - s * 1000).toISOString()
const MIN = 60
const HOUR = 3600

export const devices: S['Device'][] = [
  {
    id: 1,
    name: 'sensor-lobby',
    online: true,
    last_seen: ago(8),
    created_at: ago(30 * 86400),
    last_heartbeat: {
      sent_at: 0, running: true, uptime_s: 5 * 86400 + 3600, frames_total: 812_345_678, restarts: 1,
      iface: 'wlan1', channel: '100 HT40+', width: 'HT40+', cpu_percent: 23.5, temp_c: 58.2,
      disk_free_gb: 41.7, raw_dir_mb: 612, clock_offset_ms: 12, spool_pending: 0, dfs_warning: false,
      model_ready: true, model_trusted: true, model_version: 'iforest-2026.12.1', software_version: '0.4.2', error: null,
    },
  },
  {
    id: 2,
    name: 'sensor-lab',
    online: false,
    last_seen: ago(25 * MIN),
    created_at: ago(12 * 86400),
    last_heartbeat: {
      sent_at: 0, running: false, uptime_s: 3 * HOUR, frames_total: 1_234_567, restarts: 7,
      channel: '36 HT20', width: 'HT20', cpu_percent: 91.2, temp_c: 77.9, disk_free_gb: 2.1,
      raw_dir_mb: 4010, spool_pending: 128, dfs_warning: true, model_ready: true, model_trusted: false,
      model_version: 'iforest-2026.12.1', software_version: '0.4.1', error: 'capture interface lost',
    },
  },
]

const base = (
  id: number, device: number, startAgo: number, seconds: number,
  p: Partial<S['Alert']>,
): S['Alert'] => ({
  id, device_id: device, device_name: devices[device - 1].name, edge_event_id: `evt-${id}`,
  start: ago(startAgo), end: ago(startAgo - seconds), seconds, detector: 'B', types: ['deauth_flood'],
  confidence: 'rule', peak_score: 0.93, status: 'open',
  explain: ['deauth rate 48/s exceeds rule threshold 10/s'],
  features: { deauth: 48, frames: 920, probe_req: 12, mgmt_ratio: 0.71 },
  details: {}, evidence_count: 0, created_at: ago(startAgo), updated_at: ago(startAgo - seconds),
  ...p,
})

export const alerts: S['Alert'][] = [
  base(12, 1, 4 * MIN, 35, { evidence_count: 2 }),
  base(11, 1, 40 * MIN, 120, { detector: 'A+B', types: ['evil_twin', 'new_ap'], confidence: 'rule', peak_score: 0.88,
    explain: ['2 BSSIDs never seen before advertise SSID "Campus-WiFi"'],
    features: { new_bssid_count: 2, beacon: 310 }, details: { new_bssids: ['aa:bb:cc:11:22:33', 'aa:bb:cc:11:22:34'] } }),
  base(10, 2, 2 * HOUR, 300, { detector: 'A', types: ['traffic_anomaly'], confidence: 'info', peak_score: 0.64, status: 'acknowledged',
    explain: ['frames 4.1x above baseline'], features: { frames: 4100, data: 3000 } }),
  base(9, 1, 5 * HOUR, 20, { detector: 'A', types: ['traffic_anomaly'], confidence: 'low', peak_score: 0.41, status: 'resolved' }),
  base(8, 1, 9 * HOUR, 60, { detector: 'A', types: ['traffic_anomaly'], confidence: 'normal', peak_score: 0.77, status: 'false_positive' }),
  base(7, 2, 20 * HOUR, 600, { detector: 'system', types: ['sensor_offline'], confidence: 'system', peak_score: null, explain: ['No heartbeat for 120 s'], features: {} }),
]

export const evidence: S['Blob'][] = [
  { id: 101, kind: 'evidence', alert_id: 12, device_id: 1, chunk_id: 'capture_20261220_140500', start: ago(5 * MIN), end: ago(4 * MIN),
    size: 482_113, sha256: 'a'.repeat(64), created_at: ago(3 * MIN), expires_at: ago(-30 * 86400) },
  { id: 102, kind: 'evidence', alert_id: 12, device_id: 1, chunk_id: 'capture_20261220_140600', start: ago(4 * MIN), end: ago(3 * MIN),
    size: 391_870, sha256: 'b'.repeat(64), created_at: ago(2 * MIN), expires_at: ago(-30 * 86400) },
]

export const captures: S['Capture'][] = [
  {
    id: 2, device_id: 1, device_name: 'sensor-lobby', profile: 'field', experiment: 'deauth-lab-01', channel: 100, width: 'HT40+',
    duration_s: 900, max_packets: null, state: 'done', stop_requested: false, packets: 1_204_332, filename: 'field-2.pcap', message: null,
    detection_resumed: true, username: 'admin', created_at: ago(3 * HOUR), started_at: ago(3 * HOUR - 4), finished_at: ago(3 * HOUR - 904),
    marks: [{ id: 1, start: ago(3 * HOUR - 100), end: ago(3 * HOUR - 160), attack: 'Deauth', pmf: 'off', notes: 'aireplay-ng' }],
    file_available: true, file_size: 48_300_000,
    ground_truth_csv: 'start,end,attack,pmf,notes\n2026-12-20T10:00:00Z,2026-12-20T10:01:00Z,Deauth,off,aireplay-ng\n',
  },
  {
    id: 1, device_id: 2, device_name: 'sensor-lab', profile: 'quick', experiment: '', channel: 36, width: 'HT20',
    duration_s: 60, max_packets: 100_000, state: 'failed', stop_requested: false, packets: 0, filename: null,
    message: 'Adapter did not enter monitor mode', detection_resumed: false, username: 'admin',
    created_at: ago(26 * HOUR), started_at: ago(26 * HOUR - 3), finished_at: ago(26 * HOUR - 9), marks: [], file_available: false,
  },
]

export const accessPoints: S['AccessPoint'][] = [
  { bssid: '00:11:22:33:44:55', ssid: 'Campus-WiFi', channel: 100, signal_dbm: -48, classification: 'authorized', note: 'Core AP, floor 1', first_seen: ago(30 * 86400), last_seen: ago(10), last_device_id: 1 },
  { bssid: 'aa:bb:cc:11:22:33', ssid: 'Campus-WiFi', channel: 6, signal_dbm: -61, classification: 'suspected_rogue', note: null, first_seen: ago(40 * MIN), last_seen: ago(MIN), last_device_id: 1 },
  { bssid: 'aa:bb:cc:11:22:34', ssid: 'Campus-WiFi', channel: 6, signal_dbm: -63, classification: 'unknown', note: null, first_seen: ago(40 * MIN), last_seen: ago(MIN), last_device_id: 1 },
  { bssid: '3c:84:6a:01:02:03', ssid: 'CoffeeShop', channel: 11, signal_dbm: -82, classification: 'neighbor', note: 'Next door', first_seen: ago(9 * 86400), last_seen: ago(20 * MIN), last_device_id: 2 },
  { bssid: '3c:84:6a:0a:0b:0c', ssid: null, channel: 1, signal_dbm: -90, classification: 'unknown', note: null, first_seen: ago(2 * 86400), last_seen: ago(3 * HOUR), last_device_id: 2 },
]

export const users: S['User'][] = [
  { id: 1, username: 'admin', role: 'admin', disabled: false, created_at: ago(60 * 86400), last_login_at: ago(HOUR) },
  { id: 2, username: 'viewer', role: 'viewer', disabled: false, created_at: ago(20 * 86400), last_login_at: ago(2 * 86400) },
  { id: 3, username: 'old.staff', role: 'viewer', disabled: true, created_at: ago(90 * 86400), last_login_at: null },
]

export const settings: S['Settings'] = {
  webhook_enabled: false,
  webhook_url: null,
  retention_features_days: 30,
  retention_evidence_days: 30,
  offline_after_seconds: 120,
}

export const audit: S['AuditEntry'][] = Array.from({ length: 60 }, (_, i) => ({
  id: 100 - i,
  at: ago(i * 17 * MIN),
  username: i % 4 === 0 ? 'viewer' : 'admin',
  action: ['auth.login', 'alert.status', 'ap.classify', 'settings.update', 'user.create'][i % 5],
  target: ['session', `alert:${12 - (i % 6)}`, '00:11:22:33:44:55', 'settings', 'user:3'][i % 5],
  details: i % 5 === 1 ? { to: 'acknowledged' } : {},
}))

export const actions: S['AlertAction'][] = [
  { id: 1, username: 'admin', from_status: 'open', to_status: 'acknowledged', comment: 'Looking into it', at: ago(HOUR) },
]

// ---- sensor model / training (device 1 only)

const nowSec = () => Math.floor(Date.now() / 1000)

export function sensorStatus(): S['SensorStatus'] {
  const t = nowSec()
  return {
    sent_at: t - 20,
    brain: {
      power: 87.4, level: 'Strong', coverage: 78.5, stability: 96.2, fa_score: 100, fa_events_per_hour: 0.4, fa_hours_measured: 36,
      coverage_grid: Array.from({ length: 7 }, (_, d) => Array.from({ length: 24 }, (_, h) => (d >= 5 && h < 6 ? 0.2 : Math.min(1, 0.4 + ((d * 7 + h * 3) % 10) / 15)))),
      hours_of_data: 118.5, train_windows: 426_600, last_fit: t - 5400, next_retrain_in: 1500,
      protected_ssids: ['Campus-WiFi', ' Guest', 'eduroam'], a_trusted: true, a_distrust_since: null,
      train_policy: 'Rolling 7 days', learning_paused: false,
    },
    detector: {
      a_threshold: 0.4372, a_threshold_source: 'calibrated on held-out data',
      single_occurrence: [
        { feature: 'evil_twin', meaning: 'Known SSID advertised by an unknown BSSID' },
        { feature: 'wps_probe', meaning: 'WPS probe response from a new device' },
      ],
      flood_limits: [
        { feature: 'deauth', meaning: 'Deauthentication frames per second', limit: 10 },
        { feature: 'probe_req', meaning: 'Probe requests per second', limit: 150 },
      ],
    },
    shadow_models: [
      {
        key: 'lightgbm', state: 'running', model: 'lgbm-wids', revision: 'r42', last_run: t - 300, windows_24h: 17_280, non_normal_share_24h: 0.012,
        by_class_24h: { normal: 17_072, deauth_flood: 140, probe_flood: 68 }, stats: { chunks_done: 288, queue: 0, mean_run_s: 1.84 },
      },
      {
        key: 'model_c', state: 'failing', model: 'model-c', revision: 'r7', last_run: t - 7200, last_error: 'timeout calling inference service', last_error_at: t - 3600,
        windows_24h: 4_320, non_normal_share_24h: null, by_class_24h: {}, stats: { calls_ok: 120, latency_ms: null },
      },
    ],
    pending_aps: [
      { bssid: 'de:ad:be:ef:00:01', ssids: ['Campus-WiFi'], first_seen: t - 3600, last_seen: t - 60, seconds: 940, signal: -61, local_admin: true },
      { bssid: '00:11:22:33:44:55', ssids: ['CoffeeShop'], first_seen: t - 7200, last_seen: t - 30, seconds: 410, signal: -72, local_admin: false },
    ],
    transmitters_last_min: 41,
    kpi: { frames_per_s: 612.4, data_per_s: 388.1, encrypted_pct: 91.3, retry_pct: 7.8, signal_dbm: -63 },
    raw_file: 'capture-20261220-19.pcap',
    baseline_dirs: ['/var/wids/baseline'],
    log: ['19:00:01 capture started on wlan1', '19:05:12 model refit finished (426600 windows)', '19:10:44 shadow lightgbm ok'],
  }
}

export function trainingInfo(): S['TrainingInfo'] {
  const t = nowSec()
  const today = new Date(t * 1000)
  const days = Array.from({ length: 21 }, (_, i) => {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (20 - i)))
    const weekday = (d.getUTCDay() + 6) % 7
    const seconds = i % 9 === 4 ? 30_000 : i === 20 ? 40_000 : 86_000
    return {
      date: d.toISOString().slice(0, 10), weekday, hour_secs: Array.from({ length: 24 }, () => Math.round(seconds / 24)),
      seconds, flagged: i % 6 === 2 ? 120 : 0, selected: i >= 13 && i < 20 ? seconds : 0,
    }
  })
  return {
    now: t,
    policy: {
      mode: 'roll', days: 7, chosen: [],
      excludes: [{ start: t - 5 * 86400, end: t - 5 * 86400 + 3600, reason: 'Pentest window', auto: false }],
      pause_until: null, raw_retention: { enabled: true, days: 7 }, feat_retention: { enabled: false, days: 0 },
    },
    policy_text: 'Rolling: the latest 7 days', paused: false, min_days: 3, days,
    selected_seconds: 560_000, coverage: 78.5, trained_on: 516_600, raw_files: 168, raw_bytes: 4_210_000_000,
    features_bytes: 380_000_000, would_delete_files: 24, would_delete_bytes: 600_000_000, would_delete_rows: 0,
    last_cleanup_day: new Date((t - 86400) * 1000).toISOString().slice(0, 10), cleanup_hour: 3,
  }
}
