import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SAVED_DEPARTMENT_KEYS, SAVED_NOTE_MAX, SAVED_UNIVERSITY_KEYS, type SavedChoices } from '../domain/saved'

// No Firebase in unit tests: Firestore and the connection are replaced by fakes.
const fake = vi.hoisted(() => ({
  serverTime: { sentinel: 'serverTimestamp' },
  db: { name: 'fake-db' },
  transaction: { get: vi.fn(), set: vi.fn() },
}))

vi.mock('../firebase', () => ({ getFirebase: () => ({ db: fake.db }) }))
vi.mock('firebase/firestore', () => ({
  doc: vi.fn((db: unknown, ...path: string[]) => ({ db, path: path.join('/') })),
  collection: vi.fn((db: unknown, ...path: string[]) => ({ db, path: path.join('/') })),
  getDocs: vi.fn(),
  updateDoc: vi.fn(async () => {}),
  deleteDoc: vi.fn(async () => {}),
  serverTimestamp: vi.fn(() => fake.serverTime),
  runTransaction: vi.fn(async (_db: unknown, update: (t: typeof fake.transaction) => Promise<unknown>) => update(fake.transaction)),
}))

const SERVER_TIME = fake.serverTime
const firestore = await import('firebase/firestore')
const { createSaved, listSaved, newSavedData, removeSaved, SavedValidationError, updateSavedChoices } = await import('./savedRepository')

const NEW: SavedChoices = { status: 'interested', priority: null, privateNote: null }

beforeEach(() => {
  vi.clearAllMocks()
})

describe('createSaved (PRD §17: one record per entry, made in one transaction)', () => {
  it('creates a saved university with exactly the keys the rules require', async () => {
    fake.transaction.get.mockResolvedValue({ exists: () => false })
    await expect(createSaved('alice', { kind: 'university', universityId: 'ajou', applicationYear: 2027 })).resolves.toEqual({ outcome: 'created' })

    expect(firestore.runTransaction).toHaveBeenCalledTimes(1)
    expect(firestore.runTransaction).toHaveBeenCalledWith(fake.db, expect.any(Function))
    expect(fake.transaction.get).toHaveBeenCalledWith({ db: fake.db, path: 'users/alice/savedUniversities/ajou' })
    const [ref, data] = fake.transaction.set.mock.calls[0]
    expect(ref).toEqual({ db: fake.db, path: 'users/alice/savedUniversities/ajou' })
    expect(Object.keys(data).sort()).toEqual([...SAVED_UNIVERSITY_KEYS].sort())
    expect(data).toEqual({
      schemaVersion: 1,
      universityId: 'ajou',
      applicationYear: 2027,
      status: 'interested',
      priority: null,
      privateNote: null,
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
    })
  })

  it('creates a saved department under its own ID, with its university', async () => {
    fake.transaction.get.mockResolvedValue({ exists: () => false })
    await createSaved('alice', { kind: 'department', departmentId: 'ajou-e1-3', universityId: 'ajou', applicationYear: 2027 })
    const [ref, data] = fake.transaction.set.mock.calls[0]
    expect(ref.path).toBe('users/alice/savedDepartments/ajou-e1-3')
    expect(Object.keys(data).sort()).toEqual([...SAVED_DEPARTMENT_KEYS].sort())
    expect(data).toMatchObject({ departmentId: 'ajou-e1-3', universityId: 'ajou', applicationYear: 2027, status: 'interested', createdAt: SERVER_TIME, updatedAt: SERVER_TIME })
  })

  it('leaves a record that is already there untouched, and returns it (a second tap or another tab)', async () => {
    const record = { universityId: 'ajou', status: 'shortlisted', privateNote: 'Mine' }
    fake.transaction.get.mockResolvedValue({ exists: () => true, data: () => record })
    await expect(createSaved('alice', { kind: 'university', universityId: 'ajou', applicationYear: 2027 })).resolves.toEqual({ outcome: 'existing', record })
    expect(fake.transaction.set).not.toHaveBeenCalled()
  })

  it('sends nothing for an ID or year the rules would refuse', async () => {
    for (const target of [
      { kind: 'university' as const, universityId: 'Not An Id', applicationYear: 2027 },
      { kind: 'university' as const, universityId: 'ajou', applicationYear: 1999 },
      { kind: 'department' as const, departmentId: 'ajou-e1-3', universityId: 'AJOU', applicationYear: 2027 },
    ]) {
      await expect(createSaved('alice', target)).rejects.toBeInstanceOf(SavedValidationError)
    }
    expect(firestore.runTransaction).not.toHaveBeenCalled()
  })

  it('passes Firestore’s errors on (no success claimed)', async () => {
    fake.transaction.get.mockRejectedValue(Object.assign(new Error('denied'), { code: 'permission-denied' }))
    await expect(createSaved('alice', { kind: 'university', universityId: 'ajou', applicationYear: 2027 })).rejects.toMatchObject({ code: 'permission-denied' })
    expect(fake.transaction.set).not.toHaveBeenCalled()
  })

  it('builds new data each time', () => {
    const target = { kind: 'university' as const, universityId: 'ajou', applicationYear: 2027 }
    expect(newSavedData(target)).not.toBe(newSavedData(target))
  })
})

