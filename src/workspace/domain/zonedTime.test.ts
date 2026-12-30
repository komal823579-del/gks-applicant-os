import { describe, expect, it } from 'vitest'
import { daysBetween, instantOf, isKnownTimeZone, longDate, offsetMinutes, shiftDate, todayIn, wallClock } from './zonedTime'

describe('zoned time', () => {
  it('knows real zone names only', () => {
    expect(isKnownTimeZone('Asia/Seoul')).toBe(true)
    expect(isKnownTimeZone('Asia/Kolkata')).toBe(true)
    expect(isKnownTimeZone('Mars/Base')).toBe(false)
  })

  it('works out offsets, including half hours and clock changes', () => {
    const at = Date.UTC(2027, 0, 15, 12)
    expect(offsetMinutes('Asia/Seoul', at)).toBe(540)
    expect(offsetMinutes('Asia/Kolkata', at)).toBe(330)
    expect(offsetMinutes('UTC', at)).toBe(0)
    expect(offsetMinutes('Europe/London', Date.UTC(2027, 6, 1))).toBe(60)
  })

  it('turns a Korea deadline into an instant, and shows it in India', () => {
    const at = instantOf('2026-09-30', '18:00', 'Asia/Seoul')
    expect(new Date(at).toISOString()).toBe('2026-09-30T09:00:00.000Z')
    expect(wallClock(at, 'Asia/Kolkata')).toMatchObject({ date: '2026-09-30', time: '14:30' })
  })

  it('reads a date without a time as the whole day, to its last millisecond', () => {
    const at = instantOf('2027-01-15', null, 'Asia/Kolkata')
    expect(new Date(at).toISOString()).toBe('2027-01-15T18:29:59.999Z')
    expect(todayIn('Asia/Kolkata', at)).toBe('2027-01-15')
    expect(todayIn('Asia/Kolkata', at + 1)).toBe('2027-01-16')
  })

  it('handles a time skipped by a clock change', () => {
    // 30 March 2025, 02:30 does not exist in London: clocks went from 01:00 to 02:00 UTC.
    const at = instantOf('2025-03-30', '02:30', 'Europe/London')
    expect(wallClock(at, 'Europe/London').date).toBe('2025-03-30')
    expect(Number.isFinite(at)).toBe(true)
  })

  it('counts and shifts days across months and years', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3)
    expect(daysBetween('2027-01-02', '2026-12-30')).toBe(-3)
    expect(shiftDate('2027-02-27', 2)).toBe('2027-03-01')
    expect(shiftDate('2027-01-01', -1)).toBe('2026-12-31')
    expect(longDate('2027-01-15')).toBe('15 January 2027')
  })

  it('refuses malformed input', () => {
    expect(() => instantOf('2027-1-5', null, 'UTC')).toThrow()
    expect(() => instantOf('2027-01-05', '25:00', 'UTC')).toThrow()
  })
})
