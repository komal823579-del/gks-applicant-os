import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { errorCode, MESSAGES } from '../auth/messages'
import { session } from '../auth/session'
import { SAVED_MAX, savedChoicesProblems, type SavedChoices, type SavedProblem } from '../domain/saved'
import {
  createSaved,
  listSaved,
  removeSaved,
  SAVED_CHOICE_KEYS,
  SavedValidationError,
  targetId,
  updateSavedChoices,
  type CreateResult,
  type SavedKind,
  type SavedTarget,
  type StoredSavedDepartment,
  type StoredSavedUniversity,
} from './savedRepository'
import { PROFILE_MESSAGES, SAVE_SLOW_MS } from './useProfileRecord'

/**
 * The signed-in person's saved universities and departments, held in memory for this tab (docs/phase-2/stage-3-plan.md
 * §4). Both lists are read once per account; the Save buttons on the public pages, My universities and the dashboard
 * all share them, so a save on one shows on the others at once.
 *
 * Everything held here belongs to one account: it is emptied as soon as the session's account changes or signs out
 * (src/workspace/auth/session.ts; Stage 1 plan §7), and answers that arrive late for an account no longer signed in
 * are dropped. Nothing is written to the device.
 */

export type { SavedKind } from './savedRepository'

/** A saved entry as the pages see it. */
export interface SavedEntry extends SavedChoices {
  kind: SavedKind
  /** The university's ID, or the department's. */
  id: string
  /** The university; for a department, the one it belongs to. */
  universityId: string
  /** The GKS year of the University Information it was saved from. */
  applicationYear: number
  /** Milliseconds since 1970: the server's time when read, this device's time for a change made here since. */
  createdAt: number
  updatedAt: number
}

export interface SavedLists {
  universities: SavedEntry[]
  departments: SavedEntry[]
}

export type SavedListLoad = { state: 'loading' } | { state: 'error'; message: string } | ({ state: 'loaded' } & SavedLists)

export type SaveEntryResult = { ok: true; outcome: CreateResult['outcome'] } | { ok: false; message: string }
export type UpdateEntryResult = { ok: true; changed: (keyof SavedChoices)[] } | { ok: false; message: string; problems?: SavedProblem[] }
export type RemoveEntryResult = { ok: true } | { ok: false; message: string }

export const SAVED_MESSAGES = {
  loadFailed: 'We couldn’t open your saved universities. Check your connection and try again.',
  loadNoAccess: 'We couldn’t open your saved universities. Sign out, sign in again, and try once more.',
  saveFailed: 'We couldn’t save it. Check your connection and try again.',
  saveNoAccess: 'We couldn’t save it. Sign out, sign in again, and try once more.',
  saveSlow: 'Saving is taking longer than usual. Check your connection, then try again.',
  cantSave: 'This entry can’t be saved.',
  universityLimit: `You’ve saved ${SAVED_MAX} universities, the most the app keeps. Remove one in My universities to save another.`,
  departmentLimit: `You’ve saved ${SAVED_MAX} departments, the most the app keeps. Remove one in My universities to save another.`,
  offline: MESSAGES.offline,
  sessionEnded: MESSAGES.sessionEnded,
  editFailed: PROFILE_MESSAGES.saveFailed,
  editNoAccess: 'We couldn’t save your changes. Sign out, sign in again, and try once more.',
  editOffline: PROFILE_MESSAGES.offline,
  editSlow: PROFILE_MESSAGES.saveSlow,
  fixFields: PROFILE_MESSAGES.fixFields,
  gone: 'This entry isn’t saved any more, perhaps removed on another device. Reload the page to see your list.',
  removeFailed: 'We couldn’t remove it. Check your connection and try again.',
  removeNoAccess: 'We couldn’t remove it. Sign out, sign in again, and try once more.',
  removeSlow: 'Removing is taking longer than usual. Check your connection, then try again.',
} as const

const LOADING: SavedListLoad = { state: 'loading' }

function offline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

