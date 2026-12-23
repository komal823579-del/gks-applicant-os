import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GKSU_2027_TEMPLATE, planRoadmap } from '../domain/roadmapTemplate'
import { emptyProfileFields } from '../domain/profile'
import { ROADMAP_KEYS, TASK_KEYS, type TaskFields } from '../domain/tasks'

/**
 * No Firebase in unit tests: Firestore is replaced by a small fake kept in memory. Its transactions read, then write
 * everything at once, and run again when a document they read was written in between (as Firestore does).
 */
const fake = vi.hoisted(() => {
  const SERVER_TIME = { sentinel: 'serverTimestamp' }
  const docs = new Map<string, Record<string, unknown>>()
  const writes = new Map<string, number>()
  const stamp = (ms: number) => ({ toMillis: () => ms })
  let clock = 1000
  const resolve = (data: Record<string, unknown>) => {
    const time = stamp(clock)
    return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v === SERVER_TIME ? time : v]))
  }
  const commit = (ops: { kind: 'set' | 'update'; path: string; data: Record<string, unknown> }[]) => {
    clock += 1000
    for (const op of ops) {
      if (op.kind === 'update' && !docs.has(op.path)) throw Object.assign(new Error('not-found'), { code: 'not-found' })
      docs.set(op.path, op.kind === 'set' ? resolve(op.data) : { ...docs.get(op.path), ...resolve(op.data) })
      writes.set(op.path, (writes.get(op.path) ?? 0) + 1)
    }
  }
  return {
    SERVER_TIME,
    resetClock: () => {
      clock = 1000
    },
    docs,
    writes,
    stamp,
    commit,
    /** Runs once between a transaction's reads and its commit (to play another tab writing first). */
    between: null as null | (() => void),
    transactions: [] as { kind: 'set' | 'update'; path: string; data: Record<string, unknown> }[][],
    db: { name: 'fake-db' },
  }
})

vi.mock('../firebase', () => ({ getFirebase: () => ({ db: fake.db }) }))
vi.mock('firebase/firestore', () => {
  const snap = (path: string) => {
    const data = fake.docs.get(path)
    return { exists: () => data !== undefined, data: () => (data ? { ...data } : undefined), id: path.split('/').pop() }
  }
  return {
    doc: vi.fn((_db: unknown, ...path: string[]) => ({ path: path.join('/') })),
    collection: vi.fn((_db: unknown, ...path: string[]) => ({ path: path.join('/') })),
    serverTimestamp: vi.fn(() => fake.SERVER_TIME),
    getDoc: vi.fn(async (ref: { path: string }) => snap(ref.path)),
    getDocs: vi.fn(async (ref: { path: string }) => ({
      docs: [...fake.docs.keys()].filter((p) => p.startsWith(`${ref.path}/`) && !p.slice(ref.path.length + 1).includes('/')).map(snap),
    })),
    updateDoc: vi.fn(async (ref: { path: string }, data: Record<string, unknown>) => fake.commit([{ kind: 'update', path: ref.path, data }])),
    deleteDoc: vi.fn(async (ref: { path: string }) => {
      fake.docs.delete(ref.path)
    }),
    runTransaction: vi.fn(async (_db: unknown, update: (t: unknown) => Promise<unknown>) => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const read = new Map<string, number>()
        const ops: { kind: 'set' | 'update'; path: string; data: Record<string, unknown> }[] = []
        const transaction = {
          get: vi.fn(async (ref: { path: string }) => {
            read.set(ref.path, fake.writes.get(ref.path) ?? 0)
            return snap(ref.path)
          }),
          set: vi.fn((ref: { path: string }, data: Record<string, unknown>) => ops.push({ kind: 'set', path: ref.path, data })),
          update: vi.fn((ref: { path: string }, data: Record<string, unknown>) => ops.push({ kind: 'update', path: ref.path, data })),
        }
        const result = await update(transaction)
        const between = fake.between
        fake.between = null
        between?.()
        if ([...read].some(([path, n]) => (fake.writes.get(path) ?? 0) !== n)) continue
        fake.commit(ops)
        fake.transactions.push(ops)
        return result
      }
      throw Object.assign(new Error('aborted'), { code: 'aborted' })
    }),
  }
})

const firestore = await import('firebase/firestore')
const repo = await import('./taskRepository')
const { createRoadmap, addTemplateTasks, createCustomTask, deleteCustomTask, loadRoadmapRecords, updateRoadmap, updateTask } = repo

