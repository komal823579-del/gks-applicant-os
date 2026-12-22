import { readFileSync } from 'node:fs'
import { cspViolations, expect, NAV_ROUTES, open, OTHER_ROUTES, test } from './fixtures.ts'

/**
 * Content Security Policy (implementation plan §8): no third-party origins, no
 * inline scripts or styles. On GitHub Pages it comes from the meta tag in
 * index.html; Netlify, Vercel and Firebase Hosting (the private preview, firebase.json) also send it as a header.
 * The desktop-headers project tests vercel.json's headers, which the other two files must repeat.
 *
 * The one exception (Phase 2, docs/phase-2/stage-1-plan.md §9): the app may connect to Firebase's sign-in service,
 * its token service and the Firestore database. Nothing else, and no new script, frame or style sources.
 */

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

/** Firebase Authentication (sign-up, sign-in, emails), its token refresh, and Firestore: the hosts the Web SDK uses. */
const FIREBASE_ORIGINS = ['https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com', 'https://firestore.googleapis.com']
const CONNECT_SRC = `connect-src 'self' ${FIREBASE_ORIGINS.join(' ')}`

function metaPolicy(html: string): string {
  const match = html.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i)
  if (!match) throw new Error('No Content-Security-Policy meta tag')
  return match[1]
}

type HeaderRule = { source: string; headers: { key: string; value: string }[] }

function vercelHeaders(): Record<string, string> {
  const config = JSON.parse(read('vercel.json')) as { headers: HeaderRule[] }
  const all = config.headers.find((h) => h.source === '/(.*)')!
  return Object.fromEntries(all.headers.map((h) => [h.key, h.value]))
}

/** The headers of each rule in firebase.json's hosting section, by source pattern. */
function firebaseHostingRules(): Record<string, Record<string, string>> {
  const config = JSON.parse(read('firebase.json')) as { hosting: { headers: HeaderRule[] } }
  return Object.fromEntries(config.hosting.headers.map((rule) => [rule.source, Object.fromEntries(rule.headers.map((h) => [h.key, h.value]))]))
}

function netlifyHeaders(): Record<string, string> {
  const block = read('netlify.toml').split('[[headers]]').find((b) => /for = "\/\*"/.test(b))!
  const values = block.split('[headers.values]')[1]
  return Object.fromEntries([...values.matchAll(/^\s+([A-Za-z-]+) = "([^"]*)"$/gm)].map((m) => [m[1], m[2]]))
}

test.describe('policy files', () => {
  test('index.html, netlify.toml and vercel.json set the same policy', () => {
    test.skip(test.info().project.name !== 'desktop', 'checks files, once')
    const meta = metaPolicy(read('index.html'))
    const directives = meta.split('; ')
    for (const directive of [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "img-src 'self' data:",
      CONNECT_SRC,
      "manifest-src 'self'",
      "worker-src 'self'",
    ]) {
      expect(directives).toContain(directive)
    }
    const others = directives.filter((d) => d !== CONNECT_SRC)
    expect(others.join('; '), 'no inline code, no other origins (Firebase only in connect-src)').not.toMatch(/unsafe-|https?:|\*/)
    expect(meta, 'a meta tag cannot set frame-ancestors').not.toContain('frame-ancestors')

    const netlify = netlifyHeaders()
    expect(netlify).toEqual(vercelHeaders())
    expect(netlify['Content-Security-Policy']).toBe(`${meta}; frame-ancestors 'none'`)
    expect(netlify['X-Frame-Options']).toBe('DENY')
    expect(netlify['X-Content-Type-Options']).toBe('nosniff')
  })

  test('firebase.json (the private preview) sends the same headers as vercel.json, plus noindex', () => {
    test.skip(test.info().project.name !== 'desktop', 'checks files, once')
    const { '**': all, ...byPath } = firebaseHostingRules()
    // The preview has no login, so search engines are asked not to list it.
    expect(all).toEqual({ ...vercelHeaders(), 'X-Robots-Tag': 'noindex, nofollow' })
    const vercel = JSON.parse(read('vercel.json')) as { headers: HeaderRule[] }
    const vercelByPath = Object.fromEntries(
      vercel.headers
        .filter((rule) => rule.source !== '/(.*)')
        .map((rule) => [rule.source.replace('/(.*)', '/**'), Object.fromEntries(rule.headers.map((h) => [h.key, h.value]))]),
    )
    expect(byPath, 'the Cache-Control rules for /sw.js, /manifest.webmanifest and /assets/').toEqual(vercelByPath)
  })
})

test.describe('policy in force', () => {
  test.use({ allowedErrors: /violates the following Content Security Policy directive|Refused to (execute|apply)|CSP violation/ })

  test('inline scripts and styles are blocked', async ({ page }, testInfo) => {
    const response = await open(page, '/')
    if (testInfo.project.name === 'desktop-headers') {
      expect(response?.headers()['content-security-policy']).toContain("frame-ancestors 'none'")
      expect(response?.headers()['x-frame-options']).toBe('DENY')
    } else {
      expect(response?.headers()['content-security-policy'], 'GitHub Pages sends no policy header').toBeUndefined()
    }
    const result = await page.evaluate(async () => {
      const script = document.createElement('script')
      script.textContent = 'document.body.dataset.inlineScriptRan = "yes"'
      document.head.append(script)
      const style = document.createElement('style')
      style.textContent = 'body { outline: 7px solid red }'
      document.head.append(style)
      await new Promise((resolve) => setTimeout(resolve, 200))
      return { scriptRan: document.body.dataset.inlineScriptRan === 'yes', styleApplied: getComputedStyle(document.body).outlineWidth === '7px' }
    })
    expect(result).toEqual({ scriptRan: false, styleApplied: false })
    const violations = await cspViolations(page)
    expect(violations.some((v) => v.startsWith('script-src-elem'))).toBe(true)
    expect(violations.some((v) => v.startsWith('style-src-elem'))).toBe(true)
  })
})

test.describe('every page loads without a policy violation', () => {
  for (const path of [...NAV_ROUTES, ...OTHER_ROUTES]) {
    test(path, async ({ page }) => {
      await open(page, path)
      await page.waitForLoadState('networkidle')
      // Pages with department lists load them on demand; wait until they are shown.
      if (path.startsWith('/universities/') || path === '/departments') {
        await expect(page.getByText(/department lists could not be loaded/)).toHaveCount(0)
      }
      expect(await cspViolations(page)).toEqual([])
      // The fixture also fails the test on any console error, such as "Refused to load …".
    })
  }

  test('a backup file downloads under the policy', async ({ page }) => {
    await open(page, '/settings')
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: /Download backup/ }).click()
    expect((await download).suggestedFilename()).toMatch(/^gks-applicant-os-backup-2026-12-0\d\.json$/)
    await expect(page.getByText('Backup file downloaded.', { exact: false })).toBeVisible()
  })
})