function noAccess(error: unknown): boolean {
  const code = errorCode(error)
  return code === 'permission-denied' || code === 'unauthenticated'
}

function loadMessage(error: unknown): string {
  if (noAccess(error)) return SAVED_MESSAGES.loadNoAccess
  if (errorCode(error) === 'unavailable' && offline()) return SAVED_MESSAGES.offline
  return SAVED_MESSAGES.loadFailed
}

/** A Firestore time as milliseconds; 0 when it is missing (it never is in a record the rules accepted). */
function millis(value: unknown): number {
  const time = value as { toMillis?: () => number } | null | undefined
  return typeof time?.toMillis === 'function' ? time.toMillis() : 0
}

function fromStored(kind: SavedKind, record: StoredSavedUniversity | StoredSavedDepartment): SavedEntry {
  return {
    kind,
    id: kind === 'department' ? (record as StoredSavedDepartment).departmentId : record.universityId,
    universityId: record.universityId,
    applicationYear: record.applicationYear,
    status: record.status,
    priority: record.priority,
    privateNote: record.privateNote,
    createdAt: millis(record.createdAt),
    updatedAt: millis(record.updatedAt),
  }
}

/** The person's choices on an entry. */
export function choicesOf(entry: SavedEntry): SavedChoices {
  return { status: entry.status, priority: entry.priority, privateNote: entry.privateNote }
}

/** The entry saved for this ID, if the lists are loaded and it is there. */
export function findEntry(load: SavedListLoad, kind: SavedKind, id: string): SavedEntry | undefined {
  if (load.state !== 'loaded') return undefined
  return (kind === 'university' ? load.universities : load.departments).find((e) => e.id === id)
}

const SLOW = Symbol('slow')

/** The work's result, or SLOW once it has taken SAVE_SLOW_MS. The work itself goes on and still updates the lists. */
async function unlessSlow<T>(work: Promise<T>): Promise<T | typeof SLOW> {
  // Marked as handled: a failure after the page was told "slow" has nobody left to tell.
  work.catch(() => {})
  let timer: ReturnType<typeof setTimeout> | undefined
  const slow = new Promise<typeof SLOW>((resolve) => {
    timer = setTimeout(() => resolve(SLOW), SAVE_SLOW_MS)
  })
  try {
    return await Promise.race([work, slow])
  } finally {
    clearTimeout(timer)
  }
}

interface Snapshot {
  /** The account the lists belong to; null when none is held. */
  uid: string | null
  load: SavedListLoad
}

export class SavedStore {
  private snapshot: Snapshot = { uid: null, load: LOADING }
  private reading: Promise<void> | null = null
  /** Goes up whenever a read starts or the store is emptied, so an older read's answer is dropped. */
  private generation = 0
  private readonly listeners = new Set<() => void>()

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = (): Snapshot => this.snapshot

  private set(uid: string | null, load: SavedListLoad) {
    this.snapshot = { uid, load }
    this.listeners.forEach((l) => l())
  }

  /** Only the account that is signed in and ready may have its entries read or changed. */
  private signedIn(uid: string): boolean {
    const state = session.getSnapshot()
    return state.status === 'ready' && state.user?.uid === uid
  }

  /** The session changed: holding another account's entries (or any, once signed out) empties the store. */
  sessionChanged(uid: string | null) {
    if (this.snapshot.uid !== null && this.snapshot.uid !== uid) this.clear()
  }

  /** Forgets everything held, and any read still running. */
  clear() {
    this.generation++
    this.reading = null
    this.set(null, LOADING)
  }

  /** Starts reading the account's lists, unless they are read, being read, or could not be read (see reload). */
  open(uid: string) {
    if (!this.signedIn(uid)) return
    if (this.snapshot.uid === uid && (this.reading || this.snapshot.load.state !== 'loading')) return
    void this.read(uid)
  }

  /** Reads the account's lists again. */
  reload(uid: string) {
    if (this.signedIn(uid)) void this.read(uid)
  }

