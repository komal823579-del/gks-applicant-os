import { describe, expect, it } from 'vitest'
import { kstAt, kstDay, kstMonth } from '../../content/kst'
import type { TimelineEvent } from '../../content/model'
import type { DeadlineFields } from './deadlines'
import {
  closenessText,
  deadlineCounts,
  deadlineState,
  dueInstant,
  dueText,
  groupDeadlines,
  officialView,
  personTimeZone,
  sortDeadlines,
  yourTimeText,
  zoneName,
  zoneText,
} from './deadlineView'
import { deadlineFromEvent } from './officialDeadlines'

const deadline = (id: string, p: Partial<DeadlineFields> = {}): DeadlineFields & { id: string } => ({
  id,
  kind: 'personal',
  title: `Deadline ${id}`,
  description: null,
  dueDate: '2026-12-10',
  dueTime: null,
  timezone: 'Asia/Kolkata',
  eventId: null,
  sourceId: null,
  programme: null,
  applicationYear: null,
  track: null,
  countryCode: null,
  institutionId: null,
  relatedTaskId: null,
  relatedDocumentId: null,
  status: 'active',
  reminderEnabled: true,
  ...p,
})

/** 6 December 2026, 12:00 in India (06:30 UTC). */
const NOW = Date.UTC(2026, 11, 6, 6, 30)

describe('when a deadline is due (D56)', () => {
  it('is its time in its own zone, or the end of its day there', () => {
    expect(new Date(dueInstant({ dueDate: '2026-12-29', dueTime: '18:00', timezone: 'Asia/Seoul' })).toISOString()).toBe('2026-12-29T09:00:00.000Z')
    expect(new Date(dueInstant({ dueDate: '2027-01-15', dueTime: null, timezone: 'Asia/Kolkata' })).toISOString()).toBe('2027-01-15T18:29:59.999Z')
  })

  it('is upcoming, due today, or passed, in the deadline’s own zone; done and dismissed whatever the date', () => {
    expect(deadlineState(deadline('a'), NOW)).toBe('upcoming')
    expect(deadlineState(deadline('a', { dueDate: '2026-12-06' }), NOW)).toBe('today')
    expect(deadlineState(deadline('a', { dueDate: '2026-12-06', dueTime: '11:00' }), NOW)).toBe('passed')
    expect(deadlineState(deadline('a', { dueDate: '2026-12-06', dueTime: '13:00' }), NOW)).toBe('today')
    expect(deadlineState(deadline('a', { dueDate: '2026-12-05' }), NOW)).toBe('passed')
    // 6 December 23:59 in Korea has not passed at 15:30 in Korea; in Los Angeles, 6 December is still to come there.
    expect(deadlineState(deadline('a', { dueDate: '2026-12-06', timezone: 'Asia/Seoul' }), NOW)).toBe('today')
    expect(deadlineState(deadline('a', { dueDate: '2026-12-05', timezone: 'America/Los_Angeles' }), NOW)).toBe('today')
    expect(deadlineState(deadline('a', { dueDate: '2026-12-01', status: 'completed' }), NOW)).toBe('done')
    expect(deadlineState(deadline('a', { dueDate: '2027-12-01', status: 'dismissed' }), NOW)).toBe('dismissed')
  })

  it('says how close it is', () => {
    expect(closenessText(deadline('a', { dueDate: '2026-12-06' }), NOW)).toBe('Due today')
    expect(closenessText(deadline('a', { dueDate: '2026-12-07' }), NOW)).toBe('Tomorrow')
    expect(closenessText(deadline('a', { dueDate: '2026-12-10' }), NOW)).toBe('In 4 days')
    expect(closenessText(deadline('a', { dueDate: '2026-12-01' }), NOW)).toBe('Overdue')
    expect(closenessText(deadline('a', { status: 'completed' }), NOW)).toBeNull()
  })
})

describe('the person’s zone', () => {
  it('is the profile’s if this browser knows it, else the device’s, else UTC', () => {
    expect(personTimeZone('Asia/Kolkata', 'Europe/London')).toBe('Asia/Kolkata')
    expect(personTimeZone(null, 'Europe/London')).toBe('Europe/London')
    expect(personTimeZone('Mars/Base', 'Europe/London')).toBe('Europe/London')
    expect(personTimeZone(null, null)).toBe('UTC')
    expect(personTimeZone('Mars/Base', 'Moon/Base')).toBe('UTC')
  })
})

