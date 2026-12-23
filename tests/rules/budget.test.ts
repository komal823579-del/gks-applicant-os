/**
 * Firestore evaluates at most 1,000 expressions per request (Firebase documentation, "Security rule limits").
 * The emulator refuses a request that needs more (the calibration below shows it); the documentation does not
 * say what the service does, so this file assumes the same. For each record, the costliest writes the rules allow
 * are those with every field filled (and, for tasks, the branches of completedAt and archivedAt that check the
 * most). This file checks that they stay well inside the limit, so that a later addition to the rules, or a
 * slightly different count in the real service, does not start refusing valid records.
 *
 * In a transaction or batched write, the emulator counts each document's rules on their own: a roadmap and its 96
 * tasks are created in one transaction in tasks.test.ts, far more than 1,000 expressions in all.
 *
 * Method: the create and update rules get one more condition, pad(), made of copies of one small condition.
 * - pad() with CALIBRATION copies, on its own, goes over the limit. So one copy costs more than
 *   1000 / CALIBRATION expressions (pad() itself adds only a few more).
 * - The real rules followed by pad() with HEADROOM copies still allow the write. So the real rules use less than
 *   1000 - HEADROOM * 1000 / CALIBRATION expressions: with 40 and 130, less than about 700 of the 1,000.
 * On the emulator, in December 2026, the profile rules used about 520 (one copy costs about 8). The Stage 3 records'
 * costliest writes are listed above STAGE_3_WRITES. To measure them again, run this file with MEASURE_RULES_BUDGET=1
 * (see the last describe block).
 */
import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, serverTimestamp, setDoc, updateDoc, type Firestore } from 'firebase/firestore'
import { afterEach, describe, expect, it } from 'vitest'
import { TASK_LIMITS, type TaskFields } from '../../src/workspace/domain/tasks'
import { FULL_FIELDS, firestoreOf, newProfile, rulesAllow, rulesText, seedProfile, startTestEnvironment, STORED_CREATED_AT } from './helpers'
import {
  CUSTOM_TASK_FIELDS,
  CUSTOM_TASK_ID,
  FULL_SAVED_CHOICES,
  KINDS,
  newTask,
  recordRef,
  seedRecord,
  STORED_ARCHIVED_AT,
  storedTask,
  TEMPLATE_TASK_FIELDS,
  TEMPLATE_TASK_ID,
  type Collection,
} from './records'

const CALIBRATION = 130
const HEADROOM = 40

/** Functions pad() and its parts: `units` copies of one condition, at most 10 to a function. */
function padFunctions(units: number): string {
  const condition = 'request.resource.data.schemaVersion == 1'
  const groupsOf = <T>(items: T[]) => Array.from({ length: Math.ceil(items.length / 10) }, (_, i) => items.slice(i * 10, i * 10 + 10))
  const lines: string[] = []
  const leaves = groupsOf(Array.from({ length: units }, () => condition)).map((conditions, i) => {
    lines.push(`function padLeaf${i}() { return ${conditions.join(' && ')}; }`)
    return `padLeaf${i}()`
  })
  const branches = groupsOf(leaves).map((calls, i) => {
    lines.push(`function padBranch${i}() { return ${calls.join(' && ')}; }`)
    return `padBranch${i}()`
  })
  lines.push(`function pad() { return ${branches.length > 0 ? branches.join(' && ') : 'true'}; }`)
  return lines.join('\n')
}

/** firestore.rules with `&& pad()` at the end of every create and update rule. */
function rulesWithPadding(units: number): string {
  const lastCondition = '&& request.resource.data.updatedAt == request.time;'
  const rules = rulesText()
  // Every create and update rule ends with this condition (the profile's and the four Stage 3 collections'); if
  // that changes, this test must be updated.
  const writeRules = rules.match(/allow (create|update): if /g) ?? []
  expect(writeRules, 'a create and an update rule for the profile and each Stage 3 collection').toHaveLength(10)
  expect(rules.split(lastCondition).length - 1, 'every create and update rule ends with the updatedAt check').toBe(writeRules.length)
  const padded = rules.replaceAll(lastCondition, '&& request.resource.data.updatedAt == request.time && pad();')
  const end = /\n {2}\}\n\}\s*$/
  expect(padded, 'firestore.rules ends with the closing braces of the two outer blocks').toMatch(end)
  return padded.replace(end, `\n${padFunctions(units)}\n  }\n}\n`)
}

