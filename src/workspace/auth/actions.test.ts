import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MESSAGES } from './messages'

// No Firebase in unit tests: Authentication, the connection and the profile repository are replaced by fakes.
const fake = vi.hoisted(() => ({
  auth: { currentUser: null as unknown },
  onAuthStateChanged: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  sendEmailVerification: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  signOut: vi.fn(),
  ensureProfile: vi.fn(),
}))

vi.mock('../firebase', () => ({ getFirebase: () => ({ auth: fake.auth }) }))
vi.mock('../data/profileRepository', () => ({ ensureProfile: fake.ensureProfile }))
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: fake.onAuthStateChanged,
  createUserWithEmailAndPassword: fake.createUserWithEmailAndPassword,
  signInWithEmailAndPassword: fake.signInWithEmailAndPassword,
  sendEmailVerification: fake.sendEmailVerification,
  sendPasswordResetEmail: fake.sendPasswordResetEmail,
  signOut: fake.signOut,
}))

const fbError = (code: string) => Object.assign(new Error(code), { name: 'FirebaseError', code })

interface FakeUser {
  uid: string
  email: string
  emailVerified: boolean
  /** What the current sign-in token says. */
  tokenVerified: boolean
  reload: ReturnType<typeof vi.fn>
  getIdToken: ReturnType<typeof vi.fn>
  getIdTokenResult: ReturnType<typeof vi.fn>
}

function fakeUser(uid = 'alice', emailVerified = false): FakeUser {
  const user: FakeUser = {
    uid,
    email: `${uid}@example.com`,
    emailVerified,
    tokenVerified: emailVerified,
    reload: vi.fn(async () => {}),
    getIdToken: vi.fn(async (force?: boolean) => {
      if (force) user.tokenVerified = user.emailVerified
      return 'token'
    }),
    getIdTokenResult: vi.fn(async () => ({ claims: { email_verified: user.tokenVerified } })),
  }
  return user
}

/** A fresh copy of the modules for each test, so the "started" flag and the session start empty. */
async function load() {
  vi.resetModules()
  const actions = await import('./actions')
  const { session } = await import('./session')
  return { ...actions, session }
}

/** The listener the session registered with onAuthStateChanged. */
function authListener(): (user: unknown) => void {
  return fake.onAuthStateChanged.mock.calls.at(-1)![1]
}

beforeEach(() => {
  vi.clearAllMocks()
  fake.auth.currentUser = null
  fake.ensureProfile.mockResolvedValue('created')
  fake.signOut.mockResolvedValue(undefined)
  fake.sendEmailVerification.mockResolvedValue(undefined)
  fake.sendPasswordResetEmail.mockResolvedValue(undefined)
})

describe('accountUrl', () => {
  it('points to the account page under the app’s base path', async () => {
    const { accountUrl } = await load()
    expect(accountUrl('https://preview.example.app', '/')).toBe('https://preview.example.app/account')
    expect(accountUrl('https://example.github.io', '/gks-applicant-os/')).toBe('https://example.github.io/gks-applicant-os/account')
    expect(accountUrl()).toBe(`${window.location.origin}/account`)
  })
})

