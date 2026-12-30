import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { errorCode, MESSAGES } from '../auth/messages'
import { session } from '../auth/session'

/**
 * A list of one account's records (documents, deadlines, reminder records), read once and kept in memory, so the
 * pages, the dashboard and the reminders share one read (docs/phase-2/stage-4-plan.md §3). Built like the roadmap's
 * store (src/workspace/data/useRoadmap.ts): signing out, or another account signing in, clears it (PRD §19.9); an
 * answer for an older read is dropped; a background read never puts back something older than a change made here.
 */

export interface StoredRecord {
  id: string
  /** Records with a version keep the newest one held; records without one (version 0) are always replaced. */
  version?: number
}

export type RecordsLoad<T> = { state: 'loading' } | { state: 'error'; message: string } | { state: 'loaded'; records: readonly T[] }

export interface LoadMessages {
  /** The read failed (often: no connection). */
  loadFailed: string
  /** The service refused the read: the sign-in is no longer valid. */
  noAccess: string
}

const LOADING = { state: 'loading' } as const

export function loadMessage(error: unknown, messages: LoadMessages): string {
  const code = errorCode(error)
  if (code === 'permission-denied' || code === 'unauthenticated') return messages.noAccess
  if (code === 'unavailable' && typeof navigator !== 'undefined' && navigator.onLine === false) return MESSAGES.offline
  return messages.loadFailed
}

export class RecordStore<T extends StoredRecord> {
  private uid: string | null = null
  private load: RecordsLoad<T> = LOADING
  /** Goes up with each new read or account, so an answer for an older read is dropped. */
  private generation = 0
  private reading = false
  /** Goes up with each change made here, so a background read never puts back something older. */
  private revision = 0
  private readonly listeners = new Set<() => void>()
  private readonly loader: (uid: string) => Promise<T[]>
  private readonly messages: LoadMessages

  constructor(loader: (uid: string) => Promise<T[]>, messages: LoadMessages) {
    this.loader = loader
    this.messages = messages
    // Signing out, or another account signing in, clears what was read for the last one.
    session.subscribe(() => this.keepOnly(session.getSnapshot().user?.uid ?? null))
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  snapshot(uid: string): RecordsLoad<T> {
    return this.uid === uid ? this.load : LOADING
  }

  /** The records held for this account, if read. */
  records(uid: string): readonly T[] | null {
    return this.uid === uid && this.load.state === 'loaded' ? this.load.records : null
  }

  /** One record held for this account, if read. */
  record(uid: string, id: string): T | undefined {
    return this.records(uid)?.find((r) => r.id === id)
  }

  private set(load: RecordsLoad<T>) {
    this.load = load
    this.listeners.forEach((l) => l())
  }

  private use(uid: string) {
    if (this.uid === uid) return
    this.uid = uid
    this.generation++
    this.reading = false
    this.load = LOADING
  }

  /** Starts the read for this account unless it is read already or being read. */
  ensure(uid: string) {
    this.use(uid)
    if (this.load.state === 'loaded' || this.reading) return
    this.read(uid)
  }

  /** Reads again ("Try again"), showing "loading" meanwhile. */
  reload(uid: string) {
    this.use(uid)
    this.read(uid)
  }

  private read(uid: string) {
    const generation = ++this.generation
    this.reading = true
    if (this.load.state !== 'loading') this.set(LOADING)
    this.loader(uid).then(
      (records) => {
        if (generation !== this.generation) return
        this.reading = false
        this.set({ state: 'loaded', records })
      },
      (error: unknown) => {
        if (generation !== this.generation) return
        this.reading = false
        this.set({ state: 'error', message: loadMessage(error, this.messages) })
      },
    )
  }

  /**
   * Reads again in the background, keeping what is shown until the answer comes. Resolves true when the answer was
   * taken; false when it failed or something changed meanwhile.
   */
  async refresh(uid: string): Promise<boolean> {
    if (this.uid !== uid) return false
    const generation = this.generation
    const revision = this.revision
    try {
      const records = await this.loader(uid)
      if (generation !== this.generation || revision !== this.revision || this.uid !== uid) return false
      this.set({ state: 'loaded', records })
      return true
    } catch {
      return false
    }
  }

  /** Changes the records held for this account (nothing when they are not read). */
  update(uid: string, change: (records: readonly T[]) => readonly T[]) {
    const records = this.records(uid)
    if (!records) return
    this.revision++
    this.set({ state: 'loaded', records: change(records) })
  }

  /** Puts records in, each unless a newer version of it is held already. */
  put(uid: string, ...incoming: T[]) {
    this.update(uid, (records) => {
      let next = [...records]
      for (const record of incoming) {
        const held = next.find((r) => r.id === record.id)
        if (held && (held.version ?? 0) > (record.version ?? 0)) continue
        next = held ? next.map((r) => (r.id === record.id ? record : r)) : [...next, record]
      }
      return next
    })
  }

  drop(uid: string, id: string) {
    this.update(uid, (records) => records.filter((r) => r.id !== id))
  }

  /** Forgets everything unless it belongs to this account (null: nobody is signed in). */
  keepOnly(uid: string | null) {
    if (this.uid === null || this.uid === uid) return
    this.uid = null
    this.generation++
    this.reading = false
    this.revision++
    this.set(LOADING)
  }
}

/** The records of this account in `store`: read on first use, then shared by every page until sign-out. */
export function useStoreRecords<T extends StoredRecord>(store: RecordStore<T>, uid: string): { load: RecordsLoad<T>; reload: () => void } {
  const snapshot = useCallback(() => store.snapshot(uid), [store, uid])
  const load = useSyncExternalStore(store.subscribe, snapshot, snapshot)
  useEffect(() => {
    store.ensure(uid)
  }, [store, uid])
  const reload = useCallback(() => store.reload(uid), [store, uid])
  return { load, reload }
}
