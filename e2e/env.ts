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
 * The clock the tests run at, as in src/app/App.test.tsx: 6 December 2026, noon in Korea,
 * during the 2027 GKS-U selection. Only Date is fixed; timers run normally.
 */
export const FIXED_NOW = '2026-12-06T12:00:00+09:00'