describe('startSession', () => {
  it('follows Firebase, once, and sets up a verified account', async () => {
    const { startSession, session } = await load()
    startSession()
    startSession()
    expect(fake.onAuthStateChanged).toHaveBeenCalledTimes(1)
    expect(fake.onAuthStateChanged.mock.calls[0][0]).toBe(fake.auth)

    authListener()(null)
    expect(session.getSnapshot().status).toBe('signed-out')

    const alice = fakeUser('alice', true)
    authListener()(alice)
    expect(session.getSnapshot().status).toBe('setting-up')
    await vi.waitFor(() => expect(session.getSnapshot().status).toBe('ready'))
    expect(fake.ensureProfile).toHaveBeenCalledWith('alice')
    // The token already said "verified": no extra round trip.
    expect(alice.getIdToken).not.toHaveBeenCalledWith(true)
  })

  it('gets a fresh token before creating the profile when the current one predates verification', async () => {
    const { startSession, session } = await load()
    startSession()
    const alice = fakeUser('alice', true)
    alice.tokenVerified = false
    fake.ensureProfile.mockImplementation(async () => {
      // The access rules only let a verified token create the profile.
      expect(alice.tokenVerified).toBe(true)
      return 'created'
    })
    authListener()(alice)
    await vi.waitFor(() => expect(session.getSnapshot().status).toBe('ready'))
    expect(alice.getIdToken).toHaveBeenCalledWith(true)
  })

  it('keeps the top bar’s signed-in marker in step: on when ready, off when signed out or unverified', async () => {
    localStorage.clear()
    const { startSession } = await load()
    const marker = () => localStorage.getItem('gks-applicant-os:signed-in')
    startSession()
    const alice = fakeUser('alice', true)
    authListener()(alice)
    // Not yet: the account is still being set up.
    expect(marker()).toBeNull()
    await vi.waitFor(() => expect(marker()).toBe('1'))
    authListener()(null)
    expect(marker()).toBeNull()
    authListener()(fakeUser('bob', false))
    expect(marker()).toBeNull()
  })

  it('leaves an unverified account at the verify step, with no profile', async () => {
    const { startSession, session } = await load()
    startSession()
    authListener()(fakeUser('alice', false))
    expect(session.getSnapshot().status).toBe('unverified')
    expect(fake.ensureProfile).not.toHaveBeenCalled()
  })

  it('reports a failed setup without claiming success, and tries again on request', async () => {
    const { startSession, retrySetup, session } = await load()
    startSession()
    const alice = fakeUser('alice', true)
    fake.auth.currentUser = alice
    fake.ensureProfile.mockRejectedValueOnce(fbError('permission-denied'))
    authListener()(alice)
    await vi.waitFor(() => expect(session.getSnapshot().status).toBe('setup-failed'))
    expect(session.getSnapshot().setupMessage).toBe(MESSAGES.setupFailed)

    fake.ensureProfile.mockRejectedValueOnce(fbError('unavailable'))
    await retrySetup()
    expect(session.getSnapshot()).toMatchObject({ status: 'setup-failed', setupMessage: MESSAGES.offline })

    await retrySetup()
    expect(session.getSnapshot().status).toBe('ready')
    expect(fake.ensureProfile).toHaveBeenCalledTimes(3)
  })

  it('runs one setup at a time for an account', async () => {
    const { startSession, retrySetup, session } = await load()
    startSession()
    const alice = fakeUser('alice', true)
    fake.auth.currentUser = alice
    let finish: (v: string) => void = () => {}
    fake.ensureProfile.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)))
    authListener()(alice)
    const second = retrySetup()
    await vi.waitFor(() => expect(fake.ensureProfile).toHaveBeenCalledTimes(1))
    finish('created')
    await second
    expect(session.getSnapshot().status).toBe('ready')
    expect(fake.ensureProfile).toHaveBeenCalledTimes(1)
  })

  it('keeps nothing of the first account when a second one signs in', async () => {
    const { startSession, session } = await load()
    startSession()
    const alice = fakeUser('alice', true)
    authListener()(alice)
    await vi.waitFor(() => expect(session.getSnapshot().status).toBe('ready'))
    authListener()(null)
    authListener()(fakeUser('bob', false))
    expect(session.getSnapshot()).toMatchObject({ status: 'unverified', user: { uid: 'bob', email: 'bob@example.com' }, verificationSentAt: null })
  })
})

