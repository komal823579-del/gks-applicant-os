import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GKSU_2027_TIMELINE } from '../../content/gksu-2027/timeline'
import { CUSTOM_DEADLINE_MAX, type DeadlineFields } from '../domain/deadlines'
import { deadlineFromEvent } from '../domain/officialDeadlines'
import type { StoredDeadline } from './deadlineRepository'
import { SAVE_SLOW_MS } from './useProfileRecord'

// The hook reaches Firestore only through the repository, replaced here; its error classes and helpers are the real ones.
const repo = vi.hoisted(() => ({
  loadDeadlines: vi.fn(),
  addOfficialDeadline: vi.fn(),
  createCustomDeadline: vi.fn(),
  updateDeadline: vi.fn(),
  refreshOfficialDate: vi.fn(),
  deleteDeadline: vi.fn(),
}))
vi.mock('./deadlineRepository', async () => {
  const actual = await vi.importActual<typeof import('./deadlineRepository')>('./deadlineRepository')
  return { ...actual, ...repo }
})
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))

const EVENT = GKSU_2027_TIMELINE.find((e) => e.id === 'u27-final-choice')!
const officialDeadline = (p: Partial<StoredDeadline> = {}): StoredDeadline => ({
  id: 'official--u27-final-choice',
  ...deadlineFromEvent(EVENT),
  schemaVersion: 1,
  version: 1,
  createdAt: 1,
  updatedAt: 1,
  ...p,
})
const own = (p: Partial<StoredDeadline> = {}): StoredDeadline => ({
  id: 'custom-aaaaaaaaaaaa',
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
  schemaVersion: 1,
  version: 1,
  createdAt: 1,
  updatedAt: 1,
  ...p,
})

const fbError = (code: string) => Object.assign(new Error(code), { name: 'FirebaseError', code })

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

/** Fresh modules (the store and the session live in modules), a signed-in Alice, and her deadlines once read. */
async function opened(deadlines: StoredDeadline[]) {
  vi.resetModules()
  repo.loadDeadlines.mockResolvedValue(deadlines)
  const hooks = await import('./useDeadlines')
  const errors = await import('./deadlineRepository')
  const { session } = await import('../auth/session')
  act(() => {
    session.userChanged({ uid: 'alice', email: 'alice@example.com', emailVerified: true })
    session.setupSucceeded('alice')
  })
  const view = renderHook(() => hooks.useDeadlines('alice'))
  await waitFor(() => expect(view.result.current.load.state).toBe('loaded'))
  const records = () => {
    const load = view.result.current.load
    if (load.state !== 'loaded') throw new Error(`not loaded: ${load.state}`)
    return load.records
  }
  return { ...hooks, errors, session, view, records, actions: () => view.result.current.actions }
}

const fields = (d: StoredDeadline): DeadlineFields => {
  const { id: _id, schemaVersion: _s, version: _v, createdAt: _c, updatedAt: _u, ...rest } = d
  return rest
}

