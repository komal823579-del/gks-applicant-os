import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SAVED_MAX, type SavedChoices } from '../domain/saved'

// The store reaches Firestore only through the saved repository, replaced here by fakes.
const repo = vi.hoisted(() => ({ listSaved: vi.fn(), createSaved: vi.fn(), updateSavedChoices: vi.fn(), removeSaved: vi.fn() }))
vi.mock('./savedRepository', async () => {
  const actual = await vi.importActual<typeof import('./savedRepository')>('./savedRepository')
  return { ...actual, ...repo }
})
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))

const time = (ms: number) => ({ toMillis: () => ms })
const uniRecord = (id: string, p: Partial<SavedChoices> & { updatedAt?: number } = {}) => ({
  schemaVersion: 1,
  universityId: id,
  applicationYear: 2027,
  status: 'interested',
  priority: null,
  privateNote: null,
  ...p,
  createdAt: time(1000),
  updatedAt: time(p.updatedAt ?? 1000),
})
const deptRecord = (id: string, uni: string) => ({ ...uniRecord(uni), departmentId: id })

const alice = { uid: 'alice', email: 'alice@example.com', emailVerified: true }
const bob = { uid: 'bob', email: 'bob@example.com', emailVerified: true }
const fbError = (code: string) => Object.assign(new Error(code), { name: 'FirebaseError', code })

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

/** A fresh store and session (both live in modules), with `user` signed in and ready. */
async function fresh(user: typeof alice | null = alice) {
  vi.resetModules()
  const store = await import('./savedStore')
  const { session } = await import('../auth/session')
  const signIn = (u: typeof alice) =>
    act(() => {
      session.userChanged(u)
      session.setupSucceeded(u.uid)
    })
  if (user) signIn(user)
  return { ...store, session, signIn }
}

const UNI = { kind: 'university' as const, universityId: 'ajou', applicationYear: 2027 }
const DEPT = { kind: 'department' as const, departmentId: 'ajou-e1-3', universityId: 'ajou', applicationYear: 2027 }

