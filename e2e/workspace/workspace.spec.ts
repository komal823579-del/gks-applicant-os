import type { Page } from '@playwright/test'
import { h1, open } from '../fixtures.ts'
import { accountByEmail, createAccount, expect, readDocument, test, testPassword, uniqueEmail } from './helpers.ts'
import { expectDashboard, openAccount, signOut, STEP, step, submitSignIn, topBarAccount } from './account-page.ts'

/**
 * Stage 2 (docs/phase-2/stage-2-plan.md): the top-bar button, the dashboard and the My profile page, against the
 * local Firebase copies. The words on screen are written out here on purpose, so a change of wording shows up.
 */

const DASHBOARD = {
  next: 'What to do next',
  dates: 'Upcoming official dates',
  details: 'Your details',
  addDetails: 'Add your GKS plan details',
  useAnswers: 'Use the answers saved on this device',
} as const

const PROFILE = {
  plan: 'Your GKS plan',
  education: 'Your education',
  about: 'About you',
} as const

/** A dashboard section (a card with an h2). */
const section = (page: Page, name: string) => page.locator('section').filter({ has: page.getByRole('heading', { level: 2, name, exact: true }) })
/** A part of the profile page: a form named by its heading. */
const part = (page: Page, name: string) => page.getByRole('form', { name, exact: true })

/** Creates a verified account and signs in on the account page; ends on the dashboard. */
async function signedIn(page: Page, name = 'alice'): Promise<{ email: string; uid: string }> {
  const email = uniqueEmail(name)
  const password = testPassword()
  const uid = await createAccount(email, password, { verified: true })
  await openAccount(page)
  await submitSignIn(page, email, password)
  await expectDashboard(page)
  return { email, uid }
}

test('the top bar leads to the account page, then to the workspace, and back after signing out', async ({ page }) => {
  const email = uniqueEmail()
  const password = testPassword()
  await createAccount(email, password, { verified: true })
  await open(page, '/')
  await expect(topBarAccount(page)).toHaveText('Sign in')
  await topBarAccount(page).click()
  await expect(page).toHaveURL(/\/account$/)
  await submitSignIn(page, email, password)
  await expectDashboard(page)

  // Public pages stay as they were, with the button now saying "My workspace".
  await open(page, '/guide')
  await expect(h1(page)).toHaveText('Guide')
  await topBarAccount(page).click()
  await expectDashboard(page)

  await signOut(page)
  await open(page, '/workspace')
  await expect(page.getByRole('heading', { level: 2, name: 'Sign in to open your workspace', exact: true })).toBeVisible()
  await expect(page.getByText(email)).toHaveCount(0)
})