describe('listSaved', () => {
  it('reads both of the account’s collections', async () => {
    vi.mocked(firestore.getDocs)
      .mockResolvedValueOnce({ docs: [{ data: () => ({ universityId: 'ajou' }) }] } as never)
      .mockResolvedValueOnce({ docs: [{ data: () => ({ departmentId: 'ajou-e1-3' }) }, { data: () => ({ departmentId: 'ajou-e1-4' }) }] } as never)
    await expect(listSaved('alice')).resolves.toEqual({
      universities: [{ universityId: 'ajou' }],
      departments: [{ departmentId: 'ajou-e1-3' }, { departmentId: 'ajou-e1-4' }],
    })
    expect(firestore.getDocs).toHaveBeenCalledWith({ db: fake.db, path: 'users/alice/savedUniversities' })
    expect(firestore.getDocs).toHaveBeenCalledWith({ db: fake.db, path: 'users/alice/savedDepartments' })
  })
})

describe('updateSavedChoices', () => {
  it('sends only the changed choices and the server time, never the IDs, year or createdAt', async () => {
    const changed = await updateSavedChoices('alice', 'university', 'ajou', { status: 'shortlisted', priority: null, privateNote: 'Visit' }, NEW)
    expect(changed).toEqual(['status', 'privateNote'])
    expect(firestore.updateDoc).toHaveBeenCalledWith({ db: fake.db, path: 'users/alice/savedUniversities/ajou' }, { status: 'shortlisted', privateNote: 'Visit', updatedAt: SERVER_TIME })
  })

  it('clears a priority or note with null', async () => {
    await updateSavedChoices('alice', 'department', 'ajou-e1-3', NEW, { status: 'interested', priority: 'high', privateNote: 'x' })
    expect(firestore.updateDoc).toHaveBeenCalledWith({ db: fake.db, path: 'users/alice/savedDepartments/ajou-e1-3' }, { priority: null, privateNote: null, updatedAt: SERVER_TIME })
  })

  it('sends nothing when nothing changed', async () => {
    await expect(updateSavedChoices('alice', 'university', 'ajou', NEW, NEW)).resolves.toEqual([])
    expect(firestore.updateDoc).not.toHaveBeenCalled()
  })

  it('refuses, before sending, choices the rules would refuse', async () => {
    const tooLong = 'x'.repeat(SAVED_NOTE_MAX + 1)
    await expect(updateSavedChoices('alice', 'university', 'ajou', { ...NEW, privateNote: tooLong }, NEW)).rejects.toBeInstanceOf(SavedValidationError)
    await expect(updateSavedChoices('alice', 'university', 'ajou', { ...NEW, privateNote: ' padded' }, NEW)).rejects.toMatchObject({
      problems: [{ field: 'privateNote' }],
    })
    await expect(updateSavedChoices('alice', 'university', 'ajou', { ...NEW, status: 'applied' as never }, NEW)).rejects.toMatchObject({ problems: [{ field: 'status' }] })
    expect(firestore.updateDoc).not.toHaveBeenCalled()
  })
})

describe('removeSaved', () => {
  it('deletes the record', async () => {
    await removeSaved('alice', 'department', 'ajou-e1-3')
    expect(firestore.deleteDoc).toHaveBeenCalledWith({ db: fake.db, path: 'users/alice/savedDepartments/ajou-e1-3' })
  })
})
