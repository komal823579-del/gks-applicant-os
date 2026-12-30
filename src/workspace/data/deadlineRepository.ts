import { collection, deleteDoc, doc, getDocs, runTransaction, serverTimestamp, type DocumentData, type DocumentReference } from 'firebase/firestore'
import type { TimelineEvent } from '../../content/model'
import { getFirebase } from '../firebase'
import {
  CUSTOM_DEADLINE_ID_PATTERN,
  DEADLINE_SCHEMA_VERSION,
  deadlineProblems,
  newCustomDeadlineId,
  OFFICIAL_DEADLINE_PREFIX,
  officialDeadlineId,
  type DeadlineFields,
  type DeadlineProblem,
} from '../domain/deadlines'
import { checkOfficial, deadlineFromEvent } from '../domain/officialDeadlines'
import { OFFICIAL_TIMELINES } from '../domain/officialDates'
import { PUBLIC_ID_PATTERN } from '../domain/saved'

/**
 * Deadlines and milestones (PRD §11, §17.2; docs/phase-2/stage-4-plan.md §5), under the person's own record:
 *
 *   users/{uid}/deadlines/{deadlineId}
 *
 * The pages never call Firestore themselves; they go through these functions (PRD §22.3). Everything is checked with
 * the rules of src/workspace/domain/deadlines.ts before it is sent, and firestore.rules checks the same again: every
 * key present, server times, `version` up by exactly one on each change, and the fields that say what a deadline is
 * never changed. An official deadline is only ever made from the app's timeline (D45); afterwards the person changes
 * only its status and reminder, and "Use the new date" takes the timeline's current date.
 * Firestore's times are turned into milliseconds here, so no Firebase type leaves this file.
 */

/** A deadline as stored, with its ID. Times in milliseconds since 1970; after a change, a local estimate until read again. */
export interface StoredDeadline extends DeadlineFields {
  id: string
  schemaVersion: number
  /** Goes up by one with each change; a change made from an older version is refused (as for tasks, D29). */
  version: number
  createdAt: number | null
  updatedAt: number | null
}

/** The fields of a deadline, as `DeadlineFields` lists them, in the order of DEADLINE_KEYS. Only these are ever copied into a write. */
export const DEADLINE_FIELD_KEYS = [
  'kind',
  'title',
  'description',
  'dueDate',
  'dueTime',
  'timezone',
  'eventId',
  'sourceId',
  'programme',
  'applicationYear',
  'track',
  'countryCode',
  'institutionId',
  'relatedTaskId',
  'relatedDocumentId',
  'status',
  'reminderEnabled',
] as const satisfies readonly (keyof DeadlineFields)[]

/** What the person may change on an official deadline (the rest comes from the timeline, D45). */
const OFFICIAL_EDITABLE = ['status', 'reminderEnabled'] as const satisfies readonly (keyof DeadlineFields)[]
/** Fields that say what an own deadline is: never changed once it is made. */
const FIXED_OWN_FIELDS = ['kind', 'eventId', 'sourceId'] as const satisfies readonly (keyof DeadlineFields)[]

/** Refused before sending: the fields break the rules in src/workspace/domain/deadlines.ts. */
export class DeadlineValidationError extends Error {
  readonly problems: DeadlineProblem[]
  constructor(problems: DeadlineProblem[]) {
    super(`Deadline fields not valid: ${problems.map((p) => p.field).join(', ')}`)
    this.name = 'DeadlineValidationError'
    this.problems = problems
  }
}

/** The deadline changed (on another device, or in another tab) since the page read it (D60). Carries the latest. */
export class DeadlineConflictError extends Error {
  readonly latest: StoredDeadline
  constructor(latest: StoredDeadline) {
    super(`Deadline ${latest.id} changed: version ${latest.version}`)
    this.name = 'DeadlineConflictError'
    this.latest = latest
  }
}

/** The deadline is not there any more (deleted on another device). */
export class DeadlineNotFoundError extends Error {
  readonly id: string
  constructor(id: string) {
    super(`Deadline ${id} not found`)
    this.name = 'DeadlineNotFoundError'
    this.id = id
  }
}

/** Every new own-deadline ID was already taken: so unlikely it means something else is wrong. */
export class DeadlineIdError extends Error {
  constructor() {
    super('No free deadline ID')
    this.name = 'DeadlineIdError'
  }
}

/** How many new IDs an own deadline tries before giving up. */
export const DEADLINE_ID_ATTEMPTS = 5

