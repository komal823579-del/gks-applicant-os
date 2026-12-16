import { expect, expectPage, h1, open, test } from './fixtures.ts'

/** Empty and error states (implementation plan §9): what a user sees when there is nothing to show, or something fails. */

test.describe('empty states', () => {
  test('nothing saved yet', async ({ page }) => {
    await open(page, '/settings')
    await expect(page.getByText('Not chosen', { exact: true })).toHaveCount(4)
    const saved = page.getByRole('heading', { name: 'What is saved on this device' }).locator('xpath=ancestor::*[.//dl][1]')
    await expect(saved.getByRole('definition').filter({ hasText: /^None$/ })).toBeVisible()
    await expect(saved.getByRole('definition').filter({ hasText: /^Nothing yet$/ })).toBeVisible()
    expect(await page.evaluate(() => window.localStorage.getItem('gks-applicant-os:data'))).toBeNull()

    await open(page, '/checklist')
    await expect(page.getByText(/^0 of \d+$/).first()).toBeVisible()
  })

  test('a university search with no results', async ({ page }) => {
    await open(page, '/universities')
    await page.getByLabel('Find a university').fill('zzqx')
    await expect(page.getByText('No institution matches')).toBeVisible()
    await expect(page.getByRole('link', { name: /University$/ })).toHaveCount(0)
  })

  test('a document search with no results', async ({ page }) => {
    await open(page, '/documents')
    await page.getByLabel('Search documents').fill('zzqx')
    await expect(page.getByRole('heading', { name: 'No document matches “zzqx”' })).toBeVisible()
  })
})

test.describe('error states', () => {
  test('an unknown address shows the not-found page', async ({ page }) => {
    await open(page, '/no-such-page')
    await expect(h1(page)).toHaveText('Page not found')
    await page.getByRole('link', { name: 'Go to Home' }).click()
    await expect(h1(page)).toContainText('Your Global Korea Scholarship journey')
  })

  test('an unknown university or document shows a helpful page', async ({ page }) => {
    await open(page, '/universities/no-such-university')
    await expect(h1(page)).toHaveText('University not found')
    await expect(page.getByRole('link', { name: 'Open the University Explorer' })).toBeVisible()
    await open(page, '/documents/no-such-document')
    await expect(h1(page)).toHaveText('Document not found')
    await expect(page.getByRole('link', { name: 'Open the Document Guide' })).toBeVisible()
  })

  test.describe('when files fail to load', () => {
    // Requests are blocked with page.route, which a service worker would bypass.
    test.use({ serviceWorkers: 'block', allowedErrors: /net::ERR_FAILED .*(gksu-2027-departments|TimelinePage)-/ })

    test('the department lists can be loaded again', async ({ page }) => {
      await page.route(/gksu-2027-departments-[\w-]+\.json$/, (route) => route.abort('failed'))
      await open(page, '/departments')
      await expect(page.getByText('The department lists could not be loaded')).toBeVisible()
      await page.unrouteAll()
      await page.getByRole('button', { name: 'Try again' }).click()
      await expect(page.getByText('All 3,089 departments')).toBeVisible()
    })

    test('a page that fails to load offers a reload', async ({ page }) => {
      await page.route(/TimelinePage-[\w-]+\.js$/, (route) => route.abort('failed'))
      await open(page, '/guide')
      await page.getByRole('link', { name: /^Timeline/ }).click()
      await expectPage(page, 'Something went wrong')
      await page.unrouteAll()
      await page.getByRole('button', { name: 'Reload' }).click()
      await expectPage(page, 'GKS Timeline')
    })
  })
})
