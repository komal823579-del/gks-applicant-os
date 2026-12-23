import { collection, deleteDoc, doc, getDoc, getDocs, runTransaction, serverTimestamp, updateDoc, type DocumentData, type DocumentReference } from 'firebase/firestore'
import { getFirebase } from '../firebase'
import {
  CUSTOM_TASK_ID_PATTERN,
  newCustomTaskId,
  ROADMAP_SCHEMA_VERSION,
  roadmapProblems,
  TASK_SCHEMA_VERSION,
  taskProblems,
  type RoadmapFields,
  type TaskFields,
  type TaskProblem,
} from '../domain/tasks'

/**
 * The roadmap and its tasks (PRD §9, §17.2; docs/phase-2/stage-3-plan.md §5), under the person's own record:
 *
 *   users/{uid}/roadmaps/{templateId}
 *   users/{uid}/tasks/{taskId}
 *
 * The pages never call Firestore themselves; they go through these functions (PRD §22.3). Everything is checked with
 * the rules of src/workspace/domain/tasks.ts before it is sent, and firestore.rules checks the same again: every key
 * present, server times, `version` up by exactly one on each change, `completedAt` and `archivedAt` kept in step with
 * the status and archiving, and the fields that identify a record never changed.
 *
 * Firestore's times are turned into milliseconds here, so no Firebase type leaves this file.
 */

/** A roadmap as stored. Times in milliseconds since 1970 (null if not readable). */
export interface StoredRoadmap extends RoadmapFields {
  schemaVersion: number
  createdAt: number | null
  updatedAt: number | null
}

/** A task as stored, with its ID. Times in milliseconds since 1970; after a change, a local estimate until read again. */
export interface StoredTask extends TaskFields {
  id: string
  schemaVersion: number
  /** Goes up by one with each change; a change made from an older version is refused (D29). */
  version: number
  completedAt: number | null
  archivedAt: number | null
  createdAt: number | null
  updatedAt: number | null
}

/** The fields of a task, as `TaskFields` lists them, in the order of TASK_KEYS. Only these are ever copied into a write. */
export const TASK_FIELD_KEYS = [
  'roadmapId',
  'templateItemId',
  'templateHash',
  'origin',
  'title',
  'description',
  'stage',
  'requirement',
  'needsReview',
  'status',
  'priority',
  'startDate',
  'dueDate',
  'notApplicableReason',
  'privateNote',
] as const satisfies readonly (keyof TaskFields)[]

/** Fields that say which task a record is: never changed once it is made. */
const FIXED_TASK_FIELDS = ['origin', 'roadmapId', 'templateItemId'] as const satisfies readonly (keyof TaskFields)[]

/** Refused before sending: the fields break the rules in src/workspace/domain/tasks.ts. */
export class TaskValidationError extends Error {
  readonly problems: TaskProblem[]
  constructor(problems: TaskProblem[]) {
    super(`Task fields not valid: ${problems.map((p) => p.field).join(', ')}`)
    this.name = 'TaskValidationError'
    this.problems = problems
  }
}

/** Refused before sending: the roadmap breaks the rules in src/workspace/domain/tasks.ts. */
export class RoadmapValidationError extends Error {
  readonly problems: string[]
  constructor(problems: string[]) {
    super(`Roadmap fields not valid: ${problems.join(', ')}`)
    this.name = 'RoadmapValidationError'
    this.problems = problems
  }
}

/** The task changed (on another device, or in another tab) since the page read it (D29). Carries the latest. */
export class TaskConflictError extends Error {
  readonly latest: StoredTask
  constructor(latest: StoredTask) {
    super(`Task ${latest.id} changed: version ${latest.version}`)
    this.name = 'TaskConflictError'
    this.latest = latest
  }
}

/** The task is not there any more (deleted on another device). */
export class TaskNotFoundError extends Error {
  readonly id: string
  constructor(id: string) {
    super(`Task ${id} not found`)
    this.name = 'TaskNotFoundError'
    this.id = id
  }
}

