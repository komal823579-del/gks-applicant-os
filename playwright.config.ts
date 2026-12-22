import { defineConfig, devices } from '@playwright/test'
import { BASE_PATH, HEADERS_PORT, ORIGIN, OUTPUT_DIR, PORT } from './e2e/env.ts'

const CI = !!process.env.CI
/** Reuse servers that are already running (E2E_REUSE_SERVER=1), e.g. while writing tests. Off by default, so a
 * server left over from another checkout is never tested by mistake: the run stops if the ports are taken. */
const REUSE = !CI && !!process.env.E2E_REUSE_SERVER
const DIST = `${OUTPUT_DIR}/dist`

/**
 * End-to-end tests in a real browser (Chromium), against a production build
 * served the way GitHub Pages serves it: under /gks-applicant-os/, with
 * 404.html for deep links. See e2e/server.mjs.
 *
 *   npm run test:e2e
 */
export default defineConfig({
  testDir: 'e2e',
  // The account flows need the local Firebase copies and have their own config (playwright.workspace.config.ts).
  testIgnore: '**/e2e/workspace/**',
  outputDir: `${OUTPUT_DIR}/results`,
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: CI ? 2 : undefined,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: CI
    ? [['list'], ['github'], ['html', { outputFolder: `${OUTPUT_DIR}/report`, open: 'never' }]]
    : [['list'], ['html', { outputFolder: `${OUTPUT_DIR}/report`, open: 'never' }]],
  use: {
    baseURL: `${ORIGIN}${BASE_PATH}`,
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
    serviceWorkers: 'allow',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    {
      // The same build with the headers Netlify and Vercel send (CSP with frame-ancestors, X-Frame-Options, …).
      name: 'desktop-headers',
      testMatch: 'csp.spec.ts',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, baseURL: `http://127.0.0.1:${HEADERS_PORT}${BASE_PATH}` },
    },
  ],
  webServer: [
    {
      command: `npx vite build --outDir ${DIST} --emptyOutDir --logLevel warn && node e2e/server.mjs --dir ${DIST} --base ${BASE_PATH} --port ${PORT}`,
      // The live-site build: Firebase settings are forced empty, so a local .env file can't turn on the account features.
      env: { BASE_PATH, VITE_FIREBASE_API_KEY: '', VITE_FIREBASE_AUTH_DOMAIN: '', VITE_FIREBASE_PROJECT_ID: '', VITE_FIREBASE_APP_ID: '', VITE_FIREBASE_EMULATORS: '' },
      url: `${ORIGIN}${BASE_PATH}`,
      reuseExistingServer: REUSE,
      timeout: 180_000,
    },
    {
      command: `node e2e/server.mjs --dir ${DIST} --base ${BASE_PATH} --port ${HEADERS_PORT} --headers`,
      url: `http://127.0.0.1:${HEADERS_PORT}${BASE_PATH}`,
      reuseExistingServer: REUSE,
    },
  ],
})
