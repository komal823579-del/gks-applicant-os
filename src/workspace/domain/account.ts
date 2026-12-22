/** Account rules decided by the owner (docs/phase-2/stage-1-plan.md §15). */

/** Minimum password length (D13). Firebase's password policy is set to the same value. No forced symbols or capitals. */
export const MIN_PASSWORD_LENGTH = 10
/** Firebase's own upper limit for passwords. */
export const MAX_PASSWORD_LENGTH = 4096

/** Public contact address for privacy requests, also the reply-to of account emails (D14). */
export const CONTACT_EMAIL = 'merain.labs+gks@gmail.com'

/** Shown on the account and workspace pages while accounts are in preview (only test accounts exist). */
export const PREVIEW_NOTICE = 'Preview: accounts are for testing; your data may be deleted.'

/** Seconds a person waits before "Resend email" works again. */
export const RESEND_COOLDOWN_SECONDS = 60

/** What is missing from a password, or null when it can be used. Firebase checks the same rule on its side. */
export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`
  if (password.length > MAX_PASSWORD_LENGTH) return `Use at most ${MAX_PASSWORD_LENGTH} characters.`
  return null
}