const PLAN = planRoadmap(GKSU_2027_TEMPLATE, { ...emptyProfileFields(), track: 'embassy', intendedLevel: 'bachelor', citizenshipCountry: 'IN' })
const PLANNED = PLAN.tasks.map((t) => ({ id: t.id, fields: t.fields }))
const ROADMAP_PATH = 'users/alice/roadmaps/gksu-2027'
const taskPath = (id: string) => `users/alice/tasks/${id}`

const own = (p: Partial<TaskFields> = {}): TaskFields => ({
  roadmapId: null,
  templateItemId: null,
  templateHash: null,
  origin: 'custom',
  title: 'Ask the embassy about photos',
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
  ...p,
})

/** A random source that gives these IDs in turn ("custom-" + 12 copies of one letter). */
function ids(...letters: string[]) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  const values = letters.flatMap((l) => Array(12).fill(chars.indexOf(l) / chars.length + 0.0001))
  return () => values.shift() ?? 0
}

/** Stores a task as Firestore would hold it, and returns it as the app holds it. */
function seed(id: string, fields: TaskFields, extra: Record<string, unknown> = {}) {
  fake.docs.set(taskPath(id), { schemaVersion: 1, ...fields, completedAt: null, archivedAt: null, version: 3, createdAt: fake.stamp(1), updatedAt: fake.stamp(2), ...extra })
  return repo.toStoredTask(id, fake.docs.get(taskPath(id))!)
}

beforeEach(() => {
  vi.clearAllMocks()
  fake.docs.clear()
  fake.writes.clear()
  fake.resetClock()
  fake.transactions.length = 0
  fake.between = null
})

describe('createRoadmap (PRD §19.3)', () => {
  it('writes the roadmap and every planned task in one transaction, with every key the rules require', async () => {
    await expect(createRoadmap('alice', PLAN.roadmap, PLANNED)).resolves.toBe('created')
    expect(firestore.runTransaction).toHaveBeenCalledTimes(1)
    expect(fake.transactions).toHaveLength(1)
    expect(fake.transactions[0]).toHaveLength(PLANNED.length + 1)
    const [roadmapWrite, ...taskWrites] = fake.transactions[0]
    expect(roadmapWrite.path).toBe(ROADMAP_PATH)
    expect(Object.keys(roadmapWrite.data).sort()).toEqual([...ROADMAP_KEYS].sort())
    expect(roadmapWrite.data).toEqual({ ...PLAN.roadmap, schemaVersion: 1, createdAt: fake.SERVER_TIME, updatedAt: fake.SERVER_TIME })
    for (const [i, w] of taskWrites.entries()) {
      expect(w.kind).toBe('set')
      expect(w.path).toBe(taskPath(PLANNED[i].id))
      expect(Object.keys(w.data).sort()).toEqual([...TASK_KEYS].sort())
      expect(w.data).toEqual({
        schemaVersion: 1,
        ...PLANNED[i].fields,
        completedAt: null,
        archivedAt: null,
        version: 1,
        createdAt: fake.SERVER_TIME,
        updatedAt: fake.SERVER_TIME,
      })
    }
  })

  it('creating twice writes nothing the second time', async () => {
    await createRoadmap('alice', PLAN.roadmap, PLANNED)
    const before = new Map(fake.docs)
    await expect(createRoadmap('alice', PLAN.roadmap, PLANNED)).resolves.toBe('existing')
    expect(fake.transactions[1]).toEqual([])
    expect(fake.docs).toEqual(before)
  })

  it('two tabs at once: the one that loses runs again, finds the roadmap and writes nothing', async () => {
    fake.between = () => fake.commit([{ kind: 'set', path: ROADMAP_PATH, data: { ...PLAN.roadmap, schemaVersion: 1 } }])
    await expect(createRoadmap('alice', PLAN.roadmap, PLANNED)).resolves.toBe('existing')
    expect(fake.docs.size).toBe(1)
  })

  it('refuses a roadmap or task the rules would refuse, sending nothing', async () => {
    await expect(createRoadmap('alice', { ...PLAN.roadmap, applicationYear: 1999 }, PLANNED)).rejects.toBeInstanceOf(repo.RoadmapValidationError)
    await expect(createRoadmap('alice', PLAN.roadmap, [{ ...PLANNED[0], id: 'gksu-2027--other' }])).rejects.toBeInstanceOf(repo.TaskValidationError)
    await expect(createRoadmap('alice', PLAN.roadmap, [PLANNED[0], PLANNED[0]])).rejects.toBeInstanceOf(repo.TaskValidationError)
    expect(firestore.runTransaction).not.toHaveBeenCalled()
  })

  it('passes Firestore’s errors on', async () => {
    vi.mocked(firestore.runTransaction).mockRejectedValueOnce(Object.assign(new Error('denied'), { code: 'permission-denied' }))
    await expect(createRoadmap('alice', PLAN.roadmap, PLANNED)).rejects.toMatchObject({ code: 'permission-denied' })
  })
})

