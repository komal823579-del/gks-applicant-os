/**
 * Sample Stage 3 records as the app writes them (docs/phase-2/stage-3-plan.md §4 and §5), and helpers to store
 * them with the rules switched off. Every key list, value list, limit and pattern comes from
 * src/workspace/domain/saved.ts and tasks.ts; only the sample values are written here.
 */
import { type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, FieldValue, serverTimestamp, setDoc, Timestamp, type DocumentData, type Firestore } from 'firebase/firestore'
import {
  NEW_SAVED_CHOICES,
  SAVED_DEPARTMENT_KEYS,
  SAVED_NOTE_MAX,
  SAVED_SCHEMA_VERSION,
  SAVED_UNIVERSITY_KEYS,
  type SavedChoices,
} from '../../src/workspace/domain/saved'
import {
  ROADMAP_KEYS,
  ROADMAP_SCHEMA_VERSION,
  TASK_KEYS,
  TASK_LIMITS,
  TASK_SCHEMA_VERSION,
  templateTaskId,
  type RoadmapFields,
  type TaskFields,
} from '../../src/workspace/domain/tasks'
import { emulatorIdToken, firestoreEmulator, firestoreOf, PROJECT_ID, STORED_CREATED_AT, STORED_UPDATED_AT, type RestValue } from './helpers'

/** The GKS year of the University Information and of the template the samples come from. */
export const APPLICATION_YEAR = 2027

export const UNIVERSITY_ID = 'ajou'
export const DEPARTMENT_ID = 'ajou-e1-3'
export const TEMPLATE_ID = 'gksu-2027'
export const ITEM_ID = 'elig-citizenship'
export const TEMPLATE_TASK_ID = templateTaskId(TEMPLATE_ID, ITEM_ID)
/** An own task's ID of the form newCustomTaskId() makes (tests check that it matches CUSTOM_TASK_ID_PATTERN). */
export const CUSTOM_TASK_ID = 'custom-a1b2c3d4e5f6'

/** Fixed times for stored tasks; like STORED_CREATED_AT, never equal to a request's server time. */
export const STORED_COMPLETED_AT = Timestamp.fromDate(new Date('2026-12-03T09:00:00Z'))
export const STORED_ARCHIVED_AT = Timestamp.fromDate(new Date('2026-12-04T09:00:00Z'))

/** The four Stage 3 collections under users/{uid}. */
export type Collection = 'savedUniversities' | 'savedDepartments' | 'roadmaps' | 'tasks'

/** users/{uid}/{collection}/{id} for a client. */
export function recordRef(db: Firestore, uid: string, collection: Collection, id: string) {
  return doc(db, 'users', uid, collection, id)
}

/** Stores `data` at users/{uid}/{collection}/{id} directly, with the rules switched off. */
export async function seedRecord(env: RulesTestEnvironment, uid: string, collection: Collection, id: string, data: DocumentData): Promise<void> {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(recordRef(firestoreOf(context), uid, collection, id), data)
  })
}