describe('dates as written', () => {
  it('in the deadline’s own zone', () => {
    expect(dueText({ dueDate: '2027-01-15', dueTime: null, timezone: 'Asia/Kolkata' })).toBe('15 January 2027')
    expect(dueText({ dueDate: '2026-12-29', dueTime: '18:00', timezone: 'Asia/Seoul' })).toBe('29 December 2026, 18:00 Korea time (KST)')
    expect(dueText({ dueDate: '2026-12-29', dueTime: '18:00', timezone: 'Asia/Kolkata' })).toBe('29 December 2026, 18:00 (Asia/Kolkata)')
    expect(dueText({ dueDate: '2026-12-29', dueTime: '09:30', timezone: 'America/New_York' })).toBe('29 December 2026, 09:30 (America/New York)')
    expect(zoneText('UTC')).toBe('(UTC)')
    expect(zoneName('Asia/Seoul')).toBe('Korea time (Asia/Seoul)')
    expect(zoneName('America/Los_Angeles')).toBe('America/Los Angeles')
  })

  it('and on the person’s clock, only when it reads differently there', () => {
    const korea = { dueDate: '2026-12-29', dueTime: '18:00', timezone: 'Asia/Seoul' }
    expect(yourTimeText(korea, 'Asia/Kolkata')).toBe('Your time: 29 December, 14:30')
    expect(yourTimeText(korea, 'Asia/Seoul')).toBeNull()
    expect(yourTimeText(korea, 'Asia/Tokyo')).toBeNull()
    // A whole day ends at midnight in its zone: earlier in India.
    expect(yourTimeText({ dueDate: '2027-01-15', dueTime: null, timezone: 'Asia/Seoul' }, 'Asia/Kolkata')).toBe('Your time: until 15 January, 20:29')
    // Across a year end, the year is said.
    expect(yourTimeText({ dueDate: '2027-01-01', dueTime: '05:00', timezone: 'Asia/Seoul' }, 'Europe/London')).toBe('Your time: 31 December 2026, 20:00')
    expect(yourTimeText(korea, 'Mars/Base')).toBeNull()
  })
})

describe('the list', () => {
  const list = [
    deadline('later', { dueDate: '2027-01-20' }),
    deadline('week', { dueDate: '2026-12-13' }),
    deadline('next-week', { dueDate: '2026-12-14' }),
    deadline('today', { dueDate: '2026-12-06', title: 'B' }),
    deadline('today-timed', { dueDate: '2026-12-06', dueTime: '15:00', title: 'A' }),
    deadline('over', { dueDate: '2026-12-01' }),
    deadline('done', { dueDate: '2026-11-01', status: 'completed' }),
    deadline('gone', { dueDate: '2026-12-08', status: 'dismissed' }),
    deadline('official', { kind: 'official', dueDate: '2026-12-29', dueTime: '18:00', timezone: 'Asia/Seoul' }),
    deadline('official-over', { kind: 'official', dueDate: '2026-12-02', timezone: 'Asia/Seoul' }),
  ]

  it('is soonest first', () => {
    expect(sortDeadlines(list).map((d) => d.id).slice(0, 4)).toEqual(['done', 'over', 'official-over', 'today-timed'])
  })

  it('groups overdue, this week (today and the next seven days), later, and done or dismissed', () => {
    const groups = groupDeadlines(list, NOW)
    expect(groups.overdue.map((d) => d.id)).toEqual(['over', 'official-over'])
    expect(groups.thisWeek.map((d) => d.id)).toEqual(['today-timed', 'today', 'week'])
    expect(groups.later.map((d) => d.id)).toEqual(['next-week', 'official', 'later'])
    expect(groups.closed.map((d) => d.id)).toEqual(['done', 'gone'])
  })

  it('counts active, official and overdue deadlines', () => {
    expect(deadlineCounts(list, NOW)).toEqual({ active: 8, official: 2, overdue: 2 })
    expect(deadlineCounts([], NOW)).toEqual({ active: 0, official: 0, overdue: 0 })
  })
})

describe('an official deadline against the app’s timeline (D45)', () => {
  const event = (date: TimelineEvent['date'], p: Partial<TimelineEvent> = {}): TimelineEvent => ({
    id: 'u27-final-choice',
    program: 'gks-u',
    year: 2027,
    layer: 'current',
    phase: 'post-selection',
    title: 'Choose your final university on My Page',
    date,
    track: 'embassy',
    sourceIds: ['S2', 'S1'],
    verification: 'confirmed',
    ...p,
  })
  const followed = deadlineFromEvent(event(kstAt('2026-12-29', '18:00', 'x')))

  it('is the same, changed (with the old and new dates written out) or removed', () => {
    expect(officialView(followed, [event(kstAt('2026-12-29', '18:00', 'x'))])).toMatchObject({ kind: 'same' })
    expect(officialView(followed, [event(kstDay('2026-12-30', 'x'))])).toMatchObject({
      kind: 'changed',
      dueDate: '2026-12-30',
      dueTime: null,
      from: '29 December 2026, 18:00 Korea time (KST)',
      to: '30 December 2026',
    })
    expect(officialView(followed, [event(kstMonth('2026-12', 'x'))])).toEqual({ kind: 'removed' })
    expect(officialView(followed, [])).toEqual({ kind: 'removed' })
    expect(officialView(deadline('own'), [])).toEqual({ kind: 'not-official' })
  })
})