  private read(uid: string): Promise<void> {
    const generation = ++this.generation
    this.set(uid, LOADING)
    const current = () => this.generation === generation && this.snapshot.uid === uid
    const run: Promise<void> = listSaved(uid)
      .then(
        (lists) => {
          if (current())
            this.set(uid, {
              state: 'loaded',
              universities: lists.universities.map((r) => fromStored('university', r)),
              departments: lists.departments.map((r) => fromStored('department', r)),
            })
        },
        (error: unknown) => {
          if (current()) this.set(uid, { state: 'error', message: loadMessage(error) })
        },
      )
      .finally(() => {
        if (this.reading === run) this.reading = null
      })
    this.reading = run
    return run
  }

  /** The account's lists, read first if needed; or why they can't be had. */
  private async lists(uid: string): Promise<SavedLists | { message: string }> {
    if (!this.signedIn(uid)) return { message: SAVED_MESSAGES.sessionEnded }
    if (this.snapshot.uid !== uid || this.snapshot.load.state === 'error' || (this.snapshot.load.state === 'loading' && !this.reading)) void this.read(uid)
    while (this.reading && this.snapshot.uid === uid && this.snapshot.load.state === 'loading') await this.reading
    if (this.snapshot.uid !== uid) return { message: SAVED_MESSAGES.sessionEnded }
    const load = this.snapshot.load
    if (load.state === 'loaded') return load
    return { message: load.state === 'error' ? load.message : SAVED_MESSAGES.loadFailed }
  }

  /** Puts a change into the lists, if they still belong to `uid` and are loaded. */
  private change(uid: string, kind: SavedKind, update: (list: SavedEntry[]) => SavedEntry[]) {
    const load = this.snapshot.load
    if (this.snapshot.uid !== uid || load.state !== 'loaded') return
    const key = kind === 'university' ? 'universities' : 'departments'
    this.set(uid, { ...load, [key]: update(load[key]) })
  }

  private put(uid: string, entry: SavedEntry) {
    this.change(uid, entry.kind, (list) => (list.some((e) => e.id === entry.id) ? list.map((e) => (e.id === entry.id ? entry : e)) : [...list, entry]))
  }

  /**
   * Saves an entry (PRD §19.2): status Interested, no priority, no note. An entry already saved, here or on another
   * device, is left as it is. Refused offline, and beyond SAVED_MAX entries of a kind.
   */
  async save(uid: string, target: SavedTarget): Promise<SaveEntryResult> {
    if (offline()) return { ok: false, message: SAVED_MESSAGES.offline }
    const lists = await this.lists(uid)
    if ('message' in lists) return { ok: false, message: lists.message }
    const id = targetId(target)
    const list = target.kind === 'university' ? lists.universities : lists.departments
    if (list.some((e) => e.id === id)) return { ok: true, outcome: 'existing' }
    if (list.length >= SAVED_MAX) return { ok: false, message: target.kind === 'university' ? SAVED_MESSAGES.universityLimit : SAVED_MESSAGES.departmentLimit }
    try {
      const write = createSaved(uid, target).then((result) => {
        const now = Date.now()
        this.put(
          uid,
          result.outcome === 'existing'
            ? fromStored(target.kind, result.record)
            : { kind: target.kind, id, universityId: target.universityId, applicationYear: target.applicationYear, status: 'interested', priority: null, privateNote: null, createdAt: now, updatedAt: now },
        )
        return result
      })
      const result = await unlessSlow(write)
      if (result === SLOW) return { ok: false, message: SAVED_MESSAGES.saveSlow }
      return { ok: true, outcome: result.outcome }
    } catch (error) {
      if (error instanceof SavedValidationError) return { ok: false, message: SAVED_MESSAGES.cantSave }
      return { ok: false, message: noAccess(error) ? SAVED_MESSAGES.saveNoAccess : SAVED_MESSAGES.saveFailed }
    }
  }

