import { collection, deleteDoc, doc, getDocs, runTransaction, serverTimestamp, type DocumentData, type DocumentReference } from 'firebase/firestore'
import { getFirebase } from '../firebase'
import {
  CUSTOM_DOCUMENT_ID_PATTERN,
  DOCUMENT_SCHEMA_VERSION,
  documentProblems,
  newCustomDocumentId,
  type DocumentFields,
  type DocumentProblem,
} from '../domain/documents'

/**
 * The private document tracker (PRD §10, §17.2; docs/phase-2/stage-4-plan.md §4), under the person's own record:
 *
 *   users/{uid}/documents/{documentId}
 *
 * The pages never call Firestore themselves; they go through these functions (PRD §22.3). Everything is checked with
 * the rules of src/workspace/domain/documents.ts before it is sent, and firestore.rules checks the same again: every
 * key present, server times, `version` up by exactly one on each change, `archivedAt` set or cleared only when asked,
 * and the fields that say what a document is never changed. Built like the tasks' repository (taskRepository.ts).
 * Firestore's times are turned into milliseconds here, so no Firebase type leaves this file.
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

/** Fields that say which document a record is: never changed once it is made. */
const FIXED_FIELDS = ['origin', 'setId', 'guideId'] as const satisfies readonly (keyof DocumentFields)[]

/**
 * Fields a guide document takes from the Document Guide (D48): changed only when the person accepts a changed entry
 * (`acceptGuideChange`), never by an ordinary save. The GKS year is the guide's and never changes.
 */
const GUIDE_FIELDS = ['name', 'requirement', 'guideHash'] as const satisfies readonly (keyof DocumentFields)[]

/** What accepting a changed Document Guide entry refreshes (D48): the entry's current name and label, and its fingerprint. */
export type GuideRefresh = Pick<DocumentFields, (typeof GUIDE_FIELDS)[number]>

/** Refused before sending: the fields break the rules in src/workspace/domain/documents.ts. */
export class DocumentValidationError extends Error {
  readonly problems: DocumentProblem[]
  constructor(problems: DocumentProblem[]) {
    super(`Document fields not valid: ${problems.map((p) => p.field).join(', ')}`)
    this.name = 'DocumentValidationError'
    this.problems = problems
  }
}

/** The document changed (on another device, or in another tab) since the page read it (D60). Carries the latest. */
export class DocumentConflictError extends Error {
  readonly latest: StoredDocument
  constructor(latest: StoredDocument) {
    super(`Document ${latest.id} changed: version ${latest.version}`)
    this.name = 'DocumentConflictError'
    this.latest = latest
  }
}

/** The document is not there any more (deleted on another device). */
export class DocumentNotFoundError extends Error {
  readonly id: string
  constructor(id: string) {
    super(`Document ${id} not found`)
    this.name = 'DocumentNotFoundError'
    this.id = id
  }
}

/** Every new own-document ID was already taken: so unlikely it means something else is wrong. */
export class DocumentIdError extends Error {
  constructor() {
    super('No free document ID')
    this.name = 'DocumentIdError'
  }
}

/** How many new IDs an own document tries before giving up. */
export const CUSTOM_DOCUMENT_ID_ATTEMPTS = 5

function db() {
  return getFirebase().db
}

function documentRef(uid: string, id: string): DocumentReference {
  return doc(db(), 'users', uid, 'documents', id)
}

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

/** Only the document's own fields, so nothing else can slip into a write. */
function pickFields(fields: DocumentFields): DocumentFields {
  return Object.fromEntries(DOCUMENT_FIELD_KEYS.map((key) => [key, fields[key]])) as unknown as DocumentFields
}

/** The fields of a stored document. */
export function documentFields(stored: StoredDocument): DocumentFields {
  return pickFields(stored)
}

/** A new document: every key present, version 1, not archived, the server's times. */
export function newDocumentData(fields: DocumentFields) {
  const time = serverTimestamp()
  return { schemaVersion: DOCUMENT_SCHEMA_VERSION, ...pickFields(fields), archivedAt: null, version: 1, createdAt: time, updatedAt: time }
}

/** The document as it will be once a new record is written, with the local time standing in for the server's. */
export function localNewDocument(id: string, fields: DocumentFields, now: number): StoredDocument {
  return { id, ...pickFields(fields), schemaVersion: DOCUMENT_SCHEMA_VERSION, version: 1, archivedAt: null, createdAt: now, updatedAt: now }
}

function check(id: string, fields: DocumentFields) {
  const problems = documentProblems(id, fields)
  if (problems.length > 0) throw new DocumentValidationError(problems)
}

export interface PlannedDocumentRecord {
  id: string
  fields: DocumentFields
}

/**
 * Adds documents from the Document Guide (the starting list, "Add" or "Track"; D47, D61) in one transaction: it reads
 * each one first and writes only those not there yet, so tapping twice, two tabs at once or a document added from
 * another device never makes anything twice or writes over the person's details (Firestore runs the transaction again
 * if another write gets in first). Returns the documents written, as they will be stored.
 */
export async function addDocuments(uid: string, planned: readonly PlannedDocumentRecord[], now: () => number = Date.now): Promise<StoredDocument[]> {
  for (const d of planned) {
    check(d.id, d.fields)
    if (d.fields.origin !== 'guide') throw new DocumentValidationError([{ field: 'origin', message: 'Not a valid document.' }])
  }
  if (new Set(planned.map((d) => d.id)).size !== planned.length) throw new DocumentValidationError([{ field: 'id', message: 'Not a valid document.' }])
  if (planned.length === 0) return []
  return runTransaction(db(), async (transaction) => {
    const found = await Promise.all(planned.map((d) => transaction.get(documentRef(uid, d.id))))
    const missing = planned.filter((_, i) => !found[i].exists())
    for (const d of missing) transaction.set(documentRef(uid, d.id), newDocumentData(d.fields))
    const time = now()
    return missing.map((d) => localNewDocument(d.id, d.fields, time))
  })
}