/** Every new own-task ID was already taken: so unlikely it means something else is wrong. */
export class TaskIdError extends Error {
  constructor() {
    super('No free task ID')
    this.name = 'TaskIdError'
  }
}

/** How many new IDs an own task tries before giving up. */
export const CUSTOM_ID_ATTEMPTS = 5

function db() {
  return getFirebase().db
}

function roadmapRef(uid: string, templateId: string): DocumentReference {
  return doc(db(), 'users', uid, 'roadmaps', templateId)
}

function taskRef(uid: string, taskId: string): DocumentReference {
  return doc(db(), 'users', uid, 'tasks', taskId)
}

function millis(value: unknown): number | null {
  if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') return (value.toMillis as () => number).call(value)
  return null
}

/** A stored task, read from its document. */
export function toStoredTask(id: string, data: DocumentData): StoredTask {
  const fields = Object.fromEntries(TASK_FIELD_KEYS.map((key) => [key, data[key] ?? null])) as unknown as TaskFields
  return {
    id,
    ...fields,
    needsReview: data.needsReview === true,
    schemaVersion: data.schemaVersion,
    version: data.version,
    completedAt: millis(data.completedAt),
    archivedAt: millis(data.archivedAt),
    createdAt: millis(data.createdAt),
    updatedAt: millis(data.updatedAt),
  }
}

/** A stored roadmap, read from its document. */
export function toStoredRoadmap(data: DocumentData): StoredRoadmap {
  return {
    schemaVersion: data.schemaVersion,
    templateId: data.templateId,
    templateVersion: data.templateVersion,
    programme: data.programme,
    applicationYear: data.applicationYear,
    degreeLevel: data.degreeLevel ?? null,
    track: data.track ?? null,
    countryCode: data.countryCode ?? null,
    status: data.status,
    createdAt: millis(data.createdAt),
    updatedAt: millis(data.updatedAt),
  }
}

/** The person's roadmap records for these templates (those that exist) and every task, each read once (PRD §17.2). */
export async function loadRoadmapRecords(uid: string, templateIds: readonly string[]): Promise<{ roadmaps: StoredRoadmap[]; tasks: StoredTask[] }> {
  const [roadmaps, tasks] = await Promise.all([
    Promise.all(templateIds.map((id) => getDoc(roadmapRef(uid, id)))),
    getDocs(collection(db(), 'users', uid, 'tasks')),
  ])
  return {
    roadmaps: roadmaps.flatMap((d) => (d.exists() ? [toStoredRoadmap(d.data())] : [])),
    tasks: tasks.docs.map((d) => toStoredTask(d.id, d.data())),
  }
}

/** Only the task's own fields, so nothing else can slip into a write. */
function pickFields(fields: TaskFields): TaskFields {
  return Object.fromEntries(TASK_FIELD_KEYS.map((key) => [key, fields[key]])) as unknown as TaskFields
}

/** A new task document: every key present, version 1, the server's times. */
export function newTaskData(fields: TaskFields) {
  const time = serverTimestamp()
  return {
    schemaVersion: TASK_SCHEMA_VERSION,
    ...pickFields(fields),
    completedAt: fields.status === 'completed' ? time : null,
    archivedAt: null,
    version: 1,
    createdAt: time,
    updatedAt: time,
  }
}

/** The task as it will be once a new document is written, with the local time standing in for the server's. */
export function localNewTask(id: string, fields: TaskFields, now: number): StoredTask {
  return {
    id,
    ...pickFields(fields),
    schemaVersion: TASK_SCHEMA_VERSION,
    version: 1,
    completedAt: fields.status === 'completed' ? now : null,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }
}

function checkTask(id: string, fields: TaskFields) {
  const problems = taskProblems(id, fields)
  if (problems.length > 0) throw new TaskValidationError(problems)
}

export interface PlannedRecord {
  id: string
  fields: TaskFields
}