  /**
   * Saves the person's choices for an entry: checked first, then only what changed is sent. Nothing is reported as
   * saved until Firestore has confirmed it; a refused, offline or slow save leaves the page's edits to the page.
   */
  async update(uid: string, kind: SavedKind, id: string, choices: SavedChoices): Promise<UpdateEntryResult> {
    const entry = this.snapshot.uid === uid && this.signedIn(uid) ? findEntry(this.snapshot.load, kind, id) : undefined
    if (!entry) return { ok: false, message: this.signedIn(uid) ? SAVED_MESSAGES.gone : SAVED_MESSAGES.sessionEnded }
    const problems = savedChoicesProblems(choices)
    if (problems.length > 0) return { ok: false, message: SAVED_MESSAGES.fixFields, problems }
    if (offline()) return { ok: false, message: SAVED_MESSAGES.editOffline }
    try {
      const write = updateSavedChoices(uid, kind, id, choices, choicesOf(entry)).then((changed) => {
        if (changed.length > 0) {
          const latest = findEntry(this.snapshot.load, kind, id)
          if (latest && this.snapshot.uid === uid) {
            const sent = Object.fromEntries(SAVED_CHOICE_KEYS.filter((key) => changed.includes(key)).map((key) => [key, choices[key]]))
            this.put(uid, { ...latest, ...sent, updatedAt: Date.now() })
          }
        }
        return changed
      })
      const changed = await unlessSlow(write)
      if (changed === SLOW) return { ok: false, message: SAVED_MESSAGES.editSlow }
      return { ok: true, changed }
    } catch (error) {
      if (error instanceof SavedValidationError) return { ok: false, message: SAVED_MESSAGES.fixFields, problems: error.problems }
      if (errorCode(error) === 'not-found') return { ok: false, message: SAVED_MESSAGES.gone }
      return { ok: false, message: noAccess(error) ? SAVED_MESSAGES.editNoAccess : SAVED_MESSAGES.editFailed }
    }
  }

  /** Removes a saved entry, with its choices and note. */
  async remove(uid: string, kind: SavedKind, id: string): Promise<RemoveEntryResult> {
    if (!this.signedIn(uid)) return { ok: false, message: SAVED_MESSAGES.sessionEnded }
    if (offline()) return { ok: false, message: SAVED_MESSAGES.offline }
    try {
      const write = removeSaved(uid, kind, id).then(() => this.change(uid, kind, (list) => list.filter((e) => e.id !== id)))
      const result = await unlessSlow(write)
      if (result === SLOW) return { ok: false, message: SAVED_MESSAGES.removeSlow }
      return { ok: true }
    } catch (error) {
      return { ok: false, message: noAccess(error) ? SAVED_MESSAGES.removeNoAccess : SAVED_MESSAGES.removeFailed }
    }
  }
}

/** The one saved store of this tab. */
export const savedStore = new SavedStore()

// Nothing held in memory outlives its account (Stage 1 plan §7).
session.subscribe(() => savedStore.sessionChanged(session.getSnapshot().user?.uid ?? null))

/**
 * The account's saved lists for a page or a Save button; the component re-renders when they change. Use it only for
 * the account signed in now (under WorkspaceGate, or once the session is ready).
 */
export function useSavedList(uid: string) {
  const snapshot = useSyncExternalStore(savedStore.subscribe, savedStore.getSnapshot, savedStore.getSnapshot)
  const heldFor = snapshot.uid
  useEffect(() => {
    savedStore.open(uid)
  }, [uid, heldFor])
  const load: SavedListLoad = heldFor === uid ? snapshot.load : LOADING
  const reload = useCallback(() => savedStore.reload(uid), [uid])
  const save = useCallback((target: SavedTarget) => savedStore.save(uid, target), [uid])
  const update = useCallback((kind: SavedKind, id: string, choices: SavedChoices) => savedStore.update(uid, kind, id, choices), [uid])
  const remove = useCallback((kind: SavedKind, id: string) => savedStore.remove(uid, kind, id), [uid])
  return { load, reload, save, update, remove }
}
