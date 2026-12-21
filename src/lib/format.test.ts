import { dayEndIso, dayStartIso, formatDateTime, formatDuration, formatTime } from './format'

describe('Bangkok date formatting', () => {
  it('formats UTC instants as Asia/Bangkok (UTC+7), en-GB', () => {
    expect(formatDateTime('2026-12-20T12:05:09Z')).toBe('20 Dec 2026, 19:05:09')
  })
  it('rolls the date over at the Bangkok midnight', () => {
    expect(formatDateTime('2026-12-20T17:30:00Z')).toContain('21 Dec 2026')
    expect(formatTime('2026-12-20T17:30:00Z')).toBe('00:30')
  })
  it('returns a dash for missing or invalid input', () => {
    expect(formatDateTime(null)).toBe('-')
    expect(formatDateTime('not a date')).toBe('-')
  })
  it('builds day bounds with the +07:00 offset', () => {
    expect(dayStartIso('2026-12-20')).toBe('2026-12-20T00:00:00+07:00')
    expect(dayEndIso('2026-12-20')).toBe('2026-12-20T23:59:59+07:00')
  })
  it('formats durations', () => {
    expect(formatDuration(5)).toBe('5s')
    expect(formatDuration(125)).toBe('2m 05s')
    expect(formatDuration(3720)).toBe('1h 02m')
  })
})
