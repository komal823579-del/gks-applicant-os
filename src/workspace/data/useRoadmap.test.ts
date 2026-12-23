import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyProfileFields } from '../domain/profile'
import { GKSU_2027_TEMPLATE, planRoadmap } from '../domain/roadmapTemplate'
import { CUSTOM_TASK_MAX, type TaskFields } from '../domain/tasks'
import type { StoredRoadmap, StoredTask } from './taskRepository'
import { SAVE_SLOW_MS } from './useProfileRecord'

// The hook reaches Firestore only through the repository, replaced here; its error classes and helpers are the real ones.
const repo = vi.hoisted(() => ({
  loadRoadmapRecords: vi.fn(),
  createRoadmap: vi.fn(),
  updateTask: vi.fn(),
  createCustomTask: vi.fn(),
  deleteCustomTask: vi.fn(),
  addTemplateTasks: vi.fn(),
  updateRoadmap: vi.fn(),
}))
vi.mock('./taskRepository', async () => {
  const actual = await vi.importActual<typeof import('./taskRepository')>('./taskRepository')
  return { ...actual, ...repo }
})
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))

const PLAN = planRoadmap(GKSU_2027_TEMPLATE, { ...emptyProfileFields(), track: 'embassy', intendedLevel: 'bachelor', citizenshipCountry: 'IN' })
const ROADMAP: StoredRoadmap = { ...PLAN.roadmap, schemaVersion: 1, createdAt: 1, updatedAt: 1 }
const task = (i: number, p: Partial<StoredTask> = {}): StoredTask => ({
  id: PLAN.tasks[i].id,
  ...PLAN.tasks[i].fields,
  schemaVersion: 1,
  version: 1,
  completedAt: null,
  archivedAt: null,
  createdAt: 1,
  updatedAt: 1,
  ...p,
})
const own = (p: Partial<StoredTask> = {}): StoredTask => ({
  id: 'custom-aaaaaaaaaaaa',
  roadmapId: null,
  templateItemId: null,
  templateHash: null,
  origin: 'custom',
  title: 'Call school',
  description: null,
  stage: 'documents',
  requirement: 'personal',
  needsReview: false,
  status: 'not-started',
  priority: null,
  startDate: null,
  dueDate: null,
  notApplicableReason: null,
  privateNote: null,
  schemaVersion: 1,
  version: 1,
  completedAt: null,
  archivedAt: null,
  createdAt: 1,
  updatedAt: 1,
  ...p,
})

const fbError = (code: string) => Object.assign(new Error(code), { name: 'FirebaseError', code })

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

/** Fresh modules (the store and the session live in modules) and a signed-in Alice. */
async function fresh() {
  vi.resetModules()
  const hooks = await import('./useRoadmap')
  const summary = await import('./useRoadmapSummary')
  const errors = await import('./taskRepository')
  const { session } = await import('../auth/session')
  act(() => {
    session.userChanged({ uid: 'alice', email: 'alice@example.com', emailVerified: true })
    session.setupSucceeded('alice')
  })
  return { ...hooks, ...summary, errors, session }
}

/** Opens the records for Alice, once read. */
async function opened(records: { roadmaps: StoredRoadmap[]; tasks: StoredTask[] }) {
  repo.loadRoadmapRecords.mockResolvedValue(records)
  const m = await fresh()
  const view = renderHook(() => m.useRoadmap('alice'))
  await waitFor(() => expect(view.result.current.load.state).toBe('loaded'))
  return { ...m, view }
}

const loaded = (view: { result: { current: { load: unknown } } }) => {
  const load = view.result.current.load as { state: string; roadmap: StoredRoadmap | null; tasks: StoredTask[] }
  if (load.state !== 'loaded') throw new Error(`not loaded: ${load.state}`)
  return load
}

