import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type ActionCodeSettings,
  type User,
} from 'firebase/auth'
import { ensureProfile } from '../data/profileRepository'
import { getFirebase } from '../firebase'
import { writeSignedInHint } from '../signedInHint'
import { errorCode, errorMessage, SESSION_ENDED_CODE } from './messages'
import { resendWaitMs, session, type SessionStatus, type SessionUser } from './session'

/**
 * Sign-up, sign-in, verification, reset and sign-out with Firebase Authentication (docs/phase-2/stage-1-plan.md §6),
 * and the link between Firebase and the session the pages read (`session.ts`).
 *
 * The functions throw Firebase's errors unchanged; the pages turn them into words with `errorMessage`.
 */

function toSessionUser(user: User): SessionUser {
  return { uid: user.uid, email: user.email, emailVerified: user.emailVerified }
}

/** The account page of this app, where the links in Firebase's emails lead back to. */
export function accountUrl(origin: string = window.location.origin, base: string = import.meta.env.BASE_URL): string {
  return new URL('account', `${origin}${base.endsWith('/') ? base : `${base}/`}`).href
}

function actionCodeSettings(): ActionCodeSettings {
  return { url: accountUrl() }
}

/** Firebase refused the link back to the app: its address is not in the project's list of authorised domains. */
function isContinueUrlError(error: unknown): boolean {
  const code = errorCode(error)
  return code === 'auth/unauthorized-continue-uri' || code === 'auth/invalid-continue-uri'
}

/**
 * Sends with the link back to the app; if Firebase refuses that link, sends once more without it, so the person
 * still gets the email (Firebase's page then simply has no "Continue" button).
 */
async function withContinueUrl(send: (settings: ActionCodeSettings | undefined) => Promise<void>): Promise<void> {
  try {
    await send(actionCodeSettings())
  } catch (error) {
    if (!isContinueUrlError(error)) throw error
    await send(undefined)
  }
}

function sessionEnded(): Error {
  return Object.assign(new Error('No account is signed in.'), { code: SESSION_ENDED_CODE })
}

/** The account signed in now; throws when there is none. */
function currentUser(): User {
  const user = getFirebase().auth.currentUser
  if (!user) {
    session.userChanged(null)
    throw sessionEnded()
  }
  return user
}

// --- Setting up the account --------------------------------------------------------------------------------------

let setupRun: { uid: string; done: Promise<void> } | null = null

/**
 * Creates the profile record once the address is verified (PRD §19.1). The access rules read "verified" from the
 * sign-in token, and only a token issued after verification says so: if the current one doesn't, a fresh one is
 * fetched first. One run per account at a time; a second call waits for the first.
 */
function setUp(user: User): Promise<void> {
  if (setupRun?.uid === user.uid) return setupRun.done
  const uid = user.uid
  const done = (async () => {
    session.setupStarted(uid)
    try {
      const token = await user.getIdTokenResult()
      if (token.claims.email_verified !== true) await user.getIdToken(true)
      await ensureProfile(uid)
      session.setupSucceeded(uid)
    } catch (error) {
      session.setupFailed(uid, errorMessage(error, 'setup'))
    }
  })()
  const run = { uid, done }
  setupRun = run
  return done.finally(() => {
    if (setupRun === run) setupRun = null
  })
}

async function userChanged(user: User | null): Promise<void> {
  session.userChanged(user ? toSessionUser(user) : null)
  if (user?.emailVerified && session.getSnapshot().status !== 'ready') await setUp(user)
}

let started = false

/**
 * Keeps the top bar's marker (signedInHint.ts) in step with the session: on once an account is ready, off when nobody
 * is signed in or the address is not verified yet. Other states (loading, setting up) leave it as it is.
 */
export function syncSignedInHint(status: SessionStatus): void {
  if (status === 'ready') writeSignedInHint(true)
  else if (status === 'signed-out' || status === 'unverified') writeSignedInHint(false)
}

/**
 * Starts following who is signed in on this device. Safe to call more than once. Firebase reports the account
 * restored from the browser's storage (or none) first, then every sign-in and sign-out, including the sign-out it
 * does itself when refreshing the session shows that the account was disabled or its sign-in is no longer valid.
 */
