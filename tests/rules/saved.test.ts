/**
 * Saved universities and departments (docs/phase-2/stage-3-plan.md §4): each field's allowed values, how the IDs
 * tie to the document ID, and the fields that never change. Lists and limits are read from
 * src/workspace/domain/saved.ts and profile.ts. Every refused case differs from an allowed record in one field
 * only, and that record is shown to be allowed first, so the refusal comes from that field.
 * Who can reach the records, their keys and their times: collections.test.ts.
 */
import { type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { serverTimestamp, setDoc, updateDoc, type DocumentData, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { YEAR_RANGE } from '../../src/workspace/domain/profile'
import {
  PRIORITIES,
  PUBLIC_ID_PATTERN,
  SAVED_DEPARTMENT_KEYS,
  SAVED_NOTE_MAX,
  SAVED_SCHEMA_VERSION,
  SAVED_STATUSES,
  SAVED_UNIVERSITY_KEYS,
} from '../../src/workspace/domain/saved'
import { firestoreOf, rulesAllow, rulesText, startTestEnvironment } from './helpers'
import {
  APPLICATION_YEAR,
  asRulesPattern,
  createThroughRestAt,
  DEPARTMENT_ID,
  KINDS,
  recordRef,
  rulesFunctionList,
  rulesFunctionPattern,
  rulesListsFor,
  seedRecord,
  UNIVERSITY_ID,
  type RecordKind,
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

const SAVED_KINDS = KINDS.filter((kind) => kind.collection === 'savedUniversities' || kind.collection === 'savedDepartments')
const [UNIVERSITY, DEPARTMENT] = SAVED_KINDS

describe.each(SAVED_KINDS)('$label', (kind: RecordKind) => {
  const id = kind.ids[0]

  /** Tries to create Alice's record at `recordId`; true if the rules allowed it. Leaves the database empty. */
  async function create(data: DocumentData, recordId = id): Promise<boolean> {
    const allowed = await rulesAllow(setDoc(recordRef(alice, 'alice', kind.collection, recordId), data))
    if (allowed) await env.clearFirestore()
    return allowed
  }

  /** Creates the record with `field` set and expects the rules to allow or refuse it (after the baseline is allowed). */
  async function expectField(field: string, value: unknown, allowed: boolean, baseline: DocumentData = kind.fresh()) {
    const label = `${field} = ${JSON.stringify(value)}`
    if (!allowed) expect(await create(baseline), `${label}: the same record with ${field} = ${JSON.stringify(baseline[field])}`).toBe(true)
    expect(await create({ ...baseline, [field]: value }), label).toBe(allowed)
  }

  it('the new entry as the app saves it, and every field filled, are allowed', async () => {
    expect(await create(kind.fresh())).toBe(true)
    expect(await create(kind.full())).toBe(true)
  })

  describe('status (SAVED_STATUSES)', () => {
    it.each(SAVED_STATUSES)('allows %s', async (value) => {
      await expectField('status', value, true)
    })

    it.each(['', 'unknown', 'applied', 'Interested', ' interested', 'interested ', 'not pursuing', 'active', 'completed'])('refuses %j', async (value) => {
      await expectField('status', value, false)
    })

    it('refuses null and the wrong type', async () => {
      await expectField('status', null, false)
      await expectField('status', 1, false)
      await expectField('status', true, false)
      await expectField('status', ['interested'], false)
    })
  })

  describe('priority (PRIORITIES or null)', () => {
    it.each([...PRIORITIES, null])('allows %s', async (value) => {
      await expectField('priority', value, true)
    })

    it.each(['', 'urgent', 'High', ' high', 'none', 'interested'])('refuses %j', async (value) => {
      await expectField('priority', value, false)
    })

    it('refuses the wrong type', async () => {
      await expectField('priority', 1, false)
      await expectField('priority', false, false)
    })
  })

  describe(`privateNote (null, or text of 1 to ${SAVED_NOTE_MAX} characters)`, () => {
    it('allows null, one character and the maximum length; refuses one more and the empty text', async () => {
      await expectField('privateNote', null, true)
      await expectField('privateNote', 'a', true)
      await expectField('privateNote', 'a'.repeat(SAVED_NOTE_MAX), true)
      await expectField('privateNote', 'a'.repeat(SAVED_NOTE_MAX + 1), false)
      await expectField('privateNote', '', false)
    })

    it('counts length as JavaScript does (UTF-16 code units)', async () => {
      await expectField('privateNote', '😀'.repeat(SAVED_NOTE_MAX / 2), true)
      await expectField('privateNote', `a${'😀'.repeat(SAVED_NOTE_MAX / 2)}`, false)
    })

    it('allows spaces and line breaks inside; refuses them at the start or the end', async () => {
      await expectField('privateNote', 'Ask about\nthe dormitory  fee', true)
      for (const value of [' note', 'note ', '\nnote', 'note\n', '\u00a0note', 'note\u3000', ' ']) await expectField('privateNote', value, false)
    })

    it('refuses the wrong type', async () => {
      await expectField('privateNote', 1, false)
      await expectField('privateNote', ['note'], false)
    })
  })

  describe('applicationYear (a whole number in YEAR_RANGE)', () => {
    it.each([YEAR_RANGE.min, APPLICATION_YEAR, YEAR_RANGE.max])('allows %i', async (value) => {
      await expectField('applicationYear', value, true)
    })

    it.each([
      ['one before the range', YEAR_RANGE.min - 1],
      ['one after the range', YEAR_RANGE.max + 1],
      ['a fraction', 2027.5],
      ['text', '2027'],
      ['null', null],
    ])('refuses %s', async (_label, value) => {
      await expectField('applicationYear', value, false)
    })

    it('refuses a whole year stored as a floating-point number (only a client other than the app could send it)', async () => {
      const path = `users/alice/${kind.collection}/${id}`
      expect(await createThroughRestAt('alice', path, kind.fresh(), ['applicationYear'])).toBe(false)
      expect(await createThroughRestAt('alice', path, kind.fresh())).toBe(true)
    })
  })

  describe('the document ID (PUBLIC_ID_PATTERN)', () => {
    const idKey = kind.collection === 'savedUniversities' ? 'universityId' : 'departmentId'
    /** The record for another ID, with the ID field set to match. */
    const forId = (recordId: string) => kind.fresh(recordId)

    it(`${idKey} must be the document ID`, async () => {
      expect(await create(forId(id))).toBe(true)
      expect(await create({ ...forId(id), [idKey]: kind.ids[1] })).toBe(false)
      expect(await create({ ...forId(id), [idKey]: id.toUpperCase() })).toBe(false)
      expect(await create({ ...forId(id), [idKey]: null })).toBe(false)
    })

    it.each(['a', '0', 'kaist', 'chung-ang', 'ajou-e1-3', 'x'.repeat(64), '-', 'a--b'])('allows the ID %j', async (recordId) => {
      expect(PUBLIC_ID_PATTERN.test(recordId)).toBe(true)
      expect(await create(forId(recordId), recordId)).toBe(true)
    })

    it.each(['Ajou', 'AJOU', 'ajou_e1', 'ajou.e1', 'ajou e1', 'ajou+1', 'x'.repeat(65), 'é', 'ajou~'])('refuses the ID %j', async (recordId) => {
      expect(PUBLIC_ID_PATTERN.test(recordId)).toBe(false)
      expect(await create(forId(id))).toBe(true)
      expect(await create(forId(recordId), recordId)).toBe(false)
    })
  })

  describe('on update', () => {
    const ref = () => recordRef(alice, 'alice', kind.collection, id)
    beforeEach(async () => {
      await seedRecord(env, 'alice', kind.collection, id, kind.stored())
    })

    it('status, priority and the note can change, and the note can be cleared', async () => {
      await expect(rulesAllow(updateDoc(ref(), { status: 'shortlisted', priority: 'low', privateNote: 'Visit', updatedAt: serverTimestamp() }))).resolves.toBe(true)
      await expect(rulesAllow(updateDoc(ref(), { status: 'not-pursuing', priority: null, privateNote: null, updatedAt: serverTimestamp() }))).resolves.toBe(true)
    })

    it('applicationYear never changes', async () => {
      await expect(rulesAllow(updateDoc(ref(), { applicationYear: APPLICATION_YEAR + 1, updatedAt: serverTimestamp() }))).resolves.toBe(false)
      await expect(rulesAllow(updateDoc(ref(), { applicationYear: APPLICATION_YEAR, updatedAt: serverTimestamp() }))).resolves.toBe(true)
    })

    it('an invalid value is refused on update as on create', async () => {
      await expect(rulesAllow(updateDoc(ref(), { status: 'applied', updatedAt: serverTimestamp() }))).resolves.toBe(false)
      await expect(rulesAllow(updateDoc(ref(), { privateNote: '', updatedAt: serverTimestamp() }))).resolves.toBe(false)
      await expect(rulesAllow(updateDoc(ref(), { privateNote: 'a'.repeat(SAVED_NOTE_MAX + 1), updatedAt: serverTimestamp() }))).resolves.toBe(false)
      await expect(rulesAllow(updateDoc(ref(), { status: 'researching', privateNote: 'a'.repeat(SAVED_NOTE_MAX), updatedAt: serverTimestamp() }))).resolves.toBe(true)
    })
  })
})

describe('savedUniversities: universityId never changes', () => {
  // Refused by the tie to the document ID as well as by unchanged() in the update rule.
  it('changing it is refused (it must stay the document ID); keeping it is allowed', async () => {
    const ref = recordRef(alice, 'alice', 'savedUniversities', UNIVERSITY_ID)
    await seedRecord(env, 'alice', 'savedUniversities', UNIVERSITY_ID, UNIVERSITY.stored())
    await expect(rulesAllow(updateDoc(ref, { universityId: 'kaist', updatedAt: serverTimestamp() }))).resolves.toBe(false)
    await expect(rulesAllow(updateDoc(ref, { universityId: UNIVERSITY_ID, updatedAt: serverTimestamp() }))).resolves.toBe(true)
  })
})

describe('savedDepartments: the department’s university', () => {
  const department = DEPARTMENT

  async function create(data: DocumentData): Promise<boolean> {
    const allowed = await rulesAllow(setDoc(recordRef(alice, 'alice', 'savedDepartments', DEPARTMENT_ID), data))
    if (allowed) await env.clearFirestore()
    return allowed
  }

  it('universityId may be any public ID', async () => {
    for (const universityId of ['ajou', 'kaist', 'chung-ang', 'x'.repeat(64)]) expect(await create(department.fresh(DEPARTMENT_ID, { universityId })), universityId).toBe(true)
  })

  it('universityId must be a public ID', async () => {
    expect(await create(department.fresh())).toBe(true)
    for (const universityId of ['Ajou', 'ajou_1', '', 'x'.repeat(65), 'ajou ', null, 1, ['ajou']]) {
      expect(await create(department.fresh(DEPARTMENT_ID, { universityId })), JSON.stringify(universityId)).toBe(false)
    }
  })

  it('departmentId and universityId never change on update', async () => {
    const ref = recordRef(alice, 'alice', 'savedDepartments', DEPARTMENT_ID)
    await seedRecord(env, 'alice', 'savedDepartments', DEPARTMENT_ID, department.stored())
    await expect(rulesAllow(updateDoc(ref, { universityId: 'kaist', updatedAt: serverTimestamp() }))).resolves.toBe(false)
    await expect(rulesAllow(updateDoc(ref, { departmentId: 'ajou-e1-4', updatedAt: serverTimestamp() }))).resolves.toBe(false)
    await expect(rulesAllow(updateDoc(ref, { departmentId: DEPARTMENT_ID, universityId: UNIVERSITY_ID, updatedAt: serverTimestamp() }))).resolves.toBe(true)
  })
})

describe('firestore.rules spells out the same lists and patterns as saved.ts', () => {
  const rules = rulesText()

  it('savedUniversityKeys() is SAVED_UNIVERSITY_KEYS and savedDepartmentKeys() is SAVED_DEPARTMENT_KEYS, in order', () => {
    expect(rulesFunctionList(rules, 'savedUniversityKeys')).toEqual([...SAVED_UNIVERSITY_KEYS])
    expect(rulesFunctionList(rules, 'savedDepartmentKeys')).toEqual([...SAVED_DEPARTMENT_KEYS])
  })

  it('SAVED_STATUSES and PRIORITIES', () => {
    expect(rulesListsFor(rules, 'oneOf', 's.status')).toEqual([[...SAVED_STATUSES]])
    expect(rulesListsFor(rules, 'optionalOneOf', 's.priority')).toEqual([[...PRIORITIES]])
  })

  it('PUBLIC_ID_PATTERN', () => {
    expect(rulesFunctionPattern(rules, 'publicIdPattern')).toBe(asRulesPattern(PUBLIC_ID_PATTERN))
  })

  it('SAVED_NOTE_MAX and SAVED_SCHEMA_VERSION', () => {
    expect(rules).toContain(`optionalText(s.privateNote, ${SAVED_NOTE_MAX})`)
    expect(rules).toContain(`s.schemaVersion is int && s.schemaVersion == ${SAVED_SCHEMA_VERSION}`)
  })
})
