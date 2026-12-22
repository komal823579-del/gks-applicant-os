import { CONTACT_EMAIL, MIN_PASSWORD_LENGTH } from '../domain/account'

/**
 * What the account pages say (docs/phase-2/stage-1-plan.md §6). The texts of the plan are used word for word, with
 * the app's typographic apostrophe (’).
 */
export const MESSAGES = {
  // The second sentence was added after the owner's phone test (22 December 2026): someone without an account tried
  // to sign in with their email account's password. It is shown for every wrong sign-in, so it reveals nothing.
  wrongCredentials: 'The email or password is incorrect. No account yet? Create one first.',
  emailInUse: 'An account can’t be created with this address. If it’s yours, sign in or reset your password.',
  offline: 'You’re offline. Check your connection and try again.',
  tooManyAttempts: 'Too many attempts. Wait a few minutes and try again.',
  emailLimit: 'We can’t send more emails today. Please try again tomorrow.',
  disabled: `This account has been disabled. Contact us at ${CONTACT_EMAIL}`,
  setupFailed: 'We couldn’t finish setting up your account. Try again.',
  resetSent: 'If an account exists for this address, we’ve sent a reset link. No account yet? Create one first.',
  invalidEmail: 'Enter a valid email address.',
  missingEmail: 'Enter your email address.',
  missingPassword: 'Enter your password.',
  passwordRejected: 'This password doesn’t meet the password rules. Choose a different one.',
  passwordOutdated: `Passwords need at least ${MIN_PASSWORD_LENGTH} characters. If yours is shorter, reset it to choose a new one.`,
  noticeNotConfirmed: 'Tick the box to confirm you have read the privacy notice.',
  sessionEnded: 'Your session has ended. Sign in again.',
  notVerifiedYet: 'Your email address isn’t verified yet. Open the link in the email, then try again.',
  unavailable: 'Accounts aren’t available right now. Try again later.',
  generic: 'Something went wrong. Please try again.',
} as const

/** The password rule as shown under the password field. */
export const PASSWORD_RULE = `At least ${MIN_PASSWORD_LENGTH} characters`

/** Under the password field: the app's password is its own, not the email account's (owner's phone test, 22 December 2026). */
export const PASSWORD_HINT = {
  signUp: 'Create a new password for this app. Don’t use your email password.',
  signIn: 'The password you created for this app, not your email password.',
} as const

/**
 * What the person was doing when the error happened. The same error code can need different words: a quota error
 * while sending an email is the daily email limit, and a refused password means something else at sign-in.
 */
export type AuthAction = 'sign-in' | 'sign-up' | 'send-email' | 'verify' | 'reset' | 'sign-out' | 'setup'

/** Code of a Firebase error ("auth/…" for Authentication, a bare code such as "unavailable" for Firestore), or null. */
export function errorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('code' in error)) return null
  return typeof error.code === 'string' ? error.code : null
}

/** Our own code for an action that needs a signed-in account when there is none (for example after a sign-out in another tab). */
export const SESSION_ENDED_CODE = 'session-ended'

/**
 * The message for an error from Firebase. Codes are the ones the installed Firebase SDK produces: see the error
 * table in the report for where each was confirmed. Anything unknown gets a calm generic message.
 */
export function errorMessage(error: unknown, action: AuthAction): string {
  switch (errorCode(error)) {
    // Authentication: the request never reached Google (no connection, or no answer within the SDK's time limit).
    case 'auth/network-request-failed':
    // Firestore: the server can't be reached.
    case 'unavailable':
      return MESSAGES.offline
    // TOO_MANY_ATTEMPTS_TRY_LATER and RESET_PASSWORD_EXCEED_LIMIT both arrive as this code.
    case 'auth/too-many-requests':
      return MESSAGES.tooManyAttempts
    case 'auth/quota-exceeded':
      return action === 'send-email' || action === 'reset' ? MESSAGES.emailLimit : MESSAGES.tooManyAttempts
    case 'auth/user-disabled':
      return MESSAGES.disabled
    case 'auth/invalid-email':
      return MESSAGES.invalidEmail
    case 'auth/missing-email':
      return MESSAGES.missingEmail
    case 'auth/missing-password':
      return MESSAGES.missingPassword
    case 'auth/email-already-in-use':
      return MESSAGES.emailInUse
    // With email enumeration protection (on by default) a wrong email or password is "invalid-credential";
    // without it, the older codes say which of the two was wrong. All get the same message.
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return action === 'sign-in' ? MESSAGES.wrongCredentials : action === 'setup' ? MESSAGES.setupFailed : MESSAGES.generic
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return action === 'sign-in' ? MESSAGES.passwordOutdated : MESSAGES.passwordRejected
    case 'auth/user-token-expired':
    case 'auth/invalid-user-token':
    case 'auth/requires-recent-login':
    case SESSION_ENDED_CODE:
      return MESSAGES.sessionEnded
    // The email and password provider, or sign-up itself, is switched off in the Firebase project.
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return MESSAGES.unavailable
    default:
      return action === 'setup' ? MESSAGES.setupFailed : MESSAGES.generic
  }
}
