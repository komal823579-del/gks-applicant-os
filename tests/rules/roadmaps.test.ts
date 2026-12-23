/**
 * The personal roadmap (docs/phase-2/stage-3-plan.md §5): each field's allowed values, the template ID tied to
 * the document ID, and the fields that never change. Lists and limits are read from src/workspace/domain/tasks.ts
 * and profile.ts. Every refused case differs from an allowed roadmap in one field only, and that roadmap is shown
 * to be allowed first. Who can reach roadmaps, their keys and their times: collections.test.ts.
 */
import { type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { serverTimestamp, setDoc, updateDoc, type DocumentData, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { COUNTRY_CODE_PATTERN, DATE_PATTERN, LEVELS, PROGRAMMES, TRACKS, YEAR_RANGE } from '../../src/workspace/domain/profile'
import {
  ROADMAP_KEYS,
  ROADMAP_SCHEMA_VERSION,
  ROADMAP_STATUSES,
  roadmapProblems,
  TEMPLATE_ID_PATTERN,
  TEMPLATE_VERSION_PATTERN,
} from '../../src/workspace/domain/tasks'
import { firestoreOf, rulesAllow, rulesText, startTestEnvironment, STORED_CREATED_AT, STORED_UPDATED_AT } from './helpers'
import {
  APPLICATION_YEAR,
  asRulesPattern,
  createThroughRestAt,
  newRoadmap,
  recordRef,
  ROADMAP_FIELDS,
  rulesFunctionList,
  rulesFunctionPattern,
  rulesListsFor,
  seedRecord,
  TEMPLATE_ID,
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

/**
 * The longest template ID roadmapProblems() accepts. tasks.ts has no constant for it, so it is read from the
 * function's behaviour rather than typed again here.
 */
const TEMPLATE_ID_MAX = (() => {
  const accepts = (length: number) => {
    const id = 'a'.repeat(length)
    return roadmapProblems(id, { ...ROADMAP_FIELDS, templateId: id }).length === 0
  }
  const lengths = Array.from({ length: 200 }, (_, i) => i + 1)
  const max = lengths.filter(accepts).at(-1) ?? 0
  if (max < 1 || !lengths.slice(0, max).every(accepts)) throw new Error('roadmapProblems: no clear longest template ID')
  return max
})()

/** Tries to create Alice's roadmap at `id`; true if the rules allowed it. Leaves the database empty. */
async function create(data: DocumentData, id = TEMPLATE_ID): Promise<boolean> {
  const allowed = await rulesAllow(setDoc(recordRef(alice, 'alice', 'roadmaps', id), data))
  if (allowed) await env.clearFirestore()
  return allowed
}

/** Creates the roadmap with `field` set and expects the rules to allow or refuse it (after the baseline is allowed). */
async function expectField(field: string, value: unknown, allowed: boolean, baseline: DocumentData = newRoadmap()) {
  const label = `${field} = ${JSON.stringify(value)}`
  if (!allowed) expect(await create(baseline), `${label}: the same roadmap with ${field} = ${JSON.stringify(baseline[field])}`).toBe(true)
  expect(await create({ ...baseline, [field]: value }), label).toBe(allowed)
}

it('a roadmap with every planning detail, and one with none, are allowed', async () => {
  expect(await create(newRoadmap())).toBe(true)
  expect(await create(newRoadmap({ degreeLevel: null, track: null, countryCode: null }))).toBe(true)
})

describe('templateId (TEMPLATE_ID_PATTERN, the document ID)', () => {
  it(`roadmapProblems() accepts template IDs of up to ${TEMPLATE_ID_MAX} characters`, () => {
    expect(TEMPLATE_ID_MAX).toBeGreaterThanOrEqual(TEMPLATE_ID.length)
  })

  it('must be the document ID', async () => {
    expect(await create(newRoadmap())).toBe(true)
    expect(await create(newRoadmap({ templateId: 'gksu-2028' }))).toBe(false)
    expect(await create(newRoadmap({ templateId: 'GKSU-2027' }))).toBe(false)
    expect(await create(newRoadmap({ templateId: null }))).toBe(false)
  })

  it.each(['gksu-2027', 'gksg-2026', 'a', '0', 'a-b-c', 'gks2027'])('allows %j', async (id) => {
    expect(TEMPLATE_ID_PATTERN.test(id)).toBe(true)
    expect(await create(newRoadmap({}, id), id)).toBe(true)
  })

  it('allows the longest ID and refuses one character more', async () => {
    const longest = 'a'.repeat(TEMPLATE_ID_MAX)
    const tooLong = 'a'.repeat(TEMPLATE_ID_MAX + 1)
    expect(await create(newRoadmap({}, longest), longest)).toBe(true)
    expect(await create(newRoadmap({}, tooLong), tooLong)).toBe(false)
    const hyphenated = `gksu-${'1'.repeat(TEMPLATE_ID_MAX - 5)}`
    expect(await create(newRoadmap({}, hyphenated), hyphenated)).toBe(true)
    expect(await create(newRoadmap({}, `${hyphenated}1`), `${hyphenated}1`)).toBe(false)
  })

  it.each(['Gksu-2027', 'gksu--2027', '-gksu', 'gksu-', '-', 'gksu_2027', 'gksu 2027', 'gksu.2027', 'gksu-2027--x'])('refuses %j', async (id) => {
    expect(TEMPLATE_ID_PATTERN.test(id)).toBe(false)
    expect(await create(newRoadmap())).toBe(true)
    expect(await create(newRoadmap({}, id), id)).toBe(false)
  })
})

describe('templateVersion (TEMPLATE_VERSION_PATTERN: a date)', () => {
  it.each(['2026-12-21', '2027-01-15', '2026-02-30'])('allows %j (the calendar is checked by the app only)', async (value) => {
    await expectField('templateVersion', value, true)
  })

  it.each(['', 'v1', '2026-13-01', '2026-1-1', '21-12-2026', '2026-12-21 ', 20261221, null])('refuses %j', async (value) => {
    await expectField('templateVersion', value, false)
  })
})

describe('programme (PROGRAMMES, never null)', () => {
  it.each(PROGRAMMES)('allows %s', async (value) => {
    await expectField('programme', value, true, newRoadmap({ degreeLevel: null }))
  })

  it.each(['', 'gks-x', 'GKS-U', 'embassy', null, 1])('refuses %j', async (value) => {
    await expectField('programme', value, false)
  })
})

describe('applicationYear (a whole number in YEAR_RANGE)', () => {
  it.each([YEAR_RANGE.min, APPLICATION_YEAR, YEAR_RANGE.max])('allows %i', async (value) => {
    await expectField('applicationYear', value, true)
  })

  it.each([YEAR_RANGE.min - 1, YEAR_RANGE.max + 1, 2027.5, '2027', null])('refuses %j', async (value) => {
    await expectField('applicationYear', value, false)
  })

  it('refuses a whole year stored as a floating-point number', async () => {
    expect(await createThroughRestAt('alice', `users/alice/roadmaps/${TEMPLATE_ID}`, newRoadmap(), ['applicationYear'])).toBe(false)
    expect(await createThroughRestAt('alice', `users/alice/roadmaps/${TEMPLATE_ID}`, newRoadmap())).toBe(true)
  })
})

describe.each([
  ['degreeLevel', LEVELS],
  ['track', TRACKS],
] as const)('%s (its list, or null)', (field, values) => {
  it.each([...values, null])('allows %s', async (value) => {
    await expectField(field, value, true)
  })

  it.each(['', 'unknown', 'Bachelor', ' embassy', 'online', 'phd', 1])('refuses %j', async (value) => {
    await expectField(field, value, false)
  })
})

it('degreeLevel need not fit the programme (roadmapProblems() does not check it; the profile does)', async () => {
  expect(roadmapProblems(TEMPLATE_ID, { ...ROADMAP_FIELDS, programme: 'gks-u', degreeLevel: 'master' })).toEqual([])
  await expectField('degreeLevel', 'master', true, newRoadmap({ programme: 'gks-u' }))
})

describe('countryCode (two capital letters, or null)', () => {
  it.each(['IN', 'KR', 'NP', null])('allows %j', async (value) => {
    await expectField('countryCode', value, true)
  })

  it.each(['in', 'IND', 'I', '', ' IN', 'IN ', 'I1', 91])('refuses %j', async (value) => {
    await expectField('countryCode', value, false)
  })
})

describe('status (ROADMAP_STATUSES)', () => {
  it.each(ROADMAP_STATUSES)('allows %s', async (value) => {
    await expectField('status', value, true)
  })

  it.each(['', 'deleted', 'Active', 'completed', null, true])('refuses %j', async (value) => {
    await expectField('status', value, false)
  })
})

describe('on update', () => {
  const ref = () => recordRef(alice, 'alice', 'roadmaps', TEMPLATE_ID)
  const update = (change: Record<string, unknown>) => rulesAllow(updateDoc(ref(), { ...change, updatedAt: serverTimestamp() }))
  beforeEach(async () => {
    await seedRecord(env, 'alice', 'roadmaps', TEMPLATE_ID, newRoadmap({ createdAt: STORED_CREATED_AT, updatedAt: STORED_UPDATED_AT }))
  })

  it('the planning details, templateVersion and status can change (the roadmap is brought up to date)', async () => {
    expect(await update({ degreeLevel: 'associate', track: 'university', countryCode: 'NP' })).toBe(true)
    expect(await update({ degreeLevel: null, track: null, countryCode: null })).toBe(true)
    expect(await update({ templateVersion: '2027-03-01' })).toBe(true)
    expect(await update({ status: 'archived' })).toBe(true)
    expect(await update({ status: 'active' })).toBe(true)
  })

  it.each([
    ['templateId', 'gksu-2028'],
    ['programme', 'gks-g'],
    ['applicationYear', APPLICATION_YEAR + 1],
  ])('%s never changes', async (field, value) => {
    expect(await update({ [field]: value })).toBe(false)
    expect(await update({ [field]: (ROADMAP_FIELDS as unknown as Record<string, unknown>)[field] })).toBe(true)
  })

  it('an invalid value is refused on update as on create', async () => {
    expect(await update({ track: 'online' })).toBe(false)
    expect(await update({ templateVersion: 'next' })).toBe(false)
    expect(await update({ track: 'university', templateVersion: '2027-01-01' })).toBe(true)
  })
})

describe('firestore.rules spells out the same lists and patterns as tasks.ts', () => {
  const rules = rulesText()

  it('roadmapKeys() is ROADMAP_KEYS, in order', () => {
    expect(rulesFunctionList(rules, 'roadmapKeys')).toEqual([...ROADMAP_KEYS])
  })

  it('PROGRAMMES, LEVELS, TRACKS and ROADMAP_STATUSES', () => {
    expect(rulesListsFor(rules, 'oneOf', 'r.programme')).toEqual([[...PROGRAMMES]])
    expect(rulesListsFor(rules, 'optionalOneOf', 'r.degreeLevel')).toEqual([[...LEVELS]])
    expect(rulesListsFor(rules, 'optionalOneOf', 'r.track')).toEqual([[...TRACKS]])
    expect(rulesListsFor(rules, 'oneOf', 'r.status')).toEqual([[...ROADMAP_STATUSES]])
  })

  it('TEMPLATE_ID_PATTERN and the longest template ID', () => {
    expect(rulesFunctionPattern(rules, 'templateIdPattern')).toBe(asRulesPattern(TEMPLATE_ID_PATTERN))
    expect(rules).toContain(`roadmapId.size() <= ${TEMPLATE_ID_MAX}`)
  })

  it('TEMPLATE_VERSION_PATTERN is DATE_PATTERN, and the country code is checked with COUNTRY_CODE_PATTERN', () => {
    expect(TEMPLATE_VERSION_PATTERN).toBe(DATE_PATTERN)
    expect(rules).toContain('r.templateVersion is string && r.templateVersion.matches(datePattern())')
    expect(rules).toContain('optionalCountry(r.countryCode)')
    expect(rulesFunctionPattern(rules, 'optionalCountry')).toBe(asRulesPattern(COUNTRY_CODE_PATTERN))
  })

  it('ROADMAP_SCHEMA_VERSION', () => {
    expect(rules).toContain(`r.schemaVersion is int && r.schemaVersion == ${ROADMAP_SCHEMA_VERSION}`)
  })
})
