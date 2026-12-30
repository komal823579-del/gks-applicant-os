import { beforeEach, describe, expect, it, vi } from 'vitest'
import { kstAt, kstDay, kstMonth } from '../../content/kst'
import type { TimelineEvent } from '../../content/model'
import { DEADLINE_KEYS, type DeadlineFields } from '../domain/deadlines'
import { deadlineFromEvent } from '../domain/officialDeadlines'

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
    getDocs: vi.fn(async (ref: { path: string }) => ({
      docs: [...fake.docs.keys()].filter((p) => p.startsWith(`${ref.path}/`) && !p.slice(ref.path.length + 1).includes('/')).map(snap),
    })),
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
const repo = await import('./deadlineRepository')
const { addOfficialDeadline, createCustomDeadline, deleteDeadline, loadDeadlines, refreshOfficialDate, updateDeadline } = repo

const event = (date: TimelineEvent['date'], p: Partial<TimelineEvent> = {}): TimelineEvent => ({
  id: 'u27-final-choice',
  program: 'gks-u',
  year: 2027,
  layer: 'current',
  phase: 'post-selection',
  title: 'Choose your final university on My Page',
  date,
  track: 'embassy',
  sourceIds: ['S2', 'S1'],
  verification: 'confirmed',
  ...p,
})
const EVENT = event(kstAt('2026-12-29', '18:00', 'By 29 December 2026, 18:00'))
const OFFICIAL_ID = 'official--u27-final-choice'
const path = (id: string) => `users/alice/deadlines/${id}`

const own = (p: Partial<DeadlineFields> = {}): DeadlineFields => ({
  kind: 'personal',
  title: 'Book the apostille appointment',
  description: null,
  dueDate: '2027-01-15',
  dueTime: null,
  timezone: 'Asia/Kolkata',
  eventId: null,
  sourceId: null,
  programme: null,
  applicationYear: null,
  track: null,
  countryCode: null,
  institutionId: null,
  relatedTaskId: null,
  relatedDocumentId: null,
  status: 'active',
  reminderEnabled: true,
  ...p,
})

/** A random source that gives these IDs in turn ("custom-" + 12 copies of one letter). */
function ids(...letters: string[]) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  const values = letters.flatMap((l) => Array(12).fill(chars.indexOf(l) / chars.length + 0.0001))
  return () => values.shift() ?? 0
}

/** Stores a deadline as Firestore would hold it, and returns it as the app holds it. */
function seed(id: string, fields: DeadlineFields, extra: Record<string, unknown> = {}) {
  fake.docs.set(path(id), { schemaVersion: 1, ...fields, version: 3, createdAt: fake.stamp(1), updatedAt: fake.stamp(2), ...extra })
  return repo.toStoredDeadline(id, fake.docs.get(path(id))!)
}

beforeEach(() => {
  vi.clearAllMocks()
  fake.docs.clear()
  fake.writes.clear()
  fake.resetClock()
  fake.transactions.length = 0
  fake.between = null
})

describe('reading', () => {
  it('reads every deadline with its fields, version and times in milliseconds', async () => {
    seed('custom-aaaaaaaaaaaa', own())
    seed(OFFICIAL_ID, deadlineFromEvent(EVENT), { reminderEnabled: 'yes' })
    const [a, b] = await loadDeadlines('alice')
    expect(a).toEqual({ id: 'custom-aaaaaaaaaaaa', ...own(), schemaVersion: 1, version: 3, createdAt: 1, updatedAt: 2 })
    expect(b).toMatchObject({ id: OFFICIAL_ID, kind: 'official', reminderEnabled: false })
    expect(repo.DEADLINE_FIELD_KEYS).toEqual(DEADLINE_KEYS.filter((k) => !['schemaVersion', 'version', 'createdAt', 'updatedAt'].includes(k)))
  })
})

