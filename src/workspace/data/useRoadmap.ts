import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import { errorCode, MESSAGES } from '../auth/messages'
import { session } from '../auth/session'
import { getTemplate, ROADMAP_TEMPLATES, type PlannedTask, type RoadmapPlan } from '../domain/roadmapTemplate'
import { CUSTOM_TASK_MAX, type RoadmapFields, type TaskFields, type TaskProblem, type TaskStatus } from '../domain/tasks'
import {
  addTemplateTasks,
  createCustomTask,
  createRoadmap,
  deleteCustomTask,
  loadRoadmapRecords,
  localNewTask,
  TASK_FIELD_KEYS,
  TaskConflictError,
  TaskNotFoundError,
  TaskValidationError,
  updateRoadmap,
  updateTask,
  type ArchiveChange,
  type RoadmapChange,
  type StoredRoadmap,
  type StoredTask,
} from './taskRepository'
import { SAVE_SLOW_MS } from './useProfileRecord'

/**
 * The person's roadmap and tasks for the workspace pages (docs/phase-2/stage-3-plan.md §5). Read once per account
 * (the roadmap records and the whole tasks collection) and kept in memory, so My roadmap, a task page and the
 * dashboard share one read. Signing out, or another account signing in, clears it.
 *
 * Every change goes through the repository (pages never call Firestore), is refused while offline, says so when it is
 * slow, and is shown as saved only once Firestore has confirmed it, except the quick Complete toggle, which shows the
 * new status at once and puts the old one back if saving fails (PRD §19.4).
 */

export interface RoadmapRecords {
  /** The roadmap made from a template the app has, or null when there is none yet. */
  roadmap: StoredRoadmap | null
  tasks: readonly StoredTask[]
}

export type RoadmapRecordsLoad = { state: 'loading' } | { state: 'error'; message: string } | ({ state: 'loaded' } & RoadmapRecords)

export const ROADMAP_MESSAGES = {
  loadFailed: 'We couldn’t open your roadmap. Check your connection and try again.',
  noAccess: 'We couldn’t open your roadmap. Sign out, sign in again, and try once more.',
  saveFailed: 'We couldn’t save this change. Try again.',
  saveSlow: 'Saving is taking longer than usual. Check your connection, then try again.',
  offline: 'You’re offline. Nothing was saved: try again when you’re back online.',
  fixFields: 'Some details need a change before they can be saved.',
  conflict: 'This task changed on another device.',
  notFound: 'This task is no longer in your roadmap.',
  noAccessSave: 'We couldn’t save this change. Sign out, sign in again, and try once more.',
  customLimit: `You have ${CUSTOM_TASK_MAX} of your own tasks, the most the app keeps. Delete one to add another.`,
} as const

export type WriteFailure = {
  ok: false
  reason: 'offline' | 'slow' | 'invalid' | 'conflict' | 'not-found' | 'limit' | 'no-access' | 'failed'
  message: string
  problems?: TaskProblem[]
  /** For a conflict: the task as it is now. */
  latest?: StoredTask
}
export type WriteResult<T> = { ok: true; value: T } | WriteFailure

const LOADING: RoadmapRecordsLoad = { state: 'loading' }

/** The fields of a stored task. */
export function taskFields(task: StoredTask): TaskFields {
  return Object.fromEntries(TASK_FIELD_KEYS.map((key) => [key, task[key]])) as unknown as TaskFields
}

/** The templates whose roadmap records are read. */
const TEMPLATE_IDS = ROADMAP_TEMPLATES.map((t) => t.id)

/** The roadmap the pages show: the one made from a template the app has. */
function pickRoadmap(roadmaps: readonly StoredRoadmap[]): StoredRoadmap | null {
  return roadmaps.find((r) => getTemplate(r.templateId)) ?? null
}

function loadMessage(error: unknown): string {
  const code = errorCode(error)
  if (code === 'permission-denied' || code === 'unauthenticated') return ROADMAP_MESSAGES.noAccess
  if (code === 'unavailable' && typeof navigator !== 'undefined' && navigator.onLine === false) return MESSAGES.offline
  return ROADMAP_MESSAGES.loadFailed
}

/** The records of one account, kept in memory. */
class RoadmapStore {
  private uid: string | null = null
  private load: RoadmapRecordsLoad = LOADING
  /** Goes up with each new read or account, so an answer for an older read is dropped. */
  private generation = 0
  private reading = false
  /** Goes up with each change made here, so a background read never puts back something older. */
  private revision = 0
  private readonly listeners = new Set<() => void>()

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  snapshot(uid: string): RoadmapRecordsLoad {
    return this.uid === uid ? this.load : LOADING
  }

  /** The records held for this account, if read. */
  records(uid: string): RoadmapRecords | null {
    return this.uid === uid && this.load.state === 'loaded' ? this.load : null
  }

