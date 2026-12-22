import { describe, expect, it } from 'vitest'
import { CONTACT_EMAIL, MIN_PASSWORD_LENGTH } from '../domain/account'
import { errorCode, errorMessage, MESSAGES, PASSWORD_HINT, PASSWORD_RULE, SESSION_ENDED_CODE, type AuthAction } from './messages'
import { emailProblem, signInProblem, signUpProblem } from './validation'

const ACTIONS: AuthAction[] = ['sign-in', 'sign-up', 'send-email', 'verify', 'reset', 'sign-out', 'setup']
/** An error shaped like the ones Firebase throws (FirebaseError has `code` and `name`). */
const fbError = (code: string) => Object.assign(new Error(code), { name: 'FirebaseError', code })

describe('the texts of the plan (docs/phase-2/stage-1-plan.md §6)', () => {
  it('are used word for word', () => {
    expect(MESSAGES.wrongCredentials).toBe('The email or password is incorrect. No account yet? Create one first.')
    expect(MESSAGES.resetSent).toBe('If an account exists for this address, we’ve sent a reset link. No account yet? Create one first.')
    expect(MESSAGES.offline).toBe('You’re offline. Check your connection and try again.')
    expect(MESSAGES.tooManyAttempts).toBe('Too many attempts. Wait a few minutes and try again.')
    expect(MESSAGES.emailLimit).toBe('We can’t send more emails today. Please try again tomorrow.')
    expect(MESSAGES.disabled).toBe(`This account has been disabled. Contact us at ${CONTACT_EMAIL}`)
    expect(MESSAGES.emailInUse).toBe('An account can’t be created with this address. If it’s yours, sign in or reset your password.')
    expect(MESSAGES.setupFailed).toBe('We couldn’t finish setting up your account. Try again.')
  })

  it('end the disabled-account message with the contact address', () => {
    expect(MESSAGES.disabled.endsWith(CONTACT_EMAIL)).toBe(true)
  })

  it('show the password rule from the owner’s decision', () => {
    expect(PASSWORD_RULE).toBe(`At least ${MIN_PASSWORD_LENGTH} characters`)
    expect(PASSWORD_RULE).toBe('At least 10 characters')
    expect(PASSWORD_HINT.signUp).toBe('Create a new password for this app. Don’t use your email password.')
    expect(PASSWORD_HINT.signIn).toBe('The password you created for this app, not your email password.')
  })
})