beforeEach(() => {
  vi.clearAllMocks()
  setOnline(true)
  repo.listSaved.mockResolvedValue({ universities: [], departments: [] })
  repo.createSaved.mockResolvedValue({ outcome: 'created' })
  repo.updateSavedChoices.mockImplementation(async (_uid: string, _kind: string, _id: string, choices: SavedChoices, saved: SavedChoices) =>
    (['status', 'priority', 'privateNote'] as const).filter((k) => choices[k] !== saved[k]),
  )
  repo.removeSaved.mockResolvedValue(undefined)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('reading the lists', () => {
  it('reads both lists once for the account, and shares them between pages and buttons', async () => {
    repo.listSaved.mockResolvedValue({ universities: [uniRecord('ajou', { status: 'shortlisted', updatedAt: 5000 })], departments: [deptRecord('ajou-e1-3', 'ajou')] })
    const { useSavedList } = await fresh()
    const first = renderHook(() => useSavedList('alice'))
    const second = renderHook(() => useSavedList('alice'))
    expect(first.result.current.load).toEqual({ state: 'loading' })
    await waitFor(() => expect(first.result.current.load.state).toBe('loaded'))
    expect(second.result.current.load).toBe(first.result.current.load)
    expect(repo.listSaved).toHaveBeenCalledTimes(1)
    expect(repo.listSaved).toHaveBeenCalledWith('alice')
    expect(first.result.current.load).toEqual({
      state: 'loaded',
      universities: [{ kind: 'university', id: 'ajou', universityId: 'ajou', applicationYear: 2027, status: 'shortlisted', priority: null, privateNote: null, createdAt: 1000, updatedAt: 5000 }],
      departments: [{ kind: 'department', id: 'ajou-e1-3', universityId: 'ajou', applicationYear: 2027, status: 'interested', priority: null, privateNote: null, createdAt: 1000, updatedAt: 1000 }],
    })
  })

  it('says why it could not read, and reads again on request', async () => {
    repo.listSaved.mockRejectedValueOnce(fbError('permission-denied'))
    const { useSavedList, SAVED_MESSAGES } = await fresh()
    const { result } = renderHook(() => useSavedList('alice'))
    await waitFor(() => expect(result.current.load).toEqual({ state: 'error', message: SAVED_MESSAGES.loadNoAccess }))
    repo.listSaved.mockRejectedValueOnce(fbError('internal'))
    act(() => result.current.reload())
    await waitFor(() => expect(result.current.load).toEqual({ state: 'error', message: SAVED_MESSAGES.loadFailed }))
    act(() => result.current.reload())
    await waitFor(() => expect(result.current.load.state).toBe('loaded'))
  })

  it('reads nothing for an account that is not the one signed in', async () => {
    const { useSavedList } = await fresh(null)
    const { result } = renderHook(() => useSavedList('alice'))
    expect(result.current.load).toEqual({ state: 'loading' })
    expect(repo.listSaved).not.toHaveBeenCalled()
    await expect(result.current.save(UNI)).resolves.toMatchObject({ ok: false })
    expect(repo.createSaved).not.toHaveBeenCalled()
  })
})

describe('one account at a time (Stage 1 plan §7)', () => {
  it('empties the store on sign-out, and the next account sees only its own entries', async () => {
    repo.listSaved.mockImplementation(async (uid: string) => ({ universities: [uniRecord(uid === 'alice' ? 'ajou' : 'ewha')], departments: [] }))
    const { useSavedList, savedStore, session, signIn } = await fresh()
    const aliceView = renderHook(() => useSavedList('alice'))
    await waitFor(() => expect(aliceView.result.current.load.state).toBe('loaded'))
    act(() => session.userChanged(null))
    expect(savedStore.getSnapshot()).toEqual({ uid: null, load: { state: 'loading' } })
    aliceView.unmount()
    signIn(bob)
    const bobView = renderHook(() => useSavedList('bob'))
    await waitFor(() => expect(bobView.result.current.load.state).toBe('loaded'))
    const load = bobView.result.current.load
    expect(load.state === 'loaded' && load.universities.map((e) => e.id)).toEqual(['ewha'])
  })

  it('empties the store when another account signs in, and drops a late answer for the first', async () => {
    let answer: (v: unknown) => void = () => {}
    repo.listSaved.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
    const { useSavedList, savedStore, signIn } = await fresh()
    renderHook(() => useSavedList('alice'))
    expect(repo.listSaved).toHaveBeenCalledWith('alice')
    signIn(bob)
    expect(savedStore.getSnapshot().uid).toBeNull()
    await act(async () => answer({ universities: [uniRecord('ajou')], departments: [] }))
    expect(savedStore.getSnapshot()).toEqual({ uid: null, load: { state: 'loading' } })
  })

  it('drops a save that finishes after its account signed out', async () => {
    let done: (v: unknown) => void = () => {}
    const { useSavedList, savedStore, session } = await fresh()
    const { result } = renderHook(() => useSavedList('alice'))
    await waitFor(() => expect(result.current.load.state).toBe('loaded'))
    repo.createSaved.mockImplementationOnce(() => new Promise((resolve) => (done = resolve)))
    const pending = result.current.save(UNI)
    await waitFor(() => expect(repo.createSaved).toHaveBeenCalled())
    act(() => session.userChanged(null))
    await act(async () => done({ outcome: 'created' }))
    await pending
    expect(savedStore.getSnapshot().uid).toBeNull()
  })
})

describe('save', () => {
  it('creates the record once; a second tap finds it saved', async () => {
    const { useSavedList, findEntry } = await fresh()
    const { result } = renderHook(() => useSavedList('alice'))
    let outcome: unknown
    await act(async () => {
      outcome = await result.current.save(DEPT)
    })
    expect(outcome).toEqual({ ok: true, outcome: 'created' })
    expect(repo.createSaved).toHaveBeenCalledWith('alice', DEPT)
    expect(findEntry(result.current.load, 'department', 'ajou-e1-3')).toMatchObject({ universityId: 'ajou', status: 'interested', priority: null, privateNote: null, applicationYear: 2027 })
    await expect(result.current.save(DEPT)).resolves.toEqual({ ok: true, outcome: 'existing' })
    expect(repo.createSaved).toHaveBeenCalledTimes(1)
  })

  it('shows a record saved meanwhile on another device as it is', async () => {
    repo.createSaved.mockResolvedValueOnce({ outcome: 'existing', record: uniRecord('ajou', { status: 'shortlisted', privateNote: 'Mine' }) })
    const { useSavedList, findEntry } = await fresh()
    const { result } = renderHook(() => useSavedList('alice'))
    await act(async () => {
      await expect(result.current.save(UNI)).resolves.toEqual({ ok: true, outcome: 'existing' })
    })
    expect(findEntry(result.current.load, 'university', 'ajou')).toMatchObject({ status: 'shortlisted', privateNote: 'Mine' })
  })

  it(`refuses more than ${SAVED_MAX} of a kind, with a clear message`, async () => {
    repo.listSaved.mockResolvedValue({ universities: Array.from({ length: SAVED_MAX }, (_, i) => uniRecord(`u${i}`)), departments: [] })
    const { useSavedList, SAVED_MESSAGES } = await fresh()
    const { result } = renderHook(() => useSavedList('alice'))
    await expect(result.current.save(UNI)).resolves.toEqual({ ok: false, message: SAVED_MESSAGES.universityLimit })
    expect(repo.createSaved).not.toHaveBeenCalled()
    // A department can still be saved.
    await expect(result.current.save(DEPT)).resolves.toEqual({ ok: true, outcome: 'created' })
  })

  it('sends nothing while offline', async () => {
    const { useSavedList, SAVED_MESSAGES } = await fresh()
    const { result } = renderHook(() => useSavedList('alice'))
    await waitFor(() => expect(result.current.load.state).toBe('loaded'))
    setOnline(false)
    await expect(result.current.save(UNI)).resolves.toEqual({ ok: false, message: SAVED_MESSAGES.offline })
    await expect(result.current.update('university', 'ajou', { status: 'shortlisted', priority: null, privateNote: null })).resolves.toMatchObject({ ok: false })
    await expect(result.current.remove('university', 'ajou')).resolves.toEqual({ ok: false, message: SAVED_MESSAGES.offline })
    expect(repo.createSaved).not.toHaveBeenCalled()
    expect(repo.updateSavedChoices).not.toHaveBeenCalled()
    expect(repo.removeSaved).not.toHaveBeenCalled()
  })

  it('turns refusals into actionable messages, never codes', async () => {
    const { useSavedList, SAVED_MESSAGES } = await fresh()
    const { result } = renderHook(() => useSavedList('alice'))
    repo.createSaved.mockRejectedValueOnce(fbError('permission-denied'))
    await expect(result.current.save(UNI)).resolves.toEqual({ ok: false, message: SAVED_MESSAGES.saveNoAccess })
    repo.createSaved.mockRejectedValueOnce(fbError('unavailable'))
    await expect(result.current.save(UNI)).resolves.toEqual({ ok: false, message: SAVED_MESSAGES.saveFailed })
    const { SavedValidationError } = await import('./savedRepository')
    repo.createSaved.mockRejectedValueOnce(new SavedValidationError([{ field: 'id', message: 'This entry can’t be saved.' }]))
    await expect(result.current.save({ ...UNI, universityId: 'Bad Id' })).resolves.toEqual({ ok: false, message: SAVED_MESSAGES.cantSave })
  })

  it('says so when saving is slow, and still shows the entry once it is saved', async () => {
    const { useSavedList, findEntry, SAVED_MESSAGES } = await fresh()
    const { SAVE_SLOW_MS } = await import('./useProfileRecord')
    const { result } = renderHook(() => useSavedList('alice'))
    await waitFor(() => expect(result.current.load.state).toBe('loaded'))
    let done: (v: unknown) => void = () => {}
    repo.createSaved.mockImplementationOnce(() => new Promise((resolve) => (done = resolve)))
    vi.useFakeTimers()
    const pending = result.current.save(UNI)
    await vi.advanceTimersByTimeAsync(SAVE_SLOW_MS)
    await expect(pending).resolves.toEqual({ ok: false, message: SAVED_MESSAGES.saveSlow })
    expect(findEntry(result.current.load, 'university', 'ajou')).toBeUndefined()
    await act(async () => done({ outcome: 'created' }))
    expect(findEntry(result.current.load, 'university', 'ajou')).toBeDefined()
  })
})

describe('update', () => {
  async function withAjou() {
    repo.listSaved.mockResolvedValue({ universities: [uniRecord('ajou')], departments: [] })
    const store = await fresh()
    const view = renderHook(() => store.useSavedList('alice'))
    await waitFor(() => expect(view.result.current.load.state).toBe('loaded'))
    return { ...store, view }
  }

  it('sends the choices against the record as held, and shows them once confirmed', async () => {
    const { view, findEntry } = await withAjou()
    let outcome: unknown
    await act(async () => {
      outcome = await view.result.current.update('university', 'ajou', { status: 'shortlisted', priority: 'high', privateNote: 'Visit' })
    })
    expect(outcome).toEqual({ ok: true, changed: ['status', 'priority', 'privateNote'] })
    expect(repo.updateSavedChoices).toHaveBeenCalledWith('alice', 'university', 'ajou', { status: 'shortlisted', priority: 'high', privateNote: 'Visit' }, { status: 'interested', priority: null, privateNote: null })
    const entry = findEntry(view.result.current.load, 'university', 'ajou')
    expect(entry).toMatchObject({ status: 'shortlisted', priority: 'high', privateNote: 'Visit' })
    expect(entry!.updatedAt).toBeGreaterThan(1000)
    // The next save compares with what was saved.
    await act(async () => {
      await view.result.current.update('university', 'ajou', { status: 'shortlisted', priority: null, privateNote: 'Visit' })
    })
    expect(repo.updateSavedChoices.mock.calls[1][4]).toEqual({ status: 'shortlisted', priority: 'high', privateNote: 'Visit' })
  })

  it('checks the choices first and sends nothing that would be refused', async () => {
    const { view, SAVED_MESSAGES } = await withAjou()
    const outcome = await view.result.current.update('university', 'ajou', { status: 'interested', priority: null, privateNote: 'x'.repeat(1001) })
    expect(outcome).toMatchObject({ ok: false, message: SAVED_MESSAGES.fixFields, problems: [{ field: 'privateNote' }] })
    expect(repo.updateSavedChoices).not.toHaveBeenCalled()
  })

  it('keeps the record as it was when the save fails', async () => {
    const { view, findEntry, SAVED_MESSAGES } = await withAjou()
    repo.updateSavedChoices.mockRejectedValueOnce(fbError('internal'))
    await expect(view.result.current.update('university', 'ajou', { status: 'researching', priority: null, privateNote: null })).resolves.toEqual({
      ok: false,
      message: SAVED_MESSAGES.editFailed,
    })
    repo.updateSavedChoices.mockRejectedValueOnce(fbError('permission-denied'))
    await expect(view.result.current.update('university', 'ajou', { status: 'researching', priority: null, privateNote: null })).resolves.toEqual({
      ok: false,
      message: SAVED_MESSAGES.editNoAccess,
    })
    expect(findEntry(view.result.current.load, 'university', 'ajou')?.status).toBe('interested')
    await expect(view.result.current.update('university', 'ewha', { status: 'researching', priority: null, privateNote: null })).resolves.toEqual({
      ok: false,
      message: SAVED_MESSAGES.gone,
    })
  })
})

describe('remove', () => {
  it('deletes the record and takes it off the list', async () => {
    repo.listSaved.mockResolvedValue({ universities: [uniRecord('ajou'), uniRecord('ewha')], departments: [] })
    const { useSavedList, findEntry, SAVED_MESSAGES } = await fresh()
    const { result } = renderHook(() => useSavedList('alice'))
    await waitFor(() => expect(result.current.load.state).toBe('loaded'))
    repo.removeSaved.mockRejectedValueOnce(fbError('internal'))
    await expect(result.current.remove('university', 'ajou')).resolves.toEqual({ ok: false, message: SAVED_MESSAGES.removeFailed })
    expect(findEntry(result.current.load, 'university', 'ajou')).toBeDefined()
    await act(async () => {
      await expect(result.current.remove('university', 'ajou')).resolves.toEqual({ ok: true })
    })
    expect(repo.removeSaved).toHaveBeenLastCalledWith('alice', 'university', 'ajou')
    expect(findEntry(result.current.load, 'university', 'ajou')).toBeUndefined()
    expect(findEntry(result.current.load, 'university', 'ewha')).toBeDefined()
  })
})