/**
 * Creates the roadmap and all its tasks in one transaction (PRD §19.3): it reads the roadmap record first and writes
 * nothing if it is already there ('existing'). Tapping twice, or two tabs at once, can't make anything twice: if
 * another write gets in first, Firestore runs the transaction again, and it then finds the roadmap. Task IDs come from
 * the template, so they are the same every time.
 */
export async function createRoadmap(uid: string, roadmap: RoadmapFields, tasks: readonly PlannedRecord[]): Promise<'created' | 'existing'> {
  const problems = roadmapProblems(roadmap.templateId, roadmap)
  if (problems.length > 0) throw new RoadmapValidationError(problems)
  for (const t of tasks) checkTask(t.id, t.fields)
  if (new Set(tasks.map((t) => t.id)).size !== tasks.length) throw new TaskValidationError([{ field: 'id', message: 'Not a valid task.' }])
  const ref = roadmapRef(uid, roadmap.templateId)
  return runTransaction(db(), async (transaction) => {
    const snapshot = await transaction.get(ref)
    if (snapshot.exists()) return 'existing'
    const time = serverTimestamp()
    transaction.set(ref, {
      schemaVersion: ROADMAP_SCHEMA_VERSION,
      templateId: roadmap.templateId,
      templateVersion: roadmap.templateVersion,
      programme: roadmap.programme,
      applicationYear: roadmap.applicationYear,
      degreeLevel: roadmap.degreeLevel,
      track: roadmap.track,
      countryCode: roadmap.countryCode,
      status: roadmap.status,
      createdAt: time,
      updatedAt: time,
    })
    for (const t of tasks) transaction.set(taskRef(uid, t.id), newTaskData(t.fields))
    return 'created'
  })
}

/**
 * Adds template tasks to a roadmap that exists (new checklist items, D30), in one transaction. A task already there
 * (added from another device) is left as it is. Returns the tasks written, as they will be stored.
 */
export async function addTemplateTasks(uid: string, roadmapId: string, tasks: readonly PlannedRecord[], now: () => number = Date.now): Promise<StoredTask[]> {
  for (const t of tasks) {
    checkTask(t.id, t.fields)
    if (t.fields.roadmapId !== roadmapId) throw new TaskValidationError([{ field: 'roadmapId', message: 'Not a valid task.' }])
  }
  return runTransaction(db(), async (transaction) => {
    const roadmap = await transaction.get(roadmapRef(uid, roadmapId))
    if (!roadmap.exists()) throw new RoadmapValidationError(['missing'])
    const found = await Promise.all(tasks.map((t) => transaction.get(taskRef(uid, t.id))))
    const missing = tasks.filter((_, i) => !found[i].exists())
    for (const t of missing) transaction.set(taskRef(uid, t.id), newTaskData(t.fields))
    const time = now()
    return missing.map((t) => localNewTask(t.id, t.fields, time))
  })
}

/**
 * Creates an own task with a new random ID, in a transaction that refuses an ID already used (then tries another).
 * Returns the task as it will be stored.
 */
export async function createCustomTask(uid: string, fields: TaskFields, random: () => number = Math.random, now: () => number = Date.now): Promise<StoredTask> {
  if (fields.origin !== 'custom') throw new TaskValidationError([{ field: 'origin', message: 'Not a valid task.' }])
  for (let attempt = 0; attempt < CUSTOM_ID_ATTEMPTS; attempt++) {
    const id = newCustomTaskId(random)
    checkTask(id, fields)
    const ref = taskRef(uid, id)
    const made = await runTransaction(db(), async (transaction) => {
      const snapshot = await transaction.get(ref)
      if (snapshot.exists()) return false
      transaction.set(ref, newTaskData(fields))
      return true
    })
    if (made) return localNewTask(id, fields, now())
  }
  throw new TaskIdError()
}

/** Archive (set the server's time), restore (clear it), or leave as it is. */
export type ArchiveChange = 'archive' | 'restore' | null

export interface TaskUpdate {
  /** The keys sent, besides `version` and `updatedAt`. Empty when nothing changed (and nothing was sent). */
  changed: string[]
  /** The task as stored now (times are local estimates until it is read again). */
  task: StoredTask
}

