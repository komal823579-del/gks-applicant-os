/**
 * Tasks (docs/phase-2/stage-3-plan.md §5 and §6): each field's allowed values, how the ID fits the origin, the
 * version that goes up by one on each change (D29), completedAt and archivedAt, the fields that never change, and
 * a whole roadmap created in one transaction. Lists and limits are read from src/workspace/domain/tasks.ts and
 * saved.ts. Every refused case differs from an allowed task in one field only, and that task is shown to be
 * allowed first. Who can reach tasks, their keys and their createdAt and updatedAt: collections.test.ts.
 */
import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import {
  collection,
  getDocs,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { DATE_PATTERN } from '../../src/workspace/domain/profile'
import { PRIORITIES, PUBLIC_ID_PATTERN } from '../../src/workspace/domain/saved'
import {
  CUSTOM_TASK_ID_PATTERN,
  newCustomTaskId,
  TASK_KEYS,
  TASK_LIMITS,
  TASK_ORIGINS,
  TASK_REQUIREMENTS,
  TASK_SCHEMA_VERSION,
  TASK_STAGES,
  TASK_STATUSES,
  TEMPLATE_HASH_PATTERN,
  TEMPLATE_ID_PATTERN,
  templateTaskId,
  type TaskFields,
  type TaskStatus,
} from '../../src/workspace/domain/tasks'
import { firestoreOf, readWithoutRules, rulesAllow, rulesText, startTestEnvironment, STORED_CREATED_AT } from './helpers'
import {
  asRulesPattern,
  createThroughRestAt,
  CUSTOM_TASK_FIELDS,
  CUSTOM_TASK_ID,
  ITEM_ID,
  newRoadmap,
  newTask,
  recordRef,
  rulesFunctionList,
  rulesFunctionPattern,
  rulesListsFor,
  seedRecord,
  STORED_ARCHIVED_AT,
  STORED_COMPLETED_AT,
  storedTask,
  TEMPLATE_ID,
  TEMPLATE_TASK_FIELDS,
  TEMPLATE_TASK_ID,
  templateTaskFor,
  taskIdOf,
} from './records'

let env: RulesTestEnvironment
let alice: Firestore
let bob: Firestore

beforeAll(async () => {
  env = await startTestEnvironment()
  alice = firestoreOf(env.authenticatedContext('alice', { email_verified: true }))
  bob = firestoreOf(env.authenticatedContext('bob', { email_verified: true }))
})

beforeEach(async () => {
  await env.clearFirestore()
})

afterAll(async () => {
  await env?.cleanup()
})

const taskRef = (id: string, db: Firestore = alice, uid = 'alice') => recordRef(db, uid, 'tasks', id)

/** Tries to create Alice's task as the app would (newTask), at its own ID unless `id` is given. Leaves the database empty. */
async function create(fields: TaskFields, overrides: Record<string, unknown> = {}, id: string = taskIdOf(fields)): Promise<boolean> {
  const allowed = await rulesAllow(setDoc(taskRef(id), newTask(fields, overrides)))
  if (allowed) await env.clearFirestore()
  return allowed
}

/** Creates `base` with `field` set and expects the rules to allow or refuse it (after `base` itself is allowed). */
async function expectField(base: TaskFields, field: keyof TaskFields, value: unknown, allowed: boolean) {
  const label = `${base.origin} task, ${field} = ${JSON.stringify(value)}`
  if (!allowed) expect(await create(base), `${label}: the same task with ${field} = ${JSON.stringify(base[field])}`).toBe(true)
  expect(await create({ ...base, [field]: value } as TaskFields), label).toBe(allowed)
}

const BASES = [
  ['template', TEMPLATE_TASK_FIELDS],
  ['own', CUSTOM_TASK_FIELDS],
] as const

/** Requirements a template task may carry: every one but Personal. */
const TEMPLATE_REQUIREMENTS = TASK_REQUIREMENTS.filter((r) => r !== 'personal')

describe('the tasks the app makes are allowed', () => {
  it.each(BASES)('a new %s task', async (_label, fields) => {
    expect(await create(fields)).toBe(true)
  })

  it('own task IDs made by newCustomTaskId()', async () => {
    for (let i = 0; i < 5; i++) {
      const id = newCustomTaskId()
      expect(id).toMatch(CUSTOM_TASK_ID_PATTERN)
      expect(await create(CUSTOM_TASK_FIELDS, {}, id), id).toBe(true)
    }
    expect(CUSTOM_TASK_ID).toMatch(CUSTOM_TASK_ID_PATTERN)
    expect(newCustomTaskId(() => 0)).toBe('custom-aaaaaaaaaaaa')
    expect(await create(CUSTOM_TASK_FIELDS, {}, newCustomTaskId(() => 0.9999))).toBe(true)
  })
})

describe.each(BASES)('%s task: values from the lists', (_label, base) => {
  it.each(TASK_STAGES)('stage %s is allowed', async (value) => {
    await expectField(base, 'stage', value, true)
  })

  it.each(['', 'Understand', 'exploring', 'preparing', 'done', null, 1])('stage %j is refused', async (value) => {
    await expectField(base, 'stage', value, false)
  })

  it.each(TASK_STATUSES)('status %s is allowed', async (value) => {
    await expectField(base, 'status', value, true)
  })

  it.each(['', 'done', 'Completed', 'not started', 'interested', 'archived', null, true])('status %j is refused', async (value) => {
    await expectField(base, 'status', value, false)
  })

  it.each([...PRIORITIES, null])('priority %s is allowed', async (value) => {
    await expectField(base, 'priority', value, true)
  })

  it.each(['', 'urgent', 'High', 1])('priority %j is refused', async (value) => {
    await expectField(base, 'priority', value, false)
  })

  it.each(['', 'Template', 'own', 'personal', null, 1])('origin %j is refused', async (value) => {
    await expectField(base, 'origin', value, false)
  })

  it.each(['true', 1, 0, null])('needsReview %j (not true or false) is refused', async (value) => {
    await expectField(base, 'needsReview', value, false)
  })
})

describe('requirement', () => {
  it.each(TEMPLATE_REQUIREMENTS)('a template task may be %s', async (value) => {
    await expectField(TEMPLATE_TASK_FIELDS, 'requirement', value, true)
  })

  it('a template task may not be Personal', async () => {
    await expectField(TEMPLATE_TASK_FIELDS, 'requirement', 'personal', false)
  })

  it.each(TEMPLATE_REQUIREMENTS)('an own task may not be %s (only Personal)', async (value) => {
    await expectField(CUSTOM_TASK_FIELDS, 'requirement', value, false)
  })

  it.each(['', 'Required', 'mandatory', null, 1])('%j is refused', async (value) => {
    await expectField(TEMPLATE_TASK_FIELDS, 'requirement', value, false)
  })

  it('TASK_ORIGINS are the two origins the rules know', () => {
    expect([...TASK_ORIGINS]).toEqual(['template', 'custom'])
  })
})

describe('an own task (origin custom)', () => {
  it.each([
    ['upper-case letters', 'custom-A1B2C3D4E5F6'],
    ['11 characters', 'custom-a1b2c3d4e5f'],
    ['13 characters', 'custom-a1b2c3d4e5f6a'],
    ['a hyphen inside', 'custom-a1b2c3-4e5f6'],
    ['an underscore', 'custom_a1b2c3d4e5f6'],
    ['no prefix', 'a1b2c3d4e5f6'],
    ['another prefix', 'own-a1b2c3d4e5f6'],
    ['a template task’s ID', TEMPLATE_TASK_ID],
  ])('refuses an ID with %s', async (_label, id) => {
    expect(CUSTOM_TASK_ID_PATTERN.test(id)).toBe(false)
    expect(await create(CUSTOM_TASK_FIELDS)).toBe(true)
    expect(await create(CUSTOM_TASK_FIELDS, {}, id)).toBe(false)
  })

  it.each([
    ['roadmapId', TEMPLATE_ID],
    ['templateItemId', ITEM_ID],
    ['templateHash', '0a1b2c3d'],
  ] as const)('refuses %s that is not null', async (field, value) => {
    await expectField(CUSTOM_TASK_FIELDS, field, value, false)
  })

  it('is never Needs review', async () => {
    await expectField(CUSTOM_TASK_FIELDS, 'needsReview', true, false)
  })

  it(`may have a description of 1 to ${TASK_LIMITS.description} characters`, async () => {
    await expectField(CUSTOM_TASK_FIELDS, 'description', 'a', true)
    await expectField(CUSTOM_TASK_FIELDS, 'description', 'a'.repeat(TASK_LIMITS.description), true)
    await expectField(CUSTOM_TASK_FIELDS, 'description', 'Line one\nline two', true)
    for (const value of ['a'.repeat(TASK_LIMITS.description + 1), '', ' a', 'a ', '\na', 1, ['a']]) await expectField(CUSTOM_TASK_FIELDS, 'description', value, false)
  })
})

describe('a task made from a template item (origin template)', () => {
  it('its ID must be templateTaskId(roadmapId, templateItemId)', async () => {
    expect(TEMPLATE_TASK_ID).toBe(`${TEMPLATE_ID}--${ITEM_ID}`)
    expect(await create(TEMPLATE_TASK_FIELDS)).toBe(true)
    for (const id of [templateTaskId(TEMPLATE_ID, 'identity-passport'), templateTaskId('gksu-2028', ITEM_ID), `${TEMPLATE_ID}-${ITEM_ID}`, `${TEMPLATE_ID}---${ITEM_ID}`, ITEM_ID, TEMPLATE_ID, CUSTOM_TASK_ID]) {
      expect(await create(TEMPLATE_TASK_FIELDS, {}, id), id).toBe(false)
    }
  })

  it.each([
    ['the longest item ID', 'x'.repeat(64)],
    ['an item ID with hyphens at the ends', '-x-'],
    ['an item ID with a double hyphen', 'a--b'],
    ['a one-character item ID', '1'],
  ])('allows %s', async (_label, itemId) => {
    expect(PUBLIC_ID_PATTERN.test(itemId)).toBe(true)
    expect(await create(templateTaskFor(itemId))).toBe(true)
  })

  it.each(['x'.repeat(65), 'Elig-citizenship', 'elig_citizenship', 'elig.citizenship', '', null, 1])('refuses the item ID %j', async (value) => {
    await expectField(TEMPLATE_TASK_FIELDS, 'templateItemId', value, false)
  })

  it.each(['gksg-2026', 'a', 'x'.repeat(41)])('allows the roadmap ID %j', async (value) => {
    expect(TEMPLATE_ID_PATTERN.test(value)).toBe(true)
    await expectField(TEMPLATE_TASK_FIELDS, 'roadmapId', value, true)
  })

  it.each(['GKSU-2027', 'gksu--2027', '-gksu', 'gksu-', 'gksu_2027', '', null, 2027])('refuses the roadmap ID %j', async (value) => {
    await expectField(TEMPLATE_TASK_FIELDS, 'roadmapId', value, false)
  })

  it.each(['00000000', 'ffffffff', '0a1b2c3d'])('allows the template hash %j', async (value) => {
    expect(TEMPLATE_HASH_PATTERN.test(value)).toBe(true)
    await expectField(TEMPLATE_TASK_FIELDS, 'templateHash', value, true)
  })

  it.each(['0A1B2C3D', '0a1b2c3', '0a1b2c3d4', '0a1b2c3g', ' 0a1b2c3', '', null, 12345678])('refuses the template hash %j', async (value) => {
    await expectField(TEMPLATE_TASK_FIELDS, 'templateHash', value, false)
  })

  it('has no description of its own', async () => {
    await expectField(TEMPLATE_TASK_FIELDS, 'description', 'My own description', false)
  })

  it('may be Needs review', async () => {
    await expectField(TEMPLATE_TASK_FIELDS, 'needsReview', true, true)
  })

  it('own task fields at a template task’s ID are refused, and the other way round', async () => {
    expect(await create(CUSTOM_TASK_FIELDS, {}, TEMPLATE_TASK_ID)).toBe(false)
    expect(await create(TEMPLATE_TASK_FIELDS, {}, CUSTOM_TASK_ID)).toBe(false)
    expect(await create(TEMPLATE_TASK_FIELDS, {}, TEMPLATE_TASK_ID)).toBe(true)
    expect(await create(CUSTOM_TASK_FIELDS, {}, CUSTOM_TASK_ID)).toBe(true)
  })
})

describe.each(BASES)('%s task: texts', (_label, base) => {
  it(`title: 1 to ${TASK_LIMITS.title} characters, never null`, async () => {
    await expectField(base, 'title', 'a', true)
    await expectField(base, 'title', 'a'.repeat(TASK_LIMITS.title), true)
    await expectField(base, 'title', '😀'.repeat(TASK_LIMITS.title / 2), true)
    for (const value of ['a'.repeat(TASK_LIMITS.title + 1), `a${'😀'.repeat(TASK_LIMITS.title / 2)}`, '', ' a', 'a ', 'a\n', '\u3000a', null, 1])
      await expectField(base, 'title', value, false)
  })

  it(`privateNote: null or 1 to ${TASK_LIMITS.privateNote} characters`, async () => {
    await expectField(base, 'privateNote', null, true)
    await expectField(base, 'privateNote', 'a', true)
    await expectField(base, 'privateNote', 'a'.repeat(TASK_LIMITS.privateNote), true)
    await expectField(base, 'privateNote', 'Ask the office\r\nabout the seal', true)
    for (const value of ['a'.repeat(TASK_LIMITS.privateNote + 1), '', ' a', 'a ', '\ta', 1, ['a']]) await expectField(base, 'privateNote', value, false)
  })
})

describe.each(BASES)('%s task: dates', (_label, base) => {
  it.each(['startDate', 'dueDate'] as const)('%s may be null or a date', async (field) => {
    for (const value of [null, '2027-01-31', '2026-12-01', '2028-02-29']) await expectField(base, field, value, true)
  })

  it.each(['startDate', 'dueDate'] as const)('%s must have the DATE_PATTERN form', async (field) => {
    for (const value of ['2027-13-01', '2027-1-1', '31-01-2027', '2027/01/31', '2027-01-31T00:00:00Z', ' 2027-01-31', '', 20270131]) {
      if (typeof value === 'string') expect(DATE_PATTERN.test(value), value).toBe(false)
      await expectField(base, field, value, false)
    }
  })

  it('the due date may be the start date or later, not earlier', async () => {
    const withStart = { ...base, startDate: '2027-01-15' }
    await expectField(withStart, 'dueDate', '2027-01-15', true)
    await expectField(withStart, 'dueDate', '2027-01-16', true)
    await expectField(withStart, 'dueDate', '2028-01-01', true)
    await expectField(withStart, 'dueDate', '2027-01-14', false)
    await expectField(withStart, 'dueDate', '2026-12-31', false)
  })

  it('either date may be given without the other', async () => {
    expect(await create({ ...base, startDate: '2027-01-15', dueDate: null })).toBe(true)
    expect(await create({ ...base, startDate: null, dueDate: '2027-01-15' })).toBe(true)
  })

  it('a day that does not exist in its month has the right form: the rules accept it, the app refuses it', async () => {
    // The rules check the YYYY-MM-DD form only (see agreement.test.ts).
    expect(await create({ ...base, startDate: '2027-02-30', dueDate: '2027-02-31' })).toBe(true)
  })
})

describe.each(BASES)('%s task: notApplicableReason', (_label, base) => {
  const notApplicable: TaskFields = { ...base, status: 'not-applicable' }

  it(`with Not applicable: null or 1 to ${TASK_LIMITS.notApplicableReason} characters`, async () => {
    await expectField(notApplicable, 'notApplicableReason', null, true)
    await expectField(notApplicable, 'notApplicableReason', 'a', true)
    await expectField(notApplicable, 'notApplicableReason', 'a'.repeat(TASK_LIMITS.notApplicableReason), true)
    for (const value of ['a'.repeat(TASK_LIMITS.notApplicableReason + 1), '', ' a', 'a ', 1]) await expectField(notApplicable, 'notApplicableReason', value, false)
  })

  it.each(TASK_STATUSES.filter((s) => s !== 'not-applicable'))('with status %s: refused (null allowed)', async (status) => {
    await expectField({ ...base, status }, 'notApplicableReason', 'I already hold this certificate', false)
  })
})

describe('version (D29: goes up by exactly one on each change)', () => {
  it.each([
    ['0', 0],
    ['2', 2],
    ['"1" (text)', '1'],
    ['1.5', 1.5],
    ['null', null],
  ])('create with version %s is refused (1 is allowed)', async (_label, version) => {
    expect(await create(TEMPLATE_TASK_FIELDS, { version })).toBe(false)
    expect(await create(TEMPLATE_TASK_FIELDS, { version: 1 })).toBe(true)
  })

  it('create with 1.0 stored as a floating-point number is refused (only a client other than the app could send it)', async () => {
    const path = `users/alice/tasks/${TEMPLATE_TASK_ID}`
    expect(await createThroughRestAt('alice', path, newTask(), ['version'])).toBe(false)
    expect(await createThroughRestAt('alice', path, newTask())).toBe(true)
  })

  describe('on update, from a stored version 3', () => {
    beforeEach(async () => {
      await seedRecord(env, 'alice', 'tasks', TEMPLATE_TASK_ID, storedTask(TEMPLATE_TASK_FIELDS, { version: 3 }))
    })
    const update = (version: unknown) => rulesAllow(updateDoc(taskRef(TEMPLATE_TASK_ID), { status: 'in-progress', version, updatedAt: serverTimestamp() }))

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
      expect(await rulesAllow(updateDoc(taskRef(TEMPLATE_TASK_ID), { status: 'in-progress', updatedAt: serverTimestamp() }))).toBe(false)
      expect(await update(4)).toBe(true)
    })

    it('two devices change the same version: the first is allowed, the second refused', async () => {
      expect(await update(4)).toBe(true)
      expect(await update(4)).toBe(false)
      expect(await update(5)).toBe(true)
      expect((await readWithoutRules(env, `users/alice/tasks/${TEMPLATE_TASK_ID}`))?.version).toBe(5)
    })
  })
})

