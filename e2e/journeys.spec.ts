import type { Locator, Page } from '@playwright/test'
import { expect, expectPage, h1, NOT_VERIFIED_MESSAGE, open, savedData, test } from './fixtures.ts'

/**
 * PRD §7 flows A–C in a real browser, at phone and desktop size. They follow
 * the Vitest journeys in src/app/App.test.tsx; here the choices are also
 * checked after a reload, because they must survive one.
 */

/** Chooses a status the way a user does: by tapping the label of a visually hidden radio button. */
async function choose(page: Page, scope: Page | Locator, name: string) {
  await scope.locator('label').filter({ has: page.getByRole('radio', { name, exact: true }) }).click()
  await expect(scope.getByRole('radio', { name, exact: true })).toBeChecked()
}

/** The innermost <section> around a heading. */
const sectionOf = (page: Page, heading: string) => page.getByRole('heading', { name: heading, exact: true }).locator('xpath=ancestor::section[1]')

test.describe('Home (PRD §6.1)', () => {
  test('explains the product, the current year, trust and the journey, with the next official dates', async ({ page }) => {
    await open(page, '/')
    await expect(h1(page)).toContainText('Your Global Korea Scholarship journey')
    for (const name of ['Where GKS stands now', 'Official information first', 'The journey']) {
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    }
    await expect(page.getByText('2027 GKS-U').first()).toBeVisible()
    const status = sectionOf(page, 'Where GKS stands now')
    await expect(status.getByText('3rd round: universities evaluate Embassy Track candidates')).toBeVisible()
    await expect(status.getByText('Embassy Track online application')).toHaveCount(0)
  })
})