describe('errorMessage', () => {
  it.each(ACTIONS)('maps the codes every action shares (%s)', (action) => {
    expect(errorMessage(fbError('auth/network-request-failed'), action)).toBe(MESSAGES.offline)
    expect(errorMessage(fbError('unavailable'), action)).toBe(MESSAGES.offline)
    expect(errorMessage(fbError('auth/too-many-requests'), action)).toBe(MESSAGES.tooManyAttempts)
    expect(errorMessage(fbError('auth/user-disabled'), action)).toBe(MESSAGES.disabled)
    expect(errorMessage(fbError('auth/invalid-email'), action)).toBe(MESSAGES.invalidEmail)
    expect(errorMessage(fbError('auth/missing-email'), action)).toBe(MESSAGES.missingEmail)
    expect(errorMessage(fbError('auth/missing-password'), action)).toBe(MESSAGES.missingPassword)
    expect(errorMessage(fbError('auth/email-already-in-use'), action)).toBe(MESSAGES.emailInUse)
    expect(errorMessage(fbError('auth/user-token-expired'), action)).toBe(MESSAGES.sessionEnded)
    expect(errorMessage(fbError('auth/invalid-user-token'), action)).toBe(MESSAGES.sessionEnded)
    expect(errorMessage(fbError('auth/requires-recent-login'), action)).toBe(MESSAGES.sessionEnded)
    expect(errorMessage(fbError(SESSION_ENDED_CODE), action)).toBe(MESSAGES.sessionEnded)
    expect(errorMessage(fbError('auth/operation-not-allowed'), action)).toBe(MESSAGES.unavailable)
    expect(errorMessage(fbError('auth/admin-restricted-operation'), action)).toBe(MESSAGES.unavailable)
  })

  it('gives one message for a wrong email or a wrong password at sign-in', () => {
    for (const code of ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found']) {
      expect(errorMessage(fbError(code), 'sign-in'), code).toBe(MESSAGES.wrongCredentials)
    }
  })

  it('treats a quota error while sending an email as the daily email limit', () => {
    expect(errorMessage(fbError('auth/quota-exceeded'), 'send-email')).toBe(MESSAGES.emailLimit)
    expect(errorMessage(fbError('auth/quota-exceeded'), 'reset')).toBe(MESSAGES.emailLimit)
    expect(errorMessage(fbError('auth/quota-exceeded'), 'sign-up')).toBe(MESSAGES.tooManyAttempts)
    expect(errorMessage(fbError('auth/quota-exceeded'), 'sign-in')).toBe(MESSAGES.tooManyAttempts)
  })

  it('explains a refused password at sign-up and at sign-in', () => {
    expect(errorMessage(fbError('auth/password-does-not-meet-requirements'), 'sign-up')).toBe(MESSAGES.passwordRejected)
    expect(errorMessage(fbError('auth/weak-password'), 'sign-up')).toBe(MESSAGES.passwordRejected)
    expect(errorMessage(fbError('auth/password-does-not-meet-requirements'), 'sign-in')).toBe(MESSAGES.passwordOutdated)
    expect(errorMessage(fbError('auth/weak-password'), 'sign-in')).toBe(MESSAGES.passwordOutdated)
    // At sign-in the message must hold whether the password typed was right or not: it states the rule only.
    expect(MESSAGES.passwordOutdated).toBe('Passwords need at least 10 characters. If yours is shorter, reset it to choose a new one.')
  })

  it('reports a failed account setup with the plan’s text, unless the cause is known', () => {
    expect(errorMessage(fbError('permission-denied'), 'setup')).toBe(MESSAGES.setupFailed)
    expect(errorMessage(fbError('aborted'), 'setup')).toBe(MESSAGES.setupFailed)
    expect(errorMessage(new Error('anything'), 'setup')).toBe(MESSAGES.setupFailed)
    expect(errorMessage(fbError('unavailable'), 'setup')).toBe(MESSAGES.offline)
    expect(errorMessage(fbError('auth/user-disabled'), 'setup')).toBe(MESSAGES.disabled)
  })

  it('gives a calm generic message for anything unknown', () => {
    expect(errorMessage(fbError('auth/internal-error'), 'sign-in')).toBe(MESSAGES.generic)
    expect(errorMessage(new Error('boom'), 'sign-up')).toBe(MESSAGES.generic)
    expect(errorMessage('not an error', 'reset')).toBe(MESSAGES.generic)
    expect(errorMessage(null, 'verify')).toBe(MESSAGES.generic)
    expect(errorMessage(fbError('auth/invalid-credential'), 'verify')).toBe(MESSAGES.generic)
    expect(MESSAGES.generic).toBe('Something went wrong. Please try again.')
  })

  it('reads the code of Firebase errors only', () => {
    expect(errorCode(fbError('auth/user-disabled'))).toBe('auth/user-disabled')
    expect(errorCode({ code: 42 })).toBeNull()
    expect(errorCode(undefined)).toBeNull()
  })
})

describe('checks before sending', () => {
  it('asks for a valid email address', () => {
    expect(emailProblem('')?.message).toBe(MESSAGES.missingEmail)
    expect(emailProblem('   ')?.message).toBe(MESSAGES.missingEmail)
    expect(emailProblem('name')?.message).toBe(MESSAGES.invalidEmail)
    expect(emailProblem('name@example')?.message).toBe(MESSAGES.invalidEmail)
    expect(emailProblem('na me@example.com')?.message).toBe(MESSAGES.invalidEmail)
    expect(emailProblem(' name@example.com ')).toBeNull()
  })

  it('needs a password to sign in, without applying the sign-up rule', () => {
    expect(signInProblem('a@example.com', '')).toEqual({ field: 'password', message: MESSAGES.missingPassword })
    expect(signInProblem('a@example.com', 'short')).toBeNull()
    expect(signInProblem('bad', 'whatever')?.field).toBe('email')
  })

  it('applies the password rule and the privacy notice box at sign-up, in the order of the form', () => {
    expect(signUpProblem('bad', 'short', false)?.field).toBe('email')
    expect(signUpProblem('a@example.com', '123456789', false)).toEqual({ field: 'password', message: 'Use at least 10 characters.' })
    expect(signUpProblem('a@example.com', '1234567890', false)).toEqual({ field: 'notice', message: MESSAGES.noticeNotConfirmed })
    expect(signUpProblem('a@example.com', '1234567890', true)).toBeNull()
  })
})
