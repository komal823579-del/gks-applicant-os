import AxeBuilder from '@axe-core/playwright'
import type { Page, TestInfo } from '@playwright/test'
import { cspViolations, h1, open } from '../fixtures.ts'
import { createAccount, expect, test, testPassword, uniqueEmail } from './helpers.ts'
import { button, emailField, expectDashboard, expectReady, openAccount, signUp, STEP, step, submitSignIn } from './account-page.ts'

/**
 * The account pages in a build with account features: how they are reached, the security policy, and accessibility.
 * Every test here (as everywhere) also fails on a console error or a Content Security Policy violation (fixtures.ts).
 */

test('More lists the account page; the sign-up form links to the privacy notice', async ({ page }) => {
  await open(page, '/more')
  await page.getByRole('link', { name: /^Account\b/ }).click()
  await expect(page).toHaveURL(/\/account$/)
  await expect(h1(page)).toHaveText('Account')
  await expect(step(page, STEP.signIn)).toBeVisible()

  await button(page, 'Create an account').click()
  const email = uniqueEmail()
  await emailField(page).fill(email)
  await page.getByRole('link', { name: 'privacy notice', exact: true }).click()
  await expect(page).toHaveURL(/\/privacy$/)
  await expect(h1(page)).toHaveText('Privacy notice')

  // Back on the account page, the form and the address typed are still there.
  await page.goBack()
  await expect(step(page, STEP.signUp)).toBeVisible()
  await expect(emailField(page)).toHaveValue(email)
})

test('no Content Security Policy violation on the account pages', async ({ page }) => {
  const email = uniqueEmail()
  const password = testPassword()
  await createAccount(email, password, { verified: true })
  for (const path of ['/privacy', '/account']) {
    await open(page, path)
    await page.waitForLoadState('networkidle')
    expect(await cspViolations(page), path).toEqual([])
  }
  // Signing in talks to both local Firebase copies (Auth, then Firestore to set up the profile).
  await expect(step(page, STEP.signIn)).toBeVisible()
  await submitSignIn(page, email, password)
  await expectDashboard(page)
  expect(await cspViolations(page), 'after signing in').toEqual([])
  await open(page, '/workspace/profile')
  await expect(page.getByRole('heading', { level: 2, name: 'Your GKS plan', exact: true })).toBeVisible()
  expect(await cspViolations(page), 'the profile page').toEqual([])
})

/** As e2e/a11y.spec.ts: everything axe checks by default; moderate, serious and critical findings fail. */
const FAILING_IMPACTS = new Set(['moderate', 'serious', 'critical'])

async function expectAccessible(page: Page, testInfo: TestInfo, name: string) {
  await expect(page.getByRole('heading', { level: 1 }), 'one main heading per page').toHaveCount(1)
  const results = await new AxeBuilder({ page }).analyze()
  const found = results.violations.map((v) => ({
    rule: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.map((n) => ({ target: n.target.join(' '), html: n.html.slice(0, 300), finding: n.failureSummary ?? '' })),
  }))
  if (found.length) await testInfo.attach(`axe-${name}.json`, { body: JSON.stringify({ name, found }, null, 2), contentType: 'application/json' })
  expect(
    found.filter((v) => FAILING_IMPACTS.has(v.impact ?? '')),
    `moderate, serious or critical accessibility violations (${name})`,
  ).toEqual([])
}