export function startSession(): void {
  if (started) return
  started = true
  session.subscribe(() => syncSignedInHint(session.getSnapshot().status))
  try {
    onAuthStateChanged(getFirebase().auth, (user) => void userChanged(user))
  } catch {
    session.unavailable()
  }
}

/** Tries again to set up the account after a failure. */
export async function retrySetup(): Promise<void> {
  const user = currentUser()
  session.userChanged(toSessionUser(user))
  if (user.emailVerified) await setUp(user)
}

// --- Actions -----------------------------------------------------------------------------------------------------

/** Sends the verification email; the session records when it was sent, or why it could not be sent. */
async function sendVerification(user: User): Promise<void> {
  session.verificationSending(user.uid, true)
  try {
    await withContinueUrl((settings) => sendEmailVerification(user, settings))
    session.verificationSent(user.uid, Date.now())
  } catch (error) {
    session.verificationFailed(user.uid, errorMessage(error, 'send-email'))
    throw error
  } finally {
    session.verificationSending(user.uid, false)
  }
}

export type SignUpResult = { uid: string } & ({ emailSent: true } | { emailSent: false; error: unknown })

/**
 * Creates the account, which also signs it in, then sends the verification email. Throws if the account can't be
 * created. If only the email fails, the account exists: the result and the session (`verificationError`, shown on
 * the verify step) say why, and "Resend email" can try again.
 */
export async function signUp(email: string, password: string): Promise<SignUpResult> {
  const { user } = await createUserWithEmailAndPassword(getFirebase().auth, email.trim(), password)
  session.userChanged(toSessionUser(user))
  try {
    await sendVerification(user)
    return { uid: user.uid, emailSent: true }
  } catch (error) {
    return { uid: user.uid, emailSent: false, error }
  }
}

/** Signs in. The session then moves on by itself: to the verify step, or to setting up and ready. */
export async function signIn(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(getFirebase().auth, email.trim(), password)
}

/**
 * Sends the verification email again, at most once per cooldown (RESEND_COOLDOWN_SECONDS). Returns false, sending
 * nothing, while an email is being sent or the cooldown runs.
 */
export async function resendVerification(): Promise<boolean> {
  const user = currentUser()
  const state = session.getSnapshot()
  if (state.verificationSending || resendWaitMs(state, Date.now()) > 0) return false
  await sendVerification(user)
  return true
}

/**
 * "I've verified": asks Firebase for the account's current state. If the address is now verified, gets a fresh
 * token (only a new token carries "verified" to the access rules) and sets up the account. Returns false when the
 * address is still not verified.
 */
export async function refreshVerification(): Promise<boolean> {
  const user = currentUser()
  await user.reload()
  if (!user.emailVerified) {
    session.userChanged(toSessionUser(user))
    return false
  }
  await user.getIdToken(true)
  session.userChanged(toSessionUser(user))
  await setUp(user)
  return true
}

/** Codes that sendReset reports; for anything else the page shows the same neutral message as for success. */
const RESET_ERRORS_TO_REPORT = new Set(['auth/invalid-email', 'auth/missing-email', 'auth/network-request-failed', 'auth/too-many-requests', 'auth/quota-exceeded'])

/**
 * Asks Firebase to email a password reset link. Whether an account exists for the address is never revealed:
 * apart from a badly written address, no connection, too many attempts or the daily email limit, every outcome
 * (an unknown address included) ends as if the link was sent.
 */
export async function sendReset(email: string): Promise<void> {
  try {
    await withContinueUrl((settings) => sendPasswordResetEmail(getFirebase().auth, email.trim(), settings))
  } catch (error) {
    const code = errorCode(error)
    if (code !== null && RESET_ERRORS_TO_REPORT.has(code)) throw error
  }
}

/** Signs out and clears everything of the account held in memory. What Phase 1 saved on the device stays. */
export async function signOut(): Promise<void> {
  await firebaseSignOut(getFirebase().auth)
  session.userChanged(null)
}
