import { describe, expect, it } from 'vitest'
import type { TimelineEvent } from '../content/types'
import { ageOn, describeCountdown, differsFromKst, eventStatus, formatInstant, isStale, nextEvent, parseYmd } from './dates'

const ev = (id: string, start: string, end: string, precision: TimelineEvent['date']['precision'] = 'exact'): TimelineEvent => ({
  id,
  title: id,
  date: { start, end, display: id, precision },
  track: 'all',
  sourceIds: [],
  verification: 'confirmed',
})

describe('eventStatus', () => {
  const window = ev('w', '2026-09-15T11:00:00+09:00', '2026-09-30T18:00:00+09:00').date
  it('is upcoming before the start (in KST)', () => {
    expect(eventStatus(window, new Date('2026-09-15T01:59:59Z'))).toBe('upcoming')
  })
  it('is ongoing from the start instant', () => {
    expect(eventStatus(window, new Date('2026-09-15T02:00:00Z'))).toBe('ongoing')
  })
  it('is ongoing until exactly 18:00 KST and past after', () => {
    expect(eventStatus(window, new Date('2026-09-30T09:00:00Z'))).toBe('ongoing')
    expect(eventStatus(window, new Date('2026-09-30T09:00:01Z'))).toBe('past')
  })
})

describe('nextEvent', () => {
  it('returns the first unfinished event in date order', () => {
    const events = [
      ev('c', '2027-01-07T00:00:00+09:00', '2027-01-07T23:59:59+09:00', 'day'),
      ev('a', '2026-10-16T00:00:00+09:00', '2026-10-16T23:59:59+09:00', 'day'),
      ev('b', '2026-12-23T18:00:00+09:00', '2026-12-23T18:00:00+09:00'),
    ]
    expect(nextEvent(events, new Date('2026-12-06T00:00:00Z'))?.id).toBe('b')
    expect(nextEvent(events, new Date('2026-12-23T09:00:01Z'))?.id).toBe('c')
    expect(nextEvent(events, new Date('2027-02-01T00:00:00Z'))).toBeUndefined()
  })
})

describe('describeCountdown', () => {
  it('counts days to a dated event', () => {
    const e = ev('x', '2026-12-23T18:00:00+09:00', '2026-12-23T18:00:00+09:00')
    expect(describeCountdown(e, new Date('2026-12-13T09:00:00Z'))).toBe('In 10 days')
    expect(describeCountdown(e, new Date('2026-12-23T00:00:00Z'))).toBe('Within 24 hours')
    expect(describeCountdown(e, new Date('2026-12-24T00:00:00Z'))).toBe('Passed')
  })
  it('describes an open window', () => {
    const e = ev('w', '2026-09-15T11:00:00+09:00', '2026-09-30T18:00:00+09:00')
    expect(describeCountdown(e, new Date('2026-09-20T00:00:00Z'))).toBe('Open now · 11 days left')
  })
  it('stays vague for month-precision events', () => {
    const e = ev('m', '2027-03-01T00:00:00+09:00', '2027-03-31T23:59:59+09:00', 'month')
    expect(describeCountdown(e, new Date('2026-12-06T00:00:00Z'))).toBe('In about 3 months')
    expect(describeCountdown(e, new Date('2027-03-10T00:00:00Z'))).toBe('Expected any time now')
  })
})

describe('date helpers', () => {
  it('computes age in completed years', () => {
    expect(ageOn('2002-03-02', '2027-03-01')).toBe(24)
    expect(ageOn('2002-03-01', '2027-03-01')).toBe(25)
    expect(ageOn('1986-09-02', '2026-09-01')).toBe(39)
    expect(ageOn('2004-02-29', '2027-03-01')).toBe(23)
  })
  it('validates YYYY-MM-DD strictly', () => {
    expect(parseYmd('2026-02-29')).toBeNull()
    expect(parseYmd('2028-02-29')).toEqual({ y: 2028, m: 2, d: 29 })
    expect(parseYmd('2026-1-5')).toBeNull()
  })
  it('converts KST to another zone', () => {
    expect(formatInstant('2026-09-30T18:00:00+09:00', 'Asia/Kolkata', 'en-GB')).toContain('14:30')
    expect(differsFromKst('Asia/Kolkata', '2026-09-30T18:00:00+09:00')).toBe(true)
    expect(differsFromKst('Asia/Tokyo', '2026-09-30T18:00:00+09:00')).toBe(false)
  })
  it('flags stale content after the threshold', () => {
    expect(isStale('2026-12-06', new Date('2027-01-01T00:00:00Z'), 90)).toBe(false)
    expect(isStale('2026-12-06', new Date('2027-03-10T00:00:00Z'), 90)).toBe(true)
  })
})
