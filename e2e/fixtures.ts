import { readFileSync } from 'node:fs'
import { test as base, expect, type Page } from '@playwright/test'
import { FIXED_NOW } from './env.ts'

export { expect }

declare global {
  interface Window {
    __cspViolations?: string[]
  }
}

interface Options {
  /** Problems a test causes on purpose (a blocked download, going offline), as one pattern. Anything else fails the test. */
  allowedErrors: RegExp | null
}

/**
 * Every test runs at a fixed date (like the Vitest journeys) and fails if the
 * page logs an error, throws, reports a Content Security Policy violation, or
 * a file it asks for fails to load.
 *
 * Deep links on GitHub Pages arrive through 404.html with status 404 (e2e/server.mjs);
 * the browser logs that page as "Failed to load resource", so those console
 * messages are ignored and failed files are tracked from the responses instead.
 */
export const test = base.extend<Options>({
  allowedErrors: [null, { option: true }],
  // The fixture callback is called `run` rather than Playwright's usual `use`, which oxlint takes for React's use() hook.
  page: async ({ page, allowedErrors }, run) => {
    const problems: string[] = []
    page.on('console', (message) => {
      const text = message.text()
      if (text.startsWith('Failed to load resource')) return
      if (message.type() === 'error' || /Content Security Policy|Permissions-Policy/i.test(text)) {
        problems.push(`console ${message.type()}: ${text}`)
      }
    })
    page.on('pageerror', (error) => problems.push(`page error: ${error.message}`))
    page.on('response', (response) => {
      const type = response.request().resourceType()
      if (response.status() >= 400 && type !== 'document') problems.push(`failed ${type}: ${response.status()} ${response.url()}`)
    })
    page.on('requestfailed', (request) => {
      if (request.resourceType() !== 'document') problems.push(`failed ${request.resourceType()}: ${request.failure()?.errorText} ${request.url()}`)
    })
    await page.clock.setFixedTime(new Date(FIXED_NOW))
    await page.addInitScript(() => {
      window.__cspViolations = []
      document.addEventListener('securitypolicyviolation', (e) => {
        window.__cspViolations?.push(`${e.effectiveDirective} blocked ${e.blockedURI || 'inline'} (${e.sourceFile}:${e.lineNumber})`)
      })
    })

    await run(page)

    const violations = await cspViolations(page).catch(() => [])
    problems.push(...violations.map((v) => `CSP violation: ${v}`))
    const unexpected = problems.filter((p) => !allowedErrors?.test(p))
    expect(unexpected, 'console errors, page errors, failed files or Content Security Policy violations').toEqual([])
  },
})

/** CSP violations reported in the current document. */
export function cspViolations(page: Page): Promise<string[]> {
  return page.evaluate(() => window.__cspViolations ?? [])
}

/** Opens a path of the app (written as in the app, e.g. '/universities/ajou'), relative to the base path. */
export async function open(page: Page, path: string) {
  const response = await page.goto(path.replace(/^\//, ''))
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  return response
}

/** The main heading of the page. */
export const h1 = (page: Page) => page.getByRole('heading', { level: 1 })

/** Waits for navigation to a page with this main heading. */
export const expectPage = (page: Page, name: string | RegExp) => expect(page.getByRole('heading', { level: 1, name })).toBeVisible()

/** What the app has saved in localStorage (src/storage/schema.ts). */
export async function savedData(page: Page): Promise<Record<string, unknown> & { profile?: Record<string, unknown> }> {
  const raw = await page.evaluate(() => window.localStorage.getItem('gks-applicant-os:data'))
  return raw ? JSON.parse(raw) : {}
}

const source = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')

/** NOT_VERIFIED_MESSAGE from src/content/config.ts (read from the source, so the tests follow any change). */
export const NOT_VERIFIED_MESSAGE = source('content/config.ts').match(/NOT_VERIFIED_MESSAGE =\s*'([^']+)'/)![1]

const NAV_FILE = source('app/nav.ts')

/** Every page listed in the app's navigation (src/app/nav.ts), read from the source so new pages are tested too. */
export const NAV_ROUTES: string[] = [...new Set([...NAV_FILE.matchAll(/\bto: '(\/[^']*)'/g)].map((m) => m[1]))]

/** Detail pages, the redirect targets of old addresses, and the not-found page. */
export const OTHER_ROUTES = ['/universities/ajou', '/universities/mokwon', '/documents/hs-graduation', '/documents/form-1', '/no-such-page']
