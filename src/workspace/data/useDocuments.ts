import { useMemo } from 'react'
import { errorCode } from '../auth/messages'
import { CUSTOM_DOCUMENT_MAX, type DocumentFields, type DocumentProblem } from '../domain/documents'
import { guideHash } from '../domain/documentSets'
import type { DocumentGuideEntry } from '../../content/model'
import {
  acceptGuideChange,
  addDocuments,
  createCustomDocument,
  deleteCustomDocument,
  documentFields,
  DocumentConflictError,
  DocumentNotFoundError,
  DocumentValidationError,
  loadDocuments,
  updateDocument,
  type ArchiveChange,
  type PlannedDocumentRecord,
  type StoredDocument,
} from './documentRepository'
import { RecordStore, useStoreRecords } from './recordStore'
import { SAVE_SLOW_MS } from './useProfileRecord'

/**
 * The person's tracked documents for the workspace pages, the dashboard and the reminders
 * (docs/phase-2/stage-4-plan.md §4, D59): read once per account and kept in memory (src/workspace/data/recordStore.ts).
 *
 * Every change goes through the repository (pages never call Firestore), is refused while offline, says so when it is
 * slow, and is shown as saved only once Firestore has confirmed it; its result goes into `documentStore`, so every
 * page shows it at once. Built like the roadmap's writes (useRoadmap.ts).
 */

export const DOCUMENT_MESSAGES = {
  loadFailed: 'We couldn’t open your documents. Check your connection and try again.',
  noAccess: 'We couldn’t open your documents. Sign out, sign in again, and try once more.',
  saveFailed: 'We couldn’t save this change. Try again.',
  saveSlow: 'Saving is taking longer than usual. Check your connection, then try again.',
  offline: 'You’re offline. Nothing was saved: try again when you’re back online.',
  fixFields: 'Some details need a change before they can be saved.',
  conflict: 'This document changed on another device.',
  notFound: 'This document is no longer in your documents.',
  noAccessSave: 'We couldn’t save this change. Sign out, sign in again, and try once more.',
  customLimit: `You have ${CUSTOM_DOCUMENT_MAX} of your own documents, the most the app keeps. Delete one to add another.`,
} as const

export const documentStore = new RecordStore<StoredDocument>(loadDocuments, DOCUMENT_MESSAGES)

/** The person's documents (archived ones included): read on first use, then shared until sign-out. */
export function useDocumentRecords(uid: string) {
  return useStoreRecords(documentStore, uid)
}

export type DocumentWriteFailure = {
  ok: false
  reason: 'offline' | 'slow' | 'invalid' | 'conflict' | 'not-found' | 'limit' | 'no-access' | 'failed'
  message: string
  problems?: DocumentProblem[]
  /** For a conflict: the document as it is now. */
  latest?: StoredDocument
}
export type DocumentWriteResult<T> = { ok: true; value: T } | DocumentWriteFailure

export { documentFields }

const SLOW = Symbol('slow')

function failure(error: unknown): DocumentWriteFailure {
  if (error instanceof DocumentValidationError) return { ok: false, reason: 'invalid', message: DOCUMENT_MESSAGES.fixFields, problems: error.problems }
  if (error instanceof DocumentConflictError) return { ok: false, reason: 'conflict', message: DOCUMENT_MESSAGES.conflict, latest: error.latest }
  if (error instanceof DocumentNotFoundError) return { ok: false, reason: 'not-found', message: DOCUMENT_MESSAGES.notFound }
  const code = errorCode(error)
  if (code === 'permission-denied' || code === 'unauthenticated') return { ok: false, reason: 'no-access', message: DOCUMENT_MESSAGES.noAccessSave }
  return { ok: false, reason: 'failed', message: DOCUMENT_MESSAGES.saveFailed }
}

const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false

/**
 * Runs a write: refused while offline; the answer as soon as Firestore gives it, or "slow" after SAVE_SLOW_MS (the
 * write is not cancelled, and what it changes in memory still happens when it finishes).
 */