  private set(load: RoadmapRecordsLoad) {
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
    loadRoadmapRecords(uid, TEMPLATE_IDS).then(
      ({ roadmaps, tasks }) => {
        if (generation !== this.generation) return
        this.reading = false
        this.set({ state: 'loaded', roadmap: pickRoadmap(roadmaps), tasks })
      },
      (error: unknown) => {
        if (generation !== this.generation) return
        this.reading = false
        this.set({ state: 'error', message: loadMessage(error) })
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
      const { roadmaps, tasks } = await loadRoadmapRecords(uid, TEMPLATE_IDS)
      if (generation !== this.generation || revision !== this.revision || this.uid !== uid) return false
      this.set({ state: 'loaded', roadmap: pickRoadmap(roadmaps), tasks })
      return true
    } catch {
      return false
    }
  }

  /** Changes the records held for this account (nothing when they are not read). */
  update(uid: string, change: (records: RoadmapRecords) => RoadmapRecords) {
    const records = this.records(uid)
    if (!records) return
    this.revision++
    this.set({ state: 'loaded', ...change(records) })
  }

  /** Puts a task in, unless a newer version of it is held already. */
  putTask(uid: string, task: StoredTask) {
    this.update(uid, (r) => {
      const held = r.tasks.find((t) => t.id === task.id)
      if (held && held.version > task.version) return r
      return { ...r, tasks: held ? r.tasks.map((t) => (t.id === task.id ? task : t)) : [...r.tasks, task] }
    })
  }

  dropTask(uid: string, id: string) {
    this.update(uid, (r) => ({ ...r, tasks: r.tasks.filter((t) => t.id !== id) }))
  }

  task(uid: string, id: string): StoredTask | undefined {
    return this.records(uid)?.tasks.find((t) => t.id === id)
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

const store = new RoadmapStore()

// Signing out, or another account signing in, clears what was read for the last one (PRD §19.9).
session.subscribe(() => store.keepOnly(session.getSnapshot().user?.uid ?? null))

/** The records for this account: read on first use, then shared by every page until sign-out. */
export function useRoadmapRecords(uid: string): { load: RoadmapRecordsLoad; reload: () => void } {
  const snapshot = useCallback(() => store.snapshot(uid), [uid])
  const load = useSyncExternalStore(store.subscribe, snapshot, snapshot)
  useEffect(() => {
    store.ensure(uid)
  }, [uid])
  const reload = useCallback(() => store.reload(uid), [uid])
  return { load, reload }
}

const SLOW = Symbol('slow')

function failure(error: unknown): WriteFailure {
  if (error instanceof TaskValidationError) return { ok: false, reason: 'invalid', message: ROADMAP_MESSAGES.fixFields, problems: error.problems }
  if (error instanceof TaskConflictError) return { ok: false, reason: 'conflict', message: ROADMAP_MESSAGES.conflict, latest: error.latest }
  if (error instanceof TaskNotFoundError) return { ok: false, reason: 'not-found', message: ROADMAP_MESSAGES.notFound }
  const code = errorCode(error)
  if (code === 'permission-denied' || code === 'unauthenticated') return { ok: false, reason: 'no-access', message: ROADMAP_MESSAGES.noAccessSave }
  return { ok: false, reason: 'failed', message: ROADMAP_MESSAGES.saveFailed }
}

/**
 * Runs a write: refused while offline; the answer as soon as Firestore gives it, or "slow" after SAVE_SLOW_MS (the
 * write is not cancelled, and what it changes in memory still happens when it finishes).
 */
async function run<T>(write: () => Promise<T>): Promise<WriteResult<T>> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, reason: 'offline', message: ROADMAP_MESSAGES.offline }
  let timer: ReturnType<typeof setTimeout> | undefined
  const settled = write().then(
    (value): WriteResult<T> => ({ ok: true, value }),
    (error: unknown) => failure(error),
  )
  const slow = new Promise<typeof SLOW>((resolve) => {
    timer = setTimeout(() => resolve(SLOW), SAVE_SLOW_MS)
  })
  try {
    const result = await Promise.race([settled, slow])
    return result === SLOW ? { ok: false, reason: 'slow', message: ROADMAP_MESSAGES.saveSlow } : result
  } finally {
    clearTimeout(timer)
  }
}

/** After a task write fails: the latest goes in on a conflict, and a task that is gone comes out. */
function afterTaskError(uid: string, id: string, error: unknown): never {
  if (error instanceof TaskConflictError) store.putTask(uid, error.latest)
  if (error instanceof TaskNotFoundError) store.dropTask(uid, id)
  throw error
}

export interface RoadmapActions {
  /** Creates the roadmap from a plan (PRD §19.3). 'existing': it was there already, and is now shown. */
  createRoadmap: (plan: RoadmapPlan) => Promise<WriteResult<'created' | 'existing'>>
  /** Saves a task's fields, from the version shown (D29); optionally archives or restores it too. */
  saveTask: (shown: StoredTask, next: TaskFields, archive?: ArchiveChange) => Promise<WriteResult<StoredTask>>
  /** Quick Complete / Reopen: shown at once, put back if saving fails (PRD §19.4). */
  setStatus: (shown: StoredTask, status: TaskStatus) => Promise<WriteResult<StoredTask>>
  createOwnTask: (fields: TaskFields) => Promise<WriteResult<StoredTask>>
  deleteOwnTask: (id: string) => Promise<WriteResult<void>>
  /** Adds tasks for checklist items that are new or now apply (D30). */
  addTasks: (roadmapId: string, planned: readonly PlannedTask[]) => Promise<WriteResult<StoredTask[]>>
  /** "Update my roadmap": the planning details (and template version) the roadmap is for. */
  updateRoadmap: (roadmap: StoredRoadmap, change: RoadmapChange) => Promise<WriteResult<StoredRoadmap>>
}

/** The writes, for one account. */
export function roadmapActions(uid: string, now: () => number = Date.now): RoadmapActions {
  return {
    createRoadmap: (plan) =>
      run(async () => {
        const known = new Set(store.records(uid)?.tasks.map((t) => t.id) ?? [])
        // A task already there is never written over.
        const planned = plan.tasks.filter((t) => !known.has(t.id)).map((t) => ({ id: t.id, fields: t.fields }))
        const outcome = await createRoadmap(uid, plan.roadmap, planned)
        if (!(await store.refresh(uid)) && outcome === 'created') {
          const time = now()
          const roadmap: StoredRoadmap = { ...plan.roadmap, schemaVersion: 1, createdAt: time, updatedAt: time }
          store.update(uid, (r) => ({ roadmap, tasks: [...r.tasks, ...planned.map((t) => localNewTask(t.id, t.fields, time))] }))
        }
        return outcome
      }),

    saveTask: (shown, next, archive = null) =>
      run(() =>
        updateTask(uid, shown.id, next, shown.version, archive).then(
          (result) => {
            store.putTask(uid, result.task)
            return result.task
          },
          (error: unknown) => afterTaskError(uid, shown.id, error),
        ),
      ),

    setStatus: (shown, status) => {
      const optimistic: StoredTask = {
        ...shown,
        status,
        notApplicableReason: status === 'not-applicable' ? shown.notApplicableReason : null,
        completedAt: status === 'completed' ? (shown.status === 'completed' ? shown.completedAt : now()) : null,
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve({ ok: false, reason: 'offline', message: ROADMAP_MESSAGES.offline })
      store.putTask(uid, optimistic)
      return run(() =>
        updateTask(uid, shown.id, taskFields(optimistic), shown.version).then(
          (result) => {
            store.putTask(uid, result.task)
            return result.task
          },
          (error: unknown) => {
            // Put the old status back, unless something newer is shown by now.
            if (store.task(uid, shown.id) === optimistic) store.putTask(uid, shown)
            return afterTaskError(uid, shown.id, error)
          },
        ),
      )
    },

    createOwnTask: (fields) => {
      const own = store.records(uid)?.tasks.filter((t) => t.origin === 'custom').length ?? 0
      if (own >= CUSTOM_TASK_MAX) return Promise.resolve({ ok: false, reason: 'limit', message: ROADMAP_MESSAGES.customLimit })
      return run(() =>
        createCustomTask(uid, fields).then((task) => {
          store.putTask(uid, task)
          return task
        }),
      )
    },

    deleteOwnTask: (id) =>
      run(() =>
        deleteCustomTask(uid, id).then(() => {
          store.dropTask(uid, id)
        }),
      ),

    addTasks: (roadmapId, planned) =>
      run(async () => {
        const created = await addTemplateTasks(
          uid,
          roadmapId,
          planned.map((t) => ({ id: t.id, fields: t.fields })),
          now,
        )
        for (const task of created) store.putTask(uid, task)
        // Some were added from another device meanwhile: read them too.
        if (created.length < planned.length) await store.refresh(uid)
        return created
      }),

    updateRoadmap: (roadmap, change) =>
      run(async () => {
        const fields: RoadmapFields = {
          templateId: roadmap.templateId,
          templateVersion: roadmap.templateVersion,
          programme: roadmap.programme,
          applicationYear: roadmap.applicationYear,
          degreeLevel: roadmap.degreeLevel,
          track: roadmap.track,
          countryCode: roadmap.countryCode,
          status: roadmap.status,
        }
        const sent = await updateRoadmap(uid, fields, change)
        const next: StoredRoadmap = sent.length > 0 ? { ...roadmap, ...change, updatedAt: now() } : roadmap
        store.update(uid, (r) => ({ ...r, roadmap: next }))
        return next
      }),
  }
}

/** The records and the writes for this account. */
export function useRoadmap(uid: string) {
  const { load, reload } = useRoadmapRecords(uid)
  const actions = useMemo(() => roadmapActions(uid), [uid])
  return { load, reload, actions }
}
