import { loadDocuments, type StoredDocument } from './documentRepository'
import { RecordStore, useStoreRecords } from './recordStore'

/**
 * The person's tracked documents for the workspace pages, the dashboard and the reminders
 * (docs/phase-2/stage-4-plan.md §4): read once per account and kept in memory (src/workspace/data/recordStore.ts).
 *
 * Stage 4 foundation: reading. The changes (starting list, add, update, archive, delete) are added here, each going
 * through the repository and putting its result into `documentStore`.
 */

export const DOCUMENT_MESSAGES = {
  loadFailed: 'We couldn’t open your documents. Check your connection and try again.',
  noAccess: 'We couldn’t open your documents. Sign out, sign in again, and try once more.',
} as const

export const documentStore = new RecordStore<StoredDocument>(loadDocuments, DOCUMENT_MESSAGES)

/** The person's documents (archived ones included): read on first use, then shared until sign-out. */
export function useDocumentRecords(uid: string) {
  return useStoreRecords(documentStore, uid)
}
