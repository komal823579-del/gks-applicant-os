import type { Page } from '@playwright/test'
import { h1, open } from '../fixtures.ts'
import { createAccount, expect, listDocumentIds, readDocument, ServerTimestamp, test, testPassword, uniqueEmail } from './helpers.ts'
import { expectDashboard, openAccount, submitSignIn } from './account-page.ts'

/**
 * Stage 4 (docs/phase-2/stage-4-plan.md §4, D47–D52, D61): the private document tracker against the local Firebase
 * copies. Names, statuses and dates only: nothing is uploaded. The words on screen are written out on purpose.
 */

const PASSPORT = { id: 'gksu-2027--passport-copy', name: 'Passport copy (No. 18)' }

const part = (page: Page, name: string) => page.getByRole('form', { name, exact: true })

/** Track ignores taps while it reads the person's documents (shown busy, as the Save buttons do, D38). */
async function trackWhenReady(page: Page): Promise<void> {
  const track = page.getByRole('button', { name: 'Track', exact: true })
  await expect(track).toBeVisible()
  await expect(track).not.toHaveAttribute('aria-busy', 'true')
  await track.click()
}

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
  await plan.getByLabel('Degree level', { exact: true }).selectOption({ label: 'Bachelor’s degree' })
  await plan.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(plan.getByRole('status')).toHaveText('Saved.')
}

async function openDocuments(page: Page): Promise<void> {
  await open(page, '/workspace/documents')
  await expect(h1(page)).toHaveText('My documents')
}