/**
 * Creates an own document with a new random ID, in a transaction that refuses an ID already used (then tries another).
 * Returns the document as it will be stored.
 */
export async function createCustomDocument(uid: string, fields: DocumentFields, random: () => number = Math.random, now: () => number = Date.now): Promise<StoredDocument> {
  if (fields.origin !== 'custom') throw new DocumentValidationError([{ field: 'origin', message: 'Not a valid document.' }])
  for (let attempt = 0; attempt < CUSTOM_DOCUMENT_ID_ATTEMPTS; attempt++) {
    const id = newCustomDocumentId(random)
    check(id, fields)
    const ref = documentRef(uid, id)
    const made = await runTransaction(db(), async (transaction) => {
      const snapshot = await transaction.get(ref)
      if (snapshot.exists()) return false
      transaction.set(ref, newDocumentData(fields))
      return true
    })
    if (made) return localNewDocument(id, fields, now())
  }
  throw new DocumentIdError()
}

/** Archive (set the server's time), restore (clear it), or leave as it is. */
export type ArchiveChange = 'archive' | 'restore' | null

export interface DocumentUpdate {
  /** The keys sent, besides `version` and `updatedAt`. Empty when nothing changed (and nothing was sent). */
  changed: string[]
  /** The document as stored now (times are local estimates until it is read again). */
  document: StoredDocument
}

/**
 * The shared write of updateDocument and acceptGuideChange: in one transaction, read the document; refuse a version
 * other than the one shown (DocumentConflictError with the latest); work out the next fields from what is stored;
 * refuse a change to what identifies it, and to the guide's own fields unless `guideFields` allows it; then send only
 * the keys that differ, with `version` + 1 and the server's time. Nothing is sent when nothing changed.
 */
async function writeUpdate(
  uid: string,
  id: string,
  shownVersion: number,
  nextOf: (stored: StoredDocument) => DocumentFields,
  archive: ArchiveChange,
  guideFields: boolean,
  now: () => number,
): Promise<DocumentUpdate> {
  const ref = documentRef(uid, id)
  return runTransaction(db(), async (transaction) => {
    const snapshot = await transaction.get(ref)
    if (!snapshot.exists()) throw new DocumentNotFoundError(id)
    const stored = toStoredDocument(id, snapshot.data())
    if (stored.version !== shownVersion) throw new DocumentConflictError(stored)
    const next = pickFields(nextOf(stored))
    check(id, next)
    const locked = [...FIXED_FIELDS, 'applicationYear' as const, ...(stored.origin === 'guide' && !guideFields ? GUIDE_FIELDS : [])]
    const fixed = locked.filter((key) => next[key] !== stored[key])
    if (fixed.length > 0) throw new DocumentValidationError(fixed.map((field) => ({ field, message: 'Not a valid document.' })))

    const changedFields = DOCUMENT_FIELD_KEYS.filter((key) => next[key] !== stored[key])
    const data: Record<string, unknown> = Object.fromEntries(changedFields.map((key) => [key, next[key]]))
    const time = serverTimestamp()
    const at = now()
    const result: StoredDocument = { ...stored, ...next }
    if (archive === 'archive' && stored.archivedAt === null) {
      data.archivedAt = time
      result.archivedAt = at
    } else if (archive === 'restore' && stored.archivedAt !== null) {
      data.archivedAt = null
      result.archivedAt = null
    }

    const changed = Object.keys(data)
    if (changed.length === 0) return { changed, document: stored }
    transaction.update(ref, { ...data, version: stored.version + 1, updatedAt: time })
    return { changed, document: { ...result, version: stored.version + 1, updatedAt: at } }
  })
}

/**
 * Saves a document (D60). `next` is the whole set of fields as they should be; `shownVersion` is the version the page
 * showed. A change made meanwhile on another device is never written over: a DocumentConflictError carries the
 * latest. What identifies the document (origin, set, entry, GKS year) never changes, and a guide document keeps the
 * guide's name, label and fingerprint (see acceptGuideChange). Optionally archives or restores it too.
 */
export async function updateDocument(
  uid: string,
  id: string,
  next: DocumentFields,
  shownVersion: number,
  archive: ArchiveChange = null,
  now: () => number = Date.now,
): Promise<DocumentUpdate> {
  check(id, next)
  return writeUpdate(uid, id, shownVersion, () => next, archive, false, now)
}

/**
 * "Mark as reviewed" for a guide document whose entry changed (D48): takes the entry's current name and label and its
 * new fingerprint, from the version shown. The person's status, dates, steps and note are never touched.
 */
export async function acceptGuideChange(uid: string, id: string, refresh: GuideRefresh, shownVersion: number, now: () => number = Date.now): Promise<DocumentUpdate> {
  return writeUpdate(
    uid,
    id,
    shownVersion,
    (stored) => {
      if (stored.origin !== 'guide') throw new DocumentValidationError([{ field: 'origin', message: 'Not a valid document.' }])
      return { ...pickFields(stored), name: refresh.name, requirement: refresh.requirement, guideHash: refresh.guideHash }
    },
    null,
    true,
    now,
  )
}

/** Deletes an own document. Guide documents are never deleted: they are archived or marked Not applicable. */
export async function deleteCustomDocument(uid: string, id: string): Promise<void> {
  if (!CUSTOM_DOCUMENT_ID_PATTERN.test(id)) throw new DocumentValidationError([{ field: 'id', message: 'Only your own documents can be deleted.' }])
  await deleteDoc(documentRef(uid, id))
}
