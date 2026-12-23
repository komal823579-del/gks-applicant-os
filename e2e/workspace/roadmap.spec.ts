import type { Page } from '@playwright/test'
import { h1, open } from '../fixtures.ts'
import { createAccount, expect, listDocumentIds, readDocument, ServerTimestamp, test, testPassword, uniqueEmail } from './helpers.ts'
import { expectDashboard, openAccount, submitSignIn } from './account-page.ts'

/**
 * Stage 3 (docs/phase-2/stage-3-plan.md §5, D25–D30): the personal roadmap made from the 2027 GKS-U Master
 * Checklist and its tasks, against the local Firebase copies. The words on screen are written out on purpose.
 */

const TEMPLATE = 'gksu-2027'
const CITIZENSHIP = { id: `${TEMPLATE}--elig-citizenship`, title: 'Citizenship' }

/** A part of the profile page: a form named by its heading. */
const part = (page: Page, name: string) => page.getByRole('form', { name, exact: true })

/** Creates a verified account and signs in on the account page; ends on the dashboard. */
async function signedIn(page: Page): Promise<{ uid: string }> {
  const email = uniqueEmail()
  const password = testPassword()
  const uid = await createAccount(email, password, { verified: true })
  await openAccount(page)
  await submitSignIn(page, email, password)
  await expectDashboard(page)
  return { uid }
}

/** Saves programme GKS-U, year 2027 and a bachelor's degree on My profile. */
async function plan2027(page: Page): Promise<void> {
  await open(page, '/workspace/profile')
  const plan = part(page, 'Your GKS plan')
  await plan.getByLabel('Programme', { exact: true }).selectOption({ label: 'Undergraduate (GKS-U)' })
  await plan.getByLabel('GKS year', { exact: true }).selectOption('2027')
  await plan.getByLabel('Degree level', { exact: true }).selectOption({ label: 'Bachelor’s degree' })
  await plan.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(plan.getByRole('status')).toHaveText('Saved.')
}

/** Creates the roadmap from the preview; returns how many tasks the preview promised. */
async function createRoadmap(page: Page): Promise<number> {
  await open(page, '/workspace/roadmap')
  await expect(h1(page)).toHaveText('My roadmap')
  await expect(page.getByRole('heading', { level: 2, name: 'Create your roadmap', exact: true })).toBeVisible()
  const preview = page.getByRole('heading', { level: 3, name: /^Your roadmap: \d+ tasks$/ })
  await expect(preview).toBeVisible()
  const count = Number((await preview.textContent())!.match(/\d+/)![0])
  await page.getByRole('button', { name: 'Create my roadmap', exact: true }).click()
  await expect(page.getByText('Your roadmap is ready.', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: '2027 GKS-U roadmap', exact: true })).toBeVisible()
  return count
}

test('without a programme and year, the roadmap asks for them first', async ({ page }) => {
  await signedIn(page)
  await open(page, '/workspace/roadmap')
  await expect(page.getByRole('heading', { level: 2, name: 'Create your roadmap', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Add your programme and GKS year in My profile', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Create my roadmap', exact: true })).toHaveCount(0)
})

