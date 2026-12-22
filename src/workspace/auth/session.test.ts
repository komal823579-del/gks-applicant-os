import { describe, expect, it, vi } from 'vitest'
import { INITIAL_SESSION, resendWaitMs, SessionStore } from './session'

const alice = { uid: 'alice', email: 'alice@example.com', emailVerified: true }
const bob = { uid: 'bob', email: 'bob@example.com', emailVerified: true }

describe('session store (plan §7: everything in memory is tied to the account)', () => {
  it('starts loading, then follows sign-in and verification', () => {
    const store = new SessionStore()
    expect(store.getSnapshot()).toEqual(INITIAL_SESSION)
    store.userChanged(null)
    expect(store.getSnapshot().status).toBe('signed-out')
    store.userChanged({ ...alice, emailVerified: false })
    expect(store.getSnapshot().status).toBe('unverified')
    store.userChanged(alice)
    expect(store.getSnapshot().status).toBe('setting-up')
    store.setupSucceeded('alice')
    expect(store.getSnapshot()).toMatchObject({ status: 'ready', user: alice })
  })

  it('clears everything of the first account when another account signs in', () => {
    const store = new SessionStore()
    store.userChanged({ ...alice, emailVerified: false })
    store.verificationSent('alice', 1000)
    store.userChanged(alice)
    store.setupFailed('alice', 'Alice’s problem')
    expect(store.getSnapshot()).toMatchObject({ status: 'setup-failed', setupMessage: 'Alice’s problem', verificationSentAt: 1000 })

    store.userChanged({ ...bob, emailVerified: false })
    expect(store.getSnapshot()).toEqual({
      status: 'unverified',
      user: { ...bob, emailVerified: false },
      verificationSending: false,
      verificationSentAt: null,
      verificationError: null,
      setupMessage: null,
    })
    expect(JSON.stringify(store.getSnapshot())).not.toContain('alice')
  })

  it('clears everything on sign-out', () => {
    const store = new SessionStore()
    store.userChanged(alice)
    store.setupSucceeded('alice')
    store.userChanged(null)
    expect(store.getSnapshot()).toEqual({ ...INITIAL_SESSION, status: 'signed-out' })
  })

  it('ignores late news about an account that is no longer signed in', () => {
    const store = new SessionStore()
    store.userChanged(alice)
    store.userChanged(bob)
    store.setupSucceeded('alice')
    store.setupFailed('alice', 'late')
    store.verificationSent('alice', 5)
    store.verificationFailed('alice', 'late')
    expect(store.getSnapshot()).toMatchObject({ status: 'setting-up', user: bob, setupMessage: null, verificationSentAt: null, verificationError: null })
  })

  it('never reports an unverified account as ready', () => {
    const store = new SessionStore()
    store.userChanged({ ...alice, emailVerified: false })
    store.setupStarted('alice')
    store.setupSucceeded('alice')
    expect(store.getSnapshot().status).toBe('unverified')
  })

  it('keeps the progress of setting up when the same account is reported again', () => {
    const store = new SessionStore()
    store.userChanged(alice)
    store.setupSucceeded('alice')
    store.userChanged(alice)
    expect(store.getSnapshot().status).toBe('ready')
  })

  it('tells subscribers about changes, and only about changes', () => {
    const store = new SessionStore()
    const listener = vi.fn()
    const unsubscribe = store.subscribe(listener)
    store.userChanged(null)
    store.verificationSending('nobody', true)
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    store.userChanged(alice)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('keeps why a verification email failed until one is sent, for that account only', () => {
    const store = new SessionStore()
    store.userChanged({ ...alice, emailVerified: false })
    store.verificationSending('alice', true)
    store.verificationFailed('alice', 'No email today')
    expect(store.getSnapshot()).toMatchObject({ verificationSending: false, verificationError: 'No email today', verificationSentAt: null })
    store.verificationSent('alice', 42)
    expect(store.getSnapshot()).toMatchObject({ verificationError: null, verificationSentAt: 42 })

    store.verificationFailed('alice', 'No email today')
    store.verificationFailed('bob', 'not Bob’s session')
    store.userChanged(null)
    store.userChanged({ ...alice, emailVerified: false })
    expect(store.getSnapshot().verificationError).toBeNull()
  })

  it('counts the resend cooldown from the last email sent', () => {
    const store = new SessionStore()
    store.userChanged({ ...alice, emailVerified: false })
    expect(resendWaitMs(store.getSnapshot(), 0)).toBe(0)
    store.verificationSent('alice', 10_000)
    expect(resendWaitMs(store.getSnapshot(), 10_000)).toBe(60_000)
    expect(resendWaitMs(store.getSnapshot(), 69_999)).toBe(1)
    expect(resendWaitMs(store.getSnapshot(), 70_000)).toBe(0)
  })
})