async function run<T>(write: () => Promise<T>): Promise<DocumentWriteResult<T>> {
  if (offline()) return { ok: false, reason: 'offline', message: DOCUMENT_MESSAGES.offline }
  let timer: ReturnType<typeof setTimeout> | undefined
  const settled = write().then(
    (value): DocumentWriteResult<T> => ({ ok: true, value }),
    (error: unknown) => failure(error),
  )
  const slow = new Promise<typeof SLOW>((resolve) => {
    timer = setTimeout(() => resolve(SLOW), SAVE_SLOW_MS)
  })
  try {
    const result = await Promise.race([settled, slow])
    return result === SLOW ? { ok: false, reason: 'slow', message: DOCUMENT_MESSAGES.saveSlow } : result
  } finally {
    clearTimeout(timer)
  }
}

export interface DocumentActions {
  /**
   * Adds documents from the Document Guide (the starting list, "Add", "Track"; D47, D61). Documents already held are
   * never sent; one already in Firestore (added on another device) is left as it is and read in. Returns those written.
   */
  addDocuments: (planned: readonly PlannedDocumentRecord[]) => Promise<DocumentWriteResult<StoredDocument[]>>
  /** Saves a document's fields, from the version shown (D60); optionally archives or restores it too. */
  saveDocument: (shown: StoredDocument, next: DocumentFields, archive?: ArchiveChange) => Promise<DocumentWriteResult<StoredDocument>>
  /** "Mark as reviewed" for a changed guide entry (D48): the entry's current name, label and fingerprint. */
  acceptGuideChange: (shown: StoredDocument, entry: DocumentGuideEntry) => Promise<DocumentWriteResult<StoredDocument>>
  createOwnDocument: (fields: DocumentFields) => Promise<DocumentWriteResult<StoredDocument>>
  deleteOwnDocument: (id: string) => Promise<DocumentWriteResult<void>>
}

/** The writes, for one account. */
export function documentActions(uid: string, now: () => number = Date.now): DocumentActions {
  /** After a write to one document fails: the latest goes in on a conflict, and a document that is gone comes out. */
  const afterError = (id: string, error: unknown): never => {
    if (error instanceof DocumentConflictError) documentStore.put(uid, error.latest)
    if (error instanceof DocumentNotFoundError) documentStore.drop(uid, id)
    throw error
  }
  const keep = (id: string) => (write: Promise<{ document: StoredDocument }>) =>
    write.then(
      ({ document }) => {
        documentStore.put(uid, document)
        return document
      },
      (error: unknown) => afterError(id, error),
    )

  return {
    addDocuments: (planned) =>
      run(async () => {
        const held = new Set(documentStore.records(uid)?.map((d) => d.id) ?? [])
        const sending = planned.filter((d) => !held.has(d.id)).map((d) => ({ id: d.id, fields: d.fields }))
        const created = await addDocuments(uid, sending, now)
        documentStore.put(uid, ...created)
        // Some were added from another device meanwhile: read them too.
        if (created.length < sending.length) await documentStore.refresh(uid)
        return created
      }),

    saveDocument: (shown, next, archive = null) => run(() => keep(shown.id)(updateDocument(uid, shown.id, next, shown.version, archive, now))),

    acceptGuideChange: (shown, entry) =>
      run(() => keep(shown.id)(acceptGuideChange(uid, shown.id, { name: entry.name, requirement: entry.requirement, guideHash: guideHash(entry) }, shown.version, now))),

    createOwnDocument: (fields) => {
      const own = documentStore.records(uid)?.filter((d) => d.origin === 'custom').length ?? 0
      if (own >= CUSTOM_DOCUMENT_MAX) return Promise.resolve({ ok: false, reason: 'limit', message: DOCUMENT_MESSAGES.customLimit })
      return run(() =>
        createCustomDocument(uid, fields, Math.random, now).then((created) => {
          documentStore.put(uid, created)
          return created
        }),
      )
    },

    deleteOwnDocument: (id) =>
      run(() =>
        deleteCustomDocument(uid, id).then(() => {
          documentStore.drop(uid, id)
        }),
      ),
  }
}

/** The records and the writes for this account. */
export function useDocuments(uid: string) {
  const { load, reload } = useDocumentRecords(uid)
  const actions = useMemo(() => documentActions(uid), [uid])
  return { load, reload, actions }
}