test('the preview shows what will be made; creating writes exactly those tasks, once', async ({ page }) => {
  const { uid } = await signedIn(page)
  await plan2027(page)
  const count = await createRoadmap(page)
  expect(count).toBeGreaterThan(0)

  const roadmap = await readDocument(`users/${uid}/roadmaps/${TEMPLATE}`)
  expect(roadmap).toEqual({
    schemaVersion: 1,
    templateId: TEMPLATE,
    templateVersion: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    programme: 'gks-u',
    applicationYear: 2027,
    degreeLevel: 'bachelor',
    track: null,
    countryCode: null,
    status: 'active',
    createdAt: expect.any(ServerTimestamp),
    updatedAt: expect.any(ServerTimestamp),
  })
  const ids = await listDocumentIds(`users/${uid}/tasks`)
  expect(ids).toHaveLength(count)
  expect(ids.every((id) => id.startsWith(`${TEMPLATE}--`))).toBe(true)
  const citizenship = await readDocument(`users/${uid}/tasks/${CITIZENSHIP.id}`)
  expect(citizenship).toMatchObject({
    origin: 'template',
    roadmapId: TEMPLATE,
    templateItemId: 'elig-citizenship',
    title: CITIZENSHIP.title,
    status: 'not-started',
    version: 1,
    completedAt: null,
    archivedAt: null,
    dueDate: null,
  })

  // A reload shows the roadmap, never the create card again, and nothing is written twice (PRD §19.3).
  await page.reload()
  await expect(page.getByRole('heading', { level: 2, name: '2027 GKS-U roadmap', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Create my roadmap', exact: true })).toHaveCount(0)
  expect(await listDocumentIds(`users/${uid}/tasks`)).toHaveLength(count)
})

test('a task is completed from the list and reopened; the server records when', async ({ page }) => {
  const { uid } = await signedIn(page)
  await plan2027(page)
  await createRoadmap(page)

  await page.getByRole('group', { name: 'Show tasks' }).getByRole('button', { name: 'All tasks', exact: true }).click()
  const toggle = page.getByRole('button', { name: `Complete “${CITIZENSHIP.title}”`, exact: true })
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText(`“${CITIZENSHIP.title}” marked complete.`, { exact: true })).toBeVisible()
  await expect.poll(async () => (await readDocument(`users/${uid}/tasks/${CITIZENSHIP.id}`))?.status).toBe('completed')
  expect(await readDocument(`users/${uid}/tasks/${CITIZENSHIP.id}`)).toMatchObject({ version: 2, completedAt: expect.any(ServerTimestamp) })

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByText(`“${CITIZENSHIP.title}” reopened.`, { exact: true })).toBeVisible()
  await expect.poll(async () => (await readDocument(`users/${uid}/tasks/${CITIZENSHIP.id}`))?.version).toBe(3)
  expect(await readDocument(`users/${uid}/tasks/${CITIZENSHIP.id}`)).toMatchObject({ status: 'in-progress', completedAt: null })
})

test('the task page saves the person’s plan, and a change made on another device is never overwritten', async ({ page, context }) => {
  const { uid } = await signedIn(page)
  await plan2027(page)
  await createRoadmap(page)

  await open(page, `/workspace/tasks/${CITIZENSHIP.id}`)
  await expect(page.getByRole('heading', { level: 2, name: CITIZENSHIP.title, exact: true })).toBeVisible()
  const form = page.getByRole('form', { name: 'Your plan for this task', exact: true })
  await form.getByLabel('Status', { exact: true }).selectOption({ label: 'Waiting' })
  await form.getByLabel('Priority', { exact: true }).selectOption({ label: 'High' })
  await form.getByLabel('Due date', { exact: true }).fill('2027-01-31')
  await form.getByLabel('Private note', { exact: true }).fill('Ask the school for a letter.')
  await form.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(form.getByText('Saved.', { exact: true })).toBeVisible()
  expect(await readDocument(`users/${uid}/tasks/${CITIZENSHIP.id}`)).toMatchObject({
    status: 'waiting',
    priority: 'high',
    dueDate: '2027-01-31',
    privateNote: 'Ask the school for a letter.',
    version: 2,
  })

  // The same task open in a second tab, which still shows version 2, while the first tab saves version 3.
  const other = await context.newPage()
  await open(other, `/workspace/tasks/${CITIZENSHIP.id}`)
  const otherForm = other.getByRole('form', { name: 'Your plan for this task', exact: true })
  await expect(otherForm.getByLabel('Private note', { exact: true })).toHaveValue('Ask the school for a letter.')

  await form.getByLabel('Status', { exact: true }).selectOption({ label: 'In progress' })
  await form.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(form.getByText('Saved.', { exact: true })).toBeVisible()

  await otherForm.getByLabel('Private note', { exact: true }).fill('A change from the older copy.')
  await otherForm.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(other.getByRole('alert').filter({ hasText: 'This task changed on another device.' })).toBeVisible()
  // What was typed stays on screen; the stored task keeps the first tab's change.
  await expect(otherForm.getByLabel('Private note', { exact: true })).toHaveValue('A change from the older copy.')
  expect(await readDocument(`users/${uid}/tasks/${CITIZENSHIP.id}`)).toMatchObject({ status: 'in-progress', privateNote: 'Ask the school for a letter.', version: 3 })
  await other.close()
})

test('an own task is added, opened and deleted', async ({ page }) => {
  const { uid } = await signedIn(page)
  await open(page, '/workspace/roadmap')
  const add = page.getByRole('form', { name: 'Add your own task', exact: true })
  await add.getByLabel('Title', { exact: true }).fill('Book a TOPIK test date')
  await add.getByRole('button', { name: 'Add task', exact: true }).click()
  await expect(page.getByText('“Book a TOPIK test date” added.', { exact: true })).toBeVisible()

  const ids = await listDocumentIds(`users/${uid}/tasks`)
  expect(ids).toHaveLength(1)
  expect(ids[0]).toMatch(/^custom-[a-z0-9]{12}$/)
  expect(await readDocument(`users/${uid}/tasks/${ids[0]}`)).toMatchObject({ origin: 'custom', requirement: 'personal', title: 'Book a TOPIK test date', version: 1 })

  await page.getByRole('link', { name: 'Open “Book a TOPIK test date”', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/workspace/tasks/${ids[0]}$`))
  await page.getByRole('button', { name: 'Delete task', exact: true }).click()
  await expect(page.getByText('Delete “Book a TOPIK test date”? This can’t be undone.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Yes, delete', exact: true }).click()
  await expect(page).toHaveURL(/\/workspace\/roadmap$/)
  await expect(page.getByText('“Book a TOPIK test date” deleted.', { exact: true })).toBeVisible()
  expect(await listDocumentIds(`users/${uid}/tasks`)).toEqual([])
})
