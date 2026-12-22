/** Settings shared by playwright.config.ts and the tests. */

/** The base path the app is built and served under: GitHub Pages' by default. `E2E_BASE_PATH=/` tests a root build. */
export const BASE_PATH = `/${(process.env.E2E_BASE_PATH ?? '/gks-applicant-os/').replace(/^\/+|\/+$/g, '')}/`.replace('//', '/')

/** Port of the GitHub Pages-like server (no headers). Not 4173, which `vite preview` uses. */
export const PORT = Number(process.env.E2E_PORT ?? 4183)

/** Port of the same build served with the security headers from vercel.json and netlify.toml. */
export const HEADERS_PORT = PORT + 1

export const ORIGIN = `http://127.0.0.1:${PORT}`

/** Where the e2e build and the test output go (ignored by git, see e2e/.gitignore). */
export const OUTPUT_DIR = 'e2e/.output'

/**
 * The account flows (playwright.workspace.config.ts, e2e/workspace/): a test build with Firebase settings that
 * connects to the local Firebase copies, served from the site root as on the preview, on its own port and
 * with its own build and test output.
 */
export const WORKSPACE_PORT = PORT + 2
export const WORKSPACE_ORIGIN = `http://127.0.0.1:${WORKSPACE_PORT}`
export const WORKSPACE_BASE_PATH = '/'
export const WORKSPACE_OUTPUT_DIR = `${OUTPUT_DIR}/workspace`

/**
 * The project of the local Firebase copies. The "demo-" prefix means the Firebase tools never contact a real project
 * (package.json scripts test:rules and test:e2e:workspace start the emulators with --project demo-gks-applicant-os).
 */
export const WORKSPACE_PROJECT_ID = 'demo-gks-applicant-os'

/** The build settings of the account-flow tests (see src/workspace/config.ts). Placeholders, not real values. */
export const WORKSPACE_BUILD_ENV = {
  VITE_FIREBASE_API_KEY: 'demo-key',
  VITE_FIREBASE_AUTH_DOMAIN: `${WORKSPACE_PROJECT_ID}.firebaseapp.com`,
  VITE_FIREBASE_PROJECT_ID: WORKSPACE_PROJECT_ID,
  VITE_FIREBASE_APP_ID: '1:1:web:1',
  VITE_FIREBASE_EMULATORS: '1',
}

/**
 * The clock the tests run at, as in src/app/App.test.tsx: 6 December 2026, noon in Korea,
 * during the 2027 GKS-U selection. Only Date is fixed; timers run normally.
 */
export const FIXED_NOW = '2026-12-06T12:00:00+09:00'
