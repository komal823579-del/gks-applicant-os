/**
 * Tracked documents (docs/phase-2/stage-4-plan.md §4 and §7): each field's allowed values and limits, how the ID
 * fits the origin, the dates, the version that goes up by one on each change (D60), archivedAt, and the fields that
 * never change. Lists and limits are read from src/workspace/domain/documents.ts, profile.ts, saved.ts and tasks.ts.
 * Every refused case differs from an allowed document in one field only, and that document is shown to be allowed
 * first. Who can reach documents, their keys and their createdAt and updatedAt: collections.test.ts.
 */
import { type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { serverTimestamp, setDoc, Timestamp, updateDoc, writeBatch, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { DATE_PATTERN, YEAR_RANGE } from '../../src/workspace/domain/profile'
import { PUBLIC_ID_PATTERN } from '../../src/workspace/domain/saved'
import { CUSTOM_TASK_ID_PATTERN, TEMPLATE_HASH_PATTERN, TEMPLATE_ID_PATTERN } from '../../src/workspace/domain/tasks'
import {
  CUSTOM_DOCUMENT_ID_PATTERN,
  DOCUMENT_KEYS,
  DOCUMENT_LIMITS,
  DOCUMENT_ORIGINS,
  DOCUMENT_REQUIREMENTS,
  DOCUMENT_SCHEMA_VERSION,
  DOCUMENT_SET_ID_PATTERN,
  DOCUMENT_STATUSES,
  GUIDE_HASH_PATTERN,
  guideDocumentId,
  newCustomDocumentId,
  STEP_STATUSES,
  type DocumentFields,
} from '../../src/workspace/domain/documents'
import { firestoreOf, readWithoutRules, rulesAllow, rulesText, startTestEnvironment, STORED_CREATED_AT } from './helpers'
import {
  asRulesPattern,
  createThroughRestAt,
  CUSTOM_DOCUMENT_FIELDS,
  CUSTOM_DOCUMENT_ID,
  DOCUMENT_SET_ID,
  documentIdOf,
  fullDocumentFields,
  GUIDE_DOCUMENT_FIELDS,
  GUIDE_DOCUMENT_ID,
  GUIDE_ID,
  guideDocumentFor,
  newDocument,
  recordRef,
  rulesFunctionList,
  rulesFunctionPattern,
  rulesListsFor,
  seedRecord,
  STORED_ARCHIVED_AT,
  storedDocument,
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

const documentRef = (id: string) => recordRef(alice, 'alice', 'documents', id)

/** Tries to create Alice's document as the app would (newDocument), at its own ID unless `id` is given. Leaves the database empty. */
async function create(fields: DocumentFields, overrides: Record<string, unknown> = {}, id: string = documentIdOf(fields)): Promise<boolean> {
  const allowed = await rulesAllow(setDoc(documentRef(id), newDocument(fields, overrides)))
  if (allowed) await env.clearFirestore()
  return allowed
}

/** Creates `base` with `field` set and expects the rules to allow or refuse it (after `base` itself is allowed). */
async function expectField(base: DocumentFields, field: keyof DocumentFields, value: unknown, allowed: boolean) {
  const label = `${base.origin} document, ${field} = ${JSON.stringify(value)}`
  if (!allowed) expect(await create(base), `${label}: the same document with ${field} = ${JSON.stringify(base[field])}`).toBe(true)
  expect(await create({ ...base, [field]: value } as DocumentFields), label).toBe(allowed)
}

const BASES = [
  ['guide', GUIDE_DOCUMENT_FIELDS],
  ['own', CUSTOM_DOCUMENT_FIELDS],
] as const

/** Requirements a guide document may carry: the guide's own labels, never Personal. */
const GUIDE_REQUIREMENTS = DOCUMENT_REQUIREMENTS.filter((r) => r !== 'personal')

describe('the documents the app makes are allowed', () => {
  it.each(BASES)('a new %s document, and one with every field filled', async (_label, fields) => {
    expect(await create(fields)).toBe(true)
    expect(await create(fullDocumentFields(fields))).toBe(true)
  })

  it('own document IDs made by newCustomDocumentId()', async () => {
    for (let i = 0; i < 5; i++) {
      const id = newCustomDocumentId()
      expect(id).toMatch(CUSTOM_DOCUMENT_ID_PATTERN)
      expect(await create(CUSTOM_DOCUMENT_FIELDS, {}, id), id).toBe(true)
    }
    expect(CUSTOM_DOCUMENT_ID).toMatch(CUSTOM_DOCUMENT_ID_PATTERN)
    expect(await create(CUSTOM_DOCUMENT_FIELDS, {}, newCustomDocumentId(() => 0))).toBe(true)
    expect(await create(CUSTOM_DOCUMENT_FIELDS, {}, newCustomDocumentId(() => 0.9999))).toBe(true)
  })

  it('a whole starting list in one batched write; with one invalid document, nothing is written', async () => {
    const guideIds = ['form-1', 'form-2', 'hs-graduation', 'hs-transcript', 'citizenship-family', 'overseas-korean']
    const batchCreate = (broken: number) => {
      const batch = writeBatch(alice)
      guideIds.forEach((guideId, i) =>
        batch.set(documentRef(guideDocumentId(DOCUMENT_SET_ID, guideId)), newDocument(guideDocumentFor(guideId, { requirement: GUIDE_REQUIREMENTS[i % 4] }), i === broken ? { version: 2 } : {})),
      )
      return batch.commit()
    }
    expect(await rulesAllow(batchCreate(2))).toBe(false)
    expect(await readWithoutRules(env, `users/alice/documents/${guideDocumentId(DOCUMENT_SET_ID, 'form-1')}`)).toBeUndefined()
    expect(await rulesAllow(batchCreate(-1))).toBe(true)
  })
})

describe.each(BASES)('%s document: values from the lists', (_label, base) => {
  it.each(DOCUMENT_STATUSES)('status %s is allowed', async (value) => {
    await expectField(base, 'status', value, true)
  })

  it.each(['', 'Ready', 'done', 'completed', 'in-progress', 'not started', null, 1])('status %j is refused', async (value) => {
    await expectField(base, 'status', value, false)
  })

  it.each(['translationStatus', 'authenticationStatus', 'copyStatus'] as const)('%s: null or a step status', async (field) => {
    for (const value of [null, ...STEP_STATUSES]) await expectField(base, field, value, true)
    for (const value of ['', 'Done', 'todo', 'not-started', 'completed', 'n/a', true, 1]) await expectField(base, field, value, false)
  })

  it.each(['', 'Guide', 'template', 'own', 'personal', null, 1])('origin %j is refused', async (value) => {
    await expectField(base, 'origin', value, false)
  })

  it.each(['true', 1, 0, null])('needsReview %j (not true or false) is refused', async (value) => {
    await expectField(base, 'needsReview', value, false)
  })

  it.each([YEAR_RANGE.min, YEAR_RANGE.max])('applicationYear %s is allowed', async (value) => {
    await expectField(base, 'applicationYear', value, true)
  })

  it.each([YEAR_RANGE.min - 1, YEAR_RANGE.max + 1, 2027.5, '2027'])('applicationYear %j is refused', async (value) => {
    await expectField(base, 'applicationYear', value, false)
  })

  it('applicationYear 2027.0 stored as a floating-point number is refused (only a client other than the app could send it)', async () => {
    const fields = { ...base, applicationYear: 2027 }
    const path = `users/alice/documents/${documentIdOf(fields)}`
    expect(await createThroughRestAt('alice', path, newDocument(fields), ['applicationYear'])).toBe(false)
    expect(await createThroughRestAt('alice', path, newDocument(fields))).toBe(true)
  })
})

describe('requirement', () => {
  it.each(GUIDE_REQUIREMENTS)('a guide document may be %s (the guide’s own label)', async (value) => {
    await expectField(GUIDE_DOCUMENT_FIELDS, 'requirement', value, true)
  })

  it('a guide document may not be Personal', async () => {
    await expectField(GUIDE_DOCUMENT_FIELDS, 'requirement', 'personal', false)
  })

  it.each(GUIDE_REQUIREMENTS)('an own document may not be %s (only Personal)', async (value) => {
    await expectField(CUSTOM_DOCUMENT_FIELDS, 'requirement', value, false)
  })

  it.each(['', 'Required', 'mandatory', 'needs-verification', null, 1])('%j is refused', async (value) => {
    await expectField(GUIDE_DOCUMENT_FIELDS, 'requirement', value, false)
  })

  it('DOCUMENT_ORIGINS are the two origins the rules know', () => {
    expect([...DOCUMENT_ORIGINS]).toEqual(['guide', 'custom'])
  })
})

describe('an own document (origin custom)', () => {
  it.each([
    ['upper-case letters', 'custom-A1B2C3D4E5F6'],
    ['11 characters', 'custom-a1b2c3d4e5f'],
    ['13 characters', 'custom-a1b2c3d4e5f6a'],
    ['a hyphen inside', 'custom-a1b2c3-4e5f6'],
    ['no prefix', 'a1b2c3d4e5f6'],
    ['another prefix', 'own-a1b2c3d4e5f6'],
    ['a guide document’s ID', GUIDE_DOCUMENT_ID],
  ])('refuses an ID with %s', async (_label, id) => {
    expect(CUSTOM_DOCUMENT_ID_PATTERN.test(id)).toBe(false)
    expect(await create(CUSTOM_DOCUMENT_FIELDS)).toBe(true)
    expect(await create(CUSTOM_DOCUMENT_FIELDS, {}, id)).toBe(false)
  })

  it.each([
    ['setId', DOCUMENT_SET_ID],
    ['guideId', GUIDE_ID],
    ['guideHash', '1a2b3c4d'],
  ] as const)('refuses %s that is not null', async (field, value) => {
    await expectField(CUSTOM_DOCUMENT_FIELDS, field, value, false)
  })

  it('is never Needs review', async () => {
    await expectField(CUSTOM_DOCUMENT_FIELDS, 'needsReview', true, false)
  })

  it('may have a GKS year, or none', async () => {
    await expectField(CUSTOM_DOCUMENT_FIELDS, 'applicationYear', 2027, true)
    await expectField(CUSTOM_DOCUMENT_FIELDS, 'applicationYear', null, true)
  })
})

describe('a document from the Document Guide (origin guide)', () => {
  it('its ID must be guideDocumentId(setId, guideId)', async () => {
    expect(GUIDE_DOCUMENT_ID).toBe(`${DOCUMENT_SET_ID}--${GUIDE_ID}`)
    expect(await create(GUIDE_DOCUMENT_FIELDS)).toBe(true)
    for (const id of [
      guideDocumentId(DOCUMENT_SET_ID, 'hs-graduation'),
      guideDocumentId('gksu-2028', GUIDE_ID),
      `${DOCUMENT_SET_ID}-${GUIDE_ID}`,
      `${DOCUMENT_SET_ID}---${GUIDE_ID}`,
      GUIDE_ID,
      DOCUMENT_SET_ID,
      CUSTOM_DOCUMENT_ID,
    ]) {
      expect(await create(GUIDE_DOCUMENT_FIELDS, {}, id), id).toBe(false)
    }
  })

  it.each([
    ['the longest guide ID', 'x'.repeat(64)],
    ['a guide ID with hyphens at the ends', '-x-'],
    ['a one-character guide ID', '1'],
  ])('allows %s', async (_label, guideId) => {
    expect(PUBLIC_ID_PATTERN.test(guideId)).toBe(true)
    expect(await create(guideDocumentFor(guideId))).toBe(true)
  })

  it.each(['x'.repeat(65), 'Hs-transcript', 'hs_transcript', 'hs.transcript', '', null, 1])('refuses the guide ID %j', async (value) => {
    await expectField(GUIDE_DOCUMENT_FIELDS, 'guideId', value, false)
  })

  it.each(['gksg-2026', 'a', 'x'.repeat(40)])('allows the set ID %j', async (value) => {
    expect(DOCUMENT_SET_ID_PATTERN.test(value)).toBe(true)
    await expectField(GUIDE_DOCUMENT_FIELDS, 'setId', value, true)
  })

  it.each(['x'.repeat(41), 'GKSU-2027', 'gksu--2027', '-gksu', 'gksu-', 'gksu_2027', '', null, 2027])('refuses the set ID %j', async (value) => {
    await expectField(GUIDE_DOCUMENT_FIELDS, 'setId', value, false)
  })

  it.each(['00000000', 'ffffffff', '1a2b3c4d'])('allows the guide hash %j', async (value) => {
    expect(GUIDE_HASH_PATTERN.test(value)).toBe(true)
    await expectField(GUIDE_DOCUMENT_FIELDS, 'guideHash', value, true)
  })

  it.each(['1A2B3C4D', '1a2b3c4', '1a2b3c4d5', '1a2b3c4g', '', null, 12345678])('refuses the guide hash %j', async (value) => {
    await expectField(GUIDE_DOCUMENT_FIELDS, 'guideHash', value, false)
  })

  it('needs its GKS year', async () => {
    await expectField(GUIDE_DOCUMENT_FIELDS, 'applicationYear', null, false)
  })

  it('may be Needs review', async () => {
    await expectField(GUIDE_DOCUMENT_FIELDS, 'needsReview', true, true)
  })

  it('own document fields at a guide document’s ID are refused, and the other way round', async () => {
    expect(await create(CUSTOM_DOCUMENT_FIELDS, {}, GUIDE_DOCUMENT_ID)).toBe(false)
    expect(await create(GUIDE_DOCUMENT_FIELDS, {}, CUSTOM_DOCUMENT_ID)).toBe(false)
    expect(await create(GUIDE_DOCUMENT_FIELDS, {}, GUIDE_DOCUMENT_ID)).toBe(true)
    expect(await create(CUSTOM_DOCUMENT_FIELDS, {}, CUSTOM_DOCUMENT_ID)).toBe(true)
  })
})

describe.each(BASES)('%s document: texts (lengths in UTF-16 code units, no space at either end)', (_label, base) => {
  it(`name: 1 to ${DOCUMENT_LIMITS.name} characters, never null`, async () => {
    await expectField(base, 'name', 'a', true)
    await expectField(base, 'name', 'a'.repeat(DOCUMENT_LIMITS.name), true)
    await expectField(base, 'name', '😀'.repeat(DOCUMENT_LIMITS.name / 2), true)
    await expectField(base, 'name', 'उच्च माध्यमिक अंकपत्र', true)
    for (const value of ['a'.repeat(DOCUMENT_LIMITS.name + 1), `a${'😀'.repeat(DOCUMENT_LIMITS.name / 2)}`, '', ' a', 'a ', 'a\n', '\u3000a', null, 1])
      await expectField(base, 'name', value, false)
  })

  it.each([
    ['customLabel', DOCUMENT_LIMITS.customLabel],
    ['issuingAuthority', DOCUMENT_LIMITS.issuingAuthority],
    ['privateNote', DOCUMENT_LIMITS.privateNote],
  ] as const)('%s: null or 1 to %i characters', async (field, max) => {
    await expectField(base, field, null, true)
    await expectField(base, field, 'a', true)
    await expectField(base, field, 'a'.repeat(max), true)
    await expectField(base, field, '😀'.repeat(max / 2), true)
    await expectField(base, field, 'Class 12,\nCBSE', true)
    for (const value of ['a'.repeat(max + 1), `a${'😀'.repeat(max / 2)}`, '', ' a', 'a ', '\ta', 'a\u00a0', 1, ['a']]) await expectField(base, field, value, false)
  })
})

describe.each(BASES)('%s document: notApplicableReason', (_label, base) => {
  const notApplicable: DocumentFields = { ...base, status: 'not-applicable' }

  it(`with Not applicable: null or 1 to ${DOCUMENT_LIMITS.notApplicableReason} characters`, async () => {
    await expectField(notApplicable, 'notApplicableReason', null, true)
    await expectField(notApplicable, 'notApplicableReason', 'a', true)
    await expectField(notApplicable, 'notApplicableReason', 'a'.repeat(DOCUMENT_LIMITS.notApplicableReason), true)
    for (const value of ['a'.repeat(DOCUMENT_LIMITS.notApplicableReason + 1), '', ' a', 'a ', 1]) await expectField(notApplicable, 'notApplicableReason', value, false)
  })

  it.each(DOCUMENT_STATUSES.filter((s) => s !== 'not-applicable'))('with status %s: refused (null allowed)', async (status) => {
    await expectField({ ...base, status }, 'notApplicableReason', 'I hold a diploma instead', false)
  })
})

describe.each(BASES)('%s document: issue and expiry dates', (_label, base) => {
  it.each(['issueDate', 'expiryDate'] as const)('%s may be null or a date', async (field) => {
    for (const value of [null, '2027-01-31', '2020-06-01', '2028-02-29']) await expectField(base, field, value, true)
  })

  it.each(['issueDate', 'expiryDate'] as const)('%s must have the DATE_PATTERN form', async (field) => {
    for (const value of ['2027-13-01', '2027-1-1', '31-01-2027', '2027/01/31', '2027-01-31T00:00:00Z', ' 2027-01-31', '', 20270131]) {
      if (typeof value === 'string') expect(DATE_PATTERN.test(value), value).toBe(false)
      await expectField(base, field, value, false)
    }
  })

  it('the expiry date may be the issue date or later, not earlier', async () => {
    const issued = { ...base, issueDate: '2026-11-02' }
    await expectField(issued, 'expiryDate', '2026-11-02', true)
    await expectField(issued, 'expiryDate', '2026-11-03', true)
    await expectField(issued, 'expiryDate', '2036-11-01', true)
    await expectField(issued, 'expiryDate', '2026-11-01', false)
    await expectField(issued, 'expiryDate', '2025-12-31', false)
  })

  it('either date may be given without the other', async () => {
    expect(await create({ ...base, issueDate: '2026-11-02', expiryDate: null })).toBe(true)
    expect(await create({ ...base, issueDate: null, expiryDate: '2027-05-01' })).toBe(true)
  })

  it('a day that does not exist in its month has the right form: the rules accept it, the app refuses it', async () => {
    // The rules check the YYYY-MM-DD form only (see agreement.test.ts).
    expect(await create({ ...base, issueDate: '2027-02-30', expiryDate: '2027-02-31' })).toBe(true)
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
    expect(await create(GUIDE_DOCUMENT_FIELDS, { version })).toBe(false)
    expect(await create(GUIDE_DOCUMENT_FIELDS, { version: 1 })).toBe(true)
  })

  it('create with 1.0 stored as a floating-point number is refused (only a client other than the app could send it)', async () => {
    const path = `users/alice/documents/${GUIDE_DOCUMENT_ID}`
    expect(await createThroughRestAt('alice', path, newDocument(), ['version'])).toBe(false)
    expect(await createThroughRestAt('alice', path, newDocument())).toBe(true)
  })

  describe('on update, from a stored version 3', () => {
    beforeEach(async () => {
      await seedRecord(env, 'alice', 'documents', GUIDE_DOCUMENT_ID, storedDocument(GUIDE_DOCUMENT_FIELDS, { version: 3 }))
    })
    const update = (version: unknown) => rulesAllow(updateDoc(documentRef(GUIDE_DOCUMENT_ID), { status: 'requested', version, updatedAt: serverTimestamp() }))

    it.each([
      ['the same version (a change made from an older copy)', 3],
      ['two more', 5],
      ['one less', 2],
      ['1', 1],
      ['"4" (text)', '4'],
      ['4.5', 4.5],
      ['null', null],
    ])('%s is refused', async (_label, version) => {
      expect(await update(version)).toBe(false)
      expect(await update(4)).toBe(true)
    })

    it('an update without the version is refused', async () => {
      expect(await rulesAllow(updateDoc(documentRef(GUIDE_DOCUMENT_ID), { status: 'requested', updatedAt: serverTimestamp() }))).toBe(false)
      expect(await update(4)).toBe(true)
    })

    it('two devices change the same version: the first is allowed, the second refused', async () => {
      expect(await update(4)).toBe(true)
      expect(await update(4)).toBe(false)
      expect(await update(5)).toBe(true)
      expect((await readWithoutRules(env, `users/alice/documents/${GUIDE_DOCUMENT_ID}`))?.version).toBe(5)
    })
  })
})

describe('archivedAt', () => {
  it('a new document is not archived', async () => {
    expect(await create(CUSTOM_DOCUMENT_FIELDS, { archivedAt: serverTimestamp() })).toBe(false)
    expect(await create(CUSTOM_DOCUMENT_FIELDS, { archivedAt: STORED_ARCHIVED_AT })).toBe(false)
    expect(await create(CUSTOM_DOCUMENT_FIELDS, { archivedAt: null })).toBe(true)
  })

  describe.each(BASES)('on update of a %s document', (_label, base) => {
    const id = documentIdOf(base)
    const seedArchived = (archivedAt: unknown) => seedRecord(env, 'alice', 'documents', id, storedDocument(base, { archivedAt }))
    const update = (change: Record<string, unknown>) => rulesAllow(updateDoc(documentRef(id), { ...change, version: 2, updatedAt: serverTimestamp() }))

    it('archive: the server’s time is allowed; a device time is refused', async () => {
      await seedArchived(null)
      expect(await update({ archivedAt: Timestamp.fromMillis(Date.now() - 1_000) })).toBe(false)
      expect(await update({ archivedAt: STORED_ARCHIVED_AT })).toBe(false)
      expect(await update({ archivedAt: '2027-01-01' })).toBe(false)
      expect(await update({ archivedAt: true })).toBe(false)
      expect(await update({ archivedAt: serverTimestamp() })).toBe(true)
      const stored = await readWithoutRules(env, `users/alice/documents/${id}`)
      expect(stored?.archivedAt).toEqual(stored?.updatedAt)
    })

    it('stay archived: the stored time is kept (sent again or left out)', async () => {
      await seedArchived(STORED_ARCHIVED_AT)
      expect(await update({ privateNote: 'Kept for later' })).toBe(true)
      await seedArchived(STORED_ARCHIVED_AT)
      expect(await update({ archivedAt: STORED_ARCHIVED_AT })).toBe(true)
    })

    it('changing an archived document’s time is refused', async () => {
      await seedArchived(STORED_ARCHIVED_AT)
      expect(await update({ archivedAt: serverTimestamp() })).toBe(false)
      expect(await update({ archivedAt: STORED_CREATED_AT })).toBe(false)
      expect(await update({ archivedAt: Timestamp.fromMillis(Date.now() - 1_000) })).toBe(false)
      expect(await update({ archivedAt: STORED_ARCHIVED_AT })).toBe(true)
    })

    it('restore: archivedAt back to null is allowed', async () => {
      await seedArchived(STORED_ARCHIVED_AT)
      expect(await update({ archivedAt: null })).toBe(true)
    })

    it('a stored archivedAt that is not a time cannot be kept', async () => {
      await seedArchived('yesterday')
      expect(await update({ status: 'requested' })).toBe(false)
      expect(await update({ status: 'requested', archivedAt: null })).toBe(true)
    })
  })
})

/**
 * origin, setId and guideId never change. The rules name them in unchanged(), but the document's ID, tied to all
 * three, already refuses any change, so these refusals would happen without that check too. createdAt, which no ID
 * keeps, is tested in collections.test.ts.
 */
describe('fields that never change on update', () => {
  const update = (id: string, change: Record<string, unknown>) =>
    rulesAllow(updateDoc(documentRef(id), { ...change, version: 2, updatedAt: serverTimestamp() }))

  beforeEach(async () => {
    await seedRecord(env, 'alice', 'documents', GUIDE_DOCUMENT_ID, storedDocument(GUIDE_DOCUMENT_FIELDS))
    await seedRecord(env, 'alice', 'documents', CUSTOM_DOCUMENT_ID, storedDocument(CUSTOM_DOCUMENT_FIELDS))
  })

  it.each([
    ['origin', 'custom'],
    ['setId', 'gksu-2028'],
    ['guideId', 'hs-graduation'],
    ['setId', null],
  ])('a guide document’s %s = %j is refused', async (field, value) => {
    expect(await update(GUIDE_DOCUMENT_ID, { [field]: value })).toBe(false)
    expect(await update(GUIDE_DOCUMENT_ID, { [field]: (GUIDE_DOCUMENT_FIELDS as unknown as Record<string, unknown>)[field] })).toBe(true)
  })

  it('an own document cannot become a guide document', async () => {
    expect(
      await update(CUSTOM_DOCUMENT_ID, { origin: 'guide', setId: DOCUMENT_SET_ID, guideId: GUIDE_ID, guideHash: '1a2b3c4d', requirement: 'required', applicationYear: 2027 }),
    ).toBe(false)
    expect(await update(CUSTOM_DOCUMENT_ID, { status: 'received' })).toBe(true)
  })

  it('a guide document’s name, requirement, guideHash and needsReview may change (the app brings it up to date)', async () => {
    expect(await update(GUIDE_DOCUMENT_ID, { name: 'High school transcript (updated)', requirement: 'conditional', guideHash: 'ffffffff', needsReview: true })).toBe(true)
  })

  it('the person’s status, steps, dates, label, authority and note may change', async () => {
    expect(
      await update(GUIDE_DOCUMENT_ID, {
        status: 'authentication-pending',
        translationStatus: 'done',
        authenticationStatus: 'in-progress',
        copyStatus: 'to-do',
        issueDate: '2026-11-02',
        expiryDate: '2027-11-01',
        customLabel: 'Class 12, CBSE',
        issuingAuthority: 'Central Board of Secondary Education',
        privateNote: 'Apostille at the MEA office',
      }),
    ).toBe(true)
  })

  it('an invalid value is refused on update as on create', async () => {
    expect(await update(GUIDE_DOCUMENT_ID, { expiryDate: '2026-01-01', issueDate: '2026-02-01' })).toBe(false)
    expect(await update(GUIDE_DOCUMENT_ID, { notApplicableReason: 'Not needed' })).toBe(false)
    expect(await update(GUIDE_DOCUMENT_ID, { requirement: 'personal' })).toBe(false)
    expect(await update(CUSTOM_DOCUMENT_ID, { needsReview: true })).toBe(false)
    expect(await update(GUIDE_DOCUMENT_ID, { status: 'not-applicable', notApplicableReason: 'Not needed' })).toBe(true)
  })
})

describe('firestore.rules spells out the same lists and patterns as documents.ts', () => {
  const rules = rulesText()

  it('documentKeys() is DOCUMENT_KEYS, in order', () => {
    expect(rulesFunctionList(rules, 'documentKeys')).toEqual([...DOCUMENT_KEYS])
  })

  it('DOCUMENT_STATUSES, DOCUMENT_REQUIREMENTS and STEP_STATUSES', () => {
    expect(rulesListsFor(rules, 'oneOf', 'd.status')).toEqual([[...DOCUMENT_STATUSES]])
    expect(rulesListsFor(rules, 'oneOf', 'd.requirement')).toEqual([[...DOCUMENT_REQUIREMENTS]])
    expect(rulesListsFor(rules, 'optionalOneOf', 'step')).toEqual([[...STEP_STATUSES]])
    for (const field of ['translationStatus', 'authenticationStatus', 'copyStatus']) expect(rules).toContain(`optionalStep(d.${field})`)
  })

  it('DOCUMENT_SET_ID_PATTERN, CUSTOM_DOCUMENT_ID_PATTERN and GUIDE_HASH_PATTERN are the template and own-task patterns the rules use', () => {
    expect(DOCUMENT_SET_ID_PATTERN).toBe(TEMPLATE_ID_PATTERN)
    expect(GUIDE_HASH_PATTERN).toBe(TEMPLATE_HASH_PATTERN)
    expect(CUSTOM_DOCUMENT_ID_PATTERN.source).toBe(CUSTOM_TASK_ID_PATTERN.source)
    expect(rulesFunctionPattern(rules, 'templateIdPattern')).toBe(asRulesPattern(DOCUMENT_SET_ID_PATTERN))
    expect(rulesFunctionPattern(rules, 'customTaskIdPattern')).toBe(asRulesPattern(CUSTOM_DOCUMENT_ID_PATTERN))
    expect(rulesFunctionPattern(rules, 'templateHashPattern')).toBe(asRulesPattern(GUIDE_HASH_PATTERN))
    expect(rules).toContain("documentId.matches(customTaskIdPattern())")
    expect(rules).toContain('d.setId.size() <= 40 && d.setId.matches(templateIdPattern())')
    expect(rules).toContain('d.guideHash.matches(templateHashPattern())')
  })

  it('DOCUMENT_LIMITS and DOCUMENT_SCHEMA_VERSION', () => {
    for (const [field, max] of Object.entries(DOCUMENT_LIMITS)) expect(rules).toContain(`optionalText(d.${field}, ${max})`)
    expect(rules).toContain(`d.schemaVersion is int && d.schemaVersion == ${DOCUMENT_SCHEMA_VERSION}`)
  })

  it('the guide document ID is joined as guideDocumentId() joins it', () => {
    expect(guideDocumentId('a', 'b')).toBe('a--b')
    expect(rules).toContain("documentId == d.setId + '--' + d.guideId")
  })
})