test('the starting list adds the ticked guide documents once, each Not started and with no dates', async ({ page }) => {
  const { uid } = await signedIn(page)
  await plan2027(page)
  await openDocuments(page)

  await expect(page.getByRole('heading', { name: 'Start your document list', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Documents: 10 of 23 ticked', exact: true })).toBeVisible()
  await page.getByRole('checkbox', { name: PASSPORT.name, exact: true }).check()
  await expect(page.getByRole('heading', { name: 'Documents: 11 of 23 ticked', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Add 11 documents', exact: true }).click()
  await expect(page.getByText('11 documents added to your list.', { exact: true })).toBeVisible()

  const ids = await listDocumentIds(`users/${uid}/documents`)
  expect(ids).toHaveLength(11)
  expect(ids).toContain(PASSPORT.id)
  expect(await readDocument(`users/${uid}/documents/${PASSPORT.id}`)).toMatchObject({
    schemaVersion: 1,
    setId: 'gksu-2027',
    guideId: 'passport-copy',
    guideHash: expect.stringMatching(/^[0-9a-f]+$/),
    origin: 'guide',
    applicationYear: 2027,
    name: PASSPORT.name,
    customLabel: null,
    status: 'not-started',
    issueDate: null,
    expiryDate: null,
    privateNote: null,
    archivedAt: null,
    version: 1,
    createdAt: expect.any(ServerTimestamp),
    updatedAt: expect.any(ServerTimestamp),
  })

  // Once guide documents are tracked, the starting list makes way for the list itself.
  await page.reload()
  await expect(page.getByRole('heading', { level: 2, name: 'Your documents', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Start your document list', exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: PASSPORT.name, exact: true })).toHaveCount(1)
  expect(await listDocumentIds(`users/${uid}/documents`)).toHaveLength(11)
})

test('a document’s status and expiry date are saved from its page with the Day, Month and Year lists', async ({ page }) => {
  const { uid } = await signedIn(page)
  await plan2027(page)
  await openDocuments(page)
  await page.getByRole('button', { name: 'Add 10 documents', exact: true }).click()
  await expect(page.getByText('10 documents added to your list.', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'High-school transcript (No. 10)', exact: true }).click()
  await expect(h1(page)).toHaveText('Document')
  const form = part(page, 'Your details for this document')
  await form.getByLabel('Status', { exact: true }).selectOption({ label: 'Ready' })
  const expiry = form.getByRole('group', { name: 'Expiry date' })
  await expiry.getByRole('combobox', { name: 'Day', exact: true }).selectOption('3')
  await expiry.getByRole('combobox', { name: 'Month', exact: true }).selectOption({ label: 'Mar' })
  await expiry.getByRole('combobox', { name: 'Year', exact: true }).selectOption('2030')
  await form.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(form.getByText('Saved.', { exact: true })).toBeVisible()

  const path = `users/${uid}/documents/gksu-2027--hs-transcript`
  await expect.poll(async () => (await readDocument(path))?.version).toBe(2)
  expect(await readDocument(path)).toMatchObject({ status: 'ready', expiryDate: '2030-03-03', issueDate: null, version: 2 })
  await page.reload()
  await expect(part(page, 'Your details for this document').getByLabel('Status', { exact: true })).toHaveValue('ready')
})

test('an own document is added, then deleted', async ({ page }) => {
  const { uid } = await signedIn(page)
  await openDocuments(page)

  const add = part(page, 'Add your own document')
  await add.getByRole('button', { name: 'Add document', exact: true }).click()
  await expect(add.getByText('Give the document a name.', { exact: true })).toBeVisible()
  await add.getByLabel('Name', { exact: true }).fill('Bank statement')
  await add.getByRole('button', { name: 'Add document', exact: true }).click()
  await expect(page.getByText('“Bank statement” added.', { exact: true })).toBeVisible()

  const [id] = await listDocumentIds(`users/${uid}/documents`)
  expect(id).toMatch(/^custom-[a-z0-9]{12}$/)
  expect(await readDocument(`users/${uid}/documents/${id}`)).toMatchObject({ origin: 'custom', setId: null, guideId: null, guideHash: null, name: 'Bank statement', status: 'not-started', version: 1 })

  await page.getByRole('link', { name: 'Open “Bank statement”', exact: true }).click()
  await expect(h1(page)).toHaveText('Document')
  await page.getByRole('button', { name: 'Delete document', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, delete', exact: true }).click()
  await expect(h1(page)).toHaveText('My documents')
  await expect(page.getByText('“Bank statement” deleted.', { exact: true })).toBeVisible()
  await expect.poll(() => listDocumentIds(`users/${uid}/documents`)).toEqual([])
})

test('Track on the Document Guide: signed out it explains, signed in it adds the document once', async ({ page }) => {
  await open(page, '/documents/passport-copy')
  const track = page.getByRole('button', { name: 'Track', exact: true })
  await expect(track).toHaveAttribute('aria-expanded', 'false')
  await track.click()
  await expect(page.getByText('Track this document in your workspace', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Create an account', exact: true })).toBeVisible()

  const { uid } = await signedIn(page)
  await open(page, '/documents/passport-copy')
  await trackWhenReady(page)
  await expect(page.getByRole('alert')).toContainText('Tracking needs your programme and GKS year.')
  await expect(page.getByRole('alert').getByRole('link', { name: 'Add them in My profile', exact: true })).toBeVisible()

  await plan2027(page)
  await open(page, '/documents/passport-copy')
  await trackWhenReady(page)
  await expect(page.getByRole('status').filter({ hasText: 'Added to My documents.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tracked', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(await listDocumentIds(`users/${uid}/documents`)).toEqual([PASSPORT.id])

  // After a reload it still reads Tracked; a tap never removes it, it points to My documents.
  await page.reload()
  await page.getByRole('button', { name: 'Tracked', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'In My documents.' })).toBeVisible()
  expect(await listDocumentIds(`users/${uid}/documents`)).toEqual([PASSPORT.id])
  await page.getByRole('link', { name: 'Open in My documents', exact: true }).click()
  await expect(h1(page)).toHaveText('Document')
  await expect(page.getByRole('heading', { level: 2, name: PASSPORT.name, exact: true })).toBeVisible()
})
