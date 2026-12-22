import { RESEND_COOLDOWN_SECONDS } from '../domain/account'

/**
 * The account session as the pages see it (docs/phase-2/stage-1-plan.md §6, §7). This file has no Firebase code:
 * `actions.ts` feeds it from Firebase, and the pages read it with `useSession`.
 *
 * Everything held here belongs to one account. When the account ID (uid) changes, or on sign-out, the whole state is
 * replaced, so nothing of one account can show while another is signed in (PRD §19.9). Updates that arrive late for
 * an account that is no longer signed in are ignored.
 */

export type SessionStatus =
  /** Firebase has not yet said whether someone is signed in on this device. */
  | 'loading'
  /** Firebase could not be started. */
  | 'unavailable'
  | 'signed-out'
  /** Signed in, email address not verified yet: no access to any record. */
  | 'unverified'
  /** Verified; the profile record is being created or checked. */
  | 'setting-up'
  | 'setup-failed'
  /** Verified, and the profile record exists. */
  | 'ready'

export interface SessionUser {
  uid: string
  email: string | null
  emailVerified: boolean
}

export interface SessionState {
  status: SessionStatus
  /** The signed-in account; null when signed out. */
  user: SessionUser | null
  /** A verification email is being sent. */
  verificationSending: boolean
  /** When the last verification email was sent (milliseconds since 1970), for the resend cooldown. */
  verificationSentAt: number | null
  /** Why the last verification email could not be sent, in words for the verify step; null once one is sent. */
  verificationError: string | null
  /** What went wrong when setting up the account (status `setup-failed`). */
  setupMessage: string | null
}

function stateFor(status: SessionStatus, user: SessionUser | null): SessionState {
  return { status, user, verificationSending: false, verificationSentAt: null, verificationError: null, setupMessage: null }
}

export const INITIAL_SESSION: SessionState = stateFor('loading', null)

/** Milliseconds until "Resend email" works again: 0 when it can be used now. */
export function resendWaitMs(state: SessionState, now: number): number {
  if (state.verificationSentAt === null) return 0
  return Math.max(0, state.verificationSentAt + RESEND_COOLDOWN_SECONDS * 1000 - now)
}

export class SessionStore {
  private state: SessionState = INITIAL_SESSION
  private readonly listeners = new Set<() => void>()

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = (): SessionState => this.state

  private set(next: SessionState) {
    if (next === this.state) return
    this.state = next
    this.listeners.forEach((l) => l())
  }

  /** True when `uid` is the account signed in now. */
  private isCurrent(uid: string): boolean {
    return this.state.user?.uid === uid
  }

  /**
   * Firebase reported who is signed in (null: nobody). A different account starts from an empty state. For the
   * same account, a verified address moves on to setting up, and the progress of setting up is kept.
   */
  userChanged(user: SessionUser | null) {
    if (user === null) {
      this.set(stateFor('signed-out', null))
      return
    }
    const current = this.isCurrent(user.uid) ? this.state : stateFor('loading', null)
    let status: SessionStatus
    if (!user.emailVerified) status = 'unverified'
    else if (current.status === 'setting-up' || current.status === 'setup-failed' || current.status === 'ready') status = current.status
    else status = 'setting-up'
    this.set({ ...current, status, user: { ...user } })
  }

  /** Firebase could not be started in this browser. */
  unavailable() {
    this.set(stateFor('unavailable', null))
  }

  verificationSending(uid: string, sending: boolean) {
    if (!this.isCurrent(uid) || this.state.verificationSending === sending) return
    this.set({ ...this.state, verificationSending: sending })
  }

  verificationSent(uid: string, at: number) {
    if (!this.isCurrent(uid)) return
    this.set({ ...this.state, verificationSending: false, verificationSentAt: at, verificationError: null })
  }

  verificationFailed(uid: string, message: string) {
    if (!this.isCurrent(uid)) return
    this.set({ ...this.state, verificationSending: false, verificationError: message })
  }

  setupStarted(uid: string) {
    if (!this.isCurrent(uid) || !this.state.user?.emailVerified) return
    this.set({ ...this.state, status: 'setting-up', setupMessage: null })
  }

  setupSucceeded(uid: string) {
    if (!this.isCurrent(uid) || !this.state.user?.emailVerified) return
    this.set({ ...this.state, status: 'ready', setupMessage: null })
  }

  setupFailed(uid: string, message: string) {
    if (!this.isCurrent(uid) || !this.state.user?.emailVerified) return
    this.set({ ...this.state, status: 'setup-failed', setupMessage: message })
  }

  /** Back to the state before Firebase answered (tests only). */
  reset() {
    this.set(INITIAL_SESSION)
  }
}

/** The one session of this tab. */
export const session = new SessionStore()