describe('signUp', () => {
  it('creates the account, then sends the verification email with a link back to the account page', async () => {
    const { signUp, session } = await load()
    const alice = fakeUser('alice', false)
    fake.createUserWithEmailAndPassword.mockResolvedValue({ user: alice })
    await expect(signUp(' alice@example.com ', 'long enough password')).resolves.toEqual({ uid: 'alice', emailSent: true })
    expect(fake.createUserWithEmailAndPassword).toHaveBeenCalledWith(fake.auth, 'alice@example.com', 'long enough password')
    expect(fake.sendEmailVerification).toHaveBeenCalledTimes(1)
    expect(fake.sendEmailVerification).toHaveBeenCalledWith(alice, { url: `${window.location.origin}/account` })
    expect(session.getSnapshot()).toMatchObject({ status: 'unverified', verificationSending: false })
    expect(session.getSnapshot().verificationSentAt).toEqual(expect.any(Number))
  })

  it.each(['auth/unauthorized-continue-uri', 'auth/invalid-continue-uri'])('sends again without the link when Firebase refuses it (%s)', async (code) => {
    const { signUp } = await load()
    const alice = fakeUser('alice', false)
    fake.createUserWithEmailAndPassword.mockResolvedValue({ user: alice })
    fake.sendEmailVerification.mockRejectedValueOnce(fbError(code))
    await expect(signUp('alice@example.com', 'long enough password')).resolves.toEqual({ uid: 'alice', emailSent: true })
    expect(fake.sendEmailVerification).toHaveBeenCalledTimes(2)
    expect(fake.sendEmailVerification.mock.calls[1]).toEqual([alice, undefined])
  })

  it('reports an email that could not be sent, once the account exists', async () => {
    const { signUp, session } = await load()
    fake.createUserWithEmailAndPassword.mockResolvedValue({ user: fakeUser('alice', false) })
    const limit = fbError('auth/quota-exceeded')
    fake.sendEmailVerification.mockRejectedValue(limit)
    await expect(signUp('alice@example.com', 'long enough password')).resolves.toEqual({ uid: 'alice', emailSent: false, error: limit })
    expect(fake.sendEmailVerification).toHaveBeenCalledTimes(1)
    expect(session.getSnapshot()).toMatchObject({
      status: 'unverified',
      verificationSending: false,
      verificationSentAt: null,
      verificationError: MESSAGES.emailLimit,
    })
  })

  it('passes on errors creating the account', async () => {
    const { signUp } = await load()
    fake.createUserWithEmailAndPassword.mockRejectedValue(fbError('auth/email-already-in-use'))
    await expect(signUp('alice@example.com', 'long enough password')).rejects.toMatchObject({ code: 'auth/email-already-in-use' })
    expect(fake.sendEmailVerification).not.toHaveBeenCalled()
  })
})

describe('verification', () => {
  it('resends at most once a minute', async () => {
    const { resendVerification, session } = await load()
    const alice = fakeUser('alice', false)
    fake.auth.currentUser = alice
    session.userChanged({ uid: 'alice', email: alice.email, emailVerified: false })
    await expect(resendVerification()).resolves.toBe(true)
    await expect(resendVerification()).resolves.toBe(false)
    expect(fake.sendEmailVerification).toHaveBeenCalledTimes(1)
    expect(fake.sendEmailVerification).toHaveBeenCalledWith(alice, { url: `${window.location.origin}/account` })
  })

  it('reports a failed resend, and lets the person try again straight away', async () => {
    const { resendVerification, session } = await load()
    const alice = fakeUser('alice', false)
    fake.auth.currentUser = alice
    session.userChanged({ uid: 'alice', email: alice.email, emailVerified: false })
    fake.sendEmailVerification.mockRejectedValueOnce(fbError('auth/network-request-failed'))
    await expect(resendVerification()).rejects.toMatchObject({ code: 'auth/network-request-failed' })
    expect(session.getSnapshot()).toMatchObject({ verificationSending: false, verificationSentAt: null, verificationError: MESSAGES.offline })
    await expect(resendVerification()).resolves.toBe(true)
    expect(session.getSnapshot()).toMatchObject({ verificationError: null, verificationSentAt: expect.any(Number) })
  })

  it('“I’ve verified” reloads, then refreshes the token, then sets up the account', async () => {
    const { refreshVerification, session } = await load()
    const alice = fakeUser('alice', false)
    fake.auth.currentUser = alice
    session.userChanged({ uid: 'alice', email: alice.email, emailVerified: false })
    const order: string[] = []
    alice.reload.mockImplementation(async () => {
      order.push('reload')
      alice.emailVerified = true
    })
    alice.getIdToken.mockImplementation(async (force?: boolean) => {
      order.push(`getIdToken(${force})`)
      if (force) alice.tokenVerified = true
      return 'token'
    })
    fake.ensureProfile.mockImplementation(async () => {
      order.push('ensureProfile')
      return 'created'
    })
    await expect(refreshVerification()).resolves.toBe(true)
    expect(order).toEqual(['reload', 'getIdToken(true)', 'ensureProfile'])
    expect(session.getSnapshot().status).toBe('ready')
  })

  it('“I’ve verified” before verifying changes nothing', async () => {
    const { refreshVerification, session } = await load()
    const alice = fakeUser('alice', false)
    fake.auth.currentUser = alice
    session.userChanged({ uid: 'alice', email: alice.email, emailVerified: false })
    await expect(refreshVerification()).resolves.toBe(false)
    expect(alice.getIdToken).not.toHaveBeenCalled()
    expect(fake.ensureProfile).not.toHaveBeenCalled()
    expect(session.getSnapshot().status).toBe('unverified')
  })

  it('says the session has ended when nobody is signed in any more', async () => {
    const { resendVerification, session } = await load()
    session.userChanged({ uid: 'alice', email: 'alice@example.com', emailVerified: false })
    await expect(resendVerification()).rejects.toMatchObject({ code: 'session-ended' })
    expect(session.getSnapshot().status).toBe('signed-out')
  })
})

