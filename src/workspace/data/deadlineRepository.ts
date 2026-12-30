import { collection, getDocs, type DocumentData } from 'firebase/firestore'
import { getFirebase } from '../firebase'
import type { DeadlineFields } from '../domain/deadlines'

/**
 * Deadlines and milestones (PRD §11, §17.2; docs/phase-2/stage-4-plan.md §5), under the person's own record:
 *
 *   users/{uid}/deadlines/{deadlineId}
 *
 * The pages never call Firestore themselves; they go through these functions (PRD §22.3). Everything is checked with
 * the rules of src/workspace/domain/deadlines.ts before it is sent, and firestore.rules checks the same again.
 * Firestore's times are turned into milliseconds here, so no Firebase type leaves this file.
 *
 * Stage 4 foundation: the stored shape and reading. The writes (add official, add own, update, delete) are added next
 * to these.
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
  const snapshot = await getDocs(collection(getFirebase().db, 'users', uid, 'deadlines'))
  return snapshot.docs.map((d) => toStoredDeadline(d.id, d.data()))
}
