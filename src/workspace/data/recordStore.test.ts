import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))

interface Note {
  id: string
  version: number
  text: string
}

const MESSAGES = { loadFailed: 'Could not read.', noAccess: 'No access.' }
const fbError = (code: string) => Object.assign(new Error(code), { name: 'FirebaseError', code })

/** Fresh modules (the store subscribes to the session, which lives in a module) and a signed-in Alice. */
async function fresh(loader: (uid: string) => Promise<Note[]>) {
  vi.resetModules()
  const { RecordStore, useStoreRecords } = await import('./recordStore')
  const { session } = await import('../auth/session')
  act(() => {
    session.userChanged({ uid: 'alice', email: 'alice@example.com', emailVerified: true })
    session.setupSucceeded('alice')
  })
  const store = new RecordStore<Note>(loader, MESSAGES)
  return { store, session, useStoreRecords }
}

const note = (id: string, version = 1, text = id): Note => ({ id, version, text })

beforeEach(() => {
  vi.clearAllMocks()
})

describe('RecordStore', () => {
  it('reads once per account and shares the records', async () => {
    const loader = vi.fn().mockResolvedValue([note('a')])
    const { store, useStoreRecords } = await fresh(loader)
    const one = renderHook(() => useStoreRecords(store, 'alice'))
    expect(one.result.current.load.state).toBe('loading')
    await waitFor(() => expect(one.result.current.load.state).toBe('loaded'))
    const two = renderHook(() => useStoreRecords(store, 'alice'))
    expect(two.result.current.load).toEqual({ state: 'loaded', records: [note('a')] })
    expect(loader).toHaveBeenCalledTimes(1)
  })

  it('says why a read failed, and reads again on Try again', async () => {
    const loader = vi.fn().mockRejectedValueOnce(fbError('permission-denied')).mockRejectedValueOnce(new Error('x')).mockResolvedValue([note('a')])
    const { store, useStoreRecords } = await fresh(loader)
    const view = renderHook(() => useStoreRecords(store, 'alice'))
    await waitFor(() => expect(view.result.current.load).toEqual({ state: 'error', message: 'No access.' }))
    act(() => view.result.current.reload())
    await waitFor(() => expect(view.result.current.load).toEqual({ state: 'error', message: 'Could not read.' }))
    act(() => view.result.current.reload())
    await waitFor(() => expect(view.result.current.load.state).toBe('loaded'))
  })

  it('keeps the newest version of a record, and drops records', async () => {
    const { store, useStoreRecords } = await fresh(vi.fn().mockResolvedValue([note('a', 2), note('b')]))
    const view = renderHook(() => useStoreRecords(store, 'alice'))
    await waitFor(() => expect(view.result.current.load.state).toBe('loaded'))
    act(() => store.put('alice', note('a', 1, 'older'), note('c')))
    expect(store.record('alice', 'a')).toEqual(note('a', 2))
    expect(store.record('alice', 'c')).toEqual(note('c'))
    act(() => store.put('alice', note('a', 3, 'newer')))
    expect(store.record('alice', 'a')?.text).toBe('newer')
    act(() => store.drop('alice', 'b'))
    expect(store.records('alice')?.map((n) => n.id)).toEqual(['a', 'c'])
  })

  it('never lets a background read put back something older than a change made meanwhile', async () => {
    let answer: (notes: Note[]) => void = () => {}
    const loader = vi.fn().mockResolvedValueOnce([note('a')]).mockImplementationOnce(() => new Promise<Note[]>((resolve) => (answer = resolve)))
    const { store, useStoreRecords } = await fresh(loader)
    const view = renderHook(() => useStoreRecords(store, 'alice'))
    await waitFor(() => expect(view.result.current.load.state).toBe('loaded'))
    const refreshed = store.refresh('alice')
    act(() => store.put('alice', note('a', 2, 'changed here')))
    answer([note('a', 1)])
    expect(await refreshed).toBe(false)
    expect(store.record('alice', 'a')?.text).toBe('changed here')
  })

  it('forgets one account’s records when another signs in or on sign-out', async () => {
    const loader = vi.fn().mockImplementation(async (uid: string) => [note(uid)])
    const { store, session, useStoreRecords } = await fresh(loader)
    const view = renderHook(() => useStoreRecords(store, 'alice'))
    await waitFor(() => expect(view.result.current.load.state).toBe('loaded'))
    act(() => session.userChanged({ uid: 'bob', email: 'bob@example.com', emailVerified: true }))
    expect(store.records('alice')).toBeNull()
    expect(store.snapshot('alice')).toEqual({ state: 'loading' })
  })
})
