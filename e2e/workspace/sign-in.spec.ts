import { createAccount, expect, resetPassword, test, testPassword, uniqueEmail } from './helpers.ts'
import { open } from '../fixtures.ts'
import { alert, button, emailField, expectDashboard, expectReady, openAccount, passwordField, signOut, STEP, step, submitSignIn, TEXT } from './account-page.ts'

/**
 * Signing in, staying signed in, signing out and resetting the password (docs/phase-2/stage-1-plan.md §6, §7, §10).
 * The accounts are created directly in the local Auth copy, already verified, so each test starts at sign-in.
 */

/** A refused sign-in, or a reset email for an unknown address: the local Auth copy answers 400, as Firebase does. */
const REFUSED = /^failed fetch: 400 http:\/\/127\.0\.0\.1:9099\/identitytoolkit\.googleapis\.com\/v1\/accounts:(signInWithPassword|sendOobCode)\?/

test('reload keeps the session', async ({ page }) => {
  const email = uniqueEmail()
  const password = testPassword()
  await createAccount(email, password, { verified: true })
  await openAccount(page)
  await submitSignIn(page, email, password)
  await expectDashboard(page)

  await page.reload()
  await expectDashboard(page)
  // The account page, opened by an account that is already signed in, stays there.
  await open(page, '/account')
  await expectReady(page, email)
  await page.reload()
  await expectReady(page, email)
})

test('sign out shows the sign-in form; signing in again works', async ({ page }) => {
  const email = uniqueEmail()
  const password = testPassword()
  await createAccount(email, password, { verified: true })
  await openAccount(page)
  await submitSignIn(page, email, password)
  await expectDashboard(page)

  await signOut(page)
  await expect(emailField(page)).toHaveValue('')
  await expect(page.getByText(email)).toHaveCount(0)
  await page.reload()
  await expect(step(page, STEP.signIn)).toBeVisible()

  await submitSignIn(page, email, password)
  await expectDashboard(page)
})

test.describe('refused sign-in and reset', () => {
  test.use({ allowedErrors: REFUSED })

  test('a wrong password and an unknown address get the same message', async ({ page }) => {
    const email = uniqueEmail()
    const password = testPassword()
    await createAccount(email, password, { verified: true })
    await openAccount(page)

    await submitSignIn(page, email, `${password}-wrong`)
    await expect(alert(page)).toHaveText(TEXT.wrongCredentials)
    await expect(step(page, STEP.signIn)).toBeVisible()

    await submitSignIn(page, uniqueEmail('nobody'), password)
    await expect(alert(page)).toHaveText(TEXT.wrongCredentials)
    await expect(step(page, STEP.signIn)).toBeVisible()
  })

  test('reset: the same message for any address; the emailed link sets a new password', async ({ page }) => {
    const email = uniqueEmail()
    const oldPassword = testPassword()
    const newPassword = testPassword()
    await createAccount(email, oldPassword, { verified: true })
    await openAccount(page)
    await button(page, 'Forgot your password?').click()
    await expect(step(page, STEP.reset)).toBeVisible()

    for (const address of [uniqueEmail('nobody'), email]) {
      await emailField(page).fill(address)
      await page.getByRole('button', { name: /^(Send reset link|Send a new link)$/ }).click()
      await expect(page.getByRole('status').filter({ hasText: TEXT.resetSent })).toHaveText(TEXT.resetSent)
      await expect(alert(page)).toHaveCount(0)
    }

    await resetPassword(email, newPassword)
    await button(page, 'Back to sign in').click()
    await submitSignIn(page, email, oldPassword)
    await expect(alert(page)).toHaveText(TEXT.wrongCredentials)
    await passwordField(page).fill(newPassword)
    await button(page, 'Sign in').click()
    await expectDashboard(page)
  })
})

test('offline: signing in says so, sends nothing and keeps the address', async ({ page, context }) => {
  const email = uniqueEmail()
  const password = testPassword()
  await createAccount(email, password, { verified: true })
  await openAccount(page)
  const sent: string[] = []
  page.on('request', (request) => {
    if (request.url().startsWith('http://127.0.0.1:9099/')) sent.push(request.url())
  })

  await context.setOffline(true)
  await submitSignIn(page, email, password)
  await expect(alert(page)).toHaveText(TEXT.offline)
  await expect(emailField(page)).toHaveValue(email)
  await expect(step(page, STEP.signIn)).toBeVisible()
  expect(sent, 'requests to the Auth service while offline').toEqual([])
})
