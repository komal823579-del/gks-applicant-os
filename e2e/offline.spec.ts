import { BASE_PATH, ORIGIN } from './env.ts'
import { expect, expectPage, h1, open, test } from './fixtures.ts'

/**
 * Deployment under a sub-path (GitHub Pages) and offline use after the first
 * visit (PRD §6.19). The server behaves like GitHub Pages: see e2e/server.mjs.
 */

test.describe('GitHub Pages sub-path', () => {
  test('deep links and reloads open the page', async ({ page }) => {
    const response = await open(page, '/universities/ajou')
    // GitHub Pages has no rewrites: the page arrives through 404.html, a copy of index.html.
    expect(response?.status()).toBe(404)
    await expect(h1(page)).toHaveText('Ajou University')
    await page.reload()
    await expect(h1(page)).toHaveText('Ajou University')
    await page.getByRole('link', { name: 'Home', exact: true }).first().click()
    await expect(page).toHaveURL(`${ORIGIN}${BASE_PATH}`)
  })

  test('the site address without a trailing slash opens Home', async ({ page }) => {
    test.skip(BASE_PATH === '/', 'only for a sub-path')
    await page.goto(`${ORIGIN}${BASE_PATH.replace(/\/$/, '')}`)
    await expect(page).toHaveURL(`${ORIGIN}${BASE_PATH}`)
    await expect(h1(page)).toContainText('Your Global Korea Scholarship journey')
  })

  test('the manifest, icons and shortcuts work under the sub-path', async ({ page, request }) => {
    await open(page, '/')
    const href = await page.locator('link[rel="manifest"]').getAttribute('href')
    expect(href).toBe(`${BASE_PATH}manifest.webmanifest`)
    const manifestUrl = new URL(href!, ORIGIN)
    const manifest = (await (await request.get(manifestUrl.href)).json()) as {
      id: string
      start_url: string
      scope: string
      icons: { src: string }[]
      shortcuts: { url: string }[]
    }
    expect([manifest.id, manifest.start_url, manifest.scope]).toEqual([BASE_PATH, BASE_PATH, BASE_PATH])
    const icons = [
      ...manifest.icons.map((i) => new URL(i.src, manifestUrl).href),
      ...(await page.locator('link[rel~="icon"], link[rel="apple-touch-icon"]').evaluateAll((links) => links.map((l) => (l as HTMLLinkElement).href))),
    ]
    for (const icon of icons) {
      expect(icon.startsWith(`${ORIGIN}${BASE_PATH}`), icon).toBe(true)
      const res = await request.get(icon)
      expect(res.status(), icon).toBe(200)
      expect(res.headers()['content-type'], icon).toMatch(/^image\//)
    }
    for (const shortcut of manifest.shortcuts) {
      expect(shortcut.url.startsWith(BASE_PATH), shortcut.url).toBe(true)
      await page.goto(new URL(shortcut.url, ORIGIN).href)
      await expect(h1(page)).not.toHaveText('Page not found')
    }
  })
})

test.describe('offline after the first visit', () => {
  test('reloads and opens other pages without a connection', async ({ page, context }) => {
    await open(page, '/')
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)
    expect(scope).toBe(`${ORIGIN}${BASE_PATH}`)
    await expect(page.getByText('Ready to work offline.')).toBeVisible()

    // No network from here on: anything not served by the service worker fails.
    await context.setOffline(true)
    await context.route('**/*', (route) => route.abort('internetdisconnected'))

    await page.reload()
    await expect(h1(page)).toContainText('Your Global Korea Scholarship journey')
    await expect(page.getByText('You’re offline.', { exact: false })).toBeVisible()

    // A page loaded on demand, and a deep link with the department data.
    await open(page, '/guide')
    await page.getByRole('link', { name: /^Timeline/ }).click()
    await expectPage(page, 'GKS Timeline')
    // A #link to a folded section opens it.
    await open(page, '/universities/ajou#departments')
    await expect(page.locator('section#departments').getByText('School of AI and Computer Engineering', { exact: true }).first()).toBeVisible()
    await open(page, '/departments?q=nursing')
    await expect(page.getByText('Nursing', { exact: true }).first()).toBeVisible()

    // Home through the app's own link, then a reload: the address must stay inside the service worker's scope.
    await page.getByRole('link', { name: 'Home', exact: true }).first().click()
    await expect(page).toHaveURL(`${ORIGIN}${BASE_PATH}`)
    await page.reload()
    await expect(h1(page)).toContainText('Your Global Korea Scholarship journey')
  })
})
