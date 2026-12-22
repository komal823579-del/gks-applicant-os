import { defineConfig, devices } from '@playwright/test'
import { WORKSPACE_BASE_PATH, WORKSPACE_BUILD_ENV, WORKSPACE_ORIGIN, WORKSPACE_OUTPUT_DIR, WORKSPACE_PORT } from './e2e/env.ts'

const CI = !!process.env.CI
/** As in playwright.config.ts: reuse a running server only when asked (E2E_REUSE_SERVER=1), never in CI. */
const REUSE = !CI && !!process.env.E2E_REUSE_SERVER
const DIST = `${WORKSPACE_OUTPUT_DIR}/dist`

/**
 * Browser tests of the account features (docs/phase-2/stage-1-plan.md §10) against the local Firebase copies
 * (emulators), in e2e/workspace/. The emulators must be running, so start these through
 *
 *   npm run test:e2e:workspace
 *
 * which wraps this config in `firebase emulators:exec` (Auth and Firestore, project demo-gks-applicant-os).
 *
 * The app is built with placeholder Firebase settings and VITE_FIREBASE_EMULATORS=1, so it connects to the local
 * copies, and its Content Security Policy allows them (scripts/vite/emulator-csp.ts). It is served from the site root
 * as on the preview (Firebase Hosting), without the hosting headers: their policy is the live one, which does not
 * allow the local copies, so the meta tag's policy is the one in force here.
 *
 * One worker, tests in order: the tests share the emulators, and each test starts from empty ones
 * (e2e/workspace/helpers.ts), so two tests must never run at the same time.
 */
export default defineConfig({
  testDir: 'e2e/workspace',
  outputDir: `${WORKSPACE_OUTPUT_DIR}/results`,
  fullyParallel: false,
  workers: 1,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: CI
    ? [['list'], ['github'], ['html', { outputFolder: `${WORKSPACE_OUTPUT_DIR}/report`, open: 'never' }]]
    : [['list'], ['html', { outputFolder: `${WORKSPACE_OUTPUT_DIR}/report`, open: 'never' }]],
  use: {
    baseURL: `${WORKSPACE_ORIGIN}${WORKSPACE_BASE_PATH}`,
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
    serviceWorkers: 'allow',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: `npx vite build --outDir ${DIST} --emptyOutDir --logLevel warn && node e2e/server.mjs --dir ${DIST} --base ${WORKSPACE_BASE_PATH} --port ${WORKSPACE_PORT}`,
    // Set here, so neither a shell variable nor an .env file can change these settings (Vite gives the process
    // environment priority over .env files).
    env: { BASE_PATH: WORKSPACE_BASE_PATH, ...WORKSPACE_BUILD_ENV },
    url: `${WORKSPACE_ORIGIN}${WORKSPACE_BASE_PATH}`,
    reuseExistingServer: REUSE,
    timeout: 180_000,
  },
})
