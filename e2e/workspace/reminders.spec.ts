import type { Page } from '@playwright/test'
import { h1, open } from '../fixtures.ts'
import { createAccount, expect, listDocumentIds, readDocument, ServerTimestamp, test, testPassword, uniqueEmail } from './helpers.ts'
import { expectDashboard, openAccount, submitSignIn } from './account-page.ts'

/**
 * Stage 4 (docs/phase-2/stage-4-plan.md §6, D53–D56): in-app reminders against the local Firebase copies, with the
 * clock at FIXED_NOW (6 December 2026 in India). Reminder records hold no titles; nothing is sent by email or to the
 * phone. The words on screen are written out on purpose.
 */

const TITLE = 'Ask for the recommendation letter'

async function signedIn(page: Page): Promise<{ uid: string }> {
  const email = uniqueEmail()
  const password = testPassword()
  const uid = await createAccount(email, password, { verified: true })
  await openAccount(page)
  await submitSignIn(page, email, password)
  await expectDashboard(page)
  return { uid }
}

/** An own deadline due tomorrow (7 December 2026, India time); returns its ID. */
async function deadlineTomorrow(page: Page, uid: string): Promise<string> {
  await open(page, '/workspace/deadlines')
  const form = page.getByRole('form', { name: 'Add your own deadline', exact: true })
  await form.getByLabel('Title', { exact: true }).fill(TITLE)
  await form.getByLabel('Date', { exact: true }).fill('2026-12-07')
  await form.getByRole('button', { name: 'Add deadline', exact: true }).click()
  await expect(page.getByText(`“${TITLE}” added.`, { exact: true })).toBeVisible()
  const [id] = await listDocumentIds(`users/${uid}/deadlines`)
  return id!
}

test('a deadline due tomorrow shows by the bell and on Reminders, and can be dismissed and brought back', async ({ page }) => {
  const { uid } = await signedIn(page)
  const id = await deadlineTomorrow(page, uid)

  await open(page, '/workspace')
  const bell = page.getByRole('link', { name: 'Reminders: 1 due', exact: true })
  await expect(bell).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Reminders', exact: true })).toBeVisible()
  await bell.click()
  await expect(h1(page)).toHaveText('Reminders')

  const now = page.getByRole('list', { name: 'Reminders due now' })
  await expect(now.getByRole('link', { name: TITLE, exact: true })).toBeVisible()
  await expect(now.getByText('Due tomorrow', { exact: true })).toBeVisible()

  // The record says only what, when and which record: no title, no notes.
  const path = `users/${uid}/notifications/deadline-due--2026-12-07--${id}`
  await expect.poll(() => readDocument(path)).not.toBeNull()
  expect(await readDocument(path)).toEqual({
    schemaVersion: 1,
    type: 'deadline-due',
    entityType: 'deadline',
    entityId: id,
    date: '2026-12-07',
    channel: 'in-app',
    deliveredAt: expect.any(ServerTimestamp),
    readAt: null,
    dismissedAt: null,
    createdAt: expect.any(ServerTimestamp),
    updatedAt: expect.any(ServerTimestamp),
  })

  await now.getByRole('button', { name: `Dismiss: “${TITLE}”`, exact: true }).click()
  await expect(page.getByText(`Dismissed: “${TITLE}”.`, { exact: true })).toBeVisible()
  await expect(page.getByText('Nothing due right now', { exact: true })).toBeVisible()
  await expect.poll(async () => (await readDocument(path))?.dismissedAt).toEqual(expect.any(ServerTimestamp))

  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(page.getByText(`Back in your reminders: “${TITLE}”.`, { exact: true })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Reminders due now' }).getByRole('link', { name: TITLE, exact: true })).toBeVisible()
  await expect.poll(async () => (await readDocument(path))?.dismissedAt).toBeNull()
})

test('reminder settings are saved; turned off, nothing shows by the bell', async ({ page }) => {
  const { uid } = await signedIn(page)
  await deadlineTomorrow(page, uid)
  await open(page, '/workspace/reminders')
  await expect(h1(page)).toHaveText('Reminders')

  const settings = page.getByRole('form', { name: 'Reminder settings', exact: true })
  await expect(settings.getByText('Nothing is sent to your email or phone.', { exact: false })).toBeVisible()
  await settings.getByLabel('Remind me before tasks and deadlines', { exact: true }).selectOption({ label: '1 day before' })
  await settings.getByLabel('Expiry reminders from', { exact: true }).selectOption({ label: '90 days before' })
  await settings.getByRole('button', { name: 'Save settings', exact: true }).click()
  await expect(settings.getByText('Saved.', { exact: true })).toBeVisible()
  await expect.poll(async () => (await readDocument(`users/${uid}/settings/reminders`))?.daysBefore).toBe(1)
  expect(await readDocument(`users/${uid}/settings/reminders`)).toMatchObject({
    schemaVersion: 1,
    inAppEnabled: true,
    emailEnabled: false,
    pushEnabled: false,
    daysBefore: 1,
    expiryDaysBefore: 90,
    pausedUntil: null,
  })

  await settings.getByRole('checkbox', { name: 'Reminders in the app', exact: true }).uncheck()
  await settings.getByRole('button', { name: 'Save settings', exact: true }).click()
  await expect(settings.getByText('Saved.', { exact: true })).toBeVisible()
  await expect(page.getByText('Reminders are off', { exact: true })).toBeVisible()
  await expect.poll(async () => (await readDocument(`users/${uid}/settings/reminders`))?.inAppEnabled).toBe(false)

  await open(page, '/workspace')
  await expect(page.getByRole('link', { name: 'Reminders', exact: true })).toBeVisible()
  await expect(page.getByText('Reminders are off.', { exact: true })).toBeVisible()
})
