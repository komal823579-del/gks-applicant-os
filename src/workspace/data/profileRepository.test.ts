import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ALL_PROFILE_KEYS, emptyProfileFields, PRIVACY_NOTICE_VERSION, PROFILE_FIELDS, PROFILE_SCHEMA_VERSION } from '../domain/profile'

// No Firebase in unit tests: Firestore and the connection are replaced by fakes.
const fake = vi.hoisted(() => ({
  serverTime: { sentinel: 'serverTimestamp' },
  db: { name: 'fake-db' },
  transaction: { get: vi.fn(), set: vi.fn() },
}))

vi.mock('../firebase', () => ({ getFirebase: () => ({ db: fake.db }) }))
vi.mock('firebase/firestore', () => ({
  doc: vi.fn((db: unknown, ...path: string[]) => ({ db, path: path.join('/') })),
  getDoc: vi.fn(),
  updateDoc: vi.fn(async () => {}),
  serverTimestamp: vi.fn(() => fake.serverTime),
  runTransaction: vi.fn(async (_db: unknown, update: (t: typeof fake.transaction) => Promise<unknown>) => update(fake.transaction)),
}))

const SERVER_TIME = fake.serverTime
const firestore = await import('firebase/firestore')
const { ensureProfile, getProfile, newProfileData, ProfileValidationError, updateProfile } = await import('./profileRepository')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('ensureProfile (PRD §19.1: created once, in one transaction)', () => {
  it('creates users/{uid} with exactly the keys the rules require', async () => {
    fake.transaction.get.mockResolvedValue({ exists: () => false })
    await expect(ensureProfile('alice')).resolves.toBe('created')

    expect(firestore.runTransaction).toHaveBeenCalledTimes(1)
    expect(firestore.runTransaction).toHaveBeenCalledWith(fake.db, expect.any(Function))
    expect(fake.transaction.get).toHaveBeenCalledWith({ db: fake.db, path: 'users/alice' })
    expect(fake.transaction.set).toHaveBeenCalledTimes(1)
    const [ref, data] = fake.transaction.set.mock.calls[0]
    expect(ref).toEqual({ db: fake.db, path: 'users/alice' })
    expect(Object.keys(data).sort()).toEqual([...ALL_PROFILE_KEYS].sort())
    expect(data).toEqual({
      ...emptyProfileFields(),
      schemaVersion: PROFILE_SCHEMA_VERSION,
      noticeVersion: PRIVACY_NOTICE_VERSION,
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
    })
    for (const key of PROFILE_FIELDS) expect(data[key], key).toBeNull()
    expect(data.schemaVersion).toBe(1)
  })

  it('leaves an existing profile untouched', async () => {
    fake.transaction.get.mockResolvedValue({ exists: () => true })
    await expect(ensureProfile('alice')).resolves.toBe('existing')
    expect(fake.transaction.set).not.toHaveBeenCalled()
  })

  it('passes Firestore’s errors on (no success claimed)', async () => {
    fake.transaction.get.mockRejectedValue(Object.assign(new Error('denied'), { code: 'permission-denied' }))
    await expect(ensureProfile('alice')).rejects.toMatchObject({ code: 'permission-denied' })
    expect(fake.transaction.set).not.toHaveBeenCalled()
  })

  it('builds a new profile from the shared definition each time', () => {
    expect(newProfileData()).not.toBe(newProfileData())
    expect(Object.keys(newProfileData()).length).toBe(ALL_PROFILE_KEYS.length)
  })
})

describe('getProfile', () => {
  it('returns the stored profile, or null when there is none', async () => {
    vi.mocked(firestore.getDoc).mockResolvedValueOnce({ exists: () => true, data: () => ({ displayName: 'A' }) } as never)
    await expect(getProfile('alice')).resolves.toEqual({ displayName: 'A' })
    expect(firestore.getDoc).toHaveBeenCalledWith({ db: fake.db, path: 'users/alice' })
    vi.mocked(firestore.getDoc).mockResolvedValueOnce({ exists: () => false, data: () => undefined } as never)
    await expect(getProfile('bob')).resolves.toBeNull()
  })
})

describe('updateProfile', () => {
  it('sends only the changed fields and the server time, never createdAt', async () => {
    const saved = { ...emptyProfileFields(), displayName: 'Asha', timezone: 'Asia/Kolkata' }
    const fields = { ...saved, programme: 'gks-u' as const, intendedLevel: 'bachelor' as const, timezone: null }
    await expect(updateProfile('alice', { ...fields, createdAt: 'forged', schemaVersion: 9 } as never, saved)).resolves.toEqual([
      'timezone',
      'programme',
      'intendedLevel',
    ])
    expect(firestore.updateDoc).toHaveBeenCalledTimes(1)
    const [ref, data] = vi.mocked(firestore.updateDoc).mock.calls[0] as unknown as [unknown, Record<string, unknown>]
    expect(ref).toEqual({ db: fake.db, path: 'users/alice' })
    expect(data).toEqual({ timezone: null, programme: 'gks-u', intendedLevel: 'bachelor', updatedAt: SERVER_TIME })
    expect(data).not.toHaveProperty('displayName')
    expect(data).not.toHaveProperty('createdAt')
    expect(data).not.toHaveProperty('schemaVersion')
    expect(data).not.toHaveProperty('noticeVersion')
  })

  it('sends nothing when nothing changed', async () => {
    const saved = { ...emptyProfileFields(), displayName: 'Asha' }
    await expect(updateProfile('alice', { ...saved }, saved)).resolves.toEqual([])
    expect(firestore.updateDoc).not.toHaveBeenCalled()
  })

  it('can send every field', async () => {
    const fields = {
      ...emptyProfileFields(),
      displayName: 'Asha',
      citizenshipCountry: 'IN',
      residenceCountry: 'IN',
      preferredLanguage: 'en' as const,
      timezone: 'Asia/Kolkata',
      programme: 'gks-g' as const,
      intendedYear: 2027,
      intendedLevel: 'master' as const,
      currentEducation: 'bachelor' as const,
      graduationStatus: 'graduated' as const,
      intendedMajor: 'Computer science',
      preferredStudyLanguage: 'english' as const,
      stage: 'preparing' as const,
      track: 'embassy' as const,
      preparationStartDate: '2026-12-01',
    }
    await expect(updateProfile('alice', fields, emptyProfileFields())).resolves.toEqual([...PROFILE_FIELDS])
    const [, data] = vi.mocked(firestore.updateDoc).mock.calls[0] as unknown as [unknown, Record<string, unknown>]
    expect(Object.keys(data).sort()).toEqual([...PROFILE_FIELDS, 'updatedAt'].sort())
  })

  it('refuses fields the rules would refuse, without sending anything', async () => {
    const saved = emptyProfileFields()
    const fields = { ...saved, programme: 'gks-g' as const, intendedLevel: 'bachelor' as const }
    await expect(updateProfile('alice', fields, saved)).rejects.toBeInstanceOf(ProfileValidationError)
    await expect(updateProfile('alice', { ...saved, displayName: ' padded ' }, saved)).rejects.toMatchObject({
      problems: [{ field: 'displayName' }],
    })
    expect(firestore.updateDoc).not.toHaveBeenCalled()
  })
})