describe('loadRoadmapRecords', () => {
  it('reads the roadmap records and all tasks once, with times in milliseconds', async () => {
    await createRoadmap('alice', PLAN.roadmap, PLANNED.slice(0, 2))
    fake.docs.set('users/bob/tasks/custom-bbbbbbbbbbbb', { title: 'Not Alice’s' })
    const records = await loadRoadmapRecords('alice', ['gksu-2027', 'other-2030'])
    expect(firestore.getDoc).toHaveBeenCalledTimes(2)
    expect(firestore.getDoc).toHaveBeenCalledWith({ path: ROADMAP_PATH })
    expect(firestore.getDocs).toHaveBeenCalledTimes(1)
    expect(firestore.getDocs).toHaveBeenCalledWith({ path: 'users/alice/tasks' })
    expect(records.roadmaps).toEqual([{ ...PLAN.roadmap, schemaVersion: 1, createdAt: 2000, updatedAt: 2000 }])
    expect(records.tasks.map((t) => t.id)).toEqual(PLANNED.slice(0, 2).map((t) => t.id))
    expect(records.tasks[0]).toEqual({
      id: PLANNED[0].id,
      ...PLANNED[0].fields,
      schemaVersion: 1,
      version: 1,
      completedAt: null,
      archivedAt: null,
      createdAt: 2000,
      updatedAt: 2000,
    })
  })
})