describe('sendReset (never reveals whether an account exists)', () => {
  it('sends the reset email with a link back to the account page', async () => {
    const { sendReset } = await load()
    await expect(sendReset(' alice@example.com ')).resolves.toBeUndefined()
    expect(fake.sendPasswordResetEmail).toHaveBeenCalledWith(fake.auth, 'alice@example.com', { url: `${window.location.origin}/account` })
  })

  it('sends again without the link when Firebase refuses it', async () => {
    const { sendReset } = await load()
    fake.sendPasswordResetEmail.mockRejectedValueOnce(fbError('auth/unauthorized-continue-uri'))
    await expect(sendReset('alice@example.com')).resolves.toBeUndefined()
    expect(fake.sendPasswordResetEmail.mock.calls[1]).toEqual([fake.auth, 'alice@example.com', undefined])
  })

  it.each(['auth/user-not-found', 'auth/internal-error', 'auth/missing-continue-uri', 'something-else'])('answers as if sent for %s', async (code) => {
    const { sendReset } = await load()
    fake.sendPasswordResetEmail.mockRejectedValue(fbError(code))
    await expect(sendReset('alice@example.com')).resolves.toBeUndefined()
  })

  it.each(['auth/invalid-email', 'auth/missing-email', 'auth/network-request-failed', 'auth/too-many-requests', 'auth/quota-exceeded'])(
    'reports %s',
    async (code) => {
      const { sendReset } = await load()
      fake.sendPasswordResetEmail.mockRejectedValue(fbError(code))
      await expect(sendReset('alice@example.com')).rejects.toMatchObject({ code })
    },
  )
})

describe('signIn and signOut', () => {
  it('signs in with the trimmed address and passes errors on', async () => {
    const { signIn } = await load()
    fake.signInWithEmailAndPassword.mockResolvedValueOnce({ user: fakeUser() })
    await signIn(' alice@example.com ', 'pw')
    expect(fake.signInWithEmailAndPassword).toHaveBeenCalledWith(fake.auth, 'alice@example.com', 'pw')
    fake.signInWithEmailAndPassword.mockRejectedValueOnce(fbError('auth/invalid-credential'))
    await expect(signIn('alice@example.com', 'wrong')).rejects.toMatchObject({ code: 'auth/invalid-credential' })
  })

  it('signs out and clears the session', async () => {
    const { signOut, session } = await load()
    session.userChanged({ uid: 'alice', email: 'alice@example.com', emailVerified: true })
    session.setupSucceeded('alice')
    await signOut()
    expect(fake.signOut).toHaveBeenCalledWith(fake.auth)
    expect(session.getSnapshot()).toMatchObject({ status: 'signed-out', user: null })
  })
})