describe('addOfficialDeadline (D45)', () => {
  it('writes the event’s deadline once, with every key the rules require', async () => {
    const added = await addOfficialDeadline('alice', EVENT, () => 5000, [EVENT])
    expect(added.outcome).toBe('created')
    expect(added.deadline).toEqual({ id: OFFICIAL_ID, ...deadlineFromEvent(EVENT), schemaVersion: 1, version: 1, createdAt: 5000, updatedAt: 5000 })
    const [write] = fake.transactions[0]
    expect(write).toMatchObject({ kind: 'set', path: path(OFFICIAL_ID) })
    expect(Object.keys(write.data).sort()).toEqual([...DEADLINE_KEYS].sort())
    expect(write.data).toMatchObject({ kind: 'official', dueDate: '2026-12-29', dueTime: '18:00', timezone: 'Asia/Seoul', sourceId: 'S2', version: 1, createdAt: fake.SERVER_TIME })
  })

  it('finds it on a second tap, or when another tab added it first, and writes nothing', async () => {
    await addOfficialDeadline('alice', EVENT, () => 5000, [EVENT])
    const again = await addOfficialDeadline('alice', EVENT, () => 6000, [EVENT])
    expect(again.outcome).toBe('existing')
    expect(again.deadline).toMatchObject({ id: OFFICIAL_ID, version: 1, createdAt: 2000 })
    expect(fake.transactions[1]).toEqual([])

    fake.docs.clear()
    fake.between = () => fake.commit([{ kind: 'set', path: path(OFFICIAL_ID), data: { schemaVersion: 1, ...deadlineFromEvent(EVENT), version: 1 } }])
    const raced = await addOfficialDeadline('alice', EVENT, () => 5000, [EVENT])
    expect(raced.outcome).toBe('existing')
    expect(firestore.runTransaction).toHaveBeenCalledTimes(3)
  })

  it('refuses an event the verified timeline doesn’t give with a day', async () => {
    await expect(addOfficialDeadline('alice', EVENT, Date.now, [])).rejects.toBeInstanceOf(repo.DeadlineValidationError)
    const month = event(kstMonth('2027-01', 'Within January'))
    await expect(addOfficialDeadline('alice', month, Date.now, [month])).rejects.toBeInstanceOf(repo.DeadlineValidationError)
    const unverified = event(kstDay('2027-01-07', 'x'), { verification: 'not-verified' })
    await expect(addOfficialDeadline('alice', unverified, Date.now, [unverified])).rejects.toBeInstanceOf(repo.DeadlineValidationError)
    expect(firestore.runTransaction).not.toHaveBeenCalled()
  })
})

describe('createCustomDeadline', () => {
  it('writes an own deadline under a new ID, with every key', async () => {
    const made = await createCustomDeadline('alice', own({ kind: 'milestone' }), ids('b'), () => 7000)
    expect(made).toEqual({ id: 'custom-bbbbbbbbbbbb', ...own({ kind: 'milestone' }), schemaVersion: 1, version: 1, createdAt: 7000, updatedAt: 7000 })
    const [write] = fake.transactions[0]
    expect(write.path).toBe(path('custom-bbbbbbbbbbbb'))
    expect(Object.keys(write.data).sort()).toEqual([...DEADLINE_KEYS].sort())
  })

  it('tries another ID when one is taken, and gives up after a few', async () => {
    seed('custom-aaaaaaaaaaaa', own())
    const made = await createCustomDeadline('alice', own(), ids('a', 'c'))
    expect(made.id).toBe('custom-cccccccccccc')
    await expect(createCustomDeadline('alice', own(), ids('a', 'a', 'a', 'a', 'a'))).rejects.toBeInstanceOf(repo.DeadlineIdError)
  })

  it('checks the fields first, and never makes an official one', async () => {
    await expect(createCustomDeadline('alice', own({ title: '' }))).rejects.toMatchObject({ problems: [{ field: 'title' }] })
    await expect(createCustomDeadline('alice', deadlineFromEvent(EVENT))).rejects.toMatchObject({ problems: [{ field: 'kind' }] })
    expect(firestore.runTransaction).not.toHaveBeenCalled()
  })
})