test('signed out, the workspace explains why, and “Create an account” opens the create form', async ({ page }) => {
  await open(page, '/workspace/profile')
  await expect(page.getByRole('heading', { level: 2, name: 'Sign in to open your workspace', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Create an account', exact: true }).click()
  // The link carries the page to come back to after signing in (docs/phase-2/stage-3-plan.md D31).
  await expect(page).toHaveURL(/\/account\?mode=create&next=%2Fworkspace%2Fprofile$/)
  await expect(step(page, STEP.signUp)).toBeVisible()
})

test('a new account: the dashboard offers setup steps, not made-up tasks or scores', async ({ page }) => {
  await signedIn(page)
  const next = section(page, DASHBOARD.next)
  await expect(next.getByText(DASHBOARD.addDetails, { exact: true })).toBeVisible()
  await expect(section(page, DASHBOARD.dates)).toContainText('Choose your programme and GKS year in your profile to see official dates.')
  await expect(section(page, DASHBOARD.details)).toContainText('0 of 14 details filled in')
  expect(await page.locator('main').innerText()).not.toMatch(/%/)
})

test('the profile: a part saves, survives a reload, and the dashboard shows it', async ({ page }) => {
  const { uid } = await signedIn(page)
  await open(page, '/workspace/profile')
  const plan = part(page, PROFILE.plan)
  await plan.getByLabel('Programme', { exact: true }).selectOption({ label: 'Undergraduate (GKS-U)' })
  await plan.getByLabel('GKS year', { exact: true }).selectOption('2027')
  await plan.getByLabel('Degree level', { exact: true }).selectOption({ label: 'Bachelor’s degree' })
  await plan.getByLabel('Field of study', { exact: true }).fill('  Mechanical Engineering  ')
  await expect(plan.getByText('Not saved yet', { exact: true })).toBeVisible()
  await plan.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(plan.getByRole('status')).toHaveText('Saved.')

  const record = await readDocument(`users/${uid}`)
  expect(record).toMatchObject({ programme: 'gks-u', intendedYear: 2027, intendedLevel: 'bachelor', intendedMajor: 'Mechanical Engineering', stage: null, displayName: null })
  expect(record!.updatedAt).not.toEqual(record!.createdAt)

  await page.reload()
  await expect(part(page, PROFILE.plan).getByLabel('Field of study', { exact: true })).toHaveValue('Mechanical Engineering')
  await expect(page.getByText('4 of 14 details filled in', { exact: true })).toBeVisible()

  await open(page, '/workspace')
  await expect(section(page, DASHBOARD.details)).toContainText('4 of 14 details filled in')
  // The official dates now match 2027 GKS-U: either upcoming ones, each labelled "Official", or the note that all have passed.
  const dates = section(page, DASHBOARD.dates)
  await expect(dates.getByText('Official', { exact: true }).first().or(dates.getByText('All official dates for 2027 GKS-U in this app have passed.'))).toBeVisible()
})

test('a problem is shown at the field and nothing is sent', async ({ page }) => {
  const { uid } = await signedIn(page)
  await open(page, '/workspace/profile')
  const plan = part(page, PROFILE.plan)
  await plan.getByLabel('Programme', { exact: true }).selectOption({ label: 'Undergraduate (GKS-U)' })
  await plan.getByLabel('Degree level', { exact: true }).selectOption({ label: 'Bachelor’s degree' })
  await plan.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(plan.getByRole('status')).toHaveText('Saved.')
  const before = await readDocument(`users/${uid}`)

  // A graduate programme with an undergraduate degree level: kept, explained, and not saved.
  await plan.getByLabel('Programme', { exact: true }).selectOption({ label: 'Graduate (GKS-G)' })
  const level = plan.getByLabel('Degree level', { exact: true })
  await expect(level).toHaveValue('bachelor')
  await expect(level).toHaveAttribute('aria-invalid', 'true')
  await expect(level).toHaveAccessibleDescription(/GKS-G is for master’s and doctoral degrees\./)
  await plan.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(plan.getByRole('alert')).toHaveText('Some details need a change before they can be saved.')
  await expect(level).toBeFocused()
  expect(await readDocument(`users/${uid}`)).toEqual(before)
})

test('leaving with unsaved changes asks first', async ({ page }) => {
  await signedIn(page)
  await open(page, '/workspace/profile')
  const about = part(page, PROFILE.about)
  await about.getByLabel('Name to show', { exact: true }).fill('Alice')
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  const ask = page.getByRole('alertdialog', { name: 'Leave without saving?' })
  await expect(ask).toBeVisible()
  await ask.getByRole('button', { name: 'Stay on this page', exact: true }).click()
  await expect(about.getByLabel('Name to show', { exact: true })).toHaveValue('Alice')
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await ask.getByRole('button', { name: 'Leave without saving', exact: true }).click()
  await expectDashboard(page)
})

test.describe('offline', () => {
  // Going offline cuts the connection Firestore keeps open after reading the profile; the browser reports that.
  test.use({
    allowedErrors: /^failed (fetch|ping): net::ERR_(ABORTED|INTERNET_DISCONNECTED) http:\/\/127\.0\.0\.1:8080\/google\.firestore\.v1\.Firestore\/Listen\/channel\?/,
  })

  test('offline: saving says so, sends nothing and keeps what was typed', async ({ page, context }) => {
    const { uid } = await signedIn(page)
    const before = await readDocument(`users/${uid}`)
    await open(page, '/workspace/profile')
    const about = part(page, PROFILE.about)
    await about.getByLabel('Name to show', { exact: true }).fill('Alice')
    await context.setOffline(true)
    await about.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(about.getByRole('alert')).toHaveText('You’re offline. Your changes are still on this screen: save again when you’re back online.')
    await expect(about.getByLabel('Name to show', { exact: true })).toHaveValue('Alice')
    await context.setOffline(false)
    expect(await readDocument(`users/${uid}`)).toEqual(before)
  })
})

test('Start Here answers saved on the device go into empty profile details with one tap', async ({ page }) => {
  await open(page, '/start')
  await page.getByRole('radio', { name: 'Preparing an application' }).check()
  await page.getByRole('radio', { name: /^Undergraduate \(GKS-U\)/ }).check()
  await page.getByRole('radio', { name: /^India/ }).check()

  const { uid } = await signedIn(page)
  const next = section(page, DASHBOARD.next)
  await expect(next.getByText(DASHBOARD.useAnswers, { exact: true })).toBeVisible()
  await next.getByRole('button', { name: 'Use these answers', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Added 3 answers to your profile.' })).toBeVisible()
  await expect(next.getByText(DASHBOARD.useAnswers, { exact: true })).toHaveCount(0)
  expect(await readDocument(`users/${uid}`)).toMatchObject({ stage: 'preparing', programme: 'gks-u', citizenshipCountry: 'IN', residenceCountry: null })

  // The answers on the device are unchanged.
  await open(page, '/start')
  await expect(page.getByRole('radio', { name: 'Preparing an application' })).toBeChecked()
})

test('a second account on the same device sees nothing of the first one’s profile', async ({ page }) => {
  const alice = await signedIn(page, 'alice')
  await open(page, '/workspace/profile')
  const about = part(page, PROFILE.about)
  await about.getByLabel('Name to show', { exact: true }).fill('Alice Example')
  await about.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(about.getByRole('status')).toHaveText('Saved.')
  await open(page, '/workspace')
  await expect(page.getByRole('heading', { level: 2, name: 'Hello, Alice Example', exact: true })).toBeVisible()

  await signOut(page)
  const bob = await signedIn(page, 'bob')
  await expect(page.getByRole('heading', { level: 2, name: 'Your GKS plan', exact: true })).toBeVisible()
  expect(await page.locator('body').innerText()).not.toContain('Alice Example')
  await open(page, '/workspace/profile')
  await expect(part(page, PROFILE.about).getByLabel('Name to show', { exact: true })).toHaveValue('')
  expect((await readDocument(`users/${bob.uid}`))!.displayName).toBeNull()
  expect((await readDocument(`users/${alice.uid}`))!.displayName).toBe('Alice Example')
  expect((await accountByEmail(bob.email))!.localId).toBe(bob.uid)
})