function db() {
  return getFirebase().db
}

function deadlineRef(uid: string, id: string): DocumentReference {
  return doc(db(), 'users', uid, 'deadlines', id)
}

function millis(value: unknown): number | null {
  if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') return (value.toMillis as () => number).call(value)
  return null
}

/** A stored deadline, read from its Firestore document. */
export function toStoredDeadline(id: string, data: DocumentData): StoredDeadline {
  const fields = Object.fromEntries(DEADLINE_FIELD_KEYS.map((key) => [key, data[key] ?? null])) as unknown as DeadlineFields
  return {
    id,
    ...fields,
    reminderEnabled: data.reminderEnabled === true,
    schemaVersion: data.schemaVersion,
    version: data.version,
    createdAt: millis(data.createdAt),
    updatedAt: millis(data.updatedAt),
  }
}

/** Every deadline and milestone the person keeps, read once. */
export async function loadDeadlines(uid: string): Promise<StoredDeadline[]> {
  const snapshot = await getDocs(collection(db(), 'users', uid, 'deadlines'))
  return snapshot.docs.map((d) => toStoredDeadline(d.id, d.data()))
}

/** Only the deadline's own fields, so nothing else can slip into a write. */
function pickFields(fields: DeadlineFields): DeadlineFields {
  return Object.fromEntries(DEADLINE_FIELD_KEYS.map((key) => [key, fields[key]])) as unknown as DeadlineFields
}

/** The fields of a stored deadline. */
export function deadlineFields(deadline: StoredDeadline): DeadlineFields {
  return pickFields(deadline)
}

/** A new deadline document: every key present, version 1, the server's times. */
export function newDeadlineData(fields: DeadlineFields) {
  const time = serverTimestamp()
  return { schemaVersion: DEADLINE_SCHEMA_VERSION, ...pickFields(fields), version: 1, createdAt: time, updatedAt: time }
}

/** The deadline as it will be once a new document is written, with the local time standing in for the server's. */
export function localNewDeadline(id: string, fields: DeadlineFields, now: number): StoredDeadline {
  return { id, ...pickFields(fields), schemaVersion: DEADLINE_SCHEMA_VERSION, version: 1, createdAt: now, updatedAt: now }
}

function check(id: string, fields: DeadlineFields) {
  const problems = deadlineProblems(id, fields)
  if (problems.length > 0) throw new DeadlineValidationError(problems)
}

export interface AddedOfficial {
  /** 'existing': it was followed already (a second tap, another tab or device); nothing was written. */
  outcome: 'created' | 'existing'
  deadline: StoredDeadline
}

/**
 * Follows an official date (D45): the deadline the event gives, as `official--<event ID>`, in a transaction that
 * writes only when it is missing. The event must be one the app's verified timeline still gives with a day.
 */
export async function addOfficialDeadline(uid: string, event: TimelineEvent, now: () => number = Date.now, timelines: readonly TimelineEvent[] = OFFICIAL_TIMELINES): Promise<AddedOfficial> {
  const fields = deadlineFromEvent(event)
  const id = officialDeadlineId(event.id)
  check(id, fields)
  if (checkOfficial(fields, timelines).kind !== 'same') throw new DeadlineValidationError([{ field: 'id', message: 'Not a valid official deadline.' }])
  const ref = deadlineRef(uid, id)
  return runTransaction(db(), async (transaction) => {
    const snapshot = await transaction.get(ref)
    if (snapshot.exists()) return { outcome: 'existing' as const, deadline: toStoredDeadline(id, snapshot.data()) }
    transaction.set(ref, newDeadlineData(fields))
    return { outcome: 'created' as const, deadline: localNewDeadline(id, fields, now()) }
  })
}

/**
 * Creates an own deadline or milestone with a new random ID, in a transaction that refuses an ID already used (then
 * tries another). Returns the deadline as it will be stored.
 */
export async function createCustomDeadline(uid: string, fields: DeadlineFields, random: () => number = Math.random, now: () => number = Date.now): Promise<StoredDeadline> {
  if (fields.kind === 'official') throw new DeadlineValidationError([{ field: 'kind', message: 'Official dates come only from the app’s timeline.' }])
  for (let attempt = 0; attempt < DEADLINE_ID_ATTEMPTS; attempt++) {
    const id = newCustomDeadlineId(random)
    check(id, fields)
    const ref = deadlineRef(uid, id)
    const made = await runTransaction(db(), async (transaction) => {
      const snapshot = await transaction.get(ref)
      if (snapshot.exists()) return false
      transaction.set(ref, newDeadlineData(fields))
      return true
    })
    if (made) return localNewDeadline(id, fields, now())
  }
  throw new DeadlineIdError()
}