describe('updateTask (D29)', () => {
  const id = PLANNED[0].id
  const fields = PLANNED[0].fields

  it('sends only the changed keys, version + 1 and the server time', async () => {
    seed(id, fields)
    const next = { ...fields, priority: 'high' as const, dueDate: '2027-01-15', privateNote: 'Ask school' }
    const result = await updateTask('alice', id, next, 3)
    expect(result.changed).toEqual(['priority', 'dueDate', 'privateNote'])
    expect(fake.transactions[0]).toEqual([
      { kind: 'update', path: taskPath(id), data: { priority: 'high', dueDate: '2027-01-15', privateNote: 'Ask school', version: 4, updatedAt: fake.SERVER_TIME } },
    ])
    expect(result.task).toMatchObject({ ...next, id, version: 4, createdAt: 1 })
  })

  it('sets completedAt when a task becomes Completed, keeps it while it stays so, clears it otherwise', async () => {
    seed(id, fields)
    await updateTask('alice', id, { ...fields, status: 'completed' }, 3, null, () => 5)
    expect(fake.transactions[0][0].data).toEqual({ status: 'completed', completedAt: fake.SERVER_TIME, version: 4, updatedAt: fake.SERVER_TIME })
    // Still completed: completedAt is not sent again.
    const again = await updateTask('alice', id, { ...fields, status: 'completed', privateNote: 'Done' }, 4)
    expect(fake.transactions[1][0].data).toEqual({ privateNote: 'Done', version: 5, updatedAt: fake.SERVER_TIME })
    expect(again.task.completedAt).toBe(2000)
    // Reopened: cleared.
    const reopened = await updateTask('alice', id, { ...fields, status: 'in-progress', privateNote: 'Done' }, 5)
    expect(fake.transactions[2][0].data).toEqual({ status: 'in-progress', completedAt: null, version: 6, updatedAt: fake.SERVER_TIME })
    expect(reopened.task.completedAt).toBeNull()
    // Not completed before or after: not sent.
    await updateTask('alice', id, { ...fields, status: 'waiting', privateNote: 'Done' }, 6)
    expect(fake.transactions[3][0].data).toEqual({ status: 'waiting', version: 7, updatedAt: fake.SERVER_TIME })
  })

  it('archives and restores with the server time', async () => {
    seed(id, fields)
    const archived = await updateTask('alice', id, fields, 3, 'archive', () => 9)
    expect(fake.transactions[0][0].data).toEqual({ archivedAt: fake.SERVER_TIME, version: 4, updatedAt: fake.SERVER_TIME })
    expect(archived.task.archivedAt).toBe(9)
    // Archiving again changes nothing.
    await expect(updateTask('alice', id, fields, 4, 'archive')).resolves.toMatchObject({ changed: [] })
    expect(fake.transactions[1]).toEqual([])
    await updateTask('alice', id, fields, 4, 'restore')
    expect(fake.transactions[2][0].data).toEqual({ archivedAt: null, version: 5, updatedAt: fake.SERVER_TIME })
  })

  it('writes nothing when nothing changed', async () => {
    const task = seed(id, fields)
    await expect(updateTask('alice', id, fields, 3)).resolves.toEqual({ changed: [], task })
    expect(fake.transactions[0]).toEqual([])
  })

  it('refuses a change made from an older version, with the latest task', async () => {
    seed(id, fields, { version: 5, status: 'completed', completedAt: fake.stamp(4) })
    const error = await updateTask('alice', id, { ...fields, privateNote: 'Mine' }, 4).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(repo.TaskConflictError)
    expect((error as InstanceType<typeof repo.TaskConflictError>).latest).toMatchObject({ id, version: 5, status: 'completed', completedAt: 4 })
    expect(fake.transactions).toEqual([])
    expect(fake.docs.get(taskPath(id))?.privateNote).toBeNull()
  })

  it('a change that lands between the read and the commit is caught on the retry', async () => {
    seed(id, fields)
    fake.between = () => fake.commit([{ kind: 'update', path: taskPath(id), data: { status: 'waiting', version: 4 } }])
    await expect(updateTask('alice', id, { ...fields, privateNote: 'Mine' }, 3)).rejects.toBeInstanceOf(repo.TaskConflictError)
    expect(fake.docs.get(taskPath(id))).toMatchObject({ status: 'waiting', privateNote: null, version: 4 })
  })

  it('says when the task is gone', async () => {
    await expect(updateTask('alice', id, fields, 1)).rejects.toBeInstanceOf(repo.TaskNotFoundError)
  })

  it('refuses fields the rules would refuse, and never changes what identifies a task', async () => {
    seed(id, fields)
    await expect(updateTask('alice', id, { ...fields, notApplicableReason: 'No' }, 3)).rejects.toMatchObject({ problems: [{ field: 'notApplicableReason' }] })
    await expect(updateTask('alice', id, { ...fields, dueDate: '2027-02-30' }, 3)).rejects.toBeInstanceOf(repo.TaskValidationError)
    await expect(updateTask('alice', id, { ...fields, privateNote: ' padded ' }, 3)).rejects.toBeInstanceOf(repo.TaskValidationError)
    expect(firestore.runTransaction).not.toHaveBeenCalled()
    await expect(updateTask('alice', id, { ...fields, templateItemId: 'elig-age' }, 3)).rejects.toBeInstanceOf(repo.TaskValidationError)
    expect(fake.transactions).toEqual([])
  })

  it('takes only task fields into the write', async () => {
    seed(id, fields)
    await updateTask('alice', id, { ...fields, status: 'waiting', createdAt: 'forged', version: 99, schemaVersion: 7 } as never, 3)
    expect(fake.transactions[0][0].data).toEqual({ status: 'waiting', version: 4, updatedAt: fake.SERVER_TIME })
  })
})

describe('own tasks', () => {
  it('creates one with a new ID, every key present', async () => {
    const task = await createCustomTask('alice', own({ priority: 'medium', dueDate: '2027-01-01' }), ids('a'), () => 7)
    expect(task).toMatchObject({ id: 'custom-aaaaaaaaaaaa', version: 1, createdAt: 7, archivedAt: null, completedAt: null, priority: 'medium' })
    const [write] = fake.transactions[0]
    expect(write.path).toBe(taskPath('custom-aaaaaaaaaaaa'))
    expect(Object.keys(write.data).sort()).toEqual([...TASK_KEYS].sort())
    expect(write.data).toMatchObject({ version: 1, completedAt: null, archivedAt: null, origin: 'custom', requirement: 'personal' })
  })

  it('never takes an ID already used: it tries another', async () => {
    seed('custom-aaaaaaaaaaaa', own({ title: 'Older task' }))
    const task = await createCustomTask('alice', own(), ids('a', 'b'))
    expect(task.id).toBe('custom-bbbbbbbbbbbb')
    expect(fake.docs.get(taskPath('custom-aaaaaaaaaaaa'))?.title).toBe('Older task')
    seed('custom-bbbbbbbbbbbb', own())
    await expect(createCustomTask('alice', own(), ids('a', 'b', 'a', 'b', 'a'))).rejects.toBeInstanceOf(repo.TaskIdError)
  })

  it('a task made as Completed gets completedAt', async () => {
    await createCustomTask('alice', own({ status: 'completed' }), ids('c'))
    expect(fake.transactions[0][0].data.completedAt).toBe(fake.SERVER_TIME)
  })

  it('refuses an own task the rules would refuse', async () => {
    await expect(createCustomTask('alice', own({ title: '' }), ids('a'))).rejects.toBeInstanceOf(repo.TaskValidationError)
    await expect(createCustomTask('alice', own({ requirement: 'required' }), ids('a'))).rejects.toBeInstanceOf(repo.TaskValidationError)
    await expect(createCustomTask('alice', { ...PLANNED[0].fields }, ids('a'))).rejects.toBeInstanceOf(repo.TaskValidationError)
    expect(firestore.runTransaction).not.toHaveBeenCalled()
  })

  it('deletes own tasks only', async () => {
    seed('custom-aaaaaaaaaaaa', own())
    await deleteCustomTask('alice', 'custom-aaaaaaaaaaaa')
    expect(fake.docs.has(taskPath('custom-aaaaaaaaaaaa'))).toBe(false)
    await expect(deleteCustomTask('alice', PLANNED[0].id)).rejects.toBeInstanceOf(repo.TaskValidationError)
    expect(firestore.deleteDoc).toHaveBeenCalledTimes(1)
  })
})

