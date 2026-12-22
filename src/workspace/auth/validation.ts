import { passwordProblem } from '../domain/account'
import { MESSAGES } from './messages'

/**
 * Checks made in the browser before anything is sent (docs/phase-2/stage-1-plan.md §6). Firebase checks again on
 * its side; these only save a round trip and give a clear message straight away.
 */

/** Something@something.something, without spaces. Deliberately loose: Firebase has the final say. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export type FormField = 'email' | 'password' | 'notice'

export interface FormProblem {
  field: FormField
  message: string
}

export function emailProblem(email: string): FormProblem | null {
  const value = email.trim()
  if (value === '') return { field: 'email', message: MESSAGES.missingEmail }
  if (!EMAIL_PATTERN.test(value)) return { field: 'email', message: MESSAGES.invalidEmail }
  return null
}

export function signInProblem(email: string, password: string): FormProblem | null {
  return emailProblem(email) ?? (password === '' ? { field: 'password', message: MESSAGES.missingPassword } : null)
}

export function signUpProblem(email: string, password: string, noticeRead: boolean): FormProblem | null {
  const emailIssue = emailProblem(email)
  if (emailIssue) return emailIssue
  const passwordIssue = passwordProblem(password)
  if (passwordIssue) return { field: 'password', message: passwordIssue }
  if (!noticeRead) return { field: 'notice', message: MESSAGES.noticeNotConfirmed }
  return null
}