describe('completedAt', () => {
  const completed: TaskFields = { ...TEMPLATE_TASK_FIELDS, status: 'completed' }

  describe('on create', () => {
    it('created as Completed: the server’s time is allowed; null or a device time is refused', async () => {
      expect(await create(completed)).toBe(true)
      expect(await create(completed, { completedAt: null })).toBe(false)
      expect(await create(completed, { completedAt: Timestamp.fromMillis(Date.now() - 1_000) })).toBe(false)
      expect(await create(completed, { completedAt: STORED_COMPLETED_AT })).toBe(false)
      expect(await create(completed, { completedAt: '2027-01-01' })).toBe(false)
    })

    it.each(TASK_STATUSES.filter((s) => s !== 'completed'))('created as %s: must be null', async (status) => {
      expect(await create({ ...TEMPLATE_TASK_FIELDS, status })).toBe(true)
      expect(await create({ ...TEMPLATE_TASK_FIELDS, status }, { completedAt: serverTimestamp() })).toBe(false)
      expect(await create({ ...TEMPLATE_TASK_FIELDS, status }, { completedAt: STORED_COMPLETED_AT })).toBe(false)
    })
  })

  describe('on update', () => {
    const ref = () => taskRef(TEMPLATE_TASK_ID)
    /** Stores the task with `status` (completedAt STORED_COMPLETED_AT if Completed) at version 1. */
    const seedWith = (status: TaskStatus) => seedRecord(env, 'alice', 'tasks', TEMPLATE_TASK_ID, storedTask({ ...TEMPLATE_TASK_FIELDS, status }))
    const update = (change: Record<string, unknown>) => rulesAllow(updateDoc(ref(), { ...change, version: 2, updatedAt: serverTimestamp() }))

    it.each(TASK_STATUSES.filter((s) => s !== 'completed'))('from %s to Completed: completedAt must become the server’s time', async (from) => {
      await seedWith(from)
      expect(await update({ status: 'completed' })).toBe(false)
      expect(await update({ status: 'completed', completedAt: null })).toBe(false)
      expect(await update({ status: 'completed', completedAt: Timestamp.fromMillis(Date.now() - 1_000) })).toBe(false)
      expect(await update({ status: 'completed', completedAt: STORED_COMPLETED_AT })).toBe(false)
      expect(await update({ status: 'completed', completedAt: serverTimestamp() })).toBe(true)
      const stored = await readWithoutRules(env, `users/alice/tasks/${TEMPLATE_TASK_ID}`)
      expect(stored?.completedAt).toBeInstanceOf(Timestamp)
      expect(stored?.completedAt).toEqual(stored?.updatedAt)
    })

    it('staying Completed: completedAt keeps its time (sent again or left out)', async () => {
      await seedWith('completed')
      expect(await update({ privateNote: 'Done at the notary' })).toBe(true)
      await seedWith('completed')
      expect(await update({ status: 'completed', completedAt: STORED_COMPLETED_AT, priority: 'low' })).toBe(true)
      expect((await readWithoutRules(env, `users/alice/tasks/${TEMPLATE_TASK_ID}`))?.completedAt).toEqual(STORED_COMPLETED_AT)
    })

    it('staying Completed: changing completedAt is refused', async () => {
      await seedWith('completed')
      expect(await update({ completedAt: serverTimestamp() })).toBe(false)
      expect(await update({ completedAt: Timestamp.fromMillis(Date.now() - 1_000) })).toBe(false)
      expect(await update({ completedAt: STORED_CREATED_AT })).toBe(false)
      expect(await update({ completedAt: null })).toBe(false)
      expect(await update({ completedAt: STORED_COMPLETED_AT })).toBe(true)
    })

    it.each(TASK_STATUSES.filter((s) => s !== 'completed'))('reopening (Completed to %s) must clear completedAt', async (to) => {
      await seedWith('completed')
      expect(await update({ status: to })).toBe(false)
      expect(await update({ status: to, completedAt: serverTimestamp() })).toBe(false)
      expect(await update({ status: to, completedAt: null })).toBe(true)
    })

    it('a task that is not Completed keeps completedAt null', async () => {
      await seedWith('in-progress')
      expect(await update({ status: 'waiting', completedAt: serverTimestamp() })).toBe(false)
      expect(await update({ status: 'waiting', completedAt: STORED_COMPLETED_AT })).toBe(false)
      expect(await update({ status: 'waiting' })).toBe(true)
    })

    it('a stored Completed task whose completedAt is not a time cannot keep it', async () => {
      await seedRecord(env, 'alice', 'tasks', TEMPLATE_TASK_ID, storedTask(completed, { completedAt: 'yesterday' }))
      expect(await update({ priority: 'low' })).toBe(false)
      await seedWith('completed')
      expect(await update({ priority: 'low' })).toBe(true)
    })
  })
})

