import type { Page } from '@playwright/test'
import { expect, expectPage, h1, NOT_VERIFIED_MESSAGE, open, savedData, test } from './fixtures.ts'

/**
 * PRD §7 flows D–F in a real browser, at phone and desktop size. They follow
 * the Vitest journeys in src/app/flow-d.test.tsx, flow-e.test.tsx and
 * flow-f.test.tsx; here they also check what only a browser shows: what is
 * typed survives a reload, copying uses the real clipboard, and the download
 * is a real file.
 */

/** The <section> that holds the heading with this id (SectionTitle). */
const sectionById = (page: Page, id: string) => page.locator(`[id="${id}"]`).locator('xpath=ancestor-or-self::section[1]')

/** Opens a folded section (a <section id> around a <details>) if it is closed, and returns it. */
async function openSection(page: Page, id: string) {
  const section = sectionById(page, id)
  const fold = section.locator('details').first()
  if (!(await fold.evaluate((d) => (d as HTMLDetailsElement).open))) await section.locator('summary').first().click()
  return section
}

/** The innermost <section> around a heading. */
const sectionOf = (page: Page, heading: string) => page.getByRole('heading', { name: heading, exact: true }).locator('xpath=ancestor::section[1]')

/** Types into a field and leaves it, as a user does; the app saves on change and on blur. */
async function fill(page: Page, name: string, value: string) {
  const box = page.getByRole('textbox', { name, exact: true })
  await box.fill(value)
  await box.blur()
}

test.describe('Flow D: applicant calculating expenses (PRD §7, §6.9)', () => {
  test('Home → Expense planner → enter costs → add a custom expense → review the total → copy and download', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await open(page, '/')
    await sectionOf(page, 'Prepare').getByRole('link', { name: /Expense planner/ }).click()
    await expectPage(page, 'Expense planner')

    await fill(page, 'Your estimate for Passport (INR)', '1500')
    await fill(page, 'Your estimate for Apostille or legalisation (INR)', '1,340')
    await fill(page, 'Your estimate for Initial food (INR)', '9000')
    await page.getByRole('textbox', { name: 'Name of a new expense', exact: true }).fill('Medical check-up')
    await page.getByRole('button', { name: 'Add expense', exact: true }).click()
    await fill(page, 'Your estimate for Medical check-up (INR)', '2500')

    const totals = sectionById(page, 'totals')
    await expect(totals.getByText(/^Total of your estimates:/)).toHaveText('Total of your estimates: INR 14,340')
    await expect(totals.getByText('4 lines with an amount, 16 without an amount, 0 not needed.')).toBeVisible()

    // The budget is kept on this device, also after a reload.
    const saved = (await savedData(page)).expenses as { lines: Record<string, unknown> }
    expect(Object.keys(saved.lines).sort()).toEqual(['apostille', 'custom-1', 'food', 'passport'])
    await page.reload()
    await expect(h1(page)).toHaveText('Expense planner')
    await expect(page.getByRole('textbox', { name: 'Your estimate for Passport (INR)', exact: true })).toHaveValue(/1,?500/)
    await expect(page.getByRole('textbox', { name: 'Your estimate for Medical check-up (INR)', exact: true })).toHaveValue(/2,?500/)
    await expect(sectionById(page, 'totals').getByText(/^Total of your estimates:/)).toHaveText('Total of your estimates: INR 14,340')

    // Copy: the real clipboard gets the budget as text.
    const after = sectionById(page, 'totals')
    await after.getByRole('button', { name: 'Copy budget', exact: true }).click()
    await expect(after.getByText('Copied budget to the clipboard.')).toBeVisible()
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    expect(copied).toContain('- Passport [Required; Not covered]: INR 1,500')
    expect(copied).toContain('- Medical check-up: INR 2,500')
    expect(copied).toContain('Total: INR 14,340')

    // Download: a text file with the same content, dated with the device's date.
    const [download] = await Promise.all([page.waitForEvent('download'), after.getByRole('button', { name: 'Download budget (.txt)', exact: true }).click()])
    expect(download.suggestedFilename()).toBe('gks-expense-plan-2026-12-06.txt')
    const path = await download.path()
    const { readFile } = await import('node:fs/promises')
    expect(await readFile(path, 'utf8')).toBe(copied)
  })
})