describe('addTemplateTasks (D30)', () => {
  it('adds the missing tasks in one transaction and leaves existing ones alone', async () => {
    await createRoadmap('alice', PLAN.roadmap, PLANNED.slice(0, 1))
    seed(PLANNED[1].id, PLANNED[1].fields, { privateNote: 'Mine' })
    const added = await addTemplateTasks('alice', 'gksu-2027', PLANNED.slice(1, 3), () => 4)
    expect(added.map((t) => t.id)).toEqual([PLANNED[2].id])
    expect(added[0]).toMatchObject({ version: 1, createdAt: 4 })
    expect(fake.transactions[1].map((w) => w.path)).toEqual([taskPath(PLANNED[2].id)])
    expect(fake.docs.get(taskPath(PLANNED[1].id))?.privateNote).toBe('Mine')
  })

  it('needs the roadmap, and tasks of that roadmap', async () => {
    await expect(addTemplateTasks('alice', 'gksu-2027', PLANNED.slice(0, 1))).rejects.toBeInstanceOf(repo.RoadmapValidationError)
    await expect(addTemplateTasks('alice', 'other-2027', PLANNED.slice(0, 1))).rejects.toBeInstanceOf(repo.TaskValidationError)
    expect(fake.transactions).toEqual([])
  })
})

describe('updateRoadmap', () => {
  it('sends only the changed planning details and the server time', async () => {
    await createRoadmap('alice', PLAN.roadmap, [])
    await expect(updateRoadmap('alice', PLAN.roadmap, { track: 'university', degreeLevel: 'bachelor', templateVersion: '2027-01-02' })).resolves.toEqual([
      'track',
      'templateVersion',
    ])
    expect(firestore.updateDoc).toHaveBeenCalledWith({ path: ROADMAP_PATH }, { track: 'university', templateVersion: '2027-01-02', updatedAt: fake.SERVER_TIME })
    await expect(updateRoadmap('alice', PLAN.roadmap, { track: 'embassy' })).resolves.toEqual([])
    expect(firestore.updateDoc).toHaveBeenCalledTimes(1)
  })

  it('refuses details the rules would refuse, and never sends what identifies the roadmap', async () => {
    await expect(updateRoadmap('alice', PLAN.roadmap, { countryCode: 'India' })).rejects.toBeInstanceOf(repo.RoadmapValidationError)
    await updateRoadmap('alice', PLAN.roadmap, { track: null, programme: 'gks-g', applicationYear: 2028 } as never).catch(() => {})
    const sent = vi.mocked(firestore.updateDoc).mock.calls.map((c) => c[1])
    for (const data of sent) {
      expect(data).not.toHaveProperty('programme')
      expect(data).not.toHaveProperty('applicationYear')
      expect(data).not.toHaveProperty('templateId')
      expect(data).not.toHaveProperty('createdAt')
    }
  })
})

describe('the shape of the records', () => {
  it('TASK_FIELD_KEYS and the system keys make up TASK_KEYS', () => {
    expect([...repo.TASK_FIELD_KEYS, 'schemaVersion', 'completedAt', 'archivedAt', 'version', 'createdAt', 'updatedAt'].sort()).toEqual([...TASK_KEYS].sort())
  })
})
