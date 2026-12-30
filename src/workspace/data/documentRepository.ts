import { collection, getDocs, type DocumentData } from 'firebase/firestore'
import { getFirebase } from '../firebase'
import type { DocumentFields } from '../domain/documents'

/**
 * The private document tracker (PRD §10, §17.2; docs/phase-2/stage-4-plan.md §4), under the person's own record:
 *
 *   users/{uid}/documents/{documentId}
 *
 * The pages never call Firestore themselves; they go through these functions (PRD §22.3). Everything is checked with
 * the rules of src/workspace/domain/documents.ts before it is sent, and firestore.rules checks the same again.
 * Firestore's times are turned into milliseconds here, so no Firebase type leaves this file.
 *
 * Stage 4 foundation: the stored shape and reading. The writes (starting list, add, update, archive, delete) are
 * added next to these.
 */

/** A document as stored, with its ID. Times in milliseconds since 1970; after a change, a local estimate until read again. */
export interface StoredDocument extends DocumentFields {
  id: string
  schemaVersion: number
  /** Goes up by one with each change; a change made from an older version is refused (as for tasks, D29). */
  version: number
  archivedAt: number | null
  createdAt: number | null
  updatedAt: number | null
}

/** The fields of a document, as `DocumentFields` lists them, in the order of DOCUMENT_KEYS. Only these are ever copied into a write. */
export const DOCUMENT_FIELD_KEYS = [
  'setId',
  'guideId',
  'guideHash',
  'origin',
  'applicationYear',
  'name',
  'customLabel',
  'requirement',
  'needsReview',
  'status',
  'issuingAuthority',
  'issueDate',
  'expiryDate',
  'translationStatus',
  'authenticationStatus',
  'copyStatus',
  'notApplicableReason',
  'privateNote',
] as const satisfies readonly (keyof DocumentFields)[]

function millis(value: unknown): number | null {
  if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') return (value.toMillis as () => number).call(value)
  return null
}

/** A stored document, read from its Firestore document. */
export function toStoredDocument(id: string, data: DocumentData): StoredDocument {
  const fields = Object.fromEntries(DOCUMENT_FIELD_KEYS.map((key) => [key, data[key] ?? null])) as unknown as DocumentFields
  return {
    id,
    ...fields,
    needsReview: data.needsReview === true,
    schemaVersion: data.schemaVersion,
    version: data.version,
    archivedAt: millis(data.archivedAt),
    createdAt: millis(data.createdAt),
    updatedAt: millis(data.updatedAt),
  }
}

/** Every document the person tracks, archived ones included, read once. */
export async function loadDocuments(uid: string): Promise<StoredDocument[]> {
  const snapshot = await getDocs(collection(getFirebase().db, 'users', uid, 'documents'))
  return snapshot.docs.map((d) => toStoredDocument(d.id, d.data()))
}
