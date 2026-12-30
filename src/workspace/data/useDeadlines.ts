import { useMemo } from 'react'
import type { TimelineEvent } from '../../content/model'
import { errorCode } from '../auth/messages'
import { CUSTOM_DEADLINE_MAX, type DeadlineFields, type DeadlineProblem, type DeadlineStatus } from '../domain/deadlines'
import {
  addOfficialDeadline,
  createCustomDeadline,
  DeadlineConflictError,
  deadlineFields,
  DeadlineNotFoundError,
  DeadlineValidationError,
  deleteDeadline,
  loadDeadlines,
  refreshOfficialDate,
  updateDeadline,
  type AddedOfficial,
  type StoredDeadline,
} from './deadlineRepository'
import { RecordStore, useStoreRecords } from './recordStore'
import { SAVE_SLOW_MS } from './useProfileRecord'

/**
 * The person's deadlines and milestones for the workspace pages, the dashboard and the reminders
 * (docs/phase-2/stage-4-plan.md §5): read once per account and kept in memory (src/workspace/data/recordStore.ts).
 *
 * Every change goes through the repository (pages never call Firestore), is refused while offline, says so when it is
 * slow, and is shown as saved only once Firestore has confirmed it, except the quick Done toggle, which shows the new
 * status at once and puts the old one back if saving fails (as for tasks, PRD §19.4). A change made from an older
 * version is refused and the latest is shown (D60).
 */

export const DEADLINE_MESSAGES = {
  loadFailed: 'We couldn’t open your deadlines. Check your connection and try again.',
  noAccess: 'We couldn’t open your deadlines. Sign out, sign in again, and try once more.',
  saveFailed: 'We couldn’t save this change. Try again.',
  saveSlow: 'Saving is taking longer than usual. Check your connection, then try again.',
  offline: 'You’re offline. Nothing was saved: try again when you’re back online.',
  fixFields: 'Some details need a change before they can be saved.',
  conflict: 'This deadline changed on another device.',
  notFound: 'This deadline is no longer in your deadlines.',
  noAccessSave: 'We couldn’t save this change. Sign out, sign in again, and try once more.',
  customLimit: `You have ${CUSTOM_DEADLINE_MAX} of your own deadlines and milestones, the most the app keeps. Delete one to add another.`,
} as const

export const deadlineStore = new RecordStore<StoredDeadline>(loadDeadlines, DEADLINE_MESSAGES)

/** The person's deadlines and milestones: read on first use, then shared until sign-out. */
export function useDeadlineRecords(uid: string) {
  return useStoreRecords(deadlineStore, uid)
}

export type DeadlineWriteFailure = {
  ok: false
  reason: 'offline' | 'slow' | 'invalid' | 'conflict' | 'not-found' | 'limit' | 'no-access' | 'failed'
  message: string
  problems?: DeadlineProblem[]
  /** For a conflict: the deadline as it is now. */
  latest?: StoredDeadline
}
export type DeadlineWriteResult<T> = { ok: true; value: T } | DeadlineWriteFailure

const SLOW = Symbol('slow')

function failure(error: unknown): DeadlineWriteFailure {
  if (error instanceof DeadlineValidationError) {
    // A problem with the record itself (not a field the person typed) has its own plain message.
    const own = error.problems.length > 0 && error.problems.every((p) => p.field === 'id' || p.field === 'kind')
    return { ok: false, reason: 'invalid', message: own ? error.problems[0].message : DEADLINE_MESSAGES.fixFields, problems: error.problems }
  }
  if (error instanceof DeadlineConflictError) return { ok: false, reason: 'conflict', message: DEADLINE_MESSAGES.conflict, latest: error.latest }
  if (error instanceof DeadlineNotFoundError) return { ok: false, reason: 'not-found', message: DEADLINE_MESSAGES.notFound }
  const code = errorCode(error)
  if (code === 'permission-denied' || code === 'unauthenticated') return { ok: false, reason: 'no-access', message: DEADLINE_MESSAGES.noAccessSave }
  return { ok: false, reason: 'failed', message: DEADLINE_MESSAGES.saveFailed }
}

const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false
const OFFLINE: DeadlineWriteFailure = { ok: false, reason: 'offline', message: DEADLINE_MESSAGES.offline }

/**
 * Runs a write: refused while offline; the answer as soon as Firestore gives it, or "slow" after SAVE_SLOW_MS (the
 * write is not cancelled, and what it changes in memory still happens when it finishes).
 */
