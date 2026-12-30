import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { h1, open } from '../fixtures.ts'
import { createAccount, expect, listDocumentIds, readDocument, ServerTimestamp, test, testPassword, uniqueEmail } from './helpers.ts'
import { expectDashboard, openAccount, submitSignIn } from './account-page.ts'

/**
 * Stage 4 (docs/phase-2/stage-4-plan.md §5, D45, D46, D56, D57): deadlines and milestones against the local Firebase
 * copies, with the clock at FIXED_NOW (6 December 2026, Korea time). The words on screen are written out on purpose.
 */

/** An official date the 2027 GKS-U timeline gives with a day, ahead of FIXED_NOW, for both tracks. */
const GRADUATION = { id: 'official--u27-graduation-documents', title: 'Final graduation documents to NIIED' }

const part = (page: Page, name: string) => page.getByRole('form', { name, exact: true })

async function signedIn(page: Page): Promise<{ uid: string }> {
  const email = uniqueEmail()
  const password = testPassword()
  const uid = await createAccount(email, password, { verified: true })
  await openAccount(page)
  await submitSignIn(page, email, password)
  await expectDashboard(page)
  return { uid }
}

async function plan2027(page: Page): Promise<void> {
  await open(page, '/workspace/profile')
  const plan = part(page, 'Your GKS plan')
  await plan.getByLabel('Programme', { exact: true }).selectOption({ label: 'Undergraduate (GKS-U)' })
  await plan.getByLabel('GKS year', { exact: true }).selectOption('2027')
  await plan.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(plan.getByRole('status')).toHaveText('Saved.')
}

async function openDeadlines(page: Page): Promise<void> {
  await open(page, '/workspace/deadlines')
  await expect(h1(page)).toHaveText('My deadlines')
  await expect(page.getByRole('heading', { level: 2, name: 'Add an official date', exact: true })).toBeVisible()
}

test('official dates need a programme and GKS year first', async ({ page }) => {
  await signedIn(page)
  await openDeadlines(page)
  await expect(page.getByText('Choose your programme and GKS year in your profile to add official dates.', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open my profile', exact: true })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Official dates you can add' })).toHaveCount(0)
})

test('an official date is added from the timeline once, with its source and Korea time', async ({ page }) => {
  const { uid } = await signedIn(page)
  await plan2027(page)
  await openDeadlines(page)

  const add = page.getByRole('button', { name: `Add: “${GRADUATION.title}”`, exact: true })
  await add.click()
  await expect(page.getByText(`“${GRADUATION.title}” added to your deadlines.`, { exact: true })).toBeVisible()
  await expect.poll(() => readDocument(`users/${uid}/deadlines/${GRADUATION.id}`)).not.toBeNull()
  expect(await readDocument(`users/${uid}/deadlines/${GRADUATION.id}`)).toEqual({
    schemaVersion: 1,
    kind: 'official',
    title: GRADUATION.title,
    description: null,
    dueDate: '2026-12-31',
    dueTime: null,
    timezone: 'Asia/Seoul',
    eventId: 'u27-graduation-documents',
    // The event's first source: NIIED's notice of 2 December 2026 (S2).
    sourceId: 'S2',
    programme: 'gks-u',
    applicationYear: 2027,
    track: null,
    countryCode: null,
    institutionId: null,
    relatedTaskId: null,
    relatedDocumentId: null,
    status: 'active',
    reminderEnabled: true,
    version: 1,
    createdAt: expect.any(ServerTimestamp),
    updatedAt: expect.any(ServerTimestamp),
  })
  // Followed dates leave the list of dates to add; a reload shows it in the list, once.
  await expect(add).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('link', { name: GRADUATION.title, exact: true })).toHaveCount(1)
  await expect(page.getByRole('button', { name: `Add: “${GRADUATION.title}”`, exact: true })).toHaveCount(0)
  expect(await listDocumentIds(`users/${uid}/deadlines`)).toEqual([GRADUATION.id])

  // Its page says where it comes from and can't be edited; it can be marked done.
  await page.getByRole('link', { name: GRADUATION.title, exact: true }).click()
  await expect(h1(page)).toHaveText('Deadline')
  await expect(page.getByRole('heading', { level: 2, name: 'From the app’s timeline', exact: true })).toBeVisible()
  await expect(page.getByRole('form', { name: 'Edit this deadline' })).toHaveCount(0)
  await page.getByRole('group', { name: 'Status' }).getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page.getByText('Marked done.', { exact: true })).toBeVisible()
  await expect.poll(async () => (await readDocument(`users/${uid}/deadlines/${GRADUATION.id}`))?.status).toBe('completed')
  expect(await readDocument(`users/${uid}/deadlines/${GRADUATION.id}`)).toMatchObject({ version: 2 })
})

test('an own deadline keeps its own time zone, is edited, downloaded and deleted', async ({ page }) => {
  const { uid } = await signedIn(page)
  await openDeadlines(page)

  const form = part(page, 'Add your own deadline')
  await form.getByLabel('Title', { exact: true }).fill('Book a TOPIK test date')
  await form.getByLabel('Date', { exact: true }).fill('2026-12-20')
  await form.getByLabel('Time (optional)', { exact: true }).fill('10:15')
  // The device's zone (the browser tests run in India) is the default. Chromium gives India's zone by its older
  // name, Asia/Calcutta, as many Android phones do; both name the same zone.
  await expect(form.getByLabel('Time zone', { exact: true })).toHaveValue(/^Asia\/(Kolkata|Calcutta)$/)
  await form.getByRole('button', { name: 'Add deadline', exact: true }).click()
  await expect(page.getByText('“Book a TOPIK test date” added.', { exact: true })).toBeVisible()

  const [id] = await listDocumentIds(`users/${uid}/deadlines`)
  expect(id).toMatch(/^custom-[a-z0-9]{12}$/)
  expect(await readDocument(`users/${uid}/deadlines/${id}`)).toMatchObject({
    kind: 'personal',
    title: 'Book a TOPIK test date',
    dueDate: '2026-12-20',
    dueTime: '10:15',
    timezone: expect.stringMatching(/^Asia\/(Kolkata|Calcutta)$/),
    eventId: null,
    sourceId: null,
    status: 'active',
    reminderEnabled: true,
    version: 1,
  })

  await page.getByRole('link', { name: 'Book a TOPIK test date', exact: true }).click()
  await expect(h1(page)).toHaveText('Deadline')
  const edit = page.getByRole('form', { name: 'Edit this deadline' })
  await edit.getByLabel('Title', { exact: true }).fill('Book the TOPIK test')
  await edit.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible()
  await expect.poll(async () => (await readDocument(`users/${uid}/deadlines/${id}`))?.title).toBe('Book the TOPIK test')

  // The calendar file is made in the browser: one timed entry, in UTC (10:15 in India is 04:45 UTC).
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download (.ics)', exact: true }).click()
  const file = readFileSync((await (await downloading).path())!, 'utf8')
  expect(file).toContain('BEGIN:VCALENDAR\r\n')
  expect(file).toContain('SUMMARY:Book the TOPIK test\r\n')
  expect(file).toContain('DTSTART:20261220T044500Z\r\n')

  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, delete', exact: true }).click()
  await expect(h1(page)).toHaveText('My deadlines')
  await expect(page.getByText('“Book the TOPIK test” deleted.', { exact: true })).toBeVisible()
  await expect.poll(() => listDocumentIds(`users/${uid}/deadlines`)).toEqual([])
})
