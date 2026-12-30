import { render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryStore } from '../storage/kv'
import { AppStore, setStore } from '../storage/store'

/**
 * The switch (docs/phase-2/stage-1-plan.md §2, §8): account features exist only in builds with all four Firebase
 * settings. Without them (the GitHub Pages build, and the normal test run) there is no account route, no account
 * link and no Firebase code. That the built files contain no Firebase code is checked on the build output, see
 * the comment on the account routes in src/app/routes.tsx.
 */

// If anything imports Firebase, these record it (and nothing real is loaded).
const loaded = vi.hoisted(() => new Set<string>())
vi.mock('firebase/app', () => {
  loaded.add('firebase/app')
  return {}
})
vi.mock('firebase/auth', () => {
  loaded.add('firebase/auth')
  return {}
})
vi.mock('firebase/firestore', () => {
  loaded.add('firebase/firestore')
  return {}
})

const SETTINGS = {
  VITE_FIREBASE_API_KEY: 'demo-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'demo-gks-applicant-os.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'demo-gks-applicant-os',
  VITE_FIREBASE_APP_ID: '1:1:web:1',
}

function stubSettings(values: Partial<Record<keyof typeof SETTINGS, string>>) {
  for (const name of Object.keys(SETTINGS) as (keyof typeof SETTINGS)[]) vi.stubEnv(name, values[name] ?? '')
}

/** Fresh copies of the routes and the navigation, read with the settings stubbed now. */
async function loadApp() {
  vi.resetModules()
  const { routes } = await import('../app/routes')
  const nav = await import('../app/nav')
  return { routes, nav }
}

async function renderAt(routes: Awaited<ReturnType<typeof loadApp>>['routes'], path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const view = render(<RouterProvider router={router} />)
  await waitFor(() => expect(router.state.initialized).toBe(true), { timeout: 5000 })
  await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })
  return view
}