export interface DeadlineUpdate {
  /** The keys sent, besides `version` and `updatedAt`. Empty when nothing changed (and nothing was sent). */
  changed: string[]
  /** The deadline as stored now (times are local estimates until it is read again). */
  deadline: StoredDeadline
}

/**
 * The shared part of a change: in one transaction, read the deadline; refuse it when gone or when its version is not
 * the one shown (carrying the latest); work out the fields it should have; send only the keys that differ, with
 * `version` + 1 and the server's time. Nothing is sent when nothing changed.
 */
async function change(uid: string, id: string, shownVersion: number, next: (stored: StoredDeadline) => DeadlineFields, now: () => number): Promise<DeadlineUpdate> {
  const ref = deadlineRef(uid, id)
  return runTransaction(db(), async (transaction) => {
    const snapshot = await transaction.get(ref)
    if (!snapshot.exists()) throw new DeadlineNotFoundError(id)
    const stored = toStoredDeadline(id, snapshot.data())
    if (stored.version !== shownVersion) throw new DeadlineConflictError(stored)
    const fields = pickFields(next(stored))
    check(id, fields)
    const changedKeys = DEADLINE_FIELD_KEYS.filter((key) => fields[key] !== stored[key])
    if (changedKeys.length === 0) return { changed: [], deadline: stored }
    const time = serverTimestamp()
    transaction.update(ref, { ...Object.fromEntries(changedKeys.map((key) => [key, fields[key]])), version: stored.version + 1, updatedAt: time })
    return { changed: [...changedKeys], deadline: { ...stored, ...fields, version: stored.version + 1, updatedAt: now() } }
  })
}

/**
 * Saves a deadline (D60). `next` is the whole set of fields as they should be; `shownVersion` is the version the page
 * showed. What says what a deadline is (kind, event, source) never changes; on an official deadline, only its status
 * and reminder do (D45).
 */
export async function updateDeadline(uid: string, id: string, next: DeadlineFields, shownVersion: number, now: () => number = Date.now): Promise<DeadlineUpdate> {
  check(id, next)
  return change(
    uid,
    id,
    shownVersion,
    (stored) => {
      const fixed: readonly (keyof DeadlineFields)[] =
        stored.kind === 'official' ? DEADLINE_FIELD_KEYS.filter((key) => !(OFFICIAL_EDITABLE as readonly string[]).includes(key)) : FIXED_OWN_FIELDS
      const moved = fixed.filter((key) => next[key] !== stored[key])
      if (moved.length > 0) throw new DeadlineValidationError(moved.map((field) => ({ field, message: 'This can’t be changed.' })))
      return next
    },
    now,
  )
}

/**
 * "Use the new date" (D45): takes the timeline's current date, time and title for an official deadline's event.
 * Refused when the event is no longer in the app's verified timeline.
 */
export async function refreshOfficialDate(uid: string, id: string, shownVersion: number, now: () => number = Date.now, timelines: readonly TimelineEvent[] = OFFICIAL_TIMELINES): Promise<DeadlineUpdate> {
  return change(
    uid,
    id,
    shownVersion,
    (stored) => {
      const found = checkOfficial(stored, timelines)
      if (found.kind === 'not-official' || found.kind === 'removed') throw new DeadlineValidationError([{ field: 'id', message: 'This date is not in the app’s timeline any more.' }])
      const fresh = deadlineFromEvent(found.event)
      return { ...stored, title: fresh.title, dueDate: fresh.dueDate, dueTime: fresh.dueTime }
    },
    now,
  )
}

/** Deletes an own deadline, or stops following an official one (it can be added again from the timeline). */
export async function deleteDeadline(uid: string, id: string): Promise<void> {
  const official = id.startsWith(OFFICIAL_DEADLINE_PREFIX) && PUBLIC_ID_PATTERN.test(id.slice(OFFICIAL_DEADLINE_PREFIX.length))
  if (!official && !CUSTOM_DEADLINE_ID_PATTERN.test(id)) throw new DeadlineValidationError([{ field: 'id', message: 'Not a valid deadline.' }])
  await deleteDoc(deadlineRef(uid, id))
}
