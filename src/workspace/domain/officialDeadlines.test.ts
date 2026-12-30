import { describe, expect, it } from 'vitest'
import { GKSU_2027_TIMELINE } from '../../content/gksu-2027/timeline'
import { kstAt, kstDay, kstMonth, kstPeriod } from '../../content/kst'
import type { TimelineEvent } from '../../content/model'
import { deadlineProblems } from './deadlines'
import { checkOfficial, deadlineFromEvent, deadlineIdForEvent, eventDue, hasDay, officialChoices } from './officialDeadlines'

const event = (id: string, date: TimelineEvent['date'], p: Partial<TimelineEvent> = {}): TimelineEvent => ({
  id,
  program: 'gks-u',
  year: 2027,
  layer: 'current',
  phase: 'final-results',
  title: `Event ${id}`,
  date,
  track: 'all',
  sourceIds: ['S1', 'S5'],
  verification: 'confirmed',
  ...p,
})

const PROFILE = { programme: 'gks-u' as const, intendedYear: 2027, track: null }

describe('official deadlines', () => {
  it('take the event’s last moment, in Korea time, with a time only when the timeline gives one', () => {
    expect(eventDue(event('a', kstDay('2027-01-07', '7 January 2027')))).toEqual({ dueDate: '2027-01-07', dueTime: null })
    expect(eventDue(event('b', kstAt('2026-12-29', '18:00', '29 December, 18:00')))).toEqual({ dueDate: '2026-12-29', dueTime: '18:00' })
    expect(eventDue(event('c', kstPeriod({ ymd: '2026-12-02' }, { ymd: '2026-12-23', hhmm: '18:00' }, 'Until 23 December, 18:00')))).toEqual({
      dueDate: '2026-12-23',
      dueTime: '18:00',
    })
    expect(eventDue(event('d', kstPeriod({ ymd: '2026-09-15', hhmm: '11:00' }, { ymd: '2026-09-30' }, 'From 15 September, 11:00')))).toEqual({
      dueDate: '2026-09-30',
      dueTime: null,
    })
  })

  it('need a day: month-only and rough dates are left out', () => {
    expect(hasDay(event('a', kstDay('2027-01-07', 'x')))).toBe(true)
    expect(hasDay(event('b', kstMonth('2027-01', 'Within January 2027')))).toBe(false)
    expect(hasDay(event('c', kstPeriod({ ymd: '2027-01-01' }, { ymd: '2027-02-28' }, 'x', 'approx')))).toBe(false)
  })

  it('offer only verified, current, upcoming events with a day, for the profile’s programme, year and track', () => {
    const timeline = [
      event('past', kstDay('2026-11-30', 'x')),
      event('soon', kstDay('2027-01-07', 'x')),
      event('later', kstAt('2026-12-29', '18:00', 'x')),
      event('month', kstMonth('2027-01', 'x')),
      event('varies', kstDay('2027-01-10', 'x'), { verification: 'varies' }),
      event('history', kstDay('2027-01-11', 'x'), { layer: 'history' }),
      event('gksg', kstDay('2027-01-12', 'x'), { program: 'gks-g' }),
      event('2028', kstDay('2027-01-13', 'x'), { year: 2028 }),
      event('univ', kstDay('2027-01-14', 'x'), { track: 'university' }),
      event('ko', kstDay('2027-01-15', 'x'), { verification: 'confirmed-ko' }),
    ]
    const now = new Date('2026-12-06T00:00:00Z')
    expect(officialChoices(PROFILE, now, timeline).map((e) => e.id)).toEqual(['later', 'soon', 'univ', 'ko'])
    expect(officialChoices({ ...PROFILE, track: 'embassy' }, now, timeline).map((e) => e.id)).toEqual(['later', 'soon', 'ko'])
    expect(officialChoices({ ...PROFILE, programme: null }, now, timeline)).toEqual([])
    expect(officialChoices({ ...PROFILE, intendedYear: null }, now, timeline)).toEqual([])
  })

  it('make a valid official deadline from every event the app offers', () => {
    const choices = officialChoices(PROFILE, new Date('2026-09-01T00:00:00Z'), GKSU_2027_TIMELINE)
    expect(choices.length).toBeGreaterThan(0)
    for (const e of choices) {
      const fields = deadlineFromEvent(e)
      expect(deadlineProblems(deadlineIdForEvent(e), fields), e.id).toEqual([])
      expect(fields).toMatchObject({ kind: 'official', timezone: 'Asia/Seoul', eventId: e.id, sourceId: e.sourceIds[0], description: null })
    }
  })

  it('notice when the timeline changes a followed date, or drops the event', () => {
    const e = event('soon', kstAt('2027-01-07', '10:00', 'x'))
    const fields = deadlineFromEvent(e)
    expect(checkOfficial(fields, [e])).toEqual({ kind: 'same', event: e })
    const moved = event('soon', kstAt('2027-01-08', '10:00', 'x'))
    expect(checkOfficial(fields, [moved])).toEqual({ kind: 'changed', event: moved, dueDate: '2027-01-08', dueTime: '10:00' })
    const retimed = event('soon', kstAt('2027-01-07', '14:00', 'x'))
    expect(checkOfficial(fields, [retimed])).toMatchObject({ kind: 'changed', dueTime: '14:00' })
    expect(checkOfficial(fields, [])).toEqual({ kind: 'removed' })
    expect(checkOfficial(fields, [event('soon', kstMonth('2027-01', 'x'))])).toEqual({ kind: 'removed' })
    expect(checkOfficial(fields, [event('soon', kstAt('2027-01-07', '10:00', 'x'), { verification: 'not-verified' })])).toEqual({ kind: 'removed' })
    expect(checkOfficial({ ...fields, kind: 'personal' }, [e])).toEqual({ kind: 'not-official' })
  })
})
