import type { Page } from '@playwright/test'
import { open } from '../fixtures.ts'
import { expect, verifyEmail } from './helpers.ts'

/**
 * The account page (src/workspace/pages/AccountPage.tsx) as a person uses it, for the account-flow tests. The texts
 * are written out here on purpose (docs/phase-2/stage-1-plan.md §6, with the app's ’ apostrophe), so a change of
 * wording shows up as a failing test.
 */

export const TEXT = {
  previewNotice: 'Preview: accounts are for testing; your data may be deleted.',
  passwordRule: 'At least 10 characters',
  passwordTooShort: 'Use at least 10 characters.',
  wrongCredentials: 'The email or password is incorrect. No account yet? Create one first.',
  emailInUse: 'An account can’t be created with this address. If it’s yours, sign in or reset your password.',
  offline: 'You’re offline. Check your connection and try again.',
  resetSent: 'If an account exists for this address, we’ve sent a reset link. No account yet? Create one first.',
  notVerifiedYet: 'Your email address isn’t verified yet. Open the link in the email, then try again.',
} as const

/** The headings of the page's steps (h2). */
export const STEP = {
  signIn: 'Sign in',
  signUp: 'Create an account',
  reset: 'Reset your password',
  verify: 'Verify your email',
  settingUp: 'Setting up your account',
  ready: 'Your account is ready',
} as const

/** The 15 fields a person can fill in later, and the 4 the app sets: a new profile has exactly these keys. */
export const PROFILE_FIELDS = [
  'displayName',
  'citizenshipCountry',
  'residenceCountry',
  'preferredLanguage',
  'timezone',
  'programme',
  'intendedYear',
  'intendedLevel',
  'currentEducation',
  'graduationStatus',
  'intendedMajor',
  'preferredStudyLanguage',
  'stage',
  'track',
  'preparationStartDate',
] as const
export const SYSTEM_FIELDS = ['schemaVersion', 'noticeVersion', 'createdAt', 'updatedAt'] as const

export const step = (page: Page, name: string) => page.getByRole('heading', { level: 2, name, exact: true })
export const emailField = (page: Page) => page.getByLabel('Email address', { exact: true })
export const passwordField = (page: Page) => page.getByLabel('Password', { exact: true })
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
/** The error of the last request (role "alert"). */
export const alert = (page: Page) => page.getByRole('alert')

/** Opens the account page and waits until it knows whether someone is signed in. */
export async function openAccount(page: Page, expected: string = STEP.signIn): Promise<void> {
  await open(page, '/account')
  await expect(step(page, expected)).toBeVisible()
}

/**
 * Records every step heading the page shows, in order, from the next page load on, so a step that is passed through
 * quickly (setting up) can still be checked afterwards. Read it with `stepsSeen`.
 */
export async function recordSteps(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const seen: string[] = []
    ;(window as unknown as { __steps: string[] }).__steps = seen
    const note = () => {
      const text = document.querySelector('[data-step-heading]')?.textContent ?? null
      if (text !== null && seen.at(-1) !== text) seen.push(text)
    }
    new MutationObserver(note).observe(document, { childList: true, subtree: true, characterData: true })
  })
}

export const stepsSeen = (page: Page) => page.evaluate(() => (window as unknown as { __steps?: string[] }).__steps ?? [])

/** Fills in and sends the create-account form (the page must show the sign-in or create-account form). */
export async function submitSignUp(page: Page, email: string, password: string, { tickNotice = true } = {}): Promise<void> {
  if (await step(page, STEP.signIn).isVisible()) await button(page, 'Create an account').click()
  await expect(step(page, STEP.signUp)).toBeVisible()
  await emailField(page).fill(email)
  await passwordField(page).fill(password)
  if (tickNotice) await page.getByRole('checkbox', { name: 'I have read the privacy notice' }).check()
  await button(page, 'Create account').click()
}

/** Creates an account through the page; ends on the verify step. */
export async function signUp(page: Page, email: string, password: string): Promise<void> {
  await submitSignUp(page, email, password)
  await expect(step(page, STEP.verify)).toBeVisible()
}

/** Verifies the address with the emailed link, then taps "I’ve verified"; ends on the dashboard. */
export async function verifyAndContinue(page: Page, email: string): Promise<void> {
  await verifyEmail(email)
  await button(page, 'I’ve verified').click()
  await expectDashboard(page)
}

/** Creates and verifies an account through the page; ends on the dashboard. */
export async function signUpVerified(page: Page, email: string, password: string): Promise<void> {
  await signUp(page, email, password)
  await verifyAndContinue(page, email)
}

/** Fills in and sends the sign-in form. */
export async function submitSignIn(page: Page, email: string, password: string): Promise<void> {
  await expect(step(page, STEP.signIn)).toBeVisible()
  await emailField(page).fill(email)
  await passwordField(page).fill(password)
  await button(page, 'Sign in').click()
}

/** The account page's ready step, for an account that was already signed in when the page opened. */
export async function expectReady(page: Page, email: string): Promise<void> {
  await expect(step(page, STEP.ready)).toBeVisible()
  await expect(page.getByText(`Signed in as ${email}`, { exact: true })).toBeVisible()
}

/** The account button in the top bar (docs/phase-2/stage-2-plan.md §3). */
export const topBarAccount = (page: Page) => page.getByRole('banner').first().getByRole('link', { name: /^(Sign in|My workspace)$/ })

/** The dashboard, with the profile read: where signing in or verifying ends (PRD §5.3 step 10). */
export async function expectDashboard(page: Page): Promise<void> {
  await expect(page).toHaveURL(/\/workspace$/)
  await expect(page.getByRole('heading', { level: 1, name: 'My workspace', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'What to do next', exact: true })).toBeVisible()
  await expect(topBarAccount(page)).toHaveText('My workspace')
}

/** Signs out on the account page (opened if need be); ends on the sign-in form, with "Sign in" in the top bar. */
export async function signOut(page: Page): Promise<void> {
  if (!new URL(page.url()).pathname.endsWith('/account')) await open(page, '/account')
  await expect(step(page, STEP.ready)).toBeVisible()
  await button(page, 'Sign out').click()
  await expect(step(page, STEP.signIn)).toBeVisible()
  await expect(topBarAccount(page)).toHaveText('Sign in')
}