test.describe('Flow A: complete beginner (PRD §7)', () => {
  test('Home → Start Here → GKS 101 → Eligibility → Tracks → Timeline → Roadmap', async ({ page }) => {
    await open(page, '/')
    await page.getByRole('link', { name: /Start here/ }).first().click()
    await expectPage(page, 'Start here')

    await page.getByRole('radio', { name: /Just exploring GKS/ }).check()
    expect((await savedData(page)).profile?.stage).toBe('exploring')
    await expect(page.getByRole('heading', { name: 'What to do next' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Where to verify' })).toBeVisible()

    await page.getByRole('link', { name: 'GKS 101', exact: true }).click()
    await expectPage(page, 'GKS 101')
    await page.getByRole('link', { name: /Check your eligibility/ }).click()
    await expectPage(page, 'Eligibility Guide')
    await page.getByRole('link', { name: /Compare the Embassy and University Tracks/ }).click()
    await expectPage(page, 'Embassy Track vs University Track')
    await page.getByRole('link', { name: /See the timeline/ }).click()
    await expectPage(page, 'GKS Timeline')
    await page.getByRole('link', { name: /Plan your preparation/ }).click()
    await expectPage(page, 'Roadmap')
    // Start Here said "just exploring", so the first stage is next.
    await expect(page.getByText('Stage 1: Understand GKS').first()).toBeVisible()

    // The stage is remembered on Home, also after a reload.
    await page.getByRole('link', { name: 'Home', exact: true }).first().click()
    await expect(page.getByRole('heading', { name: 'Just exploring GKS' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Just exploring GKS' })).toBeVisible()
  })
})

test.describe('Flow B: applicant preparing documents (PRD §7)', () => {
  test('Home → stage → Master Checklist → Document Guide → source → marks the status', async ({ page }) => {
    await open(page, '/')
    await page.getByRole('link', { name: /Start here/ }).first().click()
    await expectPage(page, 'Start here')
    await page.getByRole('radio', { name: /Organizing documents/ }).check()
    expect((await savedData(page)).profile?.stage).toBe('documents')

    await page.getByRole('link', { name: 'Checklist: documents' }).click()
    await expectPage(page, 'Master Checklist')
    await expect(page.getByText(/Showing the \d+ items for/)).toBeVisible()
    const item = page.locator('#item-acad-hs-certificate')
    await choose(page, item, 'Started')
    expect((await savedData(page)).checklist).toMatchObject({ 'acad-hs-certificate': 'in-progress' })

    await item.getByRole('link', { name: /Document Guide: High-school graduation certificate/ }).click()
    await expectPage(page, 'High-school graduation certificate (No. 9)')
    await expect(page.getByRole('heading', { name: 'How to prepare it' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'India: getting an apostille' })).toBeVisible()
    await expect(page.getByText(NOT_VERIFIED_MESSAGE).first()).toBeVisible()

    // Source: the chip opens to the official page, in a new tab.
    const source = page.locator('details').filter({ has: page.getByText(/^Source:/) }).first()
    await source.getByText(/^Source:/).first().click()
    const official = source.getByRole('link', { name: /Open official page/ }).first()
    await expect(official).toBeVisible()
    await expect(official).toHaveAttribute('href', /^https:\/\//)
    await expect(official).toHaveAttribute('target', '_blank')

    await choose(page, page, 'Done')
    expect((await savedData(page)).documents).toMatchObject({ 'hs-graduation': 'done' })

    // Both marks survive a reload.
    await page.reload()
    await expect(page.getByRole('radio', { name: 'Done', exact: true })).toBeChecked()
    // A #link to an item opens its folded category.
    await open(page, '/checklist#item-acad-hs-certificate')
    await expect(page.locator('#item-acad-hs-certificate').getByRole('radio', { name: 'Started', exact: true })).toBeChecked()
  })
})

test.describe('Flow C: applicant researching universities (PRD §7, §6.10, §6.11)', () => {
  test('Home → University Explorer → filter → profile → department → official source', async ({ page }) => {
    await open(page, '/')
    await page.getByRole('link', { name: /University Explorer/ }).first().click()
    await expectPage(page, 'University Explorer')
    await expect(page.getByRole('status').filter({ hasText: 'All 80 institutions' })).toBeVisible()

    await page.getByLabel('Programme').selectOption('uic')
    await expect(page.getByText('13 of 80 institutions')).toBeVisible()
    await page.getByLabel('Find a university').fill('ajou')
    await page.getByRole('link', { name: /Ajou University/ }).click()
    await expectPage(page, 'Ajou University')

    // GKS office contacts: Appendix C (Embassy Track), the University Track plan and the two overviews.
    const contacts = sectionOf(page, 'GKS office contacts')
    await contacts.getByRole('heading', { name: 'GKS office contacts', exact: true }).click()
    const ajouMail = contacts.getByRole('link', { name: 'admission@ajou.ac.kr', exact: true })
    await expect(ajouMail).toHaveCount(3)
    for (const link of await ajouMail.all()) await expect(link).toHaveAttribute('href', 'mailto:admission@ajou.ac.kr')
    await expect(contacts.getByRole('link', { name: 'podo1125@ajou.ac.kr', exact: true })).toHaveCount(2)
    await expect(page.getByRole('heading', { name: 'UIC places' })).toBeVisible()

    // Departments load on demand; each opens to its details and official web address.
    const departments = sectionOf(page, 'Departments')
    await departments.getByRole('heading', { name: 'Departments', exact: true }).click()
    const ai = departments.getByText('School of AI and Computer Engineering', { exact: true }).first()
    await ai.click()
    const item = page.locator('details#dept-ajou-u1-3')
    await expect(item).toHaveAttribute('open', '')
    await expect(item.getByRole('definition').filter({ hasText: 'TOPIK 3 or above' })).toBeVisible()
    const website = item.getByRole('link', { name: /software\.ajou\.ac\.kr/ })
    await expect(website).toHaveAttribute('href', 'https://software.ajou.ac.kr/e_main.php')
    await expect(website).toHaveAttribute('target', '_blank')
    await expect(item.getByRole('link', { name: '+82-31-219-2170' })).toHaveAttribute('href', 'tel:+82312192170')
  })

  test('opens a department named in the address', async ({ page }) => {
    await open(page, '/universities/ajou#dept-ajou-u1-3')
    await expect(page.locator('details#dept-ajou-u1-3')).toHaveAttribute('open', '')
    await expect(page.locator('details#dept-ajou-u1-3')).toBeInViewport()
  })

  test('finds departments by name, keeps filters in the address, and says so when none is listed', async ({ page }) => {
    await open(page, '/departments?topik=3')
    await expect(page.getByText(/of 3,089 departments/)).toBeVisible()
    await expect(page.getByLabel('TOPIK requirement')).toHaveValue('3')
    await page.getByLabel('Department or major').fill('nursing')
    await expect(page).toHaveURL(/q=nursing/)
    await expect(page.getByText('Nursing', { exact: true }).first()).toBeVisible()

    // The filters survive a reload, because they are in the address.
    await page.reload()
    await expect(page.getByLabel('Department or major')).toHaveValue('nursing')
    await expect(page.getByLabel('TOPIK requirement')).toHaveValue('3')

    await page.getByLabel('Department or major').fill('zzqx')
    await expect(page.getByText('No listed department matches')).toBeVisible()
    await page.getByRole('button', { name: 'Clear search and filters' }).click()
    await expect(page.getByText('All 3,089 departments')).toBeVisible()
  })
})
