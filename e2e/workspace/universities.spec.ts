import type { Page } from '@playwright/test'
import { h1, open } from '../fixtures.ts'
import { createAccount, expect, listDocumentIds, readDocument, ServerTimestamp, test, testPassword, uniqueEmail } from './helpers.ts'
import { expectDashboard, openAccount, signOut, submitSignIn } from './account-page.ts'

/**
 * Stage 3 (docs/phase-2/stage-3-plan.md §4, D31, D32): saving universities and departments from the public pages,
 * and My universities, against the local Firebase copies. The words on screen are written out on purpose.
 */

const AJOU = { id: 'ajou', name: 'Ajou University' }
const CHUNG_ANG = { id: 'chung-ang', name: 'Chung-Ang University' }
const MECHANICAL = { id: 'ajou-e1-3', name: 'Mechanical Engineering' }

/** Creates a verified account and signs in on the account page; ends on the dashboard. */
async function signedIn(page: Page, name = 'alice'): Promise<{ email: string; password: string; uid: string }> {
  const email = uniqueEmail(name)
  const password = testPassword()
  const uid = await createAccount(email, password, { verified: true })
  await openAccount(page)
  await submitSignIn(page, email, password)
  await expectDashboard(page)
  return { email, password, uid }
}

/** The Save toggle on a University page (its name is exactly "Save" or "Saved"). */
const saveToggle = (page: Page) => page.getByRole('main').getByRole('button', { name: /^(Save|Saved)$/ })
/** Waits until the Save toggle has read the person's saved entries (it is busy, and ignores taps, until then). */
async function ready(toggle: ReturnType<Page['getByRole']>): Promise<void> {
  await expect(toggle).toBeVisible()
  await expect(toggle).not.toHaveAttribute('aria-busy', 'true')
}

/** A saved entry's card on My universities, named by its heading. */
const card = (page: Page, name: string) => page.getByRole('article', { name })

