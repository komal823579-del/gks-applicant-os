import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_REMINDER_SETTINGS, NOTIFICATION_KEYS, REMINDER_ENTITY, REMINDER_SETTINGS_KEYS, reminderId, type ReminderSettings, type ReminderType } from '../domain/reminders'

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
  type Op = { kind: 'set' | 'update'; path: string; data: Record<string, unknown> }
  const commit = (ops: Op[]) => {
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
    /** Runs once between a transaction's reads and its commit (to play another device writing first). */
    between: null as null | (() => void),
    transactions: [] as Op[][],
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

const repo = await import('./reminderRepository')
const { loadReminderSettings, saveReminderSettings, loadReminderRecords, recordShown, setDismissed } = repo

const SETTINGS_PATH = 'users/alice/settings/reminders'
const recordPath = (id: string) => `users/alice/notifications/${id}`

/** A stored time, in milliseconds. */
const millis = (path: string, field: string) => (fake.docs.get(path)![field] as { toMillis: () => number }).toMillis()
const key = (type: ReminderType, date: string, entityId: string) => ({ id: reminderId(type, date, entityId), type, entityType: REMINDER_ENTITY[type], entityId, date })
const PASSPORT = key('task-due', '2026-12-08', 'gksu-2027--passport')
const EXPIRY = key('document-expiring', '2027-01-20', 'custom-abcdefghijkl')

beforeEach(() => {
  vi.clearAllMocks()
  fake.docs.clear()
  fake.writes.clear()
  fake.resetClock()
  fake.transactions.length = 0
  fake.between = null
})

describe('reminder settings', () => {
  it('are null until saved once', async () => {
    await expect(loadReminderSettings('alice')).resolves.toBeNull()
  })

  it('are created with every key the rules require and both of the server’s times', async () => {
    const settings: ReminderSettings = { ...DEFAULT_REMINDER_SETTINGS, daysBefore: 7, pausedUntil: '2027-01-10' }
    await expect(saveReminderSettings('alice', settings, null)).resolves.toHaveLength(9)
    const stored = fake.docs.get(SETTINGS_PATH)!
    expect(Object.keys(stored).sort()).toEqual([...REMINDER_SETTINGS_KEYS].sort())
    expect(stored).toMatchObject({ schemaVersion: 1, emailEnabled: false, pushEnabled: false, daysBefore: 7, pausedUntil: '2027-01-10' })
    expect(stored.createdAt).toEqual(stored.updatedAt)
    await expect(loadReminderSettings('alice')).resolves.toEqual({ ...settings, createdAt: 2000, updatedAt: 2000 })
  })

  it('then send only what the person changed, with the server’s time, keeping a change made on another device', async () => {
    await saveReminderSettings('alice', DEFAULT_REMINDER_SETTINGS, null)
    // Another device turns task reminders off.
    fake.commit([{ kind: 'update', path: SETTINGS_PATH, data: { taskReminders: false } }])
    const shown = DEFAULT_REMINDER_SETTINGS
    await expect(saveReminderSettings('alice', { ...shown, expiryDaysBefore: 90 }, shown)).resolves.toEqual(['expiryDaysBefore'])
    expect(fake.transactions.at(-1)).toEqual([{ kind: 'update', path: SETTINGS_PATH, data: { expiryDaysBefore: 90, updatedAt: fake.SERVER_TIME } }])
    await expect(loadReminderSettings('alice')).resolves.toMatchObject({ taskReminders: false, expiryDaysBefore: 90 })
  })

  it('send nothing when nothing changed', async () => {
    await saveReminderSettings('alice', DEFAULT_REMINDER_SETTINGS, null)
    const count = fake.transactions.length
    await expect(saveReminderSettings('alice', DEFAULT_REMINDER_SETTINGS, DEFAULT_REMINDER_SETTINGS)).resolves.toEqual([])
    expect(fake.transactions).toHaveLength(count + 1)
    expect(fake.transactions.at(-1)).toEqual([])
  })

  it('update when made on another device meanwhile, instead of creating twice', async () => {
    fake.between = () => fake.commit([{ kind: 'set', path: SETTINGS_PATH, data: { schemaVersion: 1, ...DEFAULT_REMINDER_SETTINGS, createdAt: fake.SERVER_TIME, updatedAt: fake.SERVER_TIME } }])
    await saveReminderSettings('alice', { ...DEFAULT_REMINDER_SETTINGS, daysBefore: 14 }, null)
    const last = fake.transactions.at(-1)!
    expect(last).toHaveLength(1)
    expect(last[0].kind).toBe('update')
    expect(fake.docs.get(SETTINGS_PATH)).toMatchObject({ daysBefore: 14 })
    expect(millis(SETTINGS_PATH, 'createdAt')).toBe(2000)
  })

  it('refuse email or phone notifications and values the rules refuse, sending nothing', async () => {
    const bad = { ...DEFAULT_REMINDER_SETTINGS, emailEnabled: true, daysBefore: 5 } as unknown as ReminderSettings
    await expect(saveReminderSettings('alice', bad, null)).rejects.toMatchObject({ name: 'ReminderSettingsValidationError', problems: ['emailEnabled', 'daysBefore'] })
    expect(fake.transactions).toEqual([])
  })

  it('read missing or unreadable values as the defaults, and never email or phone as on', () => {
    expect(repo.toStoredSettings({ daysBefore: 7, emailEnabled: true })).toEqual({ ...DEFAULT_REMINDER_SETTINGS, daysBefore: 7, createdAt: null, updatedAt: null })
  })
})

describe('reminder records', () => {
  it('are created the first time a reminder is shown, with every key the rules require', async () => {
    // A reminder as the app holds it carries the record's title: that is never written (PRD §12.4).
    const shown = { ...PASSPORT, title: 'Get your passport', href: '/workspace/tasks/gksu-2027--passport' }
    const created = await recordShown('alice', [shown, EXPIRY], () => 5)
    expect(created).toEqual([
      { ...PASSPORT, channel: 'in-app', schemaVersion: 1, deliveredAt: 5, readAt: null, dismissedAt: null, createdAt: 5, updatedAt: 5 },
      { ...EXPIRY, channel: 'in-app', schemaVersion: 1, deliveredAt: 5, readAt: null, dismissedAt: null, createdAt: 5, updatedAt: 5 },
    ])
    expect(fake.transactions).toHaveLength(1)
    const stored = fake.docs.get(recordPath(PASSPORT.id))!
    expect(Object.keys(stored).sort()).toEqual([...NOTIFICATION_KEYS].sort())
    expect(stored).toMatchObject({ schemaVersion: 1, type: 'task-due', entityType: 'task', entityId: 'gksu-2027--passport', date: '2026-12-08', channel: 'in-app', readAt: null, dismissedAt: null })
    expect(stored.deliveredAt).toEqual(stored.createdAt)
    expect(stored.updatedAt).toEqual(stored.createdAt)
    const loaded = await loadReminderRecords('alice')
    expect(loaded.map((r) => r.id).sort()).toEqual([EXPIRY.id, PASSPORT.id].sort())
    expect(loaded.find((r) => r.id === PASSPORT.id)).toEqual({ ...created[0], deliveredAt: 2000, createdAt: 2000, updatedAt: 2000 })
  })

  it('are never written over: one already there (from another device, maybe dismissed) is left as it is', async () => {
    await recordShown('alice', [PASSPORT])
    await setDismissed('alice', PASSPORT, true)
    const before = fake.docs.get(recordPath(PASSPORT.id))
    const created = await recordShown('alice', [PASSPORT, EXPIRY, EXPIRY])
    expect(created.map((r) => r.id)).toEqual([EXPIRY.id])
    expect(fake.docs.get(recordPath(PASSPORT.id))).toBe(before)
    expect(fake.transactions.at(-1)!.map((op) => op.path)).toEqual([recordPath(EXPIRY.id)])
  })

  it('made by another device between the read and the write are not made twice', async () => {
    fake.between = () => fake.commit([{ kind: 'set', path: recordPath(PASSPORT.id), data: { ...repo.newRecordData(PASSPORT) } }])
    await expect(recordShown('alice', [PASSPORT])).resolves.toEqual([])
    expect(fake.writes.get(recordPath(PASSPORT.id))).toBe(1)
  })

  it('refuse a record whose ID doesn’t fit, sending nothing', async () => {
    await expect(recordShown('alice', [{ ...PASSPORT, id: 'task-due--2026-12-09--gksu-2027--passport' }])).rejects.toMatchObject({ name: 'ReminderRecordValidationError', problems: ['id'] })
    await expect(recordShown('alice', [{ ...PASSPORT, entityType: 'document' }])).rejects.toMatchObject({ problems: ['entityType'] })
    expect(fake.transactions).toEqual([])
  })

  it('send nothing when there is nothing to record', async () => {
    await expect(recordShown('alice', [])).resolves.toEqual([])
    expect(fake.transactions).toEqual([])
  })
})

describe('dismissing', () => {
  it('sets dismissedAt and updatedAt to the server’s time, and nothing else', async () => {
    await recordShown('alice', [PASSPORT])
    const result = await setDismissed('alice', PASSPORT, true, () => 9)
    expect(fake.transactions.at(-1)).toEqual([{ kind: 'update', path: recordPath(PASSPORT.id), data: { dismissedAt: fake.SERVER_TIME, updatedAt: fake.SERVER_TIME } }])
    expect(result).toMatchObject({ id: PASSPORT.id, dismissedAt: 9, updatedAt: 9, deliveredAt: 2000 })
    expect(millis(recordPath(PASSPORT.id), 'dismissedAt')).toBe(3000)
    expect(millis(recordPath(PASSPORT.id), 'deliveredAt')).toBe(2000)
  })

  it('Undo clears dismissedAt', async () => {
    await recordShown('alice', [PASSPORT])
    await setDismissed('alice', PASSPORT, true)
    const result = await setDismissed('alice', PASSPORT, false, () => 11)
    expect(fake.transactions.at(-1)).toEqual([{ kind: 'update', path: recordPath(PASSPORT.id), data: { dismissedAt: null, updatedAt: fake.SERVER_TIME } }])
    expect(result).toMatchObject({ dismissedAt: null, updatedAt: 11 })
  })

  it('sends nothing when it is already as asked', async () => {
    await recordShown('alice', [PASSPORT])
    await setDismissed('alice', PASSPORT, false)
    expect(fake.transactions.at(-1)).toEqual([])
  })

  it('makes the record first when it is not there yet, then dismisses it', async () => {
    const result = await setDismissed('alice', EXPIRY, true, () => 7)
    // Read (nothing there), create (not dismissed, as the rules require), then dismiss.
    expect(fake.transactions.map((ops) => ops.map((op) => op.kind))).toEqual([[], ['set'], ['update']])
    expect(fake.transactions[1][0].data).toMatchObject({ dismissedAt: null })
    expect(result).toMatchObject({ id: EXPIRY.id, dismissedAt: 7 })
  })
})
