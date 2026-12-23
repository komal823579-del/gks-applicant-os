import { collection, deleteDoc, doc, getDocs, runTransaction, serverTimestamp, updateDoc, type DocumentReference, type Timestamp } from 'firebase/firestore'
import { getFirebase } from '../firebase'
import {
  NEW_SAVED_CHOICES,
  PUBLIC_ID_PATTERN,
  SAVED_SCHEMA_VERSION,
  savedChoicesProblems,
  savedContextProblems,
  type SavedChoices,
  type SavedProblem,
} from '../domain/saved'
import { targetId, type SavedKind, type SavedTarget } from '../domain/savedView'

export { targetId, type SavedKind, type SavedTarget } from '../domain/savedView'

/**
 * The person's saved universities and departments (docs/phase-2/stage-3-plan.md §4, PRD §8, §17.2):
 *
 *   users/{uid}/savedUniversities/{universityId}
 *   users/{uid}/savedDepartments/{departmentId}
 *
 * The pages never call Firestore themselves; they go through these functions (PRD §22.3), by way of the saved store
 * (savedStore.ts). firestore.rules accepts a record only from its verified owner, with every key present and valid,
 * the IDs equal to the document ID, server times, and `createdAt`, the IDs and `applicationYear` never changed.
 */

/** A saved university as stored. */
export interface StoredSavedUniversity extends SavedChoices {
  schemaVersion: number
  universityId: string
  applicationYear: number
  createdAt: Timestamp
  updatedAt: Timestamp
}

/** A saved department as stored: the same, plus the department's own ID. */
export interface StoredSavedDepartment extends StoredSavedUniversity {
  departmentId: string
}

/** The keys a person can change on a saved entry. */
export const SAVED_CHOICE_KEYS = ['status', 'priority', 'privateNote'] as const satisfies readonly (keyof SavedChoices)[]

const COLLECTIONS: Record<SavedKind, string> = { university: 'savedUniversities', department: 'savedDepartments' }

/** Refused before sending: the entry or the choices break the rules in src/workspace/domain/saved.ts. */
export class SavedValidationError extends Error {
  readonly problems: SavedProblem[]
  constructor(problems: SavedProblem[]) {
    super(`Saved entry not valid: ${problems.map((p) => p.field).join(', ')}`)
    this.name = 'SavedValidationError'
    this.problems = problems
  }
}

function savedRef(uid: string, kind: SavedKind, id: string): DocumentReference {
  return doc(getFirebase().db, 'users', uid, COLLECTIONS[kind], id)
}

/** Both lists of the person's saved entries, read once (each a `list` of the account's own collection). */
export async function listSaved(uid: string): Promise<{ universities: StoredSavedUniversity[]; departments: StoredSavedDepartment[] }> {
  const { db } = getFirebase()
  const [universities, departments] = await Promise.all([
    getDocs(collection(db, 'users', uid, COLLECTIONS.university)),
    getDocs(collection(db, 'users', uid, COLLECTIONS.department)),
  ])
  return {
    universities: universities.docs.map((d) => d.data() as StoredSavedUniversity),
    departments: departments.docs.map((d) => d.data() as StoredSavedDepartment),
  }
}

/** The checks firestore.rules makes on a new record's IDs and year. */
export function targetProblems(target: SavedTarget): SavedProblem[] {
  const problems = savedContextProblems(targetId(target), target.applicationYear)
  if (target.kind === 'department' && !PUBLIC_ID_PATTERN.test(target.universityId)) problems.push({ field: 'id', message: 'This entry can’t be saved.' })
  return problems
}

/** A new record: every key present, the person's choices at their starting values, both times set by the server. */
export function newSavedData(target: SavedTarget) {
  const common = {
    schemaVersion: SAVED_SCHEMA_VERSION,
    universityId: target.universityId,
    applicationYear: target.applicationYear,
    ...NEW_SAVED_CHOICES,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }
  return target.kind === 'university' ? common : { ...common, departmentId: target.departmentId }
}

export type CreateResult = { outcome: 'created' } | { outcome: 'existing'; record: StoredSavedUniversity | StoredSavedDepartment }

/**
 * Saves an entry if it is not saved yet, in one transaction (PRD §17 uniqueness, §19.2): read, then write only if
 * nothing is there. A second tap, or another tab, finds the record and leaves it as it is (status and note kept).
 */
export async function createSaved(uid: string, target: SavedTarget): Promise<CreateResult> {
  const problems = targetProblems(target)
  if (problems.length > 0) throw new SavedValidationError(problems)
  const ref = savedRef(uid, target.kind, targetId(target))
  return runTransaction(getFirebase().db, async (transaction): Promise<CreateResult> => {
    const snapshot = await transaction.get(ref)
    if (snapshot.exists()) return { outcome: 'existing', record: snapshot.data() as StoredSavedUniversity | StoredSavedDepartment }
    transaction.set(ref, newSavedData(target))
    return { outcome: 'created' }
  })
}

/**
 * Saves the person's choices for an entry. `choices` is the whole set as it should be stored; `saved` is the record
 * as last read, so only what changed is sent, with the server's time as `updatedAt`, and nothing at all when nothing
 * changed. Checked first with the same rules as firestore.rules: nothing is sent if a choice is wrong. The IDs,
 * `applicationYear` and `createdAt` are never sent, so they stay as stored. Returns the keys that were sent.
 */
export async function updateSavedChoices(
  uid: string,
  kind: SavedKind,
  id: string,
  choices: SavedChoices,
  saved: SavedChoices,
): Promise<(keyof SavedChoices)[]> {
  const problems = savedChoicesProblems(choices)
  if (problems.length > 0) throw new SavedValidationError(problems)
  const changed = SAVED_CHOICE_KEYS.filter((key) => choices[key] !== saved[key])
  if (changed.length === 0) return []
  const data = Object.fromEntries(changed.map((key) => [key, choices[key]]))
  await updateDoc(savedRef(uid, kind, id), { ...data, updatedAt: serverTimestamp() })
  return changed
}

/** Removes a saved entry, with its status, priority and private note. */
export async function removeSaved(uid: string, kind: SavedKind, id: string): Promise<void> {
  await deleteDoc(savedRef(uid, kind, id))
}
