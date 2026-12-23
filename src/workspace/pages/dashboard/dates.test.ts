import { describe, expect, it } from 'vitest'
import { GKSU_2027_TIMELINE } from '../../../content/gksu-2027/timeline'
import { kstAt, kstDay, kstMonth, kstPeriod } from '../../../content/kst'
import type { TimelineEvent } from '../../../content/model'
import { selectOfficialDates } from '../../domain/officialDates'
import { emptyProfileFields } from '../../domain/profile'
import { calendarChip, nextDateTile, todayIn, usableTimeZone } from './dates'

const event = (date: TimelineEvent['date'], p: Partial<TimelineEvent> = {}): TimelineEvent => ({ ...GKSU_2027_TIMELINE[0], id: 'x', date, ...p })
const at = (iso: string) => new Date(iso)
const plan = { ...emptyProfileFields(), programme: 'gks-u' as const, intendedYear: 2027, track: 'embassy' as const }

describe('calendarChip', () => {
  const now = at('2026-12-22T12:00:00+09:00')

  it('shows a whole day as the day in Korea, whatever the person’s zone', () => {
    const day = event(kstDay('2026-12-24', 'By Thursday 24 December 2026'))
    expect(calendarChip(day, now, 'Asia/Kolkata')).toEqual({ band: 'Dec', main: '24', ends: false })
    expect(calendarChip(day, now, 'America/Los_Angeles')).toEqual({ band: 'Dec', main: '24', ends: false })
  })

  it('shows a time of day in the person’s own zone', () => {
    const results = event(kstAt('2026-12-24', '10:00', '24 December 2026, 10:00'))
    expect(calendarChip(results, now, 'Asia/Kolkata')).toEqual({ band: 'Dec', main: '24', ends: false })
    // 10:00 in Korea is the evening before in California.
    expect(calendarChip(results, now, 'America/Los_Angeles')).toEqual({ band: 'Dec', main: '23', ends: false })
  })

  it('shows the end of a period that is under way, and the start of one still to come', () => {
    const period = event(kstPeriod({ ymd: '2026-12-02' }, { ymd: '2026-12-23', hhmm: '18:00' }, 'Until 23 December 2026, 18:00'))
    expect(calendarChip(period, now, 'Asia/Seoul')).toEqual({ band: 'Dec', main: '23', ends: true })
    expect(calendarChip(period, at('2026-11-30T00:00:00+09:00'), 'Asia/Seoul')).toEqual({ band: 'Dec', main: '2', ends: false })
    // The start is a whole day in Korea even when the end has a time.
    expect(calendarChip(period, at('2026-11-30T00:00:00+09:00'), 'Pacific/Honolulu')).toEqual({ band: 'Dec', main: '2', ends: false })
  })

  it('never shows a day for a date known only to the month', () => {
    expect(calendarChip(event(kstMonth('2026-12', 'Within December 2026')), now, 'Asia/Kolkata')).toEqual({ band: '2026', main: 'Dec', ends: false })
    const approx = event({ ...kstDay('2027-01-01', 'Early January 2027'), precision: 'approx' })
    expect(calendarChip(approx, now, 'Asia/Kolkata')).toEqual({ band: '2027', main: 'Jan', ends: false })
  })
})

describe('nextDateTile', () => {
  it('names the next official date that hasn’t started, saying when it is tentative', () => {
    const now = at('2026-12-22T12:00:00+09:00')
    const tile = nextDateTile(selectOfficialDates(plan, now, Infinity), now)
    // The 3rd round is under way; the TOPIK certificate is due on 24 December.
    expect(tile).toEqual({ value: 'In 2 days', label: 'next official date' })
    const results = event(kstAt('2026-12-24', '10:00', '24 December 2026, 10:00 (tentative)'), { tentative: true })
    expect(nextDateTile({ kind: 'dates', programme: 'gks-u', year: 2027, events: [results] }, now)).toEqual({
      value: 'In 2 days',
      label: 'next official date, tentative',
    })
  })

  it('says when only periods under way are left', () => {
    const now = at('2026-12-22T12:00:00+09:00')
    const period = event(kstPeriod({ ymd: '2026-12-02' }, { ymd: '2026-12-23', hhmm: '18:00' }, 'Until 23 December 2026, 18:00'))
    expect(nextDateTile({ kind: 'dates', programme: 'gks-u', year: 2027, events: [period] }, now)).toEqual({ value: 'Under way', label: 'official dates now' })
  })

  it('gives an honest alternative when there is no date to count down to', () => {
    const now = at('2026-12-22T12:00:00+09:00')
    expect(nextDateTile({ kind: 'needs-profile' }, now)).toEqual({ value: 'Add programme and year', label: 'to see official dates' })
    expect(nextDateTile({ kind: 'none-published', programme: 'gks-g', year: 2027 }, now)).toEqual({ value: 'None yet', label: 'verified dates for 2027 GKS-G' })
    expect(nextDateTile({ kind: 'all-past', programme: 'gks-u', year: 2027 }, now)).toEqual({ value: 'All passed', label: 'official dates for 2027 GKS-U' })
  })
})

describe('usableTimeZone and todayIn', () => {
  it('keeps zones this browser knows and drops the rest', () => {
    expect(usableTimeZone('Asia/Kolkata')).toBe('Asia/Kolkata')
    expect(usableTimeZone('Mars/Olympus_Mons')).toBeUndefined()
    expect(usableTimeZone(null)).toBeUndefined()
  })

  it('gives today’s date in the zone', () => {
    const now = at('2026-12-22T20:00:00Z')
    expect(todayIn(now, 'Asia/Seoul')).toBe('2026-12-23')
    expect(todayIn(now, 'America/Los_Angeles')).toBe('2026-12-22')
  })
})