describe('archivedAt', () => {
  it('a new task is not archived', async () => {
    expect(await create(CUSTOM_TASK_FIELDS, { archivedAt: serverTimestamp() })).toBe(false)
    expect(await create(CUSTOM_TASK_FIELDS, { archivedAt: STORED_ARCHIVED_AT })).toBe(false)
    expect(await create(CUSTOM_TASK_FIELDS, { archivedAt: null })).toBe(true)
  })

  describe.each(BASES)('on update of a %s task', (_label, base) => {
    const id = taskIdOf(base)
    const ref = () => taskRef(id)
    const seedArchived = (archivedAt: unknown) => seedRecord(env, 'alice', 'tasks', id, storedTask(base, { archivedAt }))
    const update = (change: Record<string, unknown>) => rulesAllow(updateDoc(ref(), { ...change, version: 2, updatedAt: serverTimestamp() }))

    it('archive: the server’s time is allowed; a device time is refused', async () => {
      await seedArchived(null)
      expect(await update({ archivedAt: Timestamp.fromMillis(Date.now() - 1_000) })).toBe(false)
      expect(await update({ archivedAt: STORED_ARCHIVED_AT })).toBe(false)
      expect(await update({ archivedAt: '2027-01-01' })).toBe(false)
      expect(await update({ archivedAt: true })).toBe(false)
      expect(await update({ archivedAt: serverTimestamp() })).toBe(true)
      const stored = await readWithoutRules(env, `users/alice/tasks/${id}`)
      expect(stored?.archivedAt).toEqual(stored?.updatedAt)
    })

    it('stay archived: the stored time is kept (sent again or left out)', async () => {
      await seedArchived(STORED_ARCHIVED_AT)
      expect(await update({ privateNote: 'Kept for later' })).toBe(true)
      await seedArchived(STORED_ARCHIVED_AT)
      expect(await update({ archivedAt: STORED_ARCHIVED_AT })).toBe(true)
    })

    it('changing an archived task’s time is refused', async () => {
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

    it('a task that is not archived stays not archived unless archived now', async () => {
      await seedArchived(null)
      expect(await update({ archivedAt: null, status: 'waiting' })).toBe(true)
    })

    it('a stored archivedAt that is not a time cannot be kept', async () => {
      await seedArchived('yesterday')
      expect(await update({ priority: 'low' })).toBe(false)
      expect(await update({ priority: 'low', archivedAt: null })).toBe(true)
    })
  })
})

/**
 * origin, roadmapId and templateItemId never change. The rules name them in unchanged(), but the task's ID, tied to
 * all three, already refuses any change, so these refusals would happen without that check too (checked by hand
 * by removing it from the rules). createdAt, which no ID keeps, is tested in collections.test.ts.
 */
describe('fields that never change on update', () => {
  const update = (id: string, change: Record<string, unknown>) =>
    rulesAllow(updateDoc(taskRef(id), { ...change, version: 2, updatedAt: serverTimestamp() }))

  beforeEach(async () => {
    await seedRecord(env, 'alice', 'tasks', TEMPLATE_TASK_ID, storedTask(TEMPLATE_TASK_FIELDS))
    await seedRecord(env, 'alice', 'tasks', CUSTOM_TASK_ID, storedTask(CUSTOM_TASK_FIELDS))
  })

  it.each([
    ['origin', 'custom'],
    ['roadmapId', 'gksu-2028'],
    ['templateItemId', 'identity-passport'],
    ['roadmapId', null],
  ])('a template task’s %s = %j is refused', async (field, value) => {
    expect(await update(TEMPLATE_TASK_ID, { [field]: value })).toBe(false)
    expect(await update(TEMPLATE_TASK_ID, { [field]: (TEMPLATE_TASK_FIELDS as unknown as Record<string, unknown>)[field] })).toBe(true)
  })

  it('an own task cannot become a template task', async () => {
    expect(await update(CUSTOM_TASK_ID, { origin: 'template', roadmapId: TEMPLATE_ID, templateItemId: ITEM_ID, templateHash: '0a1b2c3d', requirement: 'required' })).toBe(false)
    expect(await update(CUSTOM_TASK_ID, { status: 'in-progress' })).toBe(true)
  })

  it('a template task’s title, stage, requirement, templateHash and needsReview may change (the app brings it up to date)', async () => {
    expect(
      await update(TEMPLATE_TASK_ID, { title: 'Citizenship (updated)', stage: 'documents', requirement: 'conditional', templateHash: 'ffffffff', needsReview: true }),
    ).toBe(true)
  })

  it('an own task’s title, description and stage may change', async () => {
    expect(await update(CUSTOM_TASK_ID, { title: 'Ask two teachers', description: 'Physics and maths', stage: 'writing' })).toBe(true)
  })
})

describe('a whole roadmap in one write (how the app creates it, PRD §19.3)', () => {
  const TASK_COUNT = 96
  const itemIds = Array.from({ length: TASK_COUNT }, (_, i) => `item-${String(i + 1).padStart(2, '0')}`)
  /** The longest texts and every field a new template task can have filled. */
  const fieldsFor = (itemId: string, i: number): TaskFields =>
    templateTaskFor(itemId, {
      title: `${i} ${'t'.repeat(TASK_LIMITS.title - String(i).length - 1)}`,
      stage: TASK_STAGES[i % TASK_STAGES.length],
      requirement: TEMPLATE_REQUIREMENTS[i % TEMPLATE_REQUIREMENTS.length],
      needsReview: i % 2 === 0,
      priority: PRIORITIES[i % PRIORITIES.length],
      privateNote: 'p'.repeat(TASK_LIMITS.privateNote),
      startDate: '2027-01-01',
      dueDate: '2027-02-01',
    })

  /** Creates the roadmap and all its tasks in one transaction, or finds the roadmap already there. */
  const createRoadmap = (db: Firestore, uid: string) =>
    runTransaction(db, async (transaction) => {
      const roadmap = recordRef(db, uid, 'roadmaps', TEMPLATE_ID)
      if ((await transaction.get(roadmap)).exists()) return false
      transaction.set(roadmap, newRoadmap())
      itemIds.forEach((itemId, i) => transaction.set(taskRef(templateTaskId(TEMPLATE_ID, itemId), db, uid), newTask(fieldsFor(itemId, i))))
      return true
    })

  /** The same writes in a batch (no read first). `broken` makes one task invalid. */
  const batchCreate = (db: Firestore, uid: string, broken = -1) => {
    const batch = writeBatch(db)
    batch.set(recordRef(db, uid, 'roadmaps', TEMPLATE_ID), newRoadmap())
    itemIds.forEach((itemId, i) =>
      batch.set(taskRef(templateTaskId(TEMPLATE_ID, itemId), db, uid), newTask(fieldsFor(itemId, i), i === broken ? { version: 2 } : {})),
    )
    return batch.commit()
  }

  const storedTaskCount = async () => {
    let count = 0
    await env.withSecurityRulesDisabled(async (context) => {
      count = (await getDocs(collection(firestoreOf(context), 'users', 'alice', 'tasks'))).size
    })
    return count
  }

  it(`the owner creates a roadmap with ${TASK_COUNT} tasks in one transaction; a second try finds it and writes nothing`, async () => {
    expect(await assertSucceeds(createRoadmap(alice, 'alice'))).toBe(true)
    expect(await storedTaskCount()).toBe(TASK_COUNT)
    expect(await readWithoutRules(env, `users/alice/roadmaps/${TEMPLATE_ID}`)).toBeDefined()
    expect(await assertSucceeds(createRoadmap(alice, 'alice'))).toBe(false)
    const listed = await assertSucceeds(getDocs(collection(alice, 'users', 'alice', 'tasks')))
    expect(listed.size).toBe(TASK_COUNT)
  })

  it('Bob cannot create it for Alice: the transaction and the batch are refused, and nothing is written', async () => {
    await assertFails(createRoadmap(bob, 'alice'))
    await assertFails(batchCreate(bob, 'alice'))
    expect(await storedTaskCount()).toBe(0)
    expect(await readWithoutRules(env, `users/alice/roadmaps/${TEMPLATE_ID}`)).toBeUndefined()
    await assertSucceeds(createRoadmap(bob, 'bob'))
  })

  it(`the owner creates it in one batched write; with one invalid task of ${TASK_COUNT}, nothing is written`, async () => {
    await assertFails(batchCreate(alice, 'alice', TASK_COUNT - 1))
    expect(await storedTaskCount()).toBe(0)
    expect(await readWithoutRules(env, `users/alice/roadmaps/${TEMPLATE_ID}`)).toBeUndefined()
    await assertSucceeds(batchCreate(alice, 'alice'))
    expect(await storedTaskCount()).toBe(TASK_COUNT)
  })
})

describe('firestore.rules spells out the same lists and patterns as tasks.ts', () => {
  const rules = rulesText()

  it('taskKeys() is TASK_KEYS, in order', () => {
    expect(rulesFunctionList(rules, 'taskKeys')).toEqual([...TASK_KEYS])
  })

  it('TASK_STAGES, TASK_REQUIREMENTS, TASK_STATUSES and PRIORITIES', () => {
    expect(rulesListsFor(rules, 'oneOf', 't.stage')).toEqual([[...TASK_STAGES]])
    expect(rulesListsFor(rules, 'oneOf', 't.requirement')).toEqual([[...TASK_REQUIREMENTS]])
    expect(rulesListsFor(rules, 'oneOf', 't.status')).toEqual([[...TASK_STATUSES]])
    expect(rulesListsFor(rules, 'optionalOneOf', 't.priority')).toEqual([[...PRIORITIES]])
  })

  it('TEMPLATE_ID_PATTERN, CUSTOM_TASK_ID_PATTERN, TEMPLATE_HASH_PATTERN and PUBLIC_ID_PATTERN', () => {
    expect(rulesFunctionPattern(rules, 'templateIdPattern')).toBe(asRulesPattern(TEMPLATE_ID_PATTERN))
    expect(rulesFunctionPattern(rules, 'customTaskIdPattern')).toBe(asRulesPattern(CUSTOM_TASK_ID_PATTERN))
    expect(rulesFunctionPattern(rules, 'templateHashPattern')).toBe(asRulesPattern(TEMPLATE_HASH_PATTERN))
    expect(rulesFunctionPattern(rules, 'publicIdPattern')).toBe(asRulesPattern(PUBLIC_ID_PATTERN))
  })

  it('TASK_LIMITS and TASK_SCHEMA_VERSION', () => {
    expect(rules).toContain(`optionalText(t.title, ${TASK_LIMITS.title})`)
    expect(rules).toContain(`optionalText(t.description, ${TASK_LIMITS.description})`)
    expect(rules).toContain(`optionalText(t.privateNote, ${TASK_LIMITS.privateNote})`)
    expect(rules).toContain(`optionalText(t.notApplicableReason, ${TASK_LIMITS.notApplicableReason})`)
    expect(rules).toContain(`t.schemaVersion is int && t.schemaVersion == ${TASK_SCHEMA_VERSION}`)
  })

  it('the template task ID is joined as templateTaskId() joins it', () => {
    expect(templateTaskId('a', 'b')).toBe('a--b')
    expect(rules).toContain("taskId == t.roadmapId + '--' + t.templateItemId")
  })
})