/**
 * Saves a task (D29). `next` is the whole set of fields as they should be; `shownVersion` is the version the page
 * showed. In one transaction: read the task; if its version is not the one shown, nothing is written and a
 * TaskConflictError carries the latest; otherwise only the keys that differ are sent, with `version` + 1, the
 * server's time as `updatedAt`, `completedAt` set when the status becomes Completed (kept while it stays Completed,
 * cleared otherwise) and `archivedAt` set or cleared when asked. Nothing is sent when nothing changed.
 */
export async function updateTask(
  uid: string,
  id: string,
  next: TaskFields,
  shownVersion: number,
  archive: ArchiveChange = null,
  now: () => number = Date.now,
): Promise<TaskUpdate> {
  checkTask(id, next)
  const ref = taskRef(uid, id)
  return runTransaction(db(), async (transaction) => {
    const snapshot = await transaction.get(ref)
    if (!snapshot.exists()) throw new TaskNotFoundError(id)
    const stored = toStoredTask(id, snapshot.data())
    if (stored.version !== shownVersion) throw new TaskConflictError(stored)
    const fixed = FIXED_TASK_FIELDS.filter((key) => next[key] !== stored[key])
    if (fixed.length > 0) throw new TaskValidationError(fixed.map((field) => ({ field, message: 'Not a valid task.' })))

    const changedFields = TASK_FIELD_KEYS.filter((key) => next[key] !== stored[key])
    const data: Record<string, unknown> = Object.fromEntries(changedFields.map((key) => [key, next[key]]))
    const time = serverTimestamp()
    const at = now()
    const result: StoredTask = { ...stored, ...pickFields(next) }

    if (next.status === 'completed' && stored.status !== 'completed') {
      data.completedAt = time
      result.completedAt = at
    } else if (next.status !== 'completed' && stored.completedAt !== null) {
      data.completedAt = null
      result.completedAt = null
    }
    if (archive === 'archive' && stored.archivedAt === null) {
      data.archivedAt = time
      result.archivedAt = at
    } else if (archive === 'restore' && stored.archivedAt !== null) {
      data.archivedAt = null
      result.archivedAt = null
    }

    const changed = Object.keys(data)
    if (changed.length === 0) return { changed, task: stored }
    transaction.update(ref, { ...data, version: stored.version + 1, updatedAt: time })
    return { changed, task: { ...result, version: stored.version + 1, updatedAt: at } }
  })
}

/** Deletes an own task. Template tasks are never deleted (they are marked Not applicable instead). */
export async function deleteCustomTask(uid: string, id: string): Promise<void> {
  if (!CUSTOM_TASK_ID_PATTERN.test(id)) throw new TaskValidationError([{ field: 'id', message: 'Only your own tasks can be deleted.' }])
  await deleteDoc(taskRef(uid, id))
}

/** What "Update my roadmap" may change on the roadmap record. */
export type RoadmapChange = Partial<Pick<RoadmapFields, 'degreeLevel' | 'track' | 'countryCode' | 'templateVersion'>>

/**
 * Brings the roadmap's planning details (and template version) up to date: only the keys that differ are sent, with
 * the server's time as `updatedAt`; the fields that identify the roadmap are never sent. Returns the keys sent.
 */
export async function updateRoadmap(uid: string, saved: RoadmapFields, change: RoadmapChange): Promise<(keyof RoadmapChange)[]> {
  const next: RoadmapFields = { ...saved, ...change }
  const problems = roadmapProblems(saved.templateId, next)
  if (problems.length > 0) throw new RoadmapValidationError(problems)
  const keys = (['degreeLevel', 'track', 'countryCode', 'templateVersion'] as const).filter((key) => key in change && next[key] !== saved[key])
  if (keys.length === 0) return []
  await updateDoc(roadmapRef(uid, saved.templateId), { ...Object.fromEntries(keys.map((key) => [key, next[key]])), updatedAt: serverTimestamp() })
  return keys
}