/** Rules that allow creating pad/{id} only through pad(). */
function padAlone(units: number): string {
  return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    ${padFunctions(units)}
    match /pad/{id} {
      allow create: if pad();
    }
  }
}
`
}

let env: RulesTestEnvironment | undefined

afterEach(async () => {
  await env?.cleanup()
  env = undefined
})

async function load(rules: string): Promise<Firestore> {
  env = await startTestEnvironment(rules)
  await env.clearFirestore()
  return firestoreOf(env.authenticatedContext('alice', { email_verified: true }))
}

describe('pad() calibration', () => {
  it(`${HEADROOM} copies on their own are within the limit`, async () => {
    const alice = await load(padAlone(HEADROOM))
    await assertSucceeds(setDoc(doc(alice, 'pad', 'x'), { schemaVersion: 1 }))
  })

  it(`${CALIBRATION} copies on their own go over the limit`, async () => {
    const alice = await load(padAlone(CALIBRATION))
    await assertFails(setDoc(doc(alice, 'pad', 'x'), { schemaVersion: 1 }))
  })
})

describe(`the profile rules leave room for ${HEADROOM} more copies (at least 30% of the budget is free)`, () => {
  const profileOf = (alice: Firestore) => doc(alice, 'users', 'alice')

  it('creating a profile with every field filled', async () => {
    const alice = await load(rulesWithPadding(HEADROOM))
    await assertSucceeds(setDoc(profileOf(alice), newProfile({ ...FULL_FIELDS })))
  })

  it('changing one field of a profile with every field filled', async () => {
    const alice = await load(rulesWithPadding(HEADROOM))
    await seedProfile(env!, 'alice', FULL_FIELDS)
    await assertSucceeds(updateDoc(profileOf(alice), { displayName: 'Asha', updatedAt: serverTimestamp() }))
  })

  it('replacing a profile with every field filled', async () => {
    const alice = await load(rulesWithPadding(HEADROOM))
    await seedProfile(env!, 'alice', FULL_FIELDS)
    await assertSucceeds(setDoc(profileOf(alice), newProfile({ ...FULL_FIELDS, createdAt: STORED_CREATED_AT })))
  })

  it('the padding is evaluated: with too many copies the same create is refused', async () => {
    const alice = await load(rulesWithPadding(CALIBRATION))
    await assertFails(setDoc(profileOf(alice), newProfile({ ...FULL_FIELDS })))
  })
})

// ---- Stage 3 records ----

/** A write to measure: what is stored first (rules off), and the write Alice makes. */
interface BudgetWrite {
  name: string
  collection: Collection
  seed?: (env: RulesTestEnvironment) => Promise<void>
  write: (alice: Firestore) => Promise<unknown>
}

const kind = (collection: Collection, label: string = collection) => KINDS.find((k) => k.collection === collection && k.label === label)!

/** Every field of a template task filled, the texts at their longest. */
const FULL_TEMPLATE: TaskFields = {
  ...TEMPLATE_TASK_FIELDS,
  title: 't'.repeat(TASK_LIMITS.title),
  needsReview: true,
  status: 'in-progress',
  priority: 'high',
  startDate: '2027-01-01',
  dueDate: '2027-02-01',
  privateNote: 'p'.repeat(TASK_LIMITS.privateNote),
}
/** Every field of an own task filled, the texts at their longest. */
const FULL_CUSTOM: TaskFields = {
  ...CUSTOM_TASK_FIELDS,
  title: 't'.repeat(TASK_LIMITS.title),
  description: 'd'.repeat(TASK_LIMITS.description),
  status: 'in-progress',
  priority: 'high',
  startDate: '2027-01-01',
  dueDate: '2027-02-01',
  privateNote: 'p'.repeat(TASK_LIMITS.privateNote),
}
/** Not applicable, with the longest reason. */
const notApplicable = (fields: TaskFields): TaskFields => ({ ...fields, status: 'not-applicable', notApplicableReason: 'r'.repeat(TASK_LIMITS.notApplicableReason) })

/** Task writes for both origins. */
function taskWrites(origin: string, id: string, full: TaskFields): BudgetWrite[] {
  const ref = (alice: Firestore) => recordRef(alice, 'alice', 'tasks', id)
  const seed = (data: Record<string, unknown>) => (env: RulesTestEnvironment) => seedRecord(env, 'alice', 'tasks', id, data)
  const next = { version: 2, updatedAt: serverTimestamp() }
  return [
    { name: `creating ${origin}, Not applicable with the longest reason`, collection: 'tasks', write: (a) => setDoc(ref(a), newTask(notApplicable(full))) },
    { name: `creating ${origin} as Completed`, collection: 'tasks', write: (a) => setDoc(ref(a), newTask({ ...full, status: 'completed' })) },
    {
      name: `completing and archiving ${origin}`,
      collection: 'tasks',
      seed: seed(storedTask(full)),
      write: (a) => updateDoc(ref(a), { status: 'completed', completedAt: serverTimestamp(), archivedAt: serverTimestamp(), ...next }),
    },
    {
      name: `changing ${origin} that is Completed and archived, keeping both times`,
      collection: 'tasks',
      seed: seed(storedTask({ ...full, status: 'completed' }, { archivedAt: STORED_ARCHIVED_AT })),
      write: (a) => updateDoc(ref(a), { privateNote: 'q'.repeat(TASK_LIMITS.privateNote), ...next }),
    },
    {
      name: `archiving ${origin} that is Not applicable with the longest reason`,
      collection: 'tasks',
      seed: seed(storedTask(notApplicable(full))),
      write: (a) => updateDoc(ref(a), { archivedAt: serverTimestamp(), ...next }),
    },
    {
      name: `replacing ${origin}, Not applicable with the longest reason`,
      collection: 'tasks',
      seed: seed(storedTask(full)),
      write: (a) => setDoc(ref(a), storedTask(notApplicable(full), next)),
    },
  ]
}

/** Writes to saved entries and roadmaps. */
function recordWrites(collection: Collection, change: Record<string, unknown>): BudgetWrite[] {
  const k = kind(collection)
  const id = k.ids[0]
  const ref = (alice: Firestore) => recordRef(alice, 'alice', collection, id)
  const seed = (env: RulesTestEnvironment) => seedRecord(env, 'alice', collection, id, k.stored(id, collection === 'roadmaps' ? {} : { ...FULL_SAVED_CHOICES }))
  const update = { ...change, updatedAt: serverTimestamp() }
  return [
    { name: `creating ${collection}/${id} with every field filled`, collection, write: (a) => setDoc(ref(a), k.full()) },
    { name: `changing ${collection}/${id} with every field filled`, collection, seed, write: (a) => updateDoc(ref(a), update) },
    { name: `replacing ${collection}/${id} with every field filled`, collection, seed, write: (a) => setDoc(ref(a), k.stored(id, { ...(collection === 'roadmaps' ? {} : FULL_SAVED_CHOICES), ...update })) },
  ]
}

/**
 * The costliest writes of the Stage 3 records. On the emulator, in December 2026, they used about this many of the
 * 1,000 expressions (MEASURE_RULES_BUDGET=1; one copy of pad() is about 8, so each figure is within about 8):
 * saved university 220-230, saved department 235-245, roadmap 250-260, template task 470-560, own task 505-595.
 * The costliest is archiving an own task that is Not applicable with every field filled: about 595, so about 40%
 * of the budget is free.
 */
const STAGE_3_WRITES: BudgetWrite[] = [
  ...recordWrites('savedUniversities', { status: 'researching', priority: 'low' }),
  ...recordWrites('savedDepartments', { status: 'researching', priority: 'low' }),
  ...recordWrites('roadmaps', { templateVersion: '2027-01-15', degreeLevel: 'associate', track: 'university', countryCode: 'NP', status: 'archived' }),
  ...taskWrites('a template task', TEMPLATE_TASK_ID, FULL_TEMPLATE),
  ...taskWrites('an own task', CUSTOM_TASK_ID, FULL_CUSTOM),
]

describe(`the Stage 3 rules leave room for ${HEADROOM} more copies (at least 30% of the budget is free)`, () => {
  it.each(STAGE_3_WRITES.map((w) => [w.name, w] as const))('%s', async (_name, w) => {
    const alice = await load(rulesWithPadding(HEADROOM))
    await w.seed?.(env!)
    await assertSucceeds(w.write(alice))
  })

  it.each(STAGE_3_WRITES.map((w) => [w.name, w] as const))('the padding is evaluated: with too many copies, %s is refused', async (_name, w) => {
    const alice = await load(rulesWithPadding(CALIBRATION))
    await w.seed?.(env!)
    await assertFails(w.write(alice))
  })
})

/**
 * Measures how many expressions each write uses: the most copies of pad() that still let it through, against the
 * most that pass on their own. Off by default (it loads the rules about 200 times); run with
 * MEASURE_RULES_BUDGET=1 and read the printed table.
 */
describe.runIf(process.env.MEASURE_RULES_BUDGET)('measure the expressions each write uses', () => {
  /** The largest number of copies in 0..CALIBRATION for which `passes` is true (it is true up to some point). */
  async function mostCopies(passes: (units: number) => Promise<boolean>): Promise<number> {
    let low = 0
    let high = CALIBRATION
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      if (await passes(middle)) low = middle
      else high = middle - 1
    }
    return low
  }

  async function passesAlone(units: number): Promise<boolean> {
    const alice = await load(padAlone(units))
    const allowed = await rulesAllow(setDoc(doc(alice, 'pad', 'x'), { schemaVersion: 1 }))
    await env?.cleanup()
    env = undefined
    return allowed
  }

  async function passesWith(w: BudgetWrite | { seed?: BudgetWrite['seed']; write: BudgetWrite['write'] }, units: number): Promise<boolean> {
    const alice = await load(rulesWithPadding(units))
    await w.seed?.(env!)
    const allowed = await rulesAllow(w.write(alice))
    await env?.cleanup()
    env = undefined
    return allowed
  }

  it('prints the table', async () => {
    const alone = await mostCopies(passesAlone)
    const perCopy = 1000 / alone
    const profile = {
      name: 'creating a profile with every field filled',
      write: (a: Firestore) => setDoc(doc(a, 'users', 'alice'), newProfile({ ...FULL_FIELDS })),
    }
    const rows: string[] = [`pad() alone: ${alone} copies; one copy is about ${perCopy.toFixed(1)} expressions`]
    for (const w of [profile, ...STAGE_3_WRITES]) {
      const copies = await mostCopies((units) => passesWith(w, units))
      rows.push(`${w.name}: ${copies} copies fit, so about ${Math.round((alone - copies) * perCopy)} expressions`)
    }
    console.log(rows.join('\n'))
    expect(rows.length).toBe(STAGE_3_WRITES.length + 2)
  }, 600_000)
})
