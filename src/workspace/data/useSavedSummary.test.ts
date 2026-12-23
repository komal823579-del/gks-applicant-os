import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SavedChoices } from '../domain/saved'

const repo = vi.hoisted(() => ({ listSaved: vi.fn(), createSaved: vi.fn(), updateSavedChoices: vi.fn(), removeSaved: vi.fn() }))
vi.mock('./savedRepository', async () => {
  const actual = await vi.importActual<typeof import('./savedRepository')>('./savedRepository')
  return { ...actual, ...repo }
})
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))
const content = vi.hoisted(() => ({ fail: false }))
vi.mock('../../content/departments', async () => {
  const actual = await vi.importActual<typeof import('../../content/departments')>('../../content/departments')
  return {
    ...actual,
    loadDepartments: () => (content.fail ? Promise.reject(new Error('offline')) : actual.loadDepartments()),
    loadedDepartments: () => (content.fail ? null : actual.loadedDepartments()),
  }
})

const time = (ms: number) => ({ toMillis: () => ms })
const rec = (id: string, updatedAt: number, p: Partial<SavedChoices> = {}) => ({
  schemaVersion: 1,
  universityId: id,
  applicationYear: 2027,
  status: 'interested',
  priority: null,
  privateNote: null,
  createdAt: time(1),
  updatedAt: time(updatedAt),
  ...p,
})
const deptRec = (id: string, uni: string, updatedAt: number, p: Partial<SavedChoices> = {}) => ({ ...rec(uni, updatedAt, p), departmentId: id })

async function fresh() {
  vi.resetModules()
  const summary = await import('./useSavedSummary')
  const { session } = await import('../auth/session')
  act(() => {
    session.userChanged({ uid: 'alice', email: 'alice@example.com', emailVerified: true })
    session.setupSucceeded('alice')
  })
  return summary
}

beforeEach(() => {
  vi.clearAllMocks()
  content.fail = false
})

describe('useSavedSummary', () => {
  it('counts both lists and the shortlisted entries, and names the three changed last', async () => {
    repo.listSaved.mockResolvedValue({
      universities: [rec('ajou', 10, { status: 'shortlisted' }), rec('kangwon', 30), rec('closed-uni', 5), rec('ewha', 20, { status: 'not-pursuing' })],
      departments: [deptRec('ajou-e1-3', 'ajou', 40, { status: 'shortlisted' })],
    })
    const { useSavedSummary } = await fresh()
    const { result } = renderHook(() => useSavedSummary('alice'))
    expect(result.current.load).toEqual({ state: 'loading' })
    await waitFor(() => expect(result.current.load.state).toBe('loaded'), { timeout: 15_000 })
    expect(result.current.load).toEqual({
      state: 'loaded',
      summary: {
        universities: 4,
        departments: 1,
        shortlisted: 2,
        recent: [
          { kind: 'department', id: 'ajou-e1-3', name: 'Mechanical Engineering', status: 'shortlisted' },
          { kind: 'university', id: 'kangwon', name: 'Kangwon National University', status: 'interested' },
          { kind: 'university', id: 'ewha', name: 'Ewha Womans University', status: 'not-pursuing' },
        ],
      },
    })
  })

  it('needs no department file when no recent entry is a department, and names entries no longer in the files as such', async () => {
    content.fail = true
    repo.listSaved.mockResolvedValue({ universities: [rec('closed-uni', 3)], departments: [] })
    const { useSavedSummary } = await fresh()
    const { result } = renderHook(() => useSavedSummary('alice'))
    await waitFor(() => expect(result.current.load.state).toBe('loaded'))
    expect(result.current.load).toEqual({
      state: 'loaded',
      summary: { universities: 1, departments: 0, shortlisted: 0, recent: [{ kind: 'university', id: 'closed-uni', name: 'No longer in the app’s university information', status: 'interested' }] },
    })
  })

  it('is empty for an account with nothing saved', async () => {
    repo.listSaved.mockResolvedValue({ universities: [], departments: [] })
    const { useSavedSummary, EMPTY_SAVED_SUMMARY } = await fresh()
    const { result } = renderHook(() => useSavedSummary('alice'))
    await waitFor(() => expect(result.current.load).toEqual({ state: 'loaded', summary: EMPTY_SAVED_SUMMARY }))
  })

  it('reports errors and tries again on reload', async () => {
    repo.listSaved.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'internal' }))
    repo.listSaved.mockResolvedValue({ universities: [], departments: [deptRec('ajou-e1-3', 'ajou', 2)] })
    content.fail = true
    const { useSavedSummary } = await fresh()
    const { result } = renderHook(() => useSavedSummary('alice'))
    await waitFor(() => expect(result.current.load).toEqual({ state: 'error', message: 'We couldn’t open your saved universities. Check your connection and try again.' }))
    act(() => result.current.reload())
    await waitFor(() => expect(result.current.load).toEqual({ state: 'error', message: 'We couldn’t load the department information. Check your connection and try again.' }))
    content.fail = false
    act(() => result.current.reload())
    await waitFor(() => expect(result.current.load.state).toBe('loaded'), { timeout: 15_000 })
    if (result.current.load.state === 'loaded') expect(result.current.load.summary.recent[0].name).toBe('Mechanical Engineering')
  })
})