async function run<T>(write: () => Promise<T>): Promise<DeadlineWriteResult<T>> {
  if (offline()) return OFFLINE
  let timer: ReturnType<typeof setTimeout> | undefined
  const settled = write().then(
    (value): DeadlineWriteResult<T> => ({ ok: true, value }),
    (error: unknown) => failure(error),
  )
  const slow = new Promise<typeof SLOW>((resolve) => {
    timer = setTimeout(() => resolve(SLOW), SAVE_SLOW_MS)
  })
  try {
    const result = await Promise.race([settled, slow])
    return result === SLOW ? { ok: false, reason: 'slow', message: DEADLINE_MESSAGES.saveSlow } : result
  } finally {
    clearTimeout(timer)
  }
}

export interface DeadlineActions {
  /** Follows an official date from the app's timeline (D45). 'existing': it was followed already, and is now shown. */
  addOfficial: (event: TimelineEvent) => Promise<DeadlineWriteResult<AddedOfficial>>
  /** Adds an own deadline or milestone. */
  createOwn: (fields: DeadlineFields) => Promise<DeadlineWriteResult<StoredDeadline>>
  /** Saves a deadline's fields, from the version shown (D60). */
  save: (shown: StoredDeadline, next: DeadlineFields) => Promise<DeadlineWriteResult<StoredDeadline>>
  /** Quick Done / Active: shown at once, put back if saving fails. */
  setStatus: (shown: StoredDeadline, status: DeadlineStatus) => Promise<DeadlineWriteResult<StoredDeadline>>
  /** "Use the new date": the timeline's current date for an official deadline (D45). */
  useNewDate: (shown: StoredDeadline) => Promise<DeadlineWriteResult<StoredDeadline>>
  /** Deletes an own deadline, or stops following an official one. */
  remove: (id: string) => Promise<DeadlineWriteResult<void>>
}

/** The writes, for one account. */
export function deadlineActions(uid: string, now: () => number = Date.now): DeadlineActions {
  /** After a write fails: the latest goes in on a conflict, and a deadline that is gone comes out. */
  const afterError = (id: string, error: unknown): never => {
    if (error instanceof DeadlineConflictError) deadlineStore.put(uid, error.latest)
    if (error instanceof DeadlineNotFoundError) deadlineStore.drop(uid, id)
    throw error
  }
  const saved = (deadline: StoredDeadline) => {
    deadlineStore.put(uid, deadline)
    return deadline
  }

  return {
    addOfficial: (event) =>
      run(async () => {
        const added = await addOfficialDeadline(uid, event, now)
        deadlineStore.put(uid, added.deadline)
        return added
      }),

    createOwn: (fields) => {
      const own = deadlineStore.records(uid)?.filter((d) => d.kind !== 'official').length ?? 0
      if (own >= CUSTOM_DEADLINE_MAX) return Promise.resolve({ ok: false, reason: 'limit', message: DEADLINE_MESSAGES.customLimit })
      return run(() => createCustomDeadline(uid, fields, Math.random, now).then(saved))
    },

    save: (shown, next) =>
      run(() =>
        updateDeadline(uid, shown.id, next, shown.version, now).then(
          (result) => saved(result.deadline),
          (error: unknown) => afterError(shown.id, error),
        ),
      ),

    setStatus: (shown, status) => {
      if (offline()) return Promise.resolve(OFFLINE)
      const optimistic: StoredDeadline = { ...shown, status }
      deadlineStore.put(uid, optimistic)
      return run(() =>
        updateDeadline(uid, shown.id, deadlineFields(optimistic), shown.version, now).then(
          (result) => saved(result.deadline),
          (error: unknown) => {
            // Put the old status back, unless something newer is shown by now.
            if (deadlineStore.record(uid, shown.id) === optimistic) deadlineStore.put(uid, shown)
            return afterError(shown.id, error)
          },
        ),
      )
    },

    useNewDate: (shown) =>
      run(() =>
        refreshOfficialDate(uid, shown.id, shown.version, now).then(
          (result) => saved(result.deadline),
          (error: unknown) => afterError(shown.id, error),
        ),
      ),

    remove: (id) =>
      run(() =>
        deleteDeadline(uid, id).then(() => {
          deadlineStore.drop(uid, id)
        }),
      ),
  }
}

/** The records and the writes for this account. */
export function useDeadlines(uid: string) {
  const { load, reload } = useDeadlineRecords(uid)
  const actions = useMemo(() => deadlineActions(uid), [uid])
  return { load, reload, actions }
}
