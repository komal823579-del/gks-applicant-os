import { vi } from 'vitest'
import type * as Repository from '../../data/taskRepository'
import type { StoredRoadmap, StoredTask } from '../../data/taskRepository'
import { CUSTOM_TASK_ID_PATTERN, roadmapProblems, taskProblems, type RoadmapFields, type TaskFields } from '../../domain/tasks'

/**
 * For the page tests only (never imported by the app): an in-memory stand-in for src/workspace/data/taskRepository.ts
 * that behaves as the real one does against Firestore (versions, conflicts, completedAt and archivedAt, the
 * roadmap made once). The state lives in the test (vi.hoisted), so it outlives vi.resetModules.
 */

export interface FakeState {
  roadmaps: Map<string, StoredRoadmap>
  tasks: Map<string, StoredTask>
  clock: number
  nextId: number
}

export function emptyState(): FakeState {
  return { roadmaps: new Map(), tasks: new Map(), clock: 1000, nextId: 1 }
}

const FIELD_KEYS = [
  'roadmapId',
  'templateItemId',
  'templateHash',
  'origin',
  'title',
  'description',
  'stage',
  'requirement',
  'needsReview',
  'status',
  'priority',
  'startDate',
  'dueDate',
  'notApplicableReason',
  'privateNote',
] as const

const pick = (f: TaskFields): TaskFields => Object.fromEntries(FIELD_KEYS.map((k) => [k, f[k]])) as unknown as TaskFields

/** A stored task with these fields (version 1 unless given). */
export function storedTask(id: string, fields: TaskFields, extra: Partial<StoredTask> = {}): StoredTask {
  return { id, ...pick(fields), schemaVersion: 1, version: 1, completedAt: fields.status === 'completed' ? 1 : null, archivedAt: null, createdAt: 1, updatedAt: 1, ...extra }
}

export function storedRoadmap(fields: RoadmapFields): StoredRoadmap {
  return { ...fields, schemaVersion: 1, createdAt: 1, updatedAt: 1 }
}

/** The repository module, with every write and read on `state` (one account: the tests sign in as Alice). */
export function fakeRepository(state: FakeState, actual: typeof Repository): typeof Repository {
  const tick = () => (state.clock += 1000)
  const check = (id: string, fields: TaskFields) => {
    const problems = taskProblems(id, fields)
    if (problems.length > 0) throw new actual.TaskValidationError(problems)
  }
  const create = (id: string, fields: TaskFields) => {
    const time = tick()
    const task = storedTask(id, fields, { createdAt: time, updatedAt: time, completedAt: fields.status === 'completed' ? time : null })
    state.tasks.set(id, task)
    return { ...task }
  }
  return {
    ...actual,
    loadRoadmapRecords: vi.fn(async (_uid: string, templateIds: readonly string[]) => ({
      roadmaps: templateIds.flatMap((id) => {
        const r = state.roadmaps.get(id)
        return r ? [{ ...r }] : []
      }),
      tasks: [...state.tasks.values()].map((t) => ({ ...t })),
    })),
    createRoadmap: vi.fn(async (_uid: string, roadmap: RoadmapFields, tasks: readonly Repository.PlannedRecord[]) => {
      const problems = roadmapProblems(roadmap.templateId, roadmap)
      if (problems.length > 0) throw new actual.RoadmapValidationError(problems)
      for (const t of tasks) check(t.id, t.fields)
      if (state.roadmaps.has(roadmap.templateId)) return 'existing' as const
      const time = tick()
      state.roadmaps.set(roadmap.templateId, { ...roadmap, schemaVersion: 1, createdAt: time, updatedAt: time })
      for (const t of tasks) create(t.id, t.fields)
      return 'created' as const
    }),
    addTemplateTasks: vi.fn(async (_uid: string, _roadmapId: string, tasks: readonly Repository.PlannedRecord[]) => {
      for (const t of tasks) check(t.id, t.fields)
      return tasks.filter((t) => !state.tasks.has(t.id)).map((t) => create(t.id, t.fields))
    }),
    createCustomTask: vi.fn(async (_uid: string, fields: TaskFields) => {
      const id = `custom-${String(state.nextId++).padStart(12, '0')}`
      check(id, fields)
      return create(id, fields)
    }),
    updateTask: vi.fn(async (_uid: string, id: string, next: TaskFields, shownVersion: number, archive: Repository.ArchiveChange = null) => {
      check(id, next)
      const stored = state.tasks.get(id)
      if (!stored) throw new actual.TaskNotFoundError(id)
      if (stored.version !== shownVersion) throw new actual.TaskConflictError({ ...stored })
      const changed: string[] = FIELD_KEYS.filter((k) => next[k] !== stored[k])
      const time = state.clock + 1000
      const task: StoredTask = { ...stored, ...pick(next) }
      if (next.status === 'completed' && stored.status !== 'completed') {
        task.completedAt = time
        changed.push('completedAt')
      } else if (next.status !== 'completed' && stored.completedAt !== null) {
        task.completedAt = null
        changed.push('completedAt')
      }
      if (archive === 'archive' && stored.archivedAt === null) {
        task.archivedAt = time
        changed.push('archivedAt')
      } else if (archive === 'restore' && stored.archivedAt !== null) {
        task.archivedAt = null
        changed.push('archivedAt')
      }
      if (changed.length === 0) return { changed, task: { ...stored } }
      tick()
      const saved = { ...task, version: stored.version + 1, updatedAt: time }
      state.tasks.set(id, saved)
      return { changed, task: { ...saved } }
    }),
    deleteCustomTask: vi.fn(async (_uid: string, id: string) => {
      if (!CUSTOM_TASK_ID_PATTERN.test(id)) throw new actual.TaskValidationError([{ field: 'id', message: 'Only your own tasks can be deleted.' }])
      state.tasks.delete(id)
    }),
    updateRoadmap: vi.fn(async (_uid: string, saved: RoadmapFields, change: Repository.RoadmapChange) => {
      const keys = (['degreeLevel', 'track', 'countryCode', 'templateVersion'] as const).filter((k) => k in change && change[k] !== saved[k])
      const stored = state.roadmaps.get(saved.templateId)
      if (stored && keys.length > 0) state.roadmaps.set(saved.templateId, { ...stored, ...change, updatedAt: tick() })
      return keys
    }),
  }
}
