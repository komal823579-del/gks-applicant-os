import { readFileSync } from 'node:fs'
import { BASE_PATH } from './env.ts'
import { expect, open, test } from './fixtures.ts'

/**
 * The live site has no account features (docs/phase-2/stage-1-plan.md §8, §12): this suite tests the GitHub Pages
 * build, made without Firebase settings (playwright.config.ts). The account link appears in "More" only in builds
 * with settings, and no Firebase service is contacted. scripts/check-live-build.mjs checks the built files themselves
 * for Firebase code in CI.
 */

const FIREBASE_HOST = /(^|\.)(googleapis\.com|firebaseapp\.com|firebaseio\.com|firebase\.com|firebasestorage\.app)$/

test('the built page carries the policy of index.html, without the local Firebase copies', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'checks the build, once')
  await open(page, '/')
  const source = readFileSync(new URL('../index.html', import.meta.url), 'utf8').match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i)![1]
  const built = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  expect(built).toBe(source)
  expect(built).not.toContain('127.0.0.1')
})

test('no account link, and no request to Firebase', async ({ page }) => {
  const firebaseRequests: string[] = []
  page.on('request', (request) => {
    if (FIREBASE_HOST.test(new URL(request.url()).hostname)) firebaseRequests.push(request.url())
  })
  for (const path of ['/', '/more']) {
    await open(page, path)
    await page.waitForLoadState('networkidle')
    const accountLinks = await page.locator('a[href]').evaluateAll(
      (links, base) =>
        links
          .map((link) => new URL((link as HTMLAnchorElement).href))
          .filter((url) => url.origin === location.origin && url.pathname.startsWith(`${base}account`))
          .map((url) => url.pathname),
      BASE_PATH,
    )
    expect(accountLinks, `links to the account pages on ${path}`).toEqual([])
  }
  expect(firebaseRequests, 'requests to Firebase services').toEqual([])
})
