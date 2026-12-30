import { loadDeadlines, type StoredDeadline } from './deadlineRepository'
import { RecordStore, useStoreRecords } from './recordStore'

/**
 * The person's deadlines and milestones for the workspace pages, the dashboard and the reminders
 * (docs/phase-2/stage-4-plan.md §5): read once per account and kept in memory (src/workspace/data/recordStore.ts).
 *
 * Stage 4 foundation: reading. The changes (add an official date, add own, update, delete) are added here, each going
 * through the repository and putting its result into `deadlineStore`.
 */

export const DEADLINE_MESSAGES = {
  loadFailed: 'We couldn’t open your deadlines. Check your connection and try again.',
  noAccess: 'We couldn’t open your deadlines. Sign out, sign in again, and try once more.',
} as const

export const deadlineStore = new RecordStore<StoredDeadline>(loadDeadlines, DEADLINE_MESSAGES)

/** The person's deadlines and milestones: read on first use, then shared until sign-out. */
export function useDeadlineRecords(uid: string) {
  return useStoreRecords(deadlineStore, uid)
}