describe('updateDeadline (D60)', () => {
  it('sends only the keys that changed, with the version up by one and the server’s time', async () => {
    const stored = seed('custom-aaaaaaaaaaaa', own())
    const result = await updateDeadline('alice', stored.id, own({ title: 'Book it', dueTime: '10:00' }), 3, () => 9000)
    expect(result.changed).toEqual(['title', 'dueTime'])
    expect(fake.transactions[0][0]).toEqual({ kind: 'update', path: path(stored.id), data: { title: 'Book it', dueTime: '10:00', version: 4, updatedAt: fake.SERVER_TIME } })
    expect(result.deadline).toMatchObject({ title: 'Book it', dueTime: '10:00', version: 4, updatedAt: 9000 })
    expect(fake.docs.get(path(stored.id))).toMatchObject({ title: 'Book it', version: 4 })
  })

  it('sends nothing when nothing changed', async () => {
    const stored = seed('custom-aaaaaaaaaaaa', own())
    const result = await updateDeadline('alice', stored.id, own(), 3)
    expect(result).toEqual({ changed: [], deadline: stored })
    expect(fake.transactions[0]).toEqual([])
  })

  it('refuses a change made from an older version, carrying the latest', async () => {
    seed('custom-aaaaaaaaaaaa', own({ title: 'Changed elsewhere' }))
    const error = await updateDeadline('alice', 'custom-aaaaaaaaaaaa', own({ title: 'Mine' }), 2).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(repo.DeadlineConflictError)
    expect((error as InstanceType<typeof repo.DeadlineConflictError>).latest).toMatchObject({ title: 'Changed elsewhere', version: 3 })
    expect(fake.docs.get(path('custom-aaaaaaaaaaaa'))).toMatchObject({ title: 'Changed elsewhere' })
  })

  it('says when the deadline is gone', async () => {
    await expect(updateDeadline('alice', 'custom-aaaaaaaaaaaa', own(), 1)).rejects.toBeInstanceOf(repo.DeadlineNotFoundError)
  })

  it('never changes what a deadline is, and on an official one only its status and reminder', async () => {
    seed('custom-aaaaaaaaaaaa', own())
    await expect(updateDeadline('alice', 'custom-aaaaaaaaaaaa', own({ kind: 'milestone' }), 3)).rejects.toMatchObject({ problems: [{ field: 'kind' }] })
    const official = seed(OFFICIAL_ID, deadlineFromEvent(EVENT))
    const fields = repo.deadlineFields(official)
    await expect(updateDeadline('alice', OFFICIAL_ID, { ...fields, dueDate: '2026-12-30' }, 3)).rejects.toMatchObject({ problems: [{ field: 'dueDate' }] })
    await expect(updateDeadline('alice', OFFICIAL_ID, { ...fields, relatedTaskId: 'gksu-2027--x' }, 3)).rejects.toMatchObject({ problems: [{ field: 'relatedTaskId' }] })
    const result = await updateDeadline('alice', OFFICIAL_ID, { ...fields, status: 'completed', reminderEnabled: false }, 3)
    expect(result.changed).toEqual(['status', 'reminderEnabled'])
  })

  it('checks the fields before sending', async () => {
    seed('custom-aaaaaaaaaaaa', own())
    await expect(updateDeadline('alice', 'custom-aaaaaaaaaaaa', own({ dueDate: '2027-02-30' }), 3)).rejects.toMatchObject({ problems: [{ field: 'dueDate' }] })
    expect(firestore.runTransaction).not.toHaveBeenCalled()
  })
})

describe('refreshOfficialDate ("Use the new date", D45)', () => {
  it('takes the timeline’s current date, time and title', async () => {
    seed(OFFICIAL_ID, deadlineFromEvent(EVENT))
    const moved = event(kstDay('2026-12-30', 'By 30 December 2026'), { title: 'Choose your university' })
    const result = await refreshOfficialDate('alice', OFFICIAL_ID, 3, () => 9000, [moved])
    expect(result.changed).toEqual(['title', 'dueDate', 'dueTime'])
    expect(result.deadline).toMatchObject({ title: 'Choose your university', dueDate: '2026-12-30', dueTime: null, version: 4 })
    expect(fake.docs.get(path(OFFICIAL_ID))).toMatchObject({ dueDate: '2026-12-30', dueTime: null, version: 4 })
  })

  it('changes nothing when the date is the same, and refuses when the event is gone', async () => {
    seed(OFFICIAL_ID, deadlineFromEvent(EVENT))
    await expect(refreshOfficialDate('alice', OFFICIAL_ID, 3, Date.now, [EVENT])).resolves.toMatchObject({ changed: [] })
    await expect(refreshOfficialDate('alice', OFFICIAL_ID, 3, Date.now, [])).rejects.toBeInstanceOf(repo.DeadlineValidationError)
    await expect(refreshOfficialDate('alice', OFFICIAL_ID, 2, Date.now, [EVENT])).rejects.toBeInstanceOf(repo.DeadlineConflictError)
  })
})

describe('deleteDeadline', () => {
  it('deletes own deadlines and stops following official ones', async () => {
    seed('custom-aaaaaaaaaaaa', own())
    seed(OFFICIAL_ID, deadlineFromEvent(EVENT))
    await deleteDeadline('alice', 'custom-aaaaaaaaaaaa')
    await deleteDeadline('alice', OFFICIAL_ID)
    expect(fake.docs.size).toBe(0)
  })

  it('refuses anything that isn’t a deadline ID', async () => {
    await expect(deleteDeadline('alice', '../profile')).rejects.toBeInstanceOf(repo.DeadlineValidationError)
    await expect(deleteDeadline('alice', 'official--')).rejects.toBeInstanceOf(repo.DeadlineValidationError)
    expect(firestore.deleteDoc).not.toHaveBeenCalled()
  })
})