/** The server's time on create, as the app sends it. */
const serverTimes = () => ({ createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
/** Fixed past times, as a record stored earlier has them. */
const storedTimes = () => ({ createdAt: STORED_CREATED_AT, updatedAt: STORED_UPDATED_AT })

// ---- Saved universities and departments ----

/** A saved university as the app writes it when saving one: the new entry's choices and the server's times. */
export function newSavedUniversity(overrides: Record<string, unknown> = {}, id: string = UNIVERSITY_ID): DocumentData {
  return { schemaVersion: SAVED_SCHEMA_VERSION, universityId: id, applicationYear: APPLICATION_YEAR, ...NEW_SAVED_CHOICES, ...serverTimes(), ...overrides }
}

/** A saved department as the app writes it when saving one. */
export function newSavedDepartment(overrides: Record<string, unknown> = {}, id: string = DEPARTMENT_ID): DocumentData {
  return {
    schemaVersion: SAVED_SCHEMA_VERSION,
    departmentId: id,
    universityId: UNIVERSITY_ID,
    applicationYear: APPLICATION_YEAR,
    ...NEW_SAVED_CHOICES,
    ...serverTimes(),
    ...overrides,
  }
}

/** Every choice filled, the note at its longest. */
export const FULL_SAVED_CHOICES: SavedChoices = { status: 'shortlisted', priority: 'high', privateNote: 'n'.repeat(SAVED_NOTE_MAX) }

// ---- The roadmap and its tasks ----

/** A roadmap for the 2027 GKS-U Master Checklist, every planning detail given. */
export const ROADMAP_FIELDS: RoadmapFields = {
  templateId: TEMPLATE_ID,
  templateVersion: '2026-12-21',
  programme: 'gks-u',
  applicationYear: APPLICATION_YEAR,
  degreeLevel: 'bachelor',
  track: 'embassy',
  countryCode: 'IN',
  status: 'active',
}

/** A roadmap as the app writes it when creating one. */
export function newRoadmap(overrides: Record<string, unknown> = {}, id: string = TEMPLATE_ID): DocumentData {
  return { schemaVersion: ROADMAP_SCHEMA_VERSION, ...ROADMAP_FIELDS, templateId: id, ...serverTimes(), ...overrides }
}

/** A task made from a Master Checklist item, as the app makes it: nothing personal filled in yet. */
export const TEMPLATE_TASK_FIELDS: TaskFields = {
  roadmapId: TEMPLATE_ID,
  templateItemId: ITEM_ID,
  templateHash: '0a1b2c3d',
  origin: 'template',
  title: 'Citizenship',
  description: null,
  stage: 'eligibility',
  requirement: 'required',
  needsReview: false,
  status: 'not-started',
  priority: null,
  startDate: null,
  dueDate: null,
  notApplicableReason: null,
  privateNote: null,
}

/** The person's own task. */
export const CUSTOM_TASK_FIELDS: TaskFields = {
  roadmapId: null,
  templateItemId: null,
  templateHash: null,
  origin: 'custom',
  title: 'Ask my teacher for a recommendation letter',
  description: null,
  stage: 'documents',
  requirement: 'personal',
  needsReview: false,
  status: 'not-started',
  priority: null,
  startDate: null,
  dueDate: null,
  notApplicableReason: null,
  privateNote: null,
}

/** The fields of a template task for another template item (its ID is templateTaskId(TEMPLATE_ID, itemId)). */
export function templateTaskFor(itemId: string, fields: Partial<TaskFields> = {}): TaskFields {
  return { ...TEMPLATE_TASK_FIELDS, templateItemId: itemId, ...fields }
}

/**
 * A task as the app writes it when creating one: version 1, not archived, completedAt the server's time if it is
 * created as Completed (null otherwise), and the server's times. `overrides` may set any key.
 */
export function newTask(fields: TaskFields = TEMPLATE_TASK_FIELDS, overrides: Record<string, unknown> = {}): DocumentData {
  return {
    schemaVersion: TASK_SCHEMA_VERSION,
    ...fields,
    completedAt: fields.status === 'completed' ? serverTimestamp() : null,
    archivedAt: null,
    version: 1,
    ...serverTimes(),
    ...overrides,
  }
}

/** A task as stored earlier: fixed past times (completedAt too, if Completed), version 1 unless overridden. */
export function storedTask(fields: TaskFields = TEMPLATE_TASK_FIELDS, overrides: Record<string, unknown> = {}): DocumentData {
  return newTask(fields, {
    completedAt: fields.status === 'completed' ? STORED_COMPLETED_AT : null,
    ...storedTimes(),
    ...overrides,
  })
}

/** The ID a task with these fields must have: templateTaskId() for a template task, CUSTOM_TASK_ID otherwise. */
export function taskIdOf(fields: TaskFields): string {
  return fields.origin === 'template' && fields.roadmapId !== null && fields.templateItemId !== null
    ? templateTaskId(fields.roadmapId, fields.templateItemId)
    : CUSTOM_TASK_ID
}

// ---- The four kinds of record, for tests that apply to all of them ----

export interface RecordKind {
  label: string
  collection: Collection
  keys: readonly string[]
  /** Two valid document IDs. */
  ids: readonly [string, string]
  /** A valid record for `id` as the app creates it (the server's times); `overrides` may set any key. */
  fresh: (id?: string, overrides?: Record<string, unknown>) => DocumentData
  /** The same record as stored earlier (fixed past times). */
  stored: (id?: string, overrides?: Record<string, unknown>) => DocumentData
  /** The record with every field filled, as the app creates it (the longest texts where there are texts). */
  full: (id?: string) => DocumentData
  /** A valid change to stored(), for updateDoc. */
  change: () => DocumentData
}

/** A template task's fields for one of the IDs below: "<roadmapId>--<itemId>". */
function templateFieldsForId(id: string): TaskFields {
  const at = id.indexOf('--')
  return { ...TEMPLATE_TASK_FIELDS, roadmapId: id.slice(0, at), templateItemId: id.slice(at + 2) }
}

export const KINDS: readonly RecordKind[] = [
  {
    label: 'savedUniversities',
    collection: 'savedUniversities',
    keys: SAVED_UNIVERSITY_KEYS,
    ids: [UNIVERSITY_ID, 'chung-ang'],
    fresh: (id = UNIVERSITY_ID, overrides = {}) => newSavedUniversity(overrides, id),
    stored: (id = UNIVERSITY_ID, overrides = {}) => newSavedUniversity({ ...storedTimes(), ...overrides }, id),
    full: (id = UNIVERSITY_ID) => newSavedUniversity({ ...FULL_SAVED_CHOICES }, id),
    change: () => ({ status: 'researching', priority: 'medium', updatedAt: serverTimestamp() }),
  },
  {
    label: 'savedDepartments',
    collection: 'savedDepartments',
    keys: SAVED_DEPARTMENT_KEYS,
    ids: [DEPARTMENT_ID, 'chung-ang-e2-7'],
    fresh: (id = DEPARTMENT_ID, overrides = {}) => newSavedDepartment(overrides, id),
    stored: (id = DEPARTMENT_ID, overrides = {}) => newSavedDepartment({ ...storedTimes(), ...overrides }, id),
    full: (id = DEPARTMENT_ID) => newSavedDepartment({ ...FULL_SAVED_CHOICES }, id),
    change: () => ({ status: 'researching', priority: 'medium', updatedAt: serverTimestamp() }),
  },
  {
    label: 'roadmaps',
    collection: 'roadmaps',
    keys: ROADMAP_KEYS,
    ids: [TEMPLATE_ID, 'gksu-2028'],
    fresh: (id = TEMPLATE_ID, overrides = {}) => newRoadmap(overrides, id),
    stored: (id = TEMPLATE_ID, overrides = {}) => newRoadmap({ ...storedTimes(), ...overrides }, id),
    full: (id = TEMPLATE_ID) => newRoadmap({}, id),
    change: () => ({ templateVersion: '2027-01-15', track: 'university', updatedAt: serverTimestamp() }),
  },
  {
    label: 'tasks (template)',
    collection: 'tasks',
    keys: TASK_KEYS,
    ids: [TEMPLATE_TASK_ID, templateTaskId(TEMPLATE_ID, 'identity-passport')],
    fresh: (id = TEMPLATE_TASK_ID, overrides = {}) => newTask(templateFieldsForId(id), overrides),
    stored: (id = TEMPLATE_TASK_ID, overrides = {}) => storedTask(templateFieldsForId(id), overrides),
    full: (id = TEMPLATE_TASK_ID) =>
      newTask({
        ...templateFieldsForId(id),
        title: 't'.repeat(TASK_LIMITS.title),
        needsReview: true,
        status: 'not-applicable',
        priority: 'high',
        startDate: '2027-01-01',
        dueDate: '2027-02-01',
        notApplicableReason: 'r'.repeat(TASK_LIMITS.notApplicableReason),
        privateNote: 'p'.repeat(TASK_LIMITS.privateNote),
      }),
    change: () => ({ status: 'in-progress', priority: 'high', version: 2, updatedAt: serverTimestamp() }),
  },
  {
    label: 'tasks (own)',
    collection: 'tasks',
    keys: TASK_KEYS,
    ids: [CUSTOM_TASK_ID, 'custom-0z9y8x7w6v5u'],
    fresh: (_id, overrides = {}) => newTask(CUSTOM_TASK_FIELDS, overrides),
    stored: (_id, overrides = {}) => storedTask(CUSTOM_TASK_FIELDS, overrides),
    full: () =>
      newTask({
        ...CUSTOM_TASK_FIELDS,
        title: 't'.repeat(TASK_LIMITS.title),
        description: 'd'.repeat(TASK_LIMITS.description),
        status: 'not-applicable',
        priority: 'high',
        startDate: '2027-01-01',
        dueDate: '2027-02-01',
        notApplicableReason: 'r'.repeat(TASK_LIMITS.notApplicableReason),
        privateNote: 'p'.repeat(TASK_LIMITS.privateNote),
      }),
    change: () => ({ status: 'in-progress', priority: 'high', version: 2, updatedAt: serverTimestamp() }),
  },
]

// ---- Writing through Firestore's REST interface ----

/**
 * A record as Firestore's REST interface writes it: text, whole numbers (as integers unless named in `doubles`),
 * true/false and null as themselves, fixed times as times. Keys holding serverTimestamp() are returned separately,
 * to be set to the request time by the server.
 */
export function restFields(data: DocumentData, doubles: readonly string[] = []): { fields: Record<string, RestValue>; serverTimeKeys: string[] } {
  const fields: Record<string, RestValue> = {}
  const serverTimeKeys: string[] = []
  for (const [key, value] of Object.entries(data)) {
    if (value === null) fields[key] = { nullValue: null }
    else if (typeof value === 'string') fields[key] = { stringValue: value }
    else if (typeof value === 'boolean') fields[key] = { booleanValue: value }
    else if (typeof value === 'number') fields[key] = doubles.includes(key) ? { doubleValue: value } : { integerValue: String(value) }
    else if (value instanceof Timestamp) fields[key] = { timestampValue: value.toDate().toISOString() }
    else if (value instanceof FieldValue) serverTimeKeys.push(key)
    else throw new Error(`restFields: no REST form for ${key}`)
  }
  return { fields, serverTimeKeys }
}

/**
 * Creates the document at `path` (e.g. users/alice/tasks/x) through Firestore's REST interface, signed in as `uid`
 * with a verified email, so that values the JavaScript SDK never sends (such as 2027.0 as a floating-point number)
 * reach the rules. Resolves to true if the request succeeded and false if the rules refused it; any other answer
 * fails the test.
 */
export async function createThroughRestAt(uid: string, path: string, data: DocumentData, doubles: readonly string[] = []): Promise<boolean> {
  const { fields, serverTimeKeys } = restFields(data, doubles)
  const database = `projects/${PROJECT_ID}/databases/(default)`
  const { host, port } = firestoreEmulator()
  const response = await fetch(`http://${host}:${port}/v1/${database}/documents:commit`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${emulatorIdToken(uid, { email_verified: true })}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      writes: [
        {
          update: { name: `${database}/documents/${path}`, fields },
          updateTransforms: serverTimeKeys.map((fieldPath) => ({ fieldPath, setToServerValue: 'REQUEST_TIME' })),
          currentDocument: { exists: false },
        },
      ],
    }),
  })
  if (response.ok) return true
  const body = await response.text()
  if (response.status === 403 && body.includes('PERMISSION_DENIED')) return false
  throw new Error(`Unexpected answer from the emulator: ${response.status} ${body}`)
}

