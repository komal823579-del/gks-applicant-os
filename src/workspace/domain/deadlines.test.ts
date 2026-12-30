import { describe, expect, it } from 'vitest'
import { GKSU_2027_TIMELINE } from '../../content/gksu-2027/timeline'
import {
  CUSTOM_DEADLINE_ID_PATTERN,
  DEADLINE_KEYS,
  DEADLINE_KIND_LABELS,
  DEADLINE_KINDS,
  DEADLINE_LIMITS,
  DEADLINE_STATUS_LABELS,
  DEADLINE_STATUSES,
  deadlineEditProblems,
  deadlineProblems,
  newCustomDeadlineId,
  OFFICIAL_FIXED_FIELDS,
  officialDeadlineId,
  type DeadlineFields,
} from './deadlines'
import { deadlineFromEvent } from './officialDeadlines'

/** The spec of users/{uid}/deadlines (docs/phase-2/stage-4-plan.md §5), checked the way firestore.rules checks it. */

const OWN_ID = 'custom-abcdefgh1234'

const own = (p: Partial<DeadlineFields> = {}): DeadlineFields => ({
  kind: 'personal',
  title: 'Book the apostille appointment',
  description: null,
  dueDate: '2027-01-15',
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

const EVENT = GKSU_2027_TIMELINE.find((e) => e.id === 'u27-final-choice')!
const OFFICIAL_ID = officialDeadlineId(EVENT.id)
const official = (p: Partial<DeadlineFields> = {}): DeadlineFields => ({ ...deadlineFromEvent(EVENT), ...p })

const fields = (problems: { field: string }[]) => problems.map((p) => p.field)

describe('deadline spec', () => {
  it('lists every key, with labels for every kind and status; no "suggested" kind (D46)', () => {
    expect(DEADLINE_KEYS).toHaveLength(21)
    expect(new Set(DEADLINE_KEYS).size).toBe(DEADLINE_KEYS.length)
    expect(DEADLINE_KINDS).toEqual(['official', 'personal', 'milestone'])
    expect(Object.keys(DEADLINE_KIND_LABELS)).toEqual([...DEADLINE_KINDS])
    expect(Object.keys(DEADLINE_STATUS_LABELS)).toEqual([...DEADLINE_STATUSES])
    for (const key of OFFICIAL_FIXED_FIELDS) expect(DEADLINE_KEYS).toContain(key)
  })

  it('makes IDs: official from the event, own at random', () => {
    expect(OFFICIAL_ID).toBe('official--u27-final-choice')
    expect(newCustomDeadlineId(() => 0)).toBe('custom-aaaaaaaaaaaa')
    expect(newCustomDeadlineId(() => 0.9999)).toBe('custom-999999999999')
    for (let i = 0; i < 20; i++) expect(newCustomDeadlineId()).toMatch(CUSTOM_DEADLINE_ID_PATTERN)
  })
})

describe('what a person can change (deadlineEditProblems)', () => {
  it('accepts a valid own deadline, with or without its optional details', () => {
    expect(deadlineEditProblems(own())).toEqual([])
    expect(
      deadlineEditProblems(
        own({ description: 'At the branch secretariat.', dueTime: '09:30', institutionId: 'kaist', relatedTaskId: 'gksu-2027--elig-citizenship', relatedDocumentId: 'custom-aaaaaaaaaaaa' }),
      ),
    ).toEqual([])
  })

  it('needs a title and a description of 1 to their limits, without spaces at the ends', () => {
    expect(fields(deadlineEditProblems(own({ title: '' })))).toEqual(['title'])
    expect(fields(deadlineEditProblems(own({ title: ' Pad ' })))).toEqual(['title'])
    expect(fields(deadlineEditProblems(own({ title: 'x'.repeat(DEADLINE_LIMITS.title) })))).toEqual([])
    expect(fields(deadlineEditProblems(own({ title: 'x'.repeat(DEADLINE_LIMITS.title + 1) })))).toEqual(['title'])
    expect(fields(deadlineEditProblems(own({ description: '' })))).toEqual(['description'])
    expect(fields(deadlineEditProblems(own({ description: 'x'.repeat(DEADLINE_LIMITS.description + 1) })))).toEqual(['description'])
    expect(fields(deadlineEditProblems(own({ title: 'Bad \uD800 text' })))).toEqual(['title'])
  })

  it('needs a real date, a 24-hour time and a zone name', () => {
    expect(deadlineEditProblems(own({ dueDate: '2027-02-30' }))).toEqual([{ field: 'dueDate', message: 'Enter a real date.' }])
    expect(fields(deadlineEditProblems(own({ dueDate: '2027-1-5' })))).toEqual(['dueDate'])
    expect(fields(deadlineEditProblems(own({ dueDate: '' })))).toEqual(['dueDate'])
    expect(fields(deadlineEditProblems(own({ dueDate: '2028-02-29' })))).toEqual([])
    expect(deadlineEditProblems(own({ dueTime: '24:00' }))).toEqual([{ field: 'dueTime', message: 'Enter a time such as 18:00.' }])
    expect(fields(deadlineEditProblems(own({ dueTime: '9:30' })))).toEqual(['dueTime'])
    expect(fields(deadlineEditProblems(own({ dueTime: '23:59' })))).toEqual([])
    expect(fields(deadlineEditProblems(own({ timezone: 'UTC' })))).toEqual([])
    expect(fields(deadlineEditProblems(own({ timezone: 'America/Argentina/Buenos_Aires' })))).toEqual([])
    expect(fields(deadlineEditProblems(own({ timezone: '' })))).toEqual(['timezone'])
    expect(fields(deadlineEditProblems(own({ timezone: 'Asia/Kolkata; drop' })))).toEqual(['timezone'])
    expect(fields(deadlineEditProblems(own({ timezone: `A/${'b'.repeat(63)}` })))).toEqual(['timezone'])
  })

  it('takes links only as IDs of the app’s universities and the person’s tasks and documents', () => {
    expect(fields(deadlineEditProblems(own({ institutionId: 'KAIST' })))).toEqual(['institutionId'])
    expect(fields(deadlineEditProblems(own({ relatedTaskId: 'tasks/x' })))).toEqual(['relatedTaskId'])
    expect(fields(deadlineEditProblems(own({ relatedDocumentId: 'x'.repeat(121) })))).toEqual(['relatedDocumentId'])
  })

  it('takes only the statuses listed and a true or false reminder', () => {
    expect(fields(deadlineEditProblems(own({ status: 'archived' as never })))).toEqual(['status'])
    expect(fields(deadlineEditProblems(own({ reminderEnabled: 'yes' as never })))).toEqual(['reminderEnabled'])
    for (const status of DEADLINE_STATUSES) expect(deadlineEditProblems(own({ status }))).toEqual([])
  })
})

describe('a whole deadline (deadlineProblems)', () => {
  it('accepts own deadlines and milestones with a custom ID only, never with an event or source', () => {
    expect(deadlineProblems(OWN_ID, own())).toEqual([])
    expect(deadlineProblems(OWN_ID, own({ kind: 'milestone' }))).toEqual([])
    expect(fields(deadlineProblems('custom-ABC', own()))).toEqual(['id'])
    expect(fields(deadlineProblems(OFFICIAL_ID, own()))).toEqual(['id'])
    expect(fields(deadlineProblems(OWN_ID, own({ eventId: EVENT.id })))).toEqual(['kind'])
    expect(fields(deadlineProblems(OWN_ID, own({ sourceId: 'S1' })))).toEqual(['kind'])
    expect(fields(deadlineProblems(OWN_ID, own({ kind: 'suggested' as never })))).toEqual(['kind'])
  })

  it('checks whom an own deadline applies to, when given', () => {
    expect(deadlineProblems(OWN_ID, own({ programme: 'gks-u', applicationYear: 2027, track: 'embassy', countryCode: 'IN' }))).toEqual([])
    expect(fields(deadlineProblems(OWN_ID, own({ programme: 'gks-x' as never })))).toEqual(['programme'])
    expect(fields(deadlineProblems(OWN_ID, own({ applicationYear: 2025 })))).toEqual(['applicationYear'])
    expect(fields(deadlineProblems(OWN_ID, own({ applicationYear: 2027.5 })))).toEqual(['applicationYear'])
    expect(fields(deadlineProblems(OWN_ID, own({ track: 'both' as never })))).toEqual(['track'])
    expect(fields(deadlineProblems(OWN_ID, own({ countryCode: 'in' })))).toEqual(['countryCode'])
  })

  it('accepts an official deadline made from the timeline, and only as it was made (PRD §11.3)', () => {
    expect(deadlineProblems(OFFICIAL_ID, official())).toEqual([])
    expect(deadlineProblems(OFFICIAL_ID, official({ status: 'completed', reminderEnabled: false }))).toEqual([])
    // Its ID is its event's; it needs its source and whom it applies to; Korea time; no description.
    expect(fields(deadlineProblems('official--u27-final-results', official()))).toEqual(['id'])
    expect(fields(deadlineProblems(OWN_ID, official()))).toEqual(['id'])
    expect(fields(deadlineProblems(OFFICIAL_ID, official({ eventId: null })))).toEqual(['id'])
    expect(fields(deadlineProblems(OFFICIAL_ID, official({ sourceId: null })))).toEqual(['id'])
    expect(fields(deadlineProblems(OFFICIAL_ID, official({ sourceId: 'X1' })))).toEqual(['id'])
    expect(fields(deadlineProblems(OFFICIAL_ID, official({ programme: null })))).toEqual(['id'])
    expect(fields(deadlineProblems(OFFICIAL_ID, official({ applicationYear: null })))).toEqual(['id'])
    expect(fields(deadlineProblems(OFFICIAL_ID, official({ timezone: 'Asia/Kolkata' })))).toEqual(['id'])
    expect(fields(deadlineProblems(OFFICIAL_ID, official({ description: 'Mine' })))).toEqual(['id'])
    expect(fields(deadlineProblems('official--U27', official({ eventId: 'U27' })))).toEqual(['id'])
  })

  it('reports every problem at once', () => {
    expect(fields(deadlineProblems('nope', own({ title: '', dueDate: 'soon', status: 'late' as never })))).toEqual(['title', 'dueDate', 'status', 'id'])
  })
})