test.describe('accessibility', () => {
  test('privacy notice', async ({ page }, testInfo) => {
    await open(page, '/privacy')
    await page.waitForLoadState('networkidle')
    await expectAccessible(page, testInfo, 'privacy')
  })

  test('account: sign in, create an account, reset', async ({ page }, testInfo) => {
    await openAccount(page)
    await expectAccessible(page, testInfo, 'sign-in')
    await button(page, 'Create an account').click()
    await expect(step(page, STEP.signUp)).toBeVisible()
    await expectAccessible(page, testInfo, 'create-account')
    await button(page, 'Sign in instead').click()
    await button(page, 'Forgot your password?').click()
    await expect(step(page, STEP.reset)).toBeVisible()
    await expectAccessible(page, testInfo, 'reset')
  })

  test('account: verify your email', async ({ page }, testInfo) => {
    await openAccount(page)
    await signUp(page, uniqueEmail(), testPassword())
    await expectAccessible(page, testInfo, 'verify')
  })

  test('account: dashboard, profile and ready', async ({ page }, testInfo) => {
    const email = uniqueEmail()
    const password = testPassword()
    await createAccount(email, password, { verified: true })
    await openAccount(page)
    await submitSignIn(page, email, password)
    await expectDashboard(page)
    await expectAccessible(page, testInfo, 'dashboard')
    await open(page, '/workspace/profile')
    await expect(page.getByRole('heading', { level: 2, name: 'Your GKS plan', exact: true })).toBeVisible()
    await expectAccessible(page, testInfo, 'profile')
    await open(page, '/account')
    await expectReady(page, email)
    await expectAccessible(page, testInfo, 'ready')
  })

  test('Stage 3: roadmap preview and roadmap, a task, My universities, a Save button', async ({ page }, testInfo) => {
    const email = uniqueEmail()
    const password = testPassword()
    await createAccount(email, password, { verified: true })
    await openAccount(page)
    await submitSignIn(page, email, password)
    await expectDashboard(page)

    await open(page, '/workspace/profile')
    const plan = page.getByRole('form', { name: 'Your GKS plan', exact: true })
    await plan.getByLabel('Programme', { exact: true }).selectOption({ label: 'Undergraduate (GKS-U)' })
    await plan.getByLabel('GKS year', { exact: true }).selectOption('2027')
    await plan.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(plan.getByRole('status')).toHaveText('Saved.')

    await open(page, '/workspace/roadmap')
    await expect(page.getByRole('button', { name: 'Create my roadmap', exact: true })).toBeVisible()
    await expectAccessible(page, testInfo, 'roadmap-preview')
    expect(await cspViolations(page), 'the roadmap preview').toEqual([])
    await page.getByRole('button', { name: 'Create my roadmap', exact: true }).click()
    await expect(page.getByRole('heading', { level: 2, name: '2027 GKS-U roadmap', exact: true })).toBeVisible()
    await expectAccessible(page, testInfo, 'roadmap')
    await page.getByRole('group', { name: 'Show tasks' }).getByRole('button', { name: 'All tasks', exact: true }).click()
    await expectAccessible(page, testInfo, 'roadmap-all-tasks')

    await open(page, '/workspace/tasks/gksu-2027--elig-citizenship')
    await expect(page.getByRole('form', { name: 'Your plan for this task', exact: true })).toBeVisible()
    await expectAccessible(page, testInfo, 'task')

    await open(page, '/universities/ajou')
    const save = page.getByRole('main').getByRole('button', { name: /^(Save|Saved)$/ })
    await expect(save).not.toHaveAttribute('aria-busy', 'true')
    await save.click()
    await expect(save).toHaveAccessibleName('Saved')
    await expectAccessible(page, testInfo, 'university-saved')

    await open(page, '/workspace/universities')
    await expect(page.getByRole('article', { name: 'Ajou University' })).toBeVisible()
    await expectAccessible(page, testInfo, 'my-universities')
    await page.getByRole('button', { name: 'Edit: Ajou University', exact: true }).click()
    await expectAccessible(page, testInfo, 'my-universities-edit')

    await open(page, '/workspace')
    await expect(page.getByRole('heading', { level: 2, name: 'My roadmap', exact: true })).toBeVisible()
    await expectAccessible(page, testInfo, 'dashboard-with-records')
    expect(await cspViolations(page), 'the dashboard').toEqual([])
  })

  test('Stage 4: documents, a document, deadlines, a deadline, reminders, Track, the Overview cards', async ({ page }, testInfo) => {
    const email = uniqueEmail()
    const password = testPassword()
    await createAccount(email, password, { verified: true })
    await openAccount(page)
    await submitSignIn(page, email, password)
    await expectDashboard(page)

    await open(page, '/workspace/profile')
    const plan = page.getByRole('form', { name: 'Your GKS plan', exact: true })
    await plan.getByLabel('Programme', { exact: true }).selectOption({ label: 'Undergraduate (GKS-U)' })
    await plan.getByLabel('GKS year', { exact: true }).selectOption('2027')
    await plan.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(plan.getByRole('status')).toHaveText('Saved.')

    await open(page, '/workspace/documents')
    await expect(page.getByRole('heading', { name: 'Start your document list', exact: true })).toBeVisible()
    await expectAccessible(page, testInfo, 'documents-starting-list')
    expect(await cspViolations(page), 'My documents').toEqual([])
    await page.getByRole('button', { name: /^Add \d+ documents$/ }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Your list', exact: true })).toBeVisible()
    await expectAccessible(page, testInfo, 'documents')
    await page.getByRole('link', { name: 'High-school transcript (No. 10)', exact: true }).click()
    await expect(page.getByRole('form', { name: 'Your details for this document', exact: true })).toBeVisible()
    await expectAccessible(page, testInfo, 'document')

    await open(page, '/documents/passport-copy')
    await expect(page.getByRole('button', { name: 'Track', exact: true })).toBeVisible()
    await expectAccessible(page, testInfo, 'document-guide-track')

    await open(page, '/workspace/deadlines')
    await expect(page.getByRole('list', { name: 'Official dates you can add' })).toBeVisible()
    await page.getByRole('button', { name: 'Add: “Final graduation documents to NIIED”', exact: true }).click()
    await expect(page.getByText('“Final graduation documents to NIIED” added to your deadlines.', { exact: true })).toBeVisible()
    const own = page.getByRole('form', { name: 'Add your own deadline', exact: true })
    await own.getByLabel('Title', { exact: true }).fill('Ask for the recommendation letter')
    await own.getByLabel('Date', { exact: true }).fill('2026-12-07')
    await own.getByRole('button', { name: 'Add deadline', exact: true }).click()
    await expect(page.getByText('“Ask for the recommendation letter” added.', { exact: true })).toBeVisible()
    await expectAccessible(page, testInfo, 'deadlines')
    expect(await cspViolations(page), 'My deadlines').toEqual([])
    await page.getByRole('link', { name: 'Ask for the recommendation letter', exact: true }).click()
    await expect(page.getByRole('form', { name: 'Edit this deadline' })).toBeVisible()
    await expectAccessible(page, testInfo, 'deadline')

    await open(page, '/workspace/reminders')
    await expect(page.getByRole('list', { name: 'Reminders due now' })).toBeVisible()
    await expectAccessible(page, testInfo, 'reminders')

    await open(page, '/workspace')
    await expect(page.getByRole('heading', { level: 2, name: 'My deadlines', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Reminders: 1 due', exact: true })).toBeVisible()
    await expectAccessible(page, testInfo, 'dashboard-stage-4')
    expect(await cspViolations(page), 'the dashboard').toEqual([])
  })

  test('workspace, signed out', async ({ page }, testInfo) => {
    await open(page, '/workspace')
    await expect(page.getByRole('heading', { level: 2, name: 'Sign in to open your workspace', exact: true })).toBeVisible()
    await expectAccessible(page, testInfo, 'workspace-signed-out')
  })
})
