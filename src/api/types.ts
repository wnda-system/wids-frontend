import type { components } from './schema'

type S = components['schemas']

export type Alert = S['Alert']
export type AlertDetail = S['AlertDetail']
export type AlertPage = S['AlertPage']
export type AlertAction = S['AlertAction']
export type AlertStatus = S['AlertStatus']
export type Confidence = S['Confidence']
export type Detector = S['Detector']
export type Blob = S['Blob']
export type AccessPoint = S['AccessPoint']
export type ApClassification = S['ApClassification']
export type Device = S['Device']
export type Heartbeat = S['Heartbeat']
export type SensorStatus = S['SensorStatus']
export type TrainingInfo = S['TrainingInfo']
export type BrainStatus = S['BrainStatus']
export type ShadowModel = S['ShadowModel']
export type PendingAp = S['PendingAp']
export type DetectorRule = S['DetectorRule']
export type Me = S['Me']
export type Role = S['Role']
export type Overview = S['Overview']
export type Timeseries = S['Timeseries']
export type User = S['User']
export type Settings = S['Settings']
export type AuditPage = S['AuditPage']
export type AuditEntry = S['AuditEntry']
export type Capture = S['Capture']
export type CaptureCreate = S['CaptureCreate']
export type CaptureMark = S['CaptureMark']
export type CaptureMarkCreate = S['CaptureMarkCreate']
export type CaptureState = S['CaptureState']
export type CaptureProfile = S['CaptureProfile']
export type CaptureWidth = S['CaptureWidth']
export type CaptureAttack = S['CaptureAttack']
export type CapturePmf = S['CapturePmf']
export type SensorKpi = S['SensorKpi']

export const ALERT_STATUSES: AlertStatus[] = ['open', 'acknowledged', 'resolved', 'false_positive']
export const CONFIDENCES: Confidence[] = ['rule', 'info', 'low', 'normal', 'system']
export const DETECTORS: Detector[] = ['A', 'B', 'A+B', 'system']
export const CAPTURE_ATTACKS: CaptureAttack[] = ['Deauth', 'Disas', '(Re)Assoc', 'RogueAP', 'Evil_Twin', 'Krack', 'Kr00k', 'SSDP', 'Other']
export const CAPTURE_PMFS: CapturePmf[] = ['off', 'on', 'unknown']
export const CAPTURE_WIDTHS: CaptureWidth[] = ['HT40+', 'HT40-', 'HT20', '80MHz']

const OPEN_STATES: CaptureState[] = ['queued', 'starting', 'capturing', 'saving']
/** Still using the sensor's adapter. */
export const isOpenCapture = (c: Pick<Capture, 'state'>): boolean => OPEN_STATES.includes(c.state)

export const AP_CLASSES: ApClassification[] = ['unknown', 'authorized', 'neighbor', 'suspected_rogue']

/** Filters for GET /alerts. Also the TanStack Query key for alert lists. */
export interface AlertFilters {
  status?: AlertStatus
  confidence?: Confidence
  detector?: Detector
  type?: string
  device_id?: number
  from?: string
  to?: string
  limit: number
  offset: number
}
