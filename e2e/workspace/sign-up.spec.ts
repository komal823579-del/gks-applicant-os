import { accountByEmail, expect, listDocumentIds, oobCodes, readDocument, ServerTimestamp, test, testPassword, uniqueEmail } from './helpers.ts'
import {
  alert,
  button,
  emailField,
  expectReady,
  openAccount,
  passwordField,
  PROFILE_FIELDS,
  recordSteps,
  signOut,
  signUp,
  signUpVerified,
  STEP,
  step,
  stepsSeen,
  submitSignIn,
  submitSignUp,
  SYSTEM_FIELDS,
  TEXT,
  verifyAndContinue,
} from './account-page.ts'

/**
 * Creating an account (docs/phase-2/stage-1-plan.md §6, §10) against the local Auth and Firestore copies: the
 * verify step, the profile record created once after verification, and the sign-up errors.
 */

test('sign up, verify through the emailed link, and the profile is created with every key', async ({ page }) => {
  const email = uniqueEmail()
  await recordSteps(page)
  await openAccount(page)
  await expect(page.getByText(TEXT.previewNotice, { exact: true })).toBeVisible()
  await signUp(page, email, testPassword())

  // The verify step names the address; nothing is stored in Firestore before the address is verified.
  await expect(page.getByText(`Check your inbox at ${email}.`, { exact: false })).toBeVisible()
  const account = await accountByEmail(email)
  expect(account).toMatchObject({ email, emailVerified: false })
  expect(await readDocument(`users/${account!.localId}`)).toBeNull()
  expect(await listDocumentIds('users')).toEqual([])

  // "I’ve verified" before opening the link.
  await button(page, 'I’ve verified').click()
  await expect(alert(page)).toHaveText(TEXT.notVerifiedYet)
  await expect(step(page, STEP.verify)).toBeVisible()
  expect(await readDocument(`users/${account!.localId}`)).toBeNull()

  // Open the link, then "I’ve verified": setting up, then ready.
  await verifyAndContinue(page, email)
  const steps = await stepsSeen(page)
  expect(steps.slice(steps.indexOf(STEP.verify))).toEqual([STEP.verify, STEP.settingUp, STEP.ready])

  // The profile: exactly the 19 keys, read past the access rules.
  const profile = await readDocument(`users/${account!.localId}`)
  expect(profile).not.toBeNull()
  expect(Object.keys(profile!).sort()).toEqual([...PROFILE_FIELDS, ...SYSTEM_FIELDS].sort())
  expect(profile!.schemaVersion).toBe(1)
  expect(profile!.noticeVersion).toBe('2026-12-21')
  for (const field of PROFILE_FIELDS) expect(profile![field], field).toBeNull()
  expect(profile!.createdAt).toBeInstanceOf(ServerTimestamp)
  expect(profile!.updatedAt).toEqual(profile!.createdAt)
  expect(await listDocumentIds('users')).toEqual([account!.localId])
})

test('the profile is created once: reload, sign out and sign in again keep the same record', async ({ page }) => {
  const email = uniqueEmail()
  const password = testPassword()
  await openAccount(page)
  await signUpVerified(page, email, password)
  const { localId } = (await accountByEmail(email))!
  const created = await readDocument(`users/${localId}`)
  expect(created).not.toBeNull()

  await page.reload()
  await expectReady(page, email)
  await signOut(page)
  await submitSignIn(page, email, password)
  await expectReady(page, email)

  expect(await readDocument(`users/${localId}`), 'the same record, createdAt unchanged').toEqual(created)
  expect(await listDocumentIds('users')).toEqual([localId])
})

test('"Resend email" waits while the countdown runs after sign-up', async ({ page }) => {
  const email = uniqueEmail()
  await openAccount(page)
  await signUp(page, email, testPassword())
  const resend = page.getByRole('button', { name: /^Resend email in \d+ s$/ })
  await expect(resend).toBeVisible()
  await expect(resend).toBeDisabled()
  expect((await oobCodes(email)).map((c) => c.requestType)).toEqual(['VERIFY_EMAIL'])
})

test.describe('sign-up errors', () => {
  // The local Auth copy answers a refused sign-up with status 400, as Firebase does.
  test.use({ allowedErrors: /^failed fetch: 400 http:\/\/127\.0\.0\.1:9099\/identitytoolkit\.googleapis\.com\/v1\/accounts:signUp\?/ })

  test('an address that already has an account gets the neutral message', async ({ page }) => {
    const email = uniqueEmail()
    await openAccount(page)
    await signUp(page, email, testPassword())
    await button(page, 'Use a different email').click()
    await expect(step(page, STEP.signUp)).toBeVisible()

    await submitSignUp(page, email, testPassword())
    await expect(alert(page)).toHaveText(TEXT.emailInUse)
    await expect(step(page, STEP.signUp)).toBeVisible()
  })

  test('a 9-character password is refused in the browser, and nothing is sent', async ({ page }) => {
    const email = uniqueEmail()
    const sent: string[] = []
    page.on('request', (request) => {
      if (request.url().startsWith('http://127.0.0.1:9099/')) sent.push(request.url())
    })
    await openAccount(page)
    await submitSignUp(page, email, '123456789')
    await expect(alert(page)).toHaveText(TEXT.passwordTooShort)
    await expect(passwordField(page)).toBeFocused()
    await expect(step(page, STEP.signUp)).toBeVisible()
    await expect(emailField(page)).toHaveValue(email)
    expect(sent.filter((url) => url.includes('accounts:signUp')), 'requests to create an account').toEqual([])
    expect(await accountByEmail(email)).toBeNull()
  })
})