beforeEach(() => {
  vi.clearAllMocks()
  setOnline(true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('reading (once per account)', () => {
  it('reads the roadmap and tasks once, and shares them between pages', async () => {
    const m = await opened({ roadmaps: [ROADMAP], tasks: [task(0)] })
    expect(repo.loadRoadmapRecords).toHaveBeenCalledWith('alice', ['gksu-2027'])
    expect(loaded(m.view)).toMatchObject({ roadmap: ROADMAP, tasks: [task(0)] })
    const other = renderHook(() => m.useRoadmapSummary('alice'))
    expect(other.result.current.load.state).toBe('loaded')
    m.view.unmount()
    renderHook(() => m.useRoadmapRecords('alice'))
    expect(repo.loadRoadmapRecords).toHaveBeenCalledTimes(1)
  })

  it('shows "loading" until the read answers, and no roadmap when there is none', async () => {
    let answer: (v: unknown) => void = () => {}
    repo.loadRoadmapRecords.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const m = await fresh()
    const { result } = renderHook(() => m.useRoadmapRecords('alice'))
    expect(result.current.load).toEqual({ state: 'loading' })
    await act(async () => answer({ roadmaps: [{ ...ROADMAP, templateId: 'unknown-2030' }], tasks: [] }))
    expect(result.current.load).toEqual({ state: 'loaded', roadmap: null, tasks: [] })
  })

  it('says when it can’t read, and reads again on request', async () => {
    repo.loadRoadmapRecords.mockRejectedValueOnce(fbError('permission-denied'))
    const m = await fresh()
    const { result } = renderHook(() => m.useRoadmapRecords('alice'))
    await waitFor(() => expect(result.current.load).toEqual({ state: 'error', message: m.ROADMAP_MESSAGES.noAccess }))
    repo.loadRoadmapRecords.mockRejectedValueOnce(fbError('unavailable'))
    act(() => result.current.reload())
    expect(result.current.load).toEqual({ state: 'loading' })
    await waitFor(() => expect(result.current.load).toEqual({ state: 'error', message: m.ROADMAP_MESSAGES.loadFailed }))
    repo.loadRoadmapRecords.mockResolvedValueOnce({ roadmaps: [], tasks: [] })
    act(() => result.current.reload())
    await waitFor(() => expect(result.current.load.state).toBe('loaded'))
  })

  it('forgets everything on sign-out and when another account signs in', async () => {
    const m = await opened({ roadmaps: [ROADMAP], tasks: [task(0)] })
    act(() => m.session.userChanged(null))
    expect(m.view.result.current.load).toEqual({ state: 'loading' })
    expect(repo.loadRoadmapRecords).toHaveBeenCalledTimes(1)
    // Bob's page asks for Bob's records: Alice's are not kept.
    repo.loadRoadmapRecords.mockResolvedValue({ roadmaps: [], tasks: [] })
    act(() => m.session.userChanged({ uid: 'bob', email: 'bob@example.com', emailVerified: true }))
    const bob = renderHook(() => m.useRoadmapRecords('bob'))
    await waitFor(() => expect(bob.result.current.load).toEqual({ state: 'loaded', roadmap: null, tasks: [] }))
    expect(repo.loadRoadmapRecords).toHaveBeenLastCalledWith('bob', ['gksu-2027'])
    expect(m.view.result.current.load).toEqual({ state: 'loading' })
  })

  it('drops an answer that comes after the account changed', async () => {
    let answer: (v: unknown) => void = () => {}
    repo.loadRoadmapRecords.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const m = await fresh()
    const alice = renderHook(() => m.useRoadmapRecords('alice'))
    act(() => m.session.userChanged(null))
    await act(async () => answer({ roadmaps: [ROADMAP], tasks: [task(0)] }))
    expect(alice.result.current.load).toEqual({ state: 'loading' })
  })
})

describe('creating the roadmap (PRD §19.3)', () => {
  it('creates it, then shows it as read again', async () => {
    const m = await opened({ roadmaps: [], tasks: [] })
    repo.createRoadmap.mockResolvedValueOnce('created')
    repo.loadRoadmapRecords.mockResolvedValueOnce({ roadmaps: [ROADMAP], tasks: [task(0), task(1)] })
    let result: unknown
    await act(async () => {
      result = await m.view.result.current.actions.createRoadmap(PLAN)
    })
    expect(result).toEqual({ ok: true, value: 'created' })
    const [uid, roadmap, tasks] = repo.createRoadmap.mock.calls[0]
    expect(uid).toBe('alice')
    expect(roadmap).toEqual(PLAN.roadmap)
    expect(tasks).toEqual(PLAN.tasks.map((t) => ({ id: t.id, fields: t.fields })))
    expect(loaded(m.view).roadmap).toEqual(ROADMAP)
  })

  it('when it was there already, shows the one that exists', async () => {
    const m = await opened({ roadmaps: [], tasks: [] })
    repo.createRoadmap.mockResolvedValueOnce('existing')
    repo.loadRoadmapRecords.mockResolvedValueOnce({ roadmaps: [ROADMAP], tasks: [task(0, { status: 'completed' })] })
    let result: unknown
    await act(async () => {
      result = await m.view.result.current.actions.createRoadmap(PLAN)
    })
    expect(result).toEqual({ ok: true, value: 'existing' })
    expect(loaded(m.view).tasks).toEqual([task(0, { status: 'completed' })])
  })

  it('never sends a planned task that is already there', async () => {
    const m = await opened({ roadmaps: [], tasks: [task(0, { privateNote: 'Mine' })] })
    repo.createRoadmap.mockResolvedValueOnce('created')
    repo.loadRoadmapRecords.mockRejectedValueOnce(fbError('unavailable'))
    await act(async () => {
      await m.view.result.current.actions.createRoadmap(PLAN)
    })
    expect(repo.createRoadmap.mock.calls[0][2].map((t: { id: string }) => t.id)).not.toContain(PLAN.tasks[0].id)
    // The read after creating failed: what was written is shown, and the older task kept.
    const records = loaded(m.view)
    expect(records.roadmap).toMatchObject(PLAN.roadmap)
    expect(records.tasks).toHaveLength(PLAN.tasks.length)
    expect(records.tasks[0].privateNote).toBe('Mine')
  })

  it('refuses while offline and reports failures', async () => {
    const m = await opened({ roadmaps: [], tasks: [] })
    setOnline(false)
    await expect(m.view.result.current.actions.createRoadmap(PLAN)).resolves.toEqual({ ok: false, reason: 'offline', message: m.ROADMAP_MESSAGES.offline })
    expect(repo.createRoadmap).not.toHaveBeenCalled()
    setOnline(true)
    repo.createRoadmap.mockRejectedValueOnce(fbError('permission-denied'))
    await expect(m.view.result.current.actions.createRoadmap(PLAN)).resolves.toMatchObject({ ok: false, reason: 'no-access' })
    repo.createRoadmap.mockRejectedValueOnce(fbError('internal'))
    await expect(m.view.result.current.actions.createRoadmap(PLAN)).resolves.toEqual({ ok: false, reason: 'failed', message: m.ROADMAP_MESSAGES.saveFailed })
    expect(loaded(m.view).roadmap).toBeNull()
  })
})

describe('saving a task (D29)', () => {
  it('saves from the version shown and shows the stored result', async () => {
    const m = await opened({ roadmaps: [ROADMAP], tasks: [task(0)] })
    const shown = task(0)
    const next: TaskFields = { ...m.taskFields(shown), priority: 'high' }
    repo.updateTask.mockResolvedValueOnce({ changed: ['priority'], task: { ...shown, priority: 'high', version: 2 } })
    let result: unknown
    await act(async () => {
      result = await m.view.result.current.actions.saveTask(shown, next)
    })
    expect(repo.updateTask).toHaveBeenCalledWith('alice', shown.id, next, 1, null)
    expect(result).toMatchObject({ ok: true, value: { priority: 'high', version: 2 } })
    expect(loaded(m.view).tasks[0]).toMatchObject({ priority: 'high', version: 2 })
  })

  it('archives and restores through the same save', async () => {
    const m = await opened({ roadmaps: [ROADMAP], tasks: [own()] })
    repo.updateTask.mockResolvedValueOnce({ changed: ['archivedAt'], task: own({ archivedAt: 5, version: 2 }) })
    await act(async () => {
      await m.view.result.current.actions.saveTask(own(), m.taskFields(own()), 'archive')
    })
    expect(repo.updateTask).toHaveBeenCalledWith('alice', own().id, m.taskFields(own()), 1, 'archive')
    expect(loaded(m.view).tasks[0].archivedAt).toBe(5)
  })

  it('on a conflict, shows the latest and says so', async () => {
    const m = await opened({ roadmaps: [ROADMAP], tasks: [task(0)] })
    const latest = task(0, { status: 'completed', version: 3 })
    repo.updateTask.mockRejectedValueOnce(new m.errors.TaskConflictError(latest))
    let result: unknown
    await act(async () => {
      result = await m.view.result.current.actions.saveTask(task(0), { ...m.taskFields(task(0)), privateNote: 'Mine' })
    })
    expect(result).toEqual({ ok: false, reason: 'conflict', message: 'This task changed on another device.', latest })
    expect(loaded(m.view).tasks[0]).toEqual(latest)
  })

  it('a task deleted elsewhere goes from the list', async () => {
    const m = await opened({ roadmaps: [ROADMAP], tasks: [own()] })
    repo.updateTask.mockRejectedValueOnce(new m.errors.TaskNotFoundError(own().id))
    let result: unknown
    await act(async () => {
      result = await m.view.result.current.actions.saveTask(own(), m.taskFields(own()))
    })
    expect(result).toMatchObject({ ok: false, reason: 'not-found' })
    expect(loaded(m.view).tasks).toEqual([])
  })

  it('passes field problems on, refuses while offline, says when slow', async () => {
    const m = await opened({ roadmaps: [ROADMAP], tasks: [task(0)] })
    const problems = [{ field: 'dueDate' as const, message: 'Enter a real date.' }]
    repo.updateTask.mockRejectedValueOnce(new m.errors.TaskValidationError(problems))
    await expect(m.view.result.current.actions.saveTask(task(0), m.taskFields(task(0)))).resolves.toEqual({
      ok: false,
      reason: 'invalid',
      message: m.ROADMAP_MESSAGES.fixFields,
      problems,
    })
    setOnline(false)
    await expect(m.view.result.current.actions.saveTask(task(0), m.taskFields(task(0)))).resolves.toMatchObject({ reason: 'offline' })
    setOnline(true)
    vi.useFakeTimers()
    let finish: (v: unknown) => void = () => {}
    repo.updateTask.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    const pending = m.view.result.current.actions.saveTask(task(0), { ...m.taskFields(task(0)), priority: 'low' })
    await vi.advanceTimersByTimeAsync(SAVE_SLOW_MS)
    await expect(pending).resolves.toEqual({ ok: false, reason: 'slow', message: m.ROADMAP_MESSAGES.saveSlow })
    // It still lands: the stored result is shown when it does.
    await act(async () => finish({ changed: ['priority'], task: task(0, { priority: 'low', version: 2 }) }))
    expect(loaded(m.view).tasks[0]).toMatchObject({ priority: 'low', version: 2 })
  })
})

describe('quick Complete / Reopen (PRD §19.4)', () => {
  it('shows the new status at once, then the stored one', async () => {
    const m = await opened({ roadmaps: [ROADMAP], tasks: [task(0)] })
    let finish: (v: unknown) => void = () => {}
    repo.updateTask.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    let pending: Promise<unknown> = Promise.resolve()
    act(() => {
      pending = m.view.result.current.actions.setStatus(task(0), 'completed')
    })
    expect(loaded(m.view).tasks[0].status).toBe('completed')
    expect(repo.updateTask.mock.calls[0][2]).toMatchObject({ status: 'completed', notApplicableReason: null })
    await act(async () => {
      finish({ changed: ['status', 'completedAt'], task: task(0, { status: 'completed', completedAt: 9, version: 2 }) })
      await pending
    })
    expect(loaded(m.view).tasks[0]).toMatchObject({ status: 'completed', completedAt: 9, version: 2 })
  })

  it('puts the old status back if saving fails', async () => {
    const m = await opened({ roadmaps: [ROADMAP], tasks: [task(0, { status: 'in-progress' })] })
    repo.updateTask.mockRejectedValueOnce(fbError('internal'))
    let result: unknown
    await act(async () => {
      result = await m.view.result.current.actions.setStatus(task(0, { status: 'in-progress' }), 'completed')
    })
    expect(result).toMatchObject({ ok: false, reason: 'failed' })
    expect(loaded(m.view).tasks[0]).toEqual(task(0, { status: 'in-progress' }))
  })

  it('on a conflict shows the latest instead', async () => {
    const m = await opened({ roadmaps: [ROADMAP], tasks: [task(0)] })
    const latest = task(0, { status: 'waiting', version: 4 })
    repo.updateTask.mockRejectedValueOnce(new m.errors.TaskConflictError(latest))
    await act(async () => {
      await m.view.result.current.actions.setStatus(task(0), 'completed')
    })
    expect(loaded(m.view).tasks[0]).toEqual(latest)
  })

  it('changes nothing while offline', async () => {
    const m = await opened({ roadmaps: [ROADMAP], tasks: [task(0)] })
    setOnline(false)
    await expect(m.view.result.current.actions.setStatus(task(0), 'completed')).resolves.toMatchObject({ reason: 'offline' })
    expect(loaded(m.view).tasks[0].status).toBe('not-started')
    expect(repo.updateTask).not.toHaveBeenCalled()
  })

  it('clears a Not applicable reason when the status moves on', async () => {
    const shown = task(0, { status: 'not-applicable', notApplicableReason: 'Not me' })
    const m = await opened({ roadmaps: [ROADMAP], tasks: [shown] })
    repo.updateTask.mockResolvedValueOnce({ changed: [], task: shown })
    await act(async () => {
      await m.view.result.current.actions.setStatus(shown, 'completed')
    })
    expect(repo.updateTask.mock.calls[0][2]).toMatchObject({ status: 'completed', notApplicableReason: null })
  })
})

describe('own tasks', () => {
  it('creates one and shows it', async () => {
    const m = await opened({ roadmaps: [], tasks: [] })
    repo.createCustomTask.mockResolvedValueOnce(own())
    await act(async () => {
      await m.view.result.current.actions.createOwnTask(m.taskFields(own()))
    })
    expect(repo.createCustomTask).toHaveBeenCalledWith('alice', m.taskFields(own()))
    expect(loaded(m.view).tasks).toEqual([own()])
  })

  it('stops at the limit, without sending anything', async () => {
    const many = Array.from({ length: CUSTOM_TASK_MAX }, (_, i) => own({ id: `custom-${String(i).padStart(12, '0')}` }))
    const m = await opened({ roadmaps: [], tasks: many })
    await expect(m.view.result.current.actions.createOwnTask(m.taskFields(own()))).resolves.toEqual({
      ok: false,
      reason: 'limit',
      message: m.ROADMAP_MESSAGES.customLimit,
    })
    expect(repo.createCustomTask).not.toHaveBeenCalled()
  })

  it('deletes one', async () => {
    const m = await opened({ roadmaps: [], tasks: [own()] })
    repo.deleteCustomTask.mockResolvedValueOnce(undefined)
    await act(async () => {
      await m.view.result.current.actions.deleteOwnTask(own().id)
    })
    expect(repo.deleteCustomTask).toHaveBeenCalledWith('alice', own().id)
    expect(loaded(m.view).tasks).toEqual([])
  })
})

describe('changes (D30)', () => {
  it('adds new tasks; reads again when some were added elsewhere', async () => {
    const m = await opened({ roadmaps: [ROADMAP], tasks: [task(0)] })
    repo.addTemplateTasks.mockResolvedValueOnce([task(1)])
    repo.loadRoadmapRecords.mockResolvedValueOnce({ roadmaps: [ROADMAP], tasks: [task(0), task(1), task(2)] })
    await act(async () => {
      await m.view.result.current.actions.addTasks('gksu-2027', [PLAN.tasks[1], PLAN.tasks[2]])
    })
    expect(repo.addTemplateTasks.mock.calls[0][2]).toEqual([PLAN.tasks[1], PLAN.tasks[2]].map((t) => ({ id: t.id, fields: t.fields })))
    expect(loaded(m.view).tasks.map((t) => t.id)).toEqual([task(0).id, task(1).id, task(2).id])
  })

  it('updates the roadmap’s details', async () => {
    const m = await opened({ roadmaps: [ROADMAP], tasks: [] })
    repo.updateRoadmap.mockResolvedValueOnce(['track'])
    await act(async () => {
      await m.view.result.current.actions.updateRoadmap(ROADMAP, { track: 'university' })
    })
    expect(repo.updateRoadmap).toHaveBeenCalledWith('alice', PLAN.roadmap, { track: 'university' })
    expect(loaded(m.view).roadmap).toMatchObject({ track: 'university', createdAt: 1 })
  })
})