async function saveUniversity(page: Page, uni: { id: string; name: string }): Promise<void> {
  await open(page, `/universities/${uni.id}`)
  await expect(h1(page)).toHaveText(uni.name)
  await ready(saveToggle(page))
  await expect(saveToggle(page)).toHaveAccessibleName('Save')
  await saveToggle(page).click()
  await expect(saveToggle(page)).toHaveAccessibleName('Saved')
  await expect(saveToggle(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('status').filter({ hasText: 'Saved to My universities.' })).toBeVisible()
}

test('signed out, Save explains that an account is needed, and signing in comes back to the university', async ({ page }) => {
  const email = uniqueEmail()
  const password = testPassword()
  const uid = await createAccount(email, password, { verified: true })

  await open(page, `/universities/${AJOU.id}`)
  await expect(h1(page)).toHaveText(AJOU.name)
  const save = saveToggle(page)
  await expect(save).toHaveAccessibleName('Save')
  await save.click()
  await expect(page.getByText('Save universities to your workspace', { exact: true })).toBeVisible()
  await expect(page.getByText('Sign in to keep your list in your account, on any device.', { exact: true })).toBeVisible()
  const main = page.getByRole('main')
  await expect(main.getByRole('link', { name: 'Create an account', exact: true })).toHaveAttribute('href', '/account?mode=create&next=%2Funiversities%2Fajou')
  await main.getByRole('link', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/\/account\?next=%2Funiversities%2Fajou$/)

  // After signing in, back on the same university (PRD §19.2), where the person can now save it.
  await submitSignIn(page, email, password)
  await expect(page).toHaveURL(/\/universities\/ajou$/)
  await expect(h1(page)).toHaveText(AJOU.name)
  await ready(saveToggle(page))
  await expect(saveToggle(page)).toHaveAccessibleName('Save')
  await saveToggle(page).click()
  await expect(saveToggle(page)).toHaveAccessibleName('Saved')

  const record = await readDocument(`users/${uid}/savedUniversities/${AJOU.id}`)
  expect(record).toEqual({
    schemaVersion: 1,
    universityId: AJOU.id,
    applicationYear: 2027,
    status: 'interested',
    priority: null,
    privateNote: null,
    createdAt: expect.any(ServerTimestamp),
    updatedAt: expect.any(ServerTimestamp),
  })
})

test('a saved university shows on My universities; status, priority and note are kept after a reload', async ({ page }) => {
  const { uid } = await signedIn(page)
  await saveUniversity(page, AJOU)
  // Tapping "Saved" never removes it: it points to My universities.
  await saveToggle(page).click()
  await expect(saveToggle(page)).toHaveAccessibleName('Saved')
  await page.getByRole('main').getByRole('link', { name: 'Open My universities', exact: true }).click()

  await expect(page).toHaveURL(/\/workspace\/universities$/)
  await expect(h1(page)).toHaveText('My universities')
  await expect(page.getByText('A saved entry doesn’t reserve a place or confirm eligibility.', { exact: true })).toBeVisible()
  const ajou = card(page, AJOU.name)
  await expect(ajou).toBeVisible()
  await expect(ajou).toContainText('Interested')

  await ajou.getByRole('button', { name: `Edit: ${AJOU.name}`, exact: true }).click()
  await ajou.getByLabel('Status', { exact: true }).selectOption({ label: 'Shortlisted' })
  await ajou.getByLabel('Priority', { exact: true }).selectOption({ label: 'High' })
  await ajou.getByLabel('Private note', { exact: true }).fill('Ask about the dormitory.')
  await ajou.getByRole('button', { name: `Save: ${AJOU.name}`, exact: true }).click()
  await expect(ajou.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible()

  await page.reload()
  await expect(card(page, AJOU.name)).toContainText('Shortlisted')
  await expect(card(page, AJOU.name)).toContainText('High priority')
  await expect(card(page, AJOU.name)).toContainText('Ask about the dormitory.')

  const record = await readDocument(`users/${uid}/savedUniversities/${AJOU.id}`)
  expect(record).toMatchObject({ status: 'shortlisted', priority: 'high', privateNote: 'Ask about the dormitory.', applicationYear: 2027 })
})

test('a department saved from the Department Explorer shows under Departments', async ({ page }) => {
  const { uid } = await signedIn(page)
  await open(page, `/departments?uni=${AJOU.id}&q=${encodeURIComponent(MECHANICAL.name)}`)
  const save = page.getByRole('button', { name: `Save: ${MECHANICAL.name}, ${AJOU.name}`, exact: true })
  await ready(save)
  await save.click()
  await expect(page.getByRole('button', { name: `Saved: ${MECHANICAL.name}, ${AJOU.name}`, exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(await readDocument(`users/${uid}/savedDepartments/${MECHANICAL.id}`)).toMatchObject({
    schemaVersion: 1,
    departmentId: MECHANICAL.id,
    universityId: AJOU.id,
    applicationYear: 2027,
    status: 'interested',
  })

  await open(page, '/workspace/universities')
  await page.getByRole('button', { name: 'Departments (1)', exact: true }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Saved departments', exact: true })).toBeVisible()
  await expect(page.getByRole('main')).toContainText(MECHANICAL.name)
})

test('two saved universities can be compared, and removing one with a note asks first', async ({ page }) => {
  const { uid } = await signedIn(page)
  await saveUniversity(page, AJOU)
  await saveUniversity(page, CHUNG_ANG)
  await open(page, '/workspace/universities')
  await expect(card(page, AJOU.name)).toBeVisible()
  await expect(card(page, CHUNG_ANG.name)).toBeVisible()

  await card(page, AJOU.name).getByRole('checkbox', { name: `Compare: ${AJOU.name}` }).check()
  await card(page, CHUNG_ANG.name).getByRole('checkbox', { name: `Compare: ${CHUNG_ANG.name}` }).check()
  await page.getByRole('button', { name: 'Show comparison', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Comparing 2 universities', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Close', exact: true }).click()

  // A note makes removing ask first; "Keep it" keeps the entry.
  const ajou = card(page, AJOU.name)
  await ajou.getByRole('button', { name: `Edit: ${AJOU.name}`, exact: true }).click()
  await ajou.getByLabel('Private note', { exact: true }).fill('My first choice.')
  await ajou.getByRole('button', { name: `Save: ${AJOU.name}`, exact: true }).click()
  await expect(ajou.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible()
  await ajou.getByRole('button', { name: `Remove: ${AJOU.name}`, exact: true }).click()
  await expect(ajou.getByText('Remove this entry? Your private note will be deleted too.')).toBeVisible()
  await ajou.getByRole('button', { name: 'Keep it', exact: true }).click()
  await expect(card(page, AJOU.name)).toBeVisible()
  await ajou.getByRole('button', { name: `Remove: ${AJOU.name}`, exact: true }).click()
  await ajou.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: `Removed ${AJOU.name}.` })).toBeVisible()
  await expect(card(page, AJOU.name)).toHaveCount(0)
  expect(await listDocumentIds(`users/${uid}/savedUniversities`)).toEqual([CHUNG_ANG.id])
})

test('one account’s saved entries are never shown to the next account on the same device', async ({ page }) => {
  await signedIn(page, 'alice')
  await saveUniversity(page, AJOU)
  await signOut(page)

  await signedIn(page, 'bob')
  await open(page, '/workspace/universities')
  await expect(page.getByText('Nothing saved yet', { exact: true })).toBeVisible()
  await expect(page.getByRole('main')).not.toContainText(AJOU.name)
  await open(page, `/universities/${AJOU.id}`)
  await ready(saveToggle(page))
  await expect(saveToggle(page)).toHaveAccessibleName('Save')
})
