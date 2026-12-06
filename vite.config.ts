/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const THEME_COLOR = '#312e81'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // The app asks before activating a new version, so nobody loses their place mid-task.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        id: '/',
        name: 'GKS Applicant OS',
        short_name: 'GKS OS',
        description:
          'Plan your Global Korea Scholarship application from start to finish: eligibility, documents, deadlines and what comes next. Independent guide; not affiliated with NIIED.',
        lang: 'en',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#f8fafc',
        theme_color: THEME_COLOR,
        categories: ['education', 'productivity'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Eligibility check', url: '/eligibility', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Document checklist', url: '/documents', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Timeline', url: '/timeline', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        // Precache the whole app so it works fully offline after the first visit.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        navigateFallback: '/index.html',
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
    alias: { 'virtual:pwa-register/react': new URL('./src/test/pwa-register-stub.ts', import.meta.url).pathname },
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