beforeEach(() => {
  loaded.clear()
  setStore(new AppStore(createMemoryStore()))
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('without Firebase settings (the live site)', () => {
  it('the normal test run has no settings', () => {
    for (const name of Object.keys(SETTINGS)) expect(import.meta.env[name as keyof ImportMetaEnv] ?? '', name).toBe('')
  })

  it.each([
    '/account',
    '/privacy',
    '/workspace',
    '/workspace/profile',
    '/workspace/roadmap',
    '/workspace/universities',
    '/workspace/tasks/custom-abcdefghijkl',
    '/workspace/documents',
    '/workspace/documents/gksu-2027--form-1',
    '/workspace/deadlines',
    '/workspace/deadlines/official--u27-final-results',
    '/workspace/reminders',
  ])(
    '%s is "Page not found"',
    async (path) => {
    stubSettings({})
    const { routes } = await loadApp()
    const { unmount } = await renderAt(routes, path)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Page not found')
    unmount()
    expect([...loaded]).toEqual([])
    },
  )

  it('lists no Account page in More, and the navigation knows no account pages', async () => {
    stubSettings({})
    const { routes, nav } = await loadApp()
    expect(nav.ACCOUNT_FEATURES).toBe(false)
    const more = nav.NAV_SECTIONS.find((s) => s.id === 'more')!
    expect(more.pages.map((p) => p.to)).not.toContain('/account')
    expect(nav.isAvailable('/account')).toBe(false)
    expect(nav.isAvailable('/privacy')).toBe(false)
    expect(nav.sectionFor('/privacy')).toBe('home')
    expect(nav.titleFor('/privacy')).toBeUndefined()
    expect(more.pages.map((p) => p.to)).not.toContain('/workspace')
    expect(nav.isAvailable('/workspace')).toBe(false)
    expect(nav.isAvailable('/workspace/profile')).toBe(false)
    expect(nav.titleFor('/workspace/profile')).toBeUndefined()
    expect(nav.isAvailable('/workspace/roadmap')).toBe(false)
    expect(nav.isAvailable('/workspace/universities')).toBe(false)
    expect(nav.isAvailable('/workspace/tasks/custom-abcdefghijkl')).toBe(false)
    for (const path of ['/workspace/documents', '/workspace/documents/gksu-2027--form-1', '/workspace/deadlines', '/workspace/deadlines/custom-abcdefghijkl', '/workspace/reminders'])
      expect(nav.isAvailable(path), path).toBe(false)

    await renderAt(routes, '/more')
    const main = screen.getByRole('main')
    expect(within(main).queryByRole('link', { name: /Account/ })).not.toBeInTheDocument()
    expect(within(main).queryByRole('link', { name: /My workspace/ })).not.toBeInTheDocument()
    // No account button in the top bar.
    expect(screen.queryByRole('link', { name: /^(Sign in|My workspace)$/ })).not.toBeInTheDocument()
    expect(within(main).getByRole('link', { name: /About this app/ })).toBeInTheDocument()
    expect([...loaded]).toEqual([])
  })

  it.each([
    ['one setting missing', { ...SETTINGS, VITE_FIREBASE_APP_ID: '' }],
    ['a setting that is only spaces', { ...SETTINGS, VITE_FIREBASE_API_KEY: '   ' }],
  ])('stays off with %s, like readFirebaseSettings', async (_label, values) => {
    stubSettings(values)
    const { routes, nav } = await loadApp()
    const { readFirebaseSettings } = await import('./config')
    expect(readFirebaseSettings(import.meta.env)).toBeNull()
    expect(nav.ACCOUNT_FEATURES).toBe(false)
    expect(routes[0].children!.some((r) => ['account', 'privacy', 'workspace', 'workspace/profile'].includes(r.path ?? ''))).toBe(false)
  })
})

describe('with Firebase settings (the preview build)', () => {
  it('adds the account pages and the Account link, still without loading Firebase on public pages', async () => {
    stubSettings(SETTINGS)
    const { routes, nav } = await loadApp()
    const { WORKSPACE_ENABLED } = await import('./config')
    expect(WORKSPACE_ENABLED).toBe(true)
    expect(nav.ACCOUNT_FEATURES).toBe(true)
    const paths = routes[0].children!.map((r) => r.path)
    const accountPaths = [
      'account',
      'privacy',
      'workspace',
      'workspace/profile',
      'workspace/roadmap',
      'workspace/tasks/:taskId',
      'workspace/universities',
      'workspace/documents',
      'workspace/documents/:documentId',
      'workspace/deadlines',
      'workspace/deadlines/:deadlineId',
      'workspace/reminders',
    ]
    for (const path of accountPaths) expect(paths).toContain(path)
    // Loaded on demand, like the other pages.
    for (const r of routes[0].children!.filter((c) => accountPaths.includes(c.path ?? ''))) expect(r.lazy).toEqual(expect.any(Function))

    const more = nav.NAV_SECTIONS.find((s) => s.id === 'more')!
    expect(more.pages.find((p) => p.to === '/account')?.title).toBe('Account')
    expect(nav.isAvailable('/account')).toBe(true)
    expect(nav.isAvailable('/privacy')).toBe(true)
    expect(nav.sectionFor('/account')).toBe('more')
    expect(nav.sectionFor('/privacy')).toBe('more')
    expect(nav.titleFor('/account')).toBe('Account')
    expect(nav.titleFor('/privacy')).toBe('Privacy notice')
    expect(more.pages.find((p) => p.to === '/workspace')?.title).toBe('My workspace')
    expect(nav.isAvailable('/workspace/profile')).toBe(true)
    expect(nav.sectionFor('/workspace')).toBe('more')
    expect(nav.sectionFor('/workspace/profile')).toBe('more')
    expect(nav.titleFor('/workspace')).toBe('My workspace')
    expect(nav.titleFor('/workspace/profile')).toBe('My profile')
    expect(nav.titleFor('/workspace/roadmap')).toBe('My roadmap')
    expect(nav.titleFor('/workspace/universities')).toBe('My universities')
    expect(nav.titleFor('/workspace/tasks/gksu-2027--elig-citizenship')).toBe('Task')
    expect(nav.isAvailable('/workspace/tasks/gksu-2027--elig-citizenship')).toBe(true)
    expect(nav.isAvailable('/workspace/tasks/Not_An_Id')).toBe(false)
    expect(nav.sectionFor('/workspace/tasks/custom-abcdefghijkl')).toBe('more')
    expect(nav.titleFor('/workspace/documents')).toBe('My documents')
    expect(nav.titleFor('/workspace/documents/gksu-2027--form-1')).toBe('Document')
    expect(nav.titleFor('/workspace/deadlines')).toBe('My deadlines')
    expect(nav.titleFor('/workspace/deadlines/official--u27-final-results')).toBe('Deadline')
    expect(nav.titleFor('/workspace/reminders')).toBe('Reminders')
    expect(nav.isAvailable('/workspace/deadlines/custom-abcdefghijkl')).toBe(true)
    expect(nav.isAvailable('/workspace/documents/Not_An_Id')).toBe(false)

    const home = await renderAt(routes, '/')
    // The top bar's account button, without Firebase: nobody has signed in on this device.
    expect(within(screen.getAllByRole('banner')[0]).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/account')
    home.unmount()
    const privacy = await renderAt(routes, '/privacy')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Privacy notice')
    privacy.unmount()
    await renderAt(routes, '/more')
    expect(within(screen.getByRole('main')).getByRole('link', { name: /Account/ })).toHaveAttribute('href', '/account')
    expect([...loaded]).toEqual([])
  })
})

describe('where Firebase is imported', () => {
  const sources = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'], { query: '?raw', import: 'default', eager: true })
  const importsOf = (code: string) => [...code.matchAll(/(?:from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g)].map((m) => m[1])

  it('only the account code imports Firebase', () => {
    const users = Object.entries(sources)
      .filter(([, code]) => importsOf(code).some((s) => s === 'firebase' || s.startsWith('firebase/') || s.startsWith('@firebase/')))
      .map(([file]) => file)
      .sort()
    expect(users).toEqual([
      '/src/workspace/auth/actions.ts',
      '/src/workspace/data/deadlineRepository.ts',
      '/src/workspace/data/documentRepository.ts',
      '/src/workspace/data/profileRepository.ts',
      '/src/workspace/data/reminderRepository.ts',
      '/src/workspace/data/savedRepository.ts',
      '/src/workspace/data/taskRepository.ts',
      '/src/workspace/firebase.ts',
    ])
  })

  it('outside src/workspace, only the account routes reach into it', () => {
    const users = Object.entries(sources)
      .filter(([file]) => !file.startsWith('/src/workspace/'))
      .flatMap(([file, code]) => importsOf(code).filter((s) => s.includes('workspace/')).map((s) => `${file} → ${s}`))
    expect(users).toEqual([
      '/src/app/routes.tsx → ../workspace/pages/AccountPage',
      '/src/app/routes.tsx → ../workspace/pages/PrivacyNoticePage',
      '/src/app/routes.tsx → ../workspace/pages/DashboardPage',
      '/src/app/routes.tsx → ../workspace/pages/ProfilePage',
      '/src/app/routes.tsx → ../workspace/pages/MyRoadmapPage',
      '/src/app/routes.tsx → ../workspace/pages/TaskPage',
      '/src/app/routes.tsx → ../workspace/pages/MyDocumentsPage',
      '/src/app/routes.tsx → ../workspace/pages/DocumentPage',
      '/src/app/routes.tsx → ../workspace/pages/MyDeadlinesPage',
      '/src/app/routes.tsx → ../workspace/pages/DeadlinePage',
      '/src/app/routes.tsx → ../workspace/pages/RemindersPage',
      '/src/app/routes.tsx → ../workspace/pages/MyUniversitiesPage',
      '/src/components/Layout.tsx → ../workspace/AccountButton',
      '/src/pages/DepartmentsPage.tsx → ../workspace/save/SaveToggle',
      '/src/pages/DocumentPage.tsx → ../workspace/track/TrackToggle',
      '/src/pages/UniversityPage.tsx → ../workspace/save/SaveToggle',
    ])
  })

  it('the privacy notice, the session code and the top-bar button have no Firebase in them', () => {
    for (const file of [
      '/src/workspace/pages/PrivacyNoticePage.tsx',
      '/src/workspace/auth/session.ts',
      '/src/workspace/auth/messages.ts',
      '/src/workspace/config.ts',
      '/src/workspace/AccountButton.tsx',
      '/src/workspace/signedInHint.ts',
      '/src/workspace/save/SaveToggle.tsx',
      '/src/workspace/save/parts.tsx',
      '/src/workspace/save/context.ts',
      '/src/workspace/track/TrackToggle.tsx',
      '/src/workspace/track/parts.tsx',
      '/src/workspace/track/context.ts',
    ]) {
      expect(importsOf(sources[file]).filter((s) => s.includes('firebase')), file).toEqual([])
    }
  })
})