// ---- Reading firestore.rules as text ----

/**
 * Emulator tests show that the rules accept every value the app's lists allow. They cannot show that the rules
 * refuse a value the app's lists no longer have, so the tests also compare the lists and patterns written in
 * firestore.rules with saved.ts and tasks.ts as text. These helpers find them.
 */

/** The quoted texts in a piece of the rules, in order. */
export function quoted(text: string): string[] {
  return [...text.matchAll(/'([^']*)'/g)].map((m) => m[1])
}

/** The list returned by `function <fn>() { return [...]; }` in the rules. */
export function rulesFunctionList(rules: string, fn: string): string[] | null {
  const found = new RegExp(`function ${fn}\\(\\) \\{\\s*return \\[([^\\]]*)\\];`).exec(rules)
  return found ? quoted(found[1]) : null
}

/** The first quoted text returned by `function <fn>(...)` in the rules: a pattern. */
export function rulesFunctionPattern(rules: string, fn: string): string | null {
  const found = new RegExp(`function ${fn}\\b[^{]*\\{\\s*return [^;]*?'([^']*)'`).exec(rules)
  return found ? found[1] : null
}

/** Every list given to `<call>(<value>, [...])` in the rules, e.g. call "oneOf", value "t.status". */
export function rulesListsFor(rules: string, call: string, value: string): string[][] {
  const escaped = `${call}(${value},`.replace(/[.()]/g, '\\$&')
  return [...rules.matchAll(new RegExp(`(?<![A-Za-z])${escaped}\\s*\\[([^\\]]*)\\]\\)`, 'g'))].map((m) => quoted(m[1]))
}

/** A JavaScript pattern written for the whole text (^...$), as the rules write it (matches() is whole-string). */
export function asRulesPattern(pattern: RegExp): string {
  if (pattern.flags !== '' || !pattern.source.startsWith('^') || !pattern.source.endsWith('$'))
    throw new Error(`${pattern} must be anchored and have no flags`)
  return pattern.source.slice(1, -1).replaceAll('\\/', '/')
}
