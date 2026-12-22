/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { emulatorCsp } from './scripts/vite/emulator-csp.ts'

const THEME_COLOR = '#312e81'

/**
 * Where the app is served from. `/` for Netlify, Vercel and local work;
 * `/gks-applicant-os/` for the GitHub Pages project site (set by
 * .github/workflows/deploy.yml). Always starts and ends with a slash.
 */
function basePath(value: string | undefined): string {
  const trimmed = (value ?? '').trim().replace(/^\/+|\/+$/g, '')
  return trimmed ? `/${trimmed}/` : '/'
}
const BASE = basePath(process.env.BASE_PATH)

/**
 * index.html carries the Content Security Policy as a meta tag (GitHub Pages
 * cannot send headers). The dev server needs inline scripts and styles (React
 * Refresh, hot-reloaded CSS), so the tag is removed there only; the built app
 * and `vite preview` keep it.
 */
function devWithoutCsp(): Plugin {
  return {
    name: 'gks:dev-without-csp',
    apply: 'serve',
    transformIndexHtml: (html) => html.replace(/\s*<meta\s+http-equiv="Content-Security-Policy"[^>]*>/i, ''),
  }
}

/**
 * GitHub Pages answers an unknown path (a deep link such as /universities/ajou,
 * or a reload) with 404.html. A copy of index.html there starts the app, and
 * the router shows the page. Netlify and Vercel use their rewrites instead.
 */
function spaFallback404(): Plugin {
  return {
    name: 'gks:spa-fallback-404',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const index = bundle['index.html']
        if (index?.type !== 'asset') this.error('index.html is missing from the build')
        this.emitFile({ type: 'asset', fileName: '404.html', source: index.source })
      },
    },
  }
}

/**
 * Tailwind builds one stylesheet from the classes in every source file. In a build without the Firebase settings
 * (the live site), the account files are left out of that scan, so the public stylesheet has no styles that only the
 * account pages use. The test is the one in src/app/routes.tsx: all four settings present and not blank.
 */
function liveStylesWithoutWorkspace(): Plugin {
  let accounts = false
  return {
    name: 'gks:live-styles-without-workspace',
    enforce: 'pre',
    configResolved(config) {
      const keys = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID']
      accounts = keys.every((key) => typeof config.env[key] === 'string' && config.env[key].trim() !== '')
    },
    transform(code, id) {
      if (accounts || !/[\\/]src[\\/]index\.css$/.test(id.split('?')[0])) return null
      return { code: `${code}\n@source not "./workspace";\n`, map: null }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: BASE,
  plugins: [
    devWithoutCsp(),
    emulatorCsp(),
    spaFallback404(),
    liveStylesWithoutWorkspace(),
    react(),
    tailwindcss(),
    VitePWA({
      // The app asks before activating a new version, so nobody loses their place mid-task.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        id: BASE,
        name: 'GKS Applicant OS',
        short_name: 'GKS OS',
        description:
          'Plan your Global Korea Scholarship application from start to finish: eligibility, documents, deadlines and what comes next. Independent guide; not affiliated with NIIED.',
        lang: 'en',
        dir: 'ltr',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'any',
        background_color: '#f8fafc',
        theme_color: THEME_COLOR,
        categories: ['education', 'productivity'],
        // Icon paths are relative to the manifest, so they work under any base path.
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Start here', url: `${BASE}start`, icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Eligibility Guide', url: `${BASE}eligibility`, icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Timeline', url: `${BASE}timeline`, icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        // Precache the whole app so it works fully offline after the first visit.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,json}'],
        // 404.html is only for GitHub Pages; offline, the service worker answers every page with index.html.
        globIgnores: ['**/node_modules/**/*', '404.html'],
        navigateFallback: `${BASE}index.html`,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    target: 'es2020',
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    // Unit tests live in src/. Playwright runs the browser tests in e2e/. Agent worktrees under .claude/ hold
    // other copies of the project and must never be picked up.
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/.git/**', '.claude/**', 'e2e/**', 'dist/**'],
    alias: { 'virtual:pwa-register/react': new URL('./src/test/pwa-register-stub.ts', import.meta.url).pathname },
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    // GitHub's runners are slower than a developer machine, and pages load on demand: give each test room there.
    testTimeout: 20_000,
  },
})
