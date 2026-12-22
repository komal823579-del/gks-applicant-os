import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyProfileFields, type ProfileFields } from '../domain/profile'

const repo = vi.hoisted(() => ({ getProfile: vi.fn(), updateProfile: vi.fn() }))
vi.mock('./profileRepository', async () => {
  const { ProfileValidationError } = await vi.importActual<typeof import('./profileRepository')>('./profileRepository')
  return { getProfile: repo.getProfile, updateProfile: repo.updateProfile, ProfileValidationError }
})
// The real repository module imports Firebase; the actual import above only needs its error class.
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))

import { ProfileValidationError } from './profileRepository'
import { PROFILE_MESSAGES, profileFields, SAVE_SLOW_MS, useProfileRecord } from './useProfileRecord'

const fbError = (code: string) => Object.assign(new Error(code), { name: 'FirebaseError', code })
const stored = (p: Partial<ProfileFields> & { updatedAt?: string } = {}) => ({ ...emptyProfileFields(), schemaVersion: 1, noticeVersion: '2026-12-21', createdAt: 't0', updatedAt: 't0', ...p })

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

beforeEach(() => {
  vi.clearAllMocks()
  setOnline(true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useProfileRecord', () => {
  it('reads the account’s profile', async () => {
    repo.getProfile.mockResolvedValue(stored({ programme: 'gks-u' }))
    const { result } = renderHook(() => useProfileRecord('alice'))
    expect(result.current.load).toEqual({ state: 'loading' })
    await waitFor(() => expect(result.current.load.state).toBe('loaded'))
    expect(repo.getProfile).toHaveBeenCalledWith('alice')
    if (result.current.load.state === 'loaded') expect(result.current.load.profile.programme).toBe('gks-u')
  })

  it('says when there is no record, or it could not be read, and reads again on request', async () => {
    repo.getProfile.mockResolvedValueOnce(null)
    const { result } = renderHook(() => useProfileRecord('alice'))
    await waitFor(() => expect(result.current.load).toEqual({ state: 'missing' }))
    repo.getProfile.mockRejectedValueOnce(fbError('permission-denied'))
    act(() => result.current.reload())
    expect(result.current.load).toEqual({ state: 'loading' })
    await waitFor(() => expect(result.current.load).toEqual({ state: 'error', message: PROFILE_MESSAGES.noAccess }))
    repo.getProfile.mockRejectedValueOnce(fbError('unavailable'))
    act(() => result.current.reload())
    await waitFor(() => expect(result.current.load).toEqual({ state: 'error', message: PROFILE_MESSAGES.loadFailed }))
  })

  it('saves against the profile as read, then shows the record as read again', async () => {
    repo.getProfile.mockResolvedValueOnce(stored())
    const { result } = renderHook(() => useProfileRecord('alice'))
    await waitFor(() => expect(result.current.load.state).toBe('loaded'))
    repo.updateProfile.mockResolvedValueOnce(['programme'])
    repo.getProfile.mockResolvedValueOnce(stored({ programme: 'gks-g', updatedAt: 't1' }))
    const fields = { ...emptyProfileFields(), programme: 'gks-g' as const }
    let outcome: Awaited<ReturnType<typeof result.current.save>> | undefined
    await act(async () => {
      outcome = await result.current.save(fields)
    })
    expect(outcome).toEqual({ ok: true, changed: ['programme'] })
    expect(repo.updateProfile).toHaveBeenCalledWith('alice', fields, emptyProfileFields())
    if (result.current.load.state === 'loaded') expect(result.current.load.profile).toMatchObject({ programme: 'gks-g', updatedAt: 't1' })
  })

  it('compares a second save with the first one’s result, so saving one part never undoes another', async () => {
    repo.getProfile.mockResolvedValueOnce(stored())
    const { result } = renderHook(() => useProfileRecord('alice'))
    await waitFor(() => expect(result.current.load.state).toBe('loaded'))
    repo.updateProfile.mockResolvedValueOnce(['programme']).mockResolvedValueOnce(['intendedYear'])
    repo.getProfile.mockRejectedValueOnce(fbError('unavailable'))
    await act(async () => {
      await result.current.save({ ...emptyProfileFields(), programme: 'gks-u' })
    })
    // The read after the save failed: the sent value is kept.
    expect(repo.updateProfile.mock.calls[0][2]).toEqual(emptyProfileFields())
    repo.getProfile.mockResolvedValueOnce(stored({ programme: 'gks-u', intendedYear: 2027 }))
    await act(async () => {
      await result.current.save({ ...emptyProfileFields(), programme: 'gks-u', intendedYear: 2027 })
    })
    expect(repo.updateProfile.mock.calls[1][2]).toEqual({ ...emptyProfileFields(), programme: 'gks-u' })
  })

  it('sends nothing while offline, and keeps the changes for the page', async () => {
    repo.getProfile.mockResolvedValueOnce(stored())
    const { result } = renderHook(() => useProfileRecord('alice'))
    await waitFor(() => expect(result.current.load.state).toBe('loaded'))
    setOnline(false)
    await expect(result.current.save(emptyProfileFields())).resolves.toEqual({ ok: false, message: PROFILE_MESSAGES.offline })
    expect(repo.updateProfile).not.toHaveBeenCalled()
  })

  it('reports field problems and refused or failed writes without claiming success', async () => {
    repo.getProfile.mockResolvedValueOnce(stored())
    const { result } = renderHook(() => useProfileRecord('alice'))
    await waitFor(() => expect(result.current.load.state).toBe('loaded'))
    const problems = [{ field: 'intendedYear' as const, message: 'Choose a year from 2026 to 2040.' }]
    repo.updateProfile.mockRejectedValueOnce(new ProfileValidationError(problems))
    await expect(result.current.save(emptyProfileFields())).resolves.toEqual({ ok: false, message: PROFILE_MESSAGES.fixFields, problems })
    repo.updateProfile.mockRejectedValueOnce(fbError('permission-denied'))
    await expect(result.current.save(emptyProfileFields())).resolves.toEqual({ ok: false, message: PROFILE_MESSAGES.noAccess })
    repo.updateProfile.mockRejectedValueOnce(fbError('internal'))
    await expect(result.current.save(emptyProfileFields())).resolves.toEqual({ ok: false, message: PROFILE_MESSAGES.saveFailed })
  })

  it('says so when a save takes too long, without claiming it was saved', async () => {
    repo.getProfile.mockResolvedValueOnce(stored())
    const { result } = renderHook(() => useProfileRecord('alice'))
    await waitFor(() => expect(result.current.load.state).toBe('loaded'))
    vi.useFakeTimers()
    repo.updateProfile.mockReturnValueOnce(new Promise(() => {}))
    const pending = result.current.save(emptyProfileFields())
    await vi.advanceTimersByTimeAsync(SAVE_SLOW_MS)
    await expect(pending).resolves.toEqual({ ok: false, message: PROFILE_MESSAGES.saveSlow })
  })

  it('takes the editable fields from a stored profile', () => {
    expect(profileFields(stored({ intendedMajor: 'Physics' }) as never)).toEqual({ ...emptyProfileFields(), intendedMajor: 'Physics' })
  })
})