test.describe('Flow E: applicant preparing the application (PRD §7, §6.12–6.14)', () => {
  test('Home → Application guide → Personal Statement → Study Plan → Checklist → Interview preparation', async ({ page }) => {
    await open(page, '/')
    await page.getByRole('link', { name: /^Application guide/ }).first().click()
    await expectPage(page, 'Application guide')

    // Steps are folded to one line; tapping one opens it. Official steps and our advice are visibly separate.
    const personalStatement = page.locator('details').filter({ has: page.getByRole('heading', { level: 2, name: /Write your Personal Statement/ }) })
    await expect(personalStatement.getByRole('heading', { level: 3, name: 'Official requirement' })).toBeHidden()
    await personalStatement.getByRole('heading', { level: 2 }).click()
    await expect(personalStatement.getByRole('heading', { level: 3, name: 'Official requirement' })).toBeVisible()
    await expect(personalStatement.getByRole('heading', { level: 3, name: 'Our advice' })).toBeVisible()
    await personalStatement.getByRole('link', { name: 'Writing workspace', exact: true }).click()
    await expectPage(page, 'Writing workspace')

    // Draft one section of each form (the headings printed on Forms 2 and 3).
    await fill(page, 'Your draft for “Educational background”', 'I studied physics and maths.')
    await fill(page, 'Your draft for “Language Study Plan”', 'TOPIK classes from January.')
    await expect(page.getByText('Saved on this device').first()).toBeVisible()
    await page.reload()
    await expect(page.getByRole('textbox', { name: 'Your draft for “Educational background”', exact: true })).toHaveValue('I studied physics and maths.')
    await expect(page.getByRole('textbox', { name: 'Your draft for “Language Study Plan”', exact: true })).toHaveValue('TOPIK classes from January.')

    // Back to the guide, then the checklist item for the study plan.
    await page.goBack()
    await expectPage(page, 'Application guide')
    const studyPlan = page.locator('details').filter({ has: page.getByRole('heading', { level: 2, name: /Write your Study Plan/ }) })
    await studyPlan.getByRole('heading', { level: 2 }).click()
    await studyPlan.getByRole('link', { name: 'Checklist: study plan', exact: true }).click()
    await expectPage(page, 'Master Checklist')
    await expect(page).toHaveURL(/\/checklist#study-plan$/)

    // From the checklist, Prepare leads to Interview preparation.
    await page.getByRole('navigation', { name: 'Main' }).first().getByRole('link', { name: 'Prepare', exact: true }).click()
    await expectPage(page, 'Prepare')
    await page.getByRole('link', { name: /^Interview preparation/ }).first().click()
    await expectPage(page, 'Interview preparation')
    await page.getByRole('heading', { level: 3, name: 'Motivation', exact: true }).click()
    const practised = page.getByRole('checkbox', { name: /^Practised ?: / }).first()
    const notes = page.getByRole('textbox', { name: /^Your notes ?: / }).first()
    await practised.check()
    await notes.fill('Points to remember')
    await notes.blur()
    await page.reload()
    await page.getByRole('heading', { level: 3, name: 'Motivation', exact: true }).click()
    await expect(page.getByRole('checkbox', { name: /^Practised ?: / }).first()).toBeChecked()
    await expect(page.getByRole('textbox', { name: /^Your notes ?: / }).first()).toHaveValue('Points to remember')
  })
})

test.describe('Flow F: selected applicant (PRD §7, §6.17, §6.18)', () => {
  test('Start → Selected for GKS → Home → After selection → pre-departure → Korea arrival', async ({ page }) => {
    await open(page, '/start')
    await page.getByRole('radio', { name: /Selected for GKS/ }).check()
    expect((await savedData(page)).profile?.stage).toBe('selected')

    // Home shows the stage, also after a reload, and leads to After selection.
    await page.getByRole('link', { name: 'Home', exact: true }).first().click()
    await expect(page.getByRole('heading', { name: 'Selected for GKS' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Selected for GKS' })).toBeVisible()
    await page.getByRole('link', { name: 'After selection', exact: true }).first().click()
    await expectPage(page, 'After selection')

    // Official dates, and "Not verified" where the guideline is silent (the visa for GKS scholars).
    // Sections are folded to one line and open with a tap.
    await expect(sectionById(page, 'final-choice').getByText('Final university choice by 29 December 2026, 18:00')).toBeHidden()
    await expect((await openSection(page, 'final-choice')).getByText('Final university choice by 29 December 2026, 18:00')).toBeVisible()
    const visa = await openSection(page, 'visa')
    await expect(visa.getByText('The visa for GKS scholars')).toBeVisible()
    await expect(visa.getByText(NOT_VERIFIED_MESSAGE).first()).toBeVisible()

    // Pre-departure, then on to Korea arrival.
    const preDeparture = await openSection(page, 'pre-departure')
    await preDeparture.scrollIntoViewIfNeeded()
    await expect(preDeparture).toBeVisible()
    await (await openSection(page, 'travel')).getByRole('link', { name: 'Korea arrival guide', exact: true }).click()
    await expectPage(page, 'Korea arrival')
    const registration = await openSection(page, 'registration')
    await expect(registration.getByText('Foreigner registration within 90 days')).toBeVisible()
    await expect(registration.getByText('Report a new address within 15 days')).toBeVisible()
    await expect((await openSection(page, 'first-week')).getByText('Platform guidance').first()).toBeVisible()
  })
})
