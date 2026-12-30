/**
 * Deadlines and milestones (docs/phase-2/stage-4-plan.md §5 and §7): each field's allowed values and limits, how
 * an official deadline fits its timeline event (D45: source, whom it applies to, Korea time), that the person's own
 * carry nothing from the timeline, the version that goes up by one on each change (D60), and the fields that never
 * change. Lists and limits are read from src/workspace/domain/deadlines.ts, profile.ts, saved.ts, tasks.ts and
 * zonedTime.ts. Every refused case differs from an allowed deadline in one field only, and that deadline is shown to
 * be allowed first. Who can reach deadlines, their keys and their createdAt and updatedAt: collections.test.ts.
 */
import { type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { serverTimestamp, setDoc, updateDoc, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  CUSTOM_DEADLINE_ID_PATTERN,
  DEADLINE_KEYS,
  DEADLINE_KINDS,
  DEADLINE_LIMITS,
  DEADLINE_SCHEMA_VERSION,
  DEADLINE_STATUSES,
  newCustomDeadlineId,
  OFFICIAL_DEADLINE_PREFIX,
  officialDeadlineId,
  RECORD_ID_PATTERN,
  SOURCE_ID_PATTERN,
  type DeadlineFields,
} from '../../src/workspace/domain/deadlines'
import { COUNTRY_CODE_PATTERN, DATE_PATTERN, PROGRAMMES, TIMEZONE_PATTERN, TRACKS, YEAR_RANGE } from '../../src/workspace/domain/profile'
import { PUBLIC_ID_PATTERN } from '../../src/workspace/domain/saved'
import { CUSTOM_TASK_ID_PATTERN } from '../../src/workspace/domain/tasks'
import { KOREA_TIME_ZONE, TIME_PATTERN } from '../../src/workspace/domain/zonedTime'
import { firestoreOf, readWithoutRules, rulesAllow, rulesText, startTestEnvironment } from './helpers'
import {
  asRulesPattern,
  createThroughRestAt,
  CUSTOM_DEADLINE_FIELDS,
  CUSTOM_DEADLINE_ID,
  CUSTOM_TASK_ID,
  deadlineIdOf,
  EVENT_ID,
  fullDeadlineFields,
  GUIDE_DOCUMENT_ID,
  LONGEST_RECORD_ID,
  newDeadline,
  OFFICIAL_DEADLINE_FIELDS,
  OFFICIAL_DEADLINE_ID,
  recordRef,
  rulesFunctionList,
  rulesFunctionPattern,
  rulesListsFor,
  seedRecord,
  storedDeadline,
  TEMPLATE_TASK_ID,
} from './records'

let env: RulesTestEnvironment
let alice: Firestore

beforeAll(async () => {
  env = await startTestEnvironment()
  alice = firestoreOf(env.authenticatedContext('alice', { email_verified: true }))
})

beforeEach(async () => {
  await env.clearFirestore()
})

afterAll(async () => {
  await env?.cleanup()
})

const deadlineRef = (id: string) => recordRef(alice, 'alice', 'deadlines', id)

/** Tries to create Alice's deadline as the app would (newDeadline), at its own ID unless `id` is given. Leaves the database empty. */
async function create(fields: DeadlineFields, overrides: Record<string, unknown> = {}, id: string = deadlineIdOf(fields)): Promise<boolean> {
  const allowed = await rulesAllow(setDoc(deadlineRef(id), newDeadline(fields, overrides)))
  if (allowed) await env.clearFirestore()
  return allowed
}

/** Creates `base` with `field` set and expects the rules to allow or refuse it (after `base` itself is allowed). */
async function expectField(base: DeadlineFields, field: keyof DeadlineFields, value: unknown, allowed: boolean) {
  const label = `${base.kind} deadline, ${field} = ${JSON.stringify(value)}`
  if (!allowed) expect(await create(base), `${label}: the same deadline with ${field} = ${JSON.stringify(base[field])}`).toBe(true)
  expect(await create({ ...base, [field]: value } as DeadlineFields), label).toBe(allowed)
}

const MILESTONE_FIELDS: DeadlineFields = { ...CUSTOM_DEADLINE_FIELDS, kind: 'milestone', title: 'First draft of the study plan' }

const BASES = [
  ['official', OFFICIAL_DEADLINE_FIELDS],
  ['personal', CUSTOM_DEADLINE_FIELDS],
  ['milestone', MILESTONE_FIELDS],
] as const

describe('the deadlines the app makes are allowed', () => {
  it.each(BASES)('a new %s deadline, and one with every field filled', async (_label, fields) => {
    expect(await create(fields)).toBe(true)
    expect(await create(fullDeadlineFields(fields))).toBe(true)
  })

  it('own deadline IDs made by newCustomDeadlineId()', async () => {
    for (let i = 0; i < 5; i++) {
      const id = newCustomDeadlineId()
      expect(id).toMatch(CUSTOM_DEADLINE_ID_PATTERN)
      expect(await create(CUSTOM_DEADLINE_FIELDS, {}, id), id).toBe(true)
    }
    expect(CUSTOM_DEADLINE_ID).toMatch(CUSTOM_DEADLINE_ID_PATTERN)
  })
})

describe.each(BASES)('%s deadline: values from the lists', (_label, base) => {
  it.each(DEADLINE_STATUSES)('status %s is allowed', async (value) => {
    await expectField(base, 'status', value, true)
  })

  it.each(['', 'Active', 'done', 'archived', 'overdue', null, 1])('status %j is refused', async (value) => {
    await expectField(base, 'status', value, false)
  })

  it.each(['', 'Official', 'suggested', 'target', 'custom', null, 1])('kind %j is refused', async (value) => {
    await expectField(base, 'kind', value, false)
  })

  it.each(['true', 1, 0, null])('reminderEnabled %j (not true or false) is refused', async (value) => {
    await expectField(base, 'reminderEnabled', value, false)
  })

  it('reminderEnabled may be true or false', async () => {
    await expectField(base, 'reminderEnabled', false, true)
    await expectField(base, 'reminderEnabled', true, true)
  })

  it.each(TRACKS)('track %s is allowed (null: both)', async (value) => {
    await expectField(base, 'track', value, true)
    await expectField(base, 'track', null, true)
  })

  it.each(['', 'Embassy', 'online', 'all', 1])('track %j is refused', async (value) => {
    await expectField(base, 'track', value, false)
  })

  it.each(PROGRAMMES)('programme %s is allowed', async (value) => {
    await expectField(base, 'programme', value, true)
  })

  it.each(['', 'GKS-U', 'gks-x', 1])('programme %j is refused', async (value) => {
    await expectField(base, 'programme', value, false)
  })

  it.each([YEAR_RANGE.min, YEAR_RANGE.max])('applicationYear %s is allowed', async (value) => {
    await expectField(base, 'applicationYear', value, true)
  })

  it.each([YEAR_RANGE.min - 1, YEAR_RANGE.max + 1, 2027.5, '2027'])('applicationYear %j is refused', async (value) => {
    await expectField(base, 'applicationYear', value, false)
  })

  it('countryCode: null or two capital letters', async () => {
    for (const value of [null, 'IN', 'KR']) await expectField(base, 'countryCode', value, true)
    for (const value of ['in', 'IND', 'I', '', 1]) await expectField(base, 'countryCode', value, false)
  })
})

describe('an official deadline (D45: only from the app’s timeline)', () => {
  it('its ID must be officialDeadlineId(eventId)', async () => {
    expect(OFFICIAL_DEADLINE_ID).toBe(`official--${EVENT_ID}`)
    expect(await create(OFFICIAL_DEADLINE_FIELDS)).toBe(true)
    for (const id of [officialDeadlineId('u27-embassy-round1'), `official-${EVENT_ID}`, `official---${EVENT_ID}`, EVENT_ID, `Official--${EVENT_ID}`, CUSTOM_DEADLINE_ID])
      expect(await create(OFFICIAL_DEADLINE_FIELDS, {}, id), id).toBe(false)
  })

  it.each([
    ['the longest event ID', 'x'.repeat(64)],
    ['a one-character event ID', '1'],
    ['an event ID with a double hyphen', 'a--b'],
  ])('allows %s', async (_label, eventId) => {
    expect(PUBLIC_ID_PATTERN.test(eventId)).toBe(true)
    expect(await create({ ...OFFICIAL_DEADLINE_FIELDS, eventId })).toBe(true)
  })

  it.each(['x'.repeat(65), 'U27-embassy', 'u27_embassy', 'u27.embassy', '', null, 1])('refuses the event ID %j', async (value) => {
    await expectField(OFFICIAL_DEADLINE_FIELDS, 'eventId', value, false)
  })

  it.each(['S1', 'S12', 'S999'])('allows the source %j', async (value) => {
    expect(SOURCE_ID_PATTERN.test(value)).toBe(true)
    await expectField(OFFICIAL_DEADLINE_FIELDS, 'sourceId', value, true)
  })

  it.each(['S1000', 'S', 's1', 'S1a', 'X1', ' S1', '', null, 1])('needs a source: %j is refused (PRD §11.3)', async (value) => {
    await expectField(OFFICIAL_DEADLINE_FIELDS, 'sourceId', value, false)
  })

  it('needs whom it applies to: the programme and the GKS year (PRD §11.3)', async () => {
    await expectField(OFFICIAL_DEADLINE_FIELDS, 'programme', null, false)
    await expectField(OFFICIAL_DEADLINE_FIELDS, 'applicationYear', null, false)
  })

  it('is in Korea time', async () => {
    expect(KOREA_TIME_ZONE).toBe('Asia/Seoul')
    for (const value of ['Asia/Kolkata', 'UTC', 'Asia/Tokyo', 'asia/seoul']) await expectField(OFFICIAL_DEADLINE_FIELDS, 'timezone', value, false)
  })

  it('has no description of the person’s own', async () => {
    await expectField(OFFICIAL_DEADLINE_FIELDS, 'description', 'My own note', false)
  })

  it('may be for one track or both, and its time may be null (the whole day)', async () => {
    await expectField(OFFICIAL_DEADLINE_FIELDS, 'track', null, true)
    await expectField(OFFICIAL_DEADLINE_FIELDS, 'dueTime', null, true)
  })
})

describe.each([
  ['personal', CUSTOM_DEADLINE_FIELDS],
  ['milestone', MILESTONE_FIELDS],
] as const)('an own deadline (%s)', (_label, base) => {
  it.each([
    ['upper-case letters', 'custom-A1B2C3D4E5F6'],
    ['11 characters', 'custom-a1b2c3d4e5f'],
    ['13 characters', 'custom-a1b2c3d4e5f6a'],
    ['no prefix', 'a1b2c3d4e5f6'],
    ['an official deadline’s ID', OFFICIAL_DEADLINE_ID],
  ])('refuses an ID with %s', async (_label, id) => {
    expect(CUSTOM_DEADLINE_ID_PATTERN.test(id)).toBe(false)
    expect(await create(base)).toBe(true)
    expect(await create(base, {}, id)).toBe(false)
  })

  it('can’t carry a timeline event or a source', async () => {
    await expectField(base, 'eventId', EVENT_ID, false)
    await expectField(base, 'sourceId', 'S1', false)
  })

  it('is in any time zone, and may be in Korea time too', async () => {
    for (const value of ['Asia/Kolkata', 'UTC', 'America/Argentina/Buenos_Aires', KOREA_TIME_ZONE, 'Etc/GMT+5']) await expectField(base, 'timezone', value, true)
  })

  it(`may have a description of 1 to ${DEADLINE_LIMITS.description} characters`, async () => {
    await expectField(base, 'description', 'a', true)
    await expectField(base, 'description', 'a'.repeat(DEADLINE_LIMITS.description), true)
    await expectField(base, 'description', '😀'.repeat(DEADLINE_LIMITS.description / 2), true)
    await expectField(base, 'description', 'Line one\nline two', true)
    for (const value of ['a'.repeat(DEADLINE_LIMITS.description + 1), `a${'😀'.repeat(DEADLINE_LIMITS.description / 2)}`, '', ' a', 'a ', '\na', 1, ['a']])
      await expectField(base, 'description', value, false)
  })

  it('an own deadline at an official deadline’s ID, and the other way round, are refused', async () => {
    expect(await create(base, {}, OFFICIAL_DEADLINE_ID)).toBe(false)
    expect(await create(OFFICIAL_DEADLINE_FIELDS, {}, CUSTOM_DEADLINE_ID)).toBe(false)
  })
})

describe.each(BASES)('%s deadline: title, date, time and time zone', (_label, base) => {
  it(`title: 1 to ${DEADLINE_LIMITS.title} characters, never null`, async () => {
    await expectField(base, 'title', 'a', true)
    await expectField(base, 'title', 'a'.repeat(DEADLINE_LIMITS.title), true)
    await expectField(base, 'title', '😀'.repeat(DEADLINE_LIMITS.title / 2), true)
    await expectField(base, 'title', '서류 제출', true)
    for (const value of ['a'.repeat(DEADLINE_LIMITS.title + 1), `a${'😀'.repeat(DEADLINE_LIMITS.title / 2)}`, '', ' a', 'a ', 'a\n', '\u3000a', null, 1])
      await expectField(base, 'title', value, false)
  })

  it('dueDate: a date with the DATE_PATTERN form, never null', async () => {
    for (const value of ['2027-01-31', '2026-01-01', '2028-02-29']) await expectField(base, 'dueDate', value, true)
    for (const value of ['2027-13-01', '2027-1-1', '31-01-2027', '2027/01/31', '2027-01-31T18:00', ' 2027-01-31', '', null, 20270131]) {
      if (typeof value === 'string') expect(DATE_PATTERN.test(value), value).toBe(false)
      await expectField(base, 'dueDate', value, false)
    }
  })

  it('a day that does not exist in its month has the right form: the rules accept it, the app refuses it', async () => {
    // The rules check the YYYY-MM-DD form only (see agreement.test.ts).
    expect(await create({ ...base, dueDate: '2027-02-30' })).toBe(true)
  })

  it('dueTime: null (the whole day) or HH:MM from 00:00 to 23:59', async () => {
    for (const value of [null, '00:00', '09:30', '18:00', '23:59', '19:59']) await expectField(base, 'dueTime', value, true)
    for (const value of ['24:00', '23:60', '9:30', '09:3', '09-30', '0930', '09:30:00', ' 09:30', '', 930]) {
      if (typeof value === 'string') expect(TIME_PATTERN.test(value), value).toBe(false)
      await expectField(base, 'dueTime', value, false)
    }
  })

  it('timezone: a time-zone name, never null', async () => {
    for (const value of [null, 'a'.repeat(65), 'Asia/../x', 'Asia/Kolkata ', '', 'Asia/Kolkata/x/y', 1]) {
      if (typeof value === 'string') expect(TIMEZONE_PATTERN.test(value) && value.length <= 64, value).toBe(false)
      await expectField(base, 'timezone', value, false)
    }
  })
})

describe.each(BASES)('%s deadline: links to a university, a task and a document', (_label, base) => {
  it('institutionId: null or a public university ID', async () => {
    for (const value of [null, 'ajou', 'x'.repeat(64)]) await expectField(base, 'institutionId', value, true)
    for (const value of ['x'.repeat(65), 'Ajou', 'ajou_1', '', 1]) await expectField(base, 'institutionId', value, false)
  })

  it.each(['relatedTaskId', 'relatedDocumentId'] as const)('%s: null or a record ID of 1 to 120 characters', async (field) => {
    for (const value of [null, TEMPLATE_TASK_ID, CUSTOM_TASK_ID, GUIDE_DOCUMENT_ID, LONGEST_RECORD_ID, 'a']) {
      if (value !== null) expect(RECORD_ID_PATTERN.test(value), value).toBe(true)
      await expectField(base, field, value, true)
    }
    for (const value of [`${LONGEST_RECORD_ID}x`, 'Custom-a1b2', 'a_b', 'a/b', 'a.b', '', 1]) await expectField(base, field, value, false)
  })
})

describe('version (D60: goes up by exactly one on each change)', () => {
  it.each([
    ['0', 0],
    ['2', 2],
    ['"1" (text)', '1'],
    ['1.5', 1.5],
    ['null', null],
  ])('create with version %s is refused (1 is allowed)', async (_label, version) => {
    expect(await create(OFFICIAL_DEADLINE_FIELDS, { version })).toBe(false)
    expect(await create(OFFICIAL_DEADLINE_FIELDS, { version: 1 })).toBe(true)
  })

  it('create with 1.0 stored as a floating-point number is refused (only a client other than the app could send it)', async () => {
    const path = `users/alice/deadlines/${CUSTOM_DEADLINE_ID}`
    expect(await createThroughRestAt('alice', path, newDeadline(CUSTOM_DEADLINE_FIELDS), ['version'])).toBe(false)
    expect(await createThroughRestAt('alice', path, newDeadline(CUSTOM_DEADLINE_FIELDS))).toBe(true)
  })

  describe('on update, from a stored version 3', () => {
    beforeEach(async () => {
      await seedRecord(env, 'alice', 'deadlines', CUSTOM_DEADLINE_ID, storedDeadline(CUSTOM_DEADLINE_FIELDS, { version: 3 }))
    })
    const update = (version: unknown) => rulesAllow(updateDoc(deadlineRef(CUSTOM_DEADLINE_ID), { status: 'completed', version, updatedAt: serverTimestamp() }))

    it.each([
      ['the same version (a change made from an older copy)', 3],
      ['two more', 5],
      ['one less', 2],
      ['"4" (text)', '4'],
      ['4.5', 4.5],
      ['null', null],
    ])('%s is refused', async (_label, version) => {
      expect(await update(version)).toBe(false)
      expect(await update(4)).toBe(true)
    })

    it('an update without the version is refused', async () => {
      expect(await rulesAllow(updateDoc(deadlineRef(CUSTOM_DEADLINE_ID), { status: 'completed', updatedAt: serverTimestamp() }))).toBe(false)
      expect(await update(4)).toBe(true)
    })

    it('two devices change the same version: the first is allowed, the second refused', async () => {
      expect(await update(4)).toBe(true)
      expect(await update(4)).toBe(false)
      expect(await update(5)).toBe(true)
      expect((await readWithoutRules(env, `users/alice/deadlines/${CUSTOM_DEADLINE_ID}`))?.version).toBe(5)
    })
  })
})

describe('on update', () => {
  const update = (id: string, change: Record<string, unknown>) => rulesAllow(updateDoc(deadlineRef(id), { ...change, version: 2, updatedAt: serverTimestamp() }))

  beforeEach(async () => {
    await seedRecord(env, 'alice', 'deadlines', OFFICIAL_DEADLINE_ID, storedDeadline(OFFICIAL_DEADLINE_FIELDS))
    await seedRecord(env, 'alice', 'deadlines', CUSTOM_DEADLINE_ID, storedDeadline(CUSTOM_DEADLINE_FIELDS))
  })

  it('the kind never changes: personal and milestone stay what they are', async () => {
    expect(await update(CUSTOM_DEADLINE_ID, { kind: 'milestone' })).toBe(false)
    expect(await update(CUSTOM_DEADLINE_ID, { kind: 'personal' })).toBe(true)
  })

  it('an own deadline cannot become an official one, nor the other way round', async () => {
    expect(await update(CUSTOM_DEADLINE_ID, { kind: 'official', eventId: EVENT_ID, sourceId: 'S1', programme: 'gks-u', applicationYear: 2027, timezone: KOREA_TIME_ZONE })).toBe(false)
    expect(await update(OFFICIAL_DEADLINE_ID, { kind: 'personal', eventId: null, sourceId: null })).toBe(false)
  })

  it('an official deadline’s event never changes (its ID keeps it too)', async () => {
    expect(await update(OFFICIAL_DEADLINE_ID, { eventId: 'u27-embassy-round1' })).toBe(false)
    expect(await update(OFFICIAL_DEADLINE_ID, { eventId: EVENT_ID })).toBe(true)
  })

  it('an official deadline’s status and reminder may change', async () => {
    expect(await update(OFFICIAL_DEADLINE_ID, { status: 'dismissed', reminderEnabled: false })).toBe(true)
  })

  it('an official deadline may take the timeline’s new date and time (the app refreshes it, D45), and stays valid', async () => {
    expect(await update(OFFICIAL_DEADLINE_ID, { dueDate: '2026-10-02', dueTime: '17:00', sourceId: 'S5' })).toBe(true)
    await seedRecord(env, 'alice', 'deadlines', OFFICIAL_DEADLINE_ID, storedDeadline(OFFICIAL_DEADLINE_FIELDS))
    expect(await update(OFFICIAL_DEADLINE_ID, { timezone: 'Asia/Kolkata' })).toBe(false)
    expect(await update(OFFICIAL_DEADLINE_ID, { description: 'Mine' })).toBe(false)
    expect(await update(OFFICIAL_DEADLINE_ID, { sourceId: null })).toBe(false)
    expect(await update(OFFICIAL_DEADLINE_ID, { programme: null })).toBe(false)
  })

  it('an own deadline’s title, description, date, time, zone and links may change', async () => {
    expect(
      await update(CUSTOM_DEADLINE_ID, {
        title: 'Transcript from school',
        description: 'Ask the office on Monday',
        dueDate: '2027-01-20',
        dueTime: '16:30',
        timezone: 'Asia/Kathmandu',
        institutionId: 'ajou',
        relatedTaskId: TEMPLATE_TASK_ID,
        relatedDocumentId: GUIDE_DOCUMENT_ID,
        programme: 'gks-u',
        applicationYear: 2027,
        track: 'embassy',
        countryCode: 'IN',
      }),
    ).toBe(true)
  })
})

describe('firestore.rules spells out the same lists and patterns as deadlines.ts', () => {
  const rules = rulesText()

  it('deadlineKeys() is DEADLINE_KEYS, in order', () => {
    expect(rulesFunctionList(rules, 'deadlineKeys')).toEqual([...DEADLINE_KEYS])
  })

  it('DEADLINE_KINDS: official, and the own kinds', () => {
    expect(rules).toContain("dl.kind == 'official'")
    expect(['official', ...rulesListsFor(rules, 'oneOf', 'dl.kind').flat()]).toEqual([...DEADLINE_KINDS])
  })

  it('DEADLINE_STATUSES, PROGRAMMES and TRACKS', () => {
    expect(rulesListsFor(rules, 'oneOf', 'dl.status')).toEqual([[...DEADLINE_STATUSES]])
    expect(rulesListsFor(rules, 'optionalOneOf', 'dl.programme')).toEqual([[...PROGRAMMES]])
    expect(rulesListsFor(rules, 'optionalOneOf', 'dl.track')).toEqual([[...TRACKS]])
  })

  it('TIME_PATTERN, SOURCE_ID_PATTERN, RECORD_ID_PATTERN, CUSTOM_DEADLINE_ID_PATTERN and the other patterns', () => {
    expect(rulesFunctionPattern(rules, 'timePattern')).toBe(asRulesPattern(TIME_PATTERN))
    expect(rulesFunctionPattern(rules, 'sourceIdPattern')).toBe(asRulesPattern(SOURCE_ID_PATTERN))
    expect(rulesFunctionPattern(rules, 'recordIdPattern')).toBe(asRulesPattern(RECORD_ID_PATTERN))
    expect(CUSTOM_DEADLINE_ID_PATTERN.source).toBe(CUSTOM_TASK_ID_PATTERN.source)
    expect(rulesFunctionPattern(rules, 'customTaskIdPattern')).toBe(asRulesPattern(CUSTOM_DEADLINE_ID_PATTERN))
    expect(rulesFunctionPattern(rules, 'optionalCountry')).toBe(asRulesPattern(COUNTRY_CODE_PATTERN))
    expect(rulesFunctionPattern(rules, 'publicIdPattern')).toBe(asRulesPattern(PUBLIC_ID_PATTERN))
    expect(rules).toContain('deadlineId.matches(customTaskIdPattern())')
    expect(rules).toContain('dl.eventId.matches(publicIdPattern())')
    expect(rules).toContain('dl.institutionId.matches(publicIdPattern())')
    expect(rules).toContain('dl.relatedTaskId.matches(recordIdPattern())')
    expect(rules).toContain('dl.relatedDocumentId.matches(recordIdPattern())')
    expect(rules).toContain('dl.dueTime.matches(timePattern())')
    expect(rules).toContain('dl.sourceId.matches(sourceIdPattern())')
  })

  it('the official deadline ID is joined as officialDeadlineId() joins it, in Korea time', () => {
    expect(officialDeadlineId('a')).toBe(`${OFFICIAL_DEADLINE_PREFIX}a`)
    expect(rules).toContain(`deadlineId == '${OFFICIAL_DEADLINE_PREFIX}' + dl.eventId`)
    expect(rules).toContain(`dl.timezone == '${KOREA_TIME_ZONE}'`)
  })

  it('DEADLINE_LIMITS and DEADLINE_SCHEMA_VERSION', () => {
    expect(rules).toContain(`optionalText(dl.title, ${DEADLINE_LIMITS.title})`)
    expect(rules).toContain(`optionalText(dl.description, ${DEADLINE_LIMITS.description})`)
    expect(rules).toContain(`dl.schemaVersion is int && dl.schemaVersion == ${DEADLINE_SCHEMA_VERSION}`)
  })
})