beforeEach(() => {
  vi.clearAllMocks()
  setOnline(true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('reading', () => {
  it('reads once and shares the records; clears them on sign-out', async () => {
    const m = await opened([own()])
    expect(repo.loadDeadlines).toHaveBeenCalledWith('alice')
    expect(m.records()).toEqual([own()])
    renderHook(() => m.useDeadlineRecords('alice'))
    expect(repo.loadDeadlines).toHaveBeenCalledTimes(1)
    act(() => m.session.userChanged(null))
    expect(m.view.result.current.load).toEqual({ state: 'loading' })
  })

  it('keeps the two reading messages', async () => {
    const m = await opened([])
    expect(m.DEADLINE_MESSAGES.loadFailed).toBe('We couldn’t open your deadlines. Check your connection and try again.')
    expect(m.DEADLINE_MESSAGES.noAccess).toBe('We couldn’t open your deadlines. Sign out, sign in again, and try once more.')
  })
})

describe('following an official date (D45)', () => {
  it('adds it and shows it; a second tap shows the one there', async () => {
    const m = await opened([])
    repo.addOfficialDeadline.mockResolvedValueOnce({ outcome: 'created', deadline: officialDeadline() })
    let result: unknown
    await act(async () => {
      result = await m.actions().addOfficial(EVENT)
    })
    expect(repo.addOfficialDeadline.mock.calls[0].slice(0, 2)).toEqual(['alice', EVENT])
    expect(result).toEqual({ ok: true, value: { outcome: 'created', deadline: officialDeadline() } })
    expect(m.records()).toEqual([officialDeadline()])
    repo.addOfficialDeadline.mockResolvedValueOnce({ outcome: 'existing', deadline: officialDeadline({ version: 2, status: 'completed' }) })
    await act(async () => {
      await m.actions().addOfficial(EVENT)
    })
    expect(m.records()).toEqual([officialDeadline({ version: 2, status: 'completed' })])
  })

  it('says plainly when the date can’t be followed', async () => {
    const m = await opened([])
    repo.addOfficialDeadline.mockRejectedValueOnce(new m.errors.DeadlineValidationError([{ field: 'id', message: 'Not a valid official deadline.' }]))
    await expect(m.actions().addOfficial(EVENT)).resolves.toMatchObject({ ok: false, reason: 'invalid', message: 'Not a valid official deadline.' })
  })
})

describe('own deadlines', () => {
  it('creates one and shows it', async () => {
    const m = await opened([])
    repo.createCustomDeadline.mockResolvedValueOnce(own())
    await act(async () => {
      await m.actions().createOwn(fields(own()))
    })
    expect(repo.createCustomDeadline.mock.calls[0].slice(0, 2)).toEqual(['alice', fields(own())])
    expect(m.records()).toEqual([own()])
  })

  it('stops at the limit, counting only own ones, without sending anything', async () => {
    const many = Array.from({ length: CUSTOM_DEADLINE_MAX }, (_, i) => own({ id: `custom-${String(i).padStart(12, '0')}` }))
    const m = await opened(many)
    await expect(m.actions().createOwn(fields(own()))).resolves.toEqual({ ok: false, reason: 'limit', message: m.DEADLINE_MESSAGES.customLimit })
    expect(repo.createCustomDeadline).not.toHaveBeenCalled()
    const almost = await opened([...many.slice(1), officialDeadline()])
    repo.createCustomDeadline.mockResolvedValueOnce(own({ id: 'custom-zzzzzzzzzzzz' }))
    await expect(almost.actions().createOwn(fields(own()))).resolves.toMatchObject({ ok: true })
  })

  it('passes field problems on with the plain message', async () => {
    const m = await opened([])
    const problems = [{ field: 'title' as const, message: 'Use 1 to 200 characters, without spaces at the start or end.' }]
    repo.createCustomDeadline.mockRejectedValueOnce(new m.errors.DeadlineValidationError(problems))
    await expect(m.actions().createOwn(fields(own({ title: '' })))).resolves.toEqual({ ok: false, reason: 'invalid', message: m.DEADLINE_MESSAGES.fixFields, problems })
  })
})

describe('saving (D60)', () => {
  it('saves from the version shown and shows the stored result', async () => {
    const m = await opened([own()])
    const next = { ...fields(own()), title: 'Book it' }
    repo.updateDeadline.mockResolvedValueOnce({ changed: ['title'], deadline: own({ title: 'Book it', version: 2 }) })
    let result: unknown
    await act(async () => {
      result = await m.actions().save(own(), next)
    })
    expect(repo.updateDeadline.mock.calls[0].slice(0, 4)).toEqual(['alice', own().id, next, 1])
    expect(result).toMatchObject({ ok: true, value: { title: 'Book it', version: 2 } })
    expect(m.records()[0]).toMatchObject({ title: 'Book it', version: 2 })
  })

  it('on a conflict, shows the latest and says so', async () => {
    const m = await opened([own()])
    const latest = own({ title: 'Changed elsewhere', version: 3 })
    repo.updateDeadline.mockRejectedValueOnce(new m.errors.DeadlineConflictError(latest))
    let result: unknown
    await act(async () => {
      result = await m.actions().save(own(), { ...fields(own()), title: 'Mine' })
    })
    expect(result).toEqual({ ok: false, reason: 'conflict', message: 'This deadline changed on another device.', latest })
    expect(m.records()[0]).toEqual(latest)
  })

  it('a deadline deleted elsewhere goes from the list', async () => {
    const m = await opened([own()])
    repo.updateDeadline.mockRejectedValueOnce(new m.errors.DeadlineNotFoundError(own().id))
    await act(async () => {
      await expect(m.actions().save(own(), fields(own()))).resolves.toMatchObject({ reason: 'not-found', message: m.DEADLINE_MESSAGES.notFound })
    })
    expect(m.records()).toEqual([])
  })

  it('refuses while offline, maps refusals, and says when slow', async () => {
    const m = await opened([own()])
    setOnline(false)
    await expect(m.actions().save(own(), fields(own()))).resolves.toEqual({ ok: false, reason: 'offline', message: m.DEADLINE_MESSAGES.offline })
    expect(repo.updateDeadline).not.toHaveBeenCalled()
    setOnline(true)
    repo.updateDeadline.mockRejectedValueOnce(fbError('permission-denied'))
    await expect(m.actions().save(own(), fields(own()))).resolves.toMatchObject({ reason: 'no-access', message: m.DEADLINE_MESSAGES.noAccessSave })
    repo.updateDeadline.mockRejectedValueOnce(fbError('internal'))
    await expect(m.actions().save(own(), fields(own()))).resolves.toMatchObject({ reason: 'failed', message: m.DEADLINE_MESSAGES.saveFailed })
    vi.useFakeTimers()
    let finish: (v: unknown) => void = () => {}
    repo.updateDeadline.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    const pending = m.actions().save(own(), { ...fields(own()), title: 'Slow' })
    await vi.advanceTimersByTimeAsync(SAVE_SLOW_MS)
    await expect(pending).resolves.toEqual({ ok: false, reason: 'slow', message: m.DEADLINE_MESSAGES.saveSlow })
    // It still lands: the stored result is shown when it does.
    await act(async () => finish({ changed: ['title'], deadline: own({ title: 'Slow', version: 2 }) }))
    expect(m.records()[0]).toMatchObject({ title: 'Slow', version: 2 })
  })
})

describe('quick Done', () => {
  it('shows the new status at once, then the stored one', async () => {
    const m = await opened([own()])
    let finish: (v: unknown) => void = () => {}
    repo.updateDeadline.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    let pending: Promise<unknown> = Promise.resolve()
    act(() => {
      pending = m.actions().setStatus(own(), 'completed')
    })
    expect(m.records()[0].status).toBe('completed')
    expect(repo.updateDeadline.mock.calls[0][2]).toMatchObject({ status: 'completed' })
    await act(async () => {
      finish({ changed: ['status'], deadline: own({ status: 'completed', version: 2 }) })
      await pending
    })
    expect(m.records()[0]).toMatchObject({ status: 'completed', version: 2 })
  })

  it('puts the old status back if saving fails, and shows the latest on a conflict', async () => {
    const m = await opened([own()])
    repo.updateDeadline.mockRejectedValueOnce(fbError('internal'))
    await act(async () => {
      await expect(m.actions().setStatus(own(), 'completed')).resolves.toMatchObject({ reason: 'failed' })
    })
    expect(m.records()[0]).toEqual(own())
    const latest = own({ status: 'dismissed', version: 4 })
    repo.updateDeadline.mockRejectedValueOnce(new m.errors.DeadlineConflictError(latest))
    await act(async () => {
      await m.actions().setStatus(own(), 'completed')
    })
    expect(m.records()[0]).toEqual(latest)
  })

  it('changes nothing while offline', async () => {
    const m = await opened([own()])
    setOnline(false)
    await expect(m.actions().setStatus(own(), 'completed')).resolves.toMatchObject({ reason: 'offline' })
    expect(m.records()[0].status).toBe('active')
    expect(repo.updateDeadline).not.toHaveBeenCalled()
  })
})

describe('official changes and deleting', () => {
  it('takes the new date', async () => {
    const m = await opened([officialDeadline()])
    repo.refreshOfficialDate.mockResolvedValueOnce({ changed: ['dueDate'], deadline: officialDeadline({ dueDate: '2026-12-30', version: 2 }) })
    await act(async () => {
      await m.actions().useNewDate(officialDeadline())
    })
    expect(repo.refreshOfficialDate.mock.calls[0].slice(0, 3)).toEqual(['alice', 'official--u27-final-choice', 1])
    expect(m.records()[0]).toMatchObject({ dueDate: '2026-12-30', version: 2 })
  })

  it('says why when the date is no longer in the timeline', async () => {
    const m = await opened([officialDeadline()])
    repo.refreshOfficialDate.mockRejectedValueOnce(new m.errors.DeadlineValidationError([{ field: 'id', message: 'This date is not in the app’s timeline any more.' }]))
    await expect(m.actions().useNewDate(officialDeadline())).resolves.toMatchObject({ reason: 'invalid', message: 'This date is not in the app’s timeline any more.' })
  })

  it('deletes own ones and stops following official ones', async () => {
    const m = await opened([own(), officialDeadline()])
    repo.deleteDeadline.mockResolvedValue(undefined)
    await act(async () => {
      await m.actions().remove(own().id)
      await m.actions().remove(officialDeadline().id)
    })
    expect(repo.deleteDeadline.mock.calls).toEqual([
      ['alice', own().id],
      ['alice', officialDeadline().id],
    ])
    expect(m.records()).toEqual([])
  })
})
