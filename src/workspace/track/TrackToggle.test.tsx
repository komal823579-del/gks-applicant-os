import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GKSU_2027_DOCUMENTS } from '../../content/gksu-2027/documents'
import { documentFromEntry, GKSU_2027_DOCUMENT_SET } from '../domain/documentSets'
import { emptyProfileFields, type ProfileFields } from '../domain/profile'
import { SIGNED_IN_HINT_KEY } from '../signedInHint'

// The account code is replaced by fakes: the session is started by hand, Firestore is the fake repositories.
const actions = vi.hoisted(() => ({ startSession: vi.fn() }))
vi.mock('../auth/actions', () => actions)
const repo = vi.hoisted(() => ({ loadDocuments: vi.fn(), addDocuments: vi.fn() }))
vi.mock('../data/documentRepository', async () => {
  const actual = await vi.importActual<typeof import('../data/documentRepository')>('../data/documentRepository')
  return { ...actual, ...repo }
})
const profiles = vi.hoisted(() => ({ getProfile: vi.fn() }))
vi.mock('../data/profileRepository', async () => {
  const actual = await vi.importActual<typeof import('../data/profileRepository')>('../data/profileRepository')
  return { ...actual, ...profiles, updateProfile: vi.fn() }
})
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))

const alice = { uid: 'alice', email: 'alice@example.com', emailVerified: true }
const entry = (id: string) => GKSU_2027_DOCUMENTS.find((e) => e.id === id)!
const fbError = (code: string) => Object.assign(new Error(code), { name: 'FirebaseError', code })
const PROFILE: Partial<ProfileFields> = { programme: 'gks-u', intendedYear: 2027, intendedLevel: 'bachelor', track: 'embassy', citizenshipCountry: 'IN' }
const profile = (p: Partial<ProfileFields>) => ({ ...emptyProfileFields(), schemaVersion: 1, noticeVersion: '2026-12-23', createdAt: 't0', updatedAt: 't0', ...p })
const stored = (guideId: string) => ({
  id: `gksu-2027--${guideId}`,
  ...documentFromEntry(GKSU_2027_DOCUMENT_SET, entry(guideId), false),
  schemaVersion: 1,
  version: 1,
  archivedAt: null,
  createdAt: 1,
  updatedAt: 1,
})

const SETTINGS = {
  VITE_FIREBASE_API_KEY: 'demo-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'demo-gks-applicant-os.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'demo-gks-applicant-os',
  VITE_FIREBASE_APP_ID: '1:1:web:1',
}

function stubSettings(on: boolean) {
  for (const [name, value] of Object.entries(SETTINGS)) vi.stubEnv(name, on ? value : '')
}

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

/** A fresh button (and session) on a Document Guide page address. */
async function renderToggle(guideId: string, { hint = false } = {}) {
  vi.resetModules()
  if (hint) window.localStorage.setItem(SIGNED_IN_HINT_KEY, '1')
  const { TrackToggle } = await import('./TrackToggle')
  const { session } = await import('../auth/session')
  const { DOCUMENT_MESSAGES } = await import('../data/useDocuments')
  const routes: RouteObject[] = [
    { path: '/documents/:docId', element: <TrackToggle guideId={guideId} /> },
    { path: '/workspace/documents/:documentId', element: <h1>Document</h1> },
    { path: '/account', element: <h1>Account</h1> },
  ]
  const router = createMemoryRouter(routes, { initialEntries: [`/documents/${guideId}`] })
  render(<RouterProvider router={router} />)
  const ready = () =>
    act(() => {
      session.userChanged(alice)
      session.setupSucceeded(alice.uid)
    })
  return { session, ready, router, DOCUMENT_MESSAGES }
}

/** The button once it has settled (not busy); the element changes while the account code loads. */
async function settled(name: string) {
  await waitFor(() => expect(screen.getByRole('button', { name })).not.toHaveAttribute('aria-busy'), { timeout: 5000 })
  return screen.getByRole('button', { name })
}

beforeEach(() => {
  vi.clearAllMocks()
  window.localStorage.clear()
  setOnline(true)
  repo.loadDocuments.mockResolvedValue([])
  repo.addDocuments.mockImplementation(async (_uid: string, planned: { id: string; fields: object }[]) =>
    planned.map((d) => ({ ...d.fields, id: d.id, schemaVersion: 1, version: 1, archivedAt: null, createdAt: 2, updatedAt: 2 })),
  )
  profiles.getProfile.mockResolvedValue(profile(PROFILE))
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('on a device where nobody is signed in', () => {
  it('explains that tracking needs an account, with sign-in links that come back to this page', async () => {
    await renderToggle('hs-transcript')
    const button = screen.getByRole('button', { name: 'Track' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).not.toHaveAttribute('aria-pressed')
    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Track this document in your workspace')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/account?next=%2Fdocuments%2Fhs-transcript')
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/account?mode=create&next=%2Fdocuments%2Fhs-transcript')
    // Nothing of the account code ran.
    expect(actions.startSession).not.toHaveBeenCalled()
    expect(repo.loadDocuments).not.toHaveBeenCalled()
  })
})

describe('on a device marked as signed in', () => {
  it('starts the session, then tracks with one tap (Not started, the guide’s label) and says where to find it', async () => {
    const { ready } = await renderToggle('hs-transcript', { hint: true })
    await waitFor(() => expect(actions.startSession).toHaveBeenCalled())
    ready()
    const button = await settled('Track')
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(repo.loadDocuments).toHaveBeenCalledWith('alice')
    fireEvent.click(button)
    const tracked = await screen.findByRole('button', { name: 'Tracked' })
    expect(tracked).toHaveAttribute('aria-pressed', 'true')
    expect(repo.addDocuments).toHaveBeenCalledWith(
      'alice',
      [{ id: 'gksu-2027--hs-transcript', fields: documentFromEntry(GKSU_2027_DOCUMENT_SET, entry('hs-transcript'), false) }],
      expect.any(Function),
    )
    expect(screen.getByRole('status')).toHaveTextContent('Added to My documents.')
    expect(screen.getByRole('link', { name: 'Open in My documents' })).toHaveAttribute('href', '/workspace/documents/gksu-2027--hs-transcript')
  })

  it('marks Needs review as the starting list does when a deciding detail is missing', async () => {
    profiles.getProfile.mockResolvedValue(profile({ ...PROFILE, intendedLevel: null }))
    const { ready } = await renderToggle('associate-graduation', { hint: true })
    ready()
    fireEvent.click(await settled('Track'))
    await screen.findByRole('button', { name: 'Tracked' })
    expect(repo.addDocuments.mock.calls[0][1][0].fields).toMatchObject({ needsReview: true, requirement: 'conditional', status: 'not-started' })
  })

  it('shows a document already tracked as Tracked; a tap never removes it but points to My documents', async () => {
    repo.loadDocuments.mockResolvedValue([stored('hs-transcript')])
    const { ready } = await renderToggle('hs-transcript', { hint: true })
    ready()
    const button = await settled('Tracked')
    expect(button).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(button)
    const link = await screen.findByRole('link', { name: 'Open in My documents' })
    await waitFor(() => expect(link).toHaveFocus())
    expect(screen.getByRole('status')).toHaveTextContent('In My documents.')
    expect(repo.addDocuments).not.toHaveBeenCalled()
  })

  it.each([
    [{ programme: null, intendedYear: null }, 'Tracking needs your programme and GKS year.', 'Add them in My profile'],
    [{ programme: 'gks-u', intendedYear: 2028 }, 'This Document Guide is for 2027 GKS-U. Your profile says 2028 GKS-U.', 'Open My profile'],
    [{ programme: 'gks-g', intendedYear: 2027, intendedLevel: 'master' }, 'This Document Guide is for 2027 GKS-U. Your profile says 2027 GKS-G.', 'Open My profile'],
  ] as const)('needs a profile that fits this guide (%o)', async (p, text, link) => {
    profiles.getProfile.mockResolvedValue(profile(p))
    const { ready } = await renderToggle('hs-transcript', { hint: true })
    ready()
    fireEvent.click(await settled('Track'))
    expect(await screen.findByRole('alert')).toHaveTextContent(text)
    expect(screen.getByRole('link', { name: link })).toHaveAttribute('href', '/workspace/profile')
    expect(repo.addDocuments).not.toHaveBeenCalled()
  })

  it('says what to do when tracking is refused or the device is offline, and stays untracked', async () => {
    const { ready, DOCUMENT_MESSAGES } = await renderToggle('hs-transcript', { hint: true })
    ready()
    const button = await settled('Track')
    repo.addDocuments.mockRejectedValueOnce(fbError('permission-denied'))
    fireEvent.click(button)
    expect(await screen.findByRole('alert')).toHaveTextContent(DOCUMENT_MESSAGES.noAccessSave)
    expect(screen.getByRole('button', { name: 'Track' })).toHaveAttribute('aria-pressed', 'false')
    setOnline(false)
    fireEvent.click(screen.getByRole('button', { name: 'Track' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(DOCUMENT_MESSAGES.offline))
    expect(repo.addDocuments).toHaveBeenCalledTimes(1)
  })

  it('says when the documents can’t be read, and reads again', async () => {
    repo.loadDocuments.mockRejectedValueOnce(fbError('permission-denied'))
    const { ready, DOCUMENT_MESSAGES } = await renderToggle('hs-transcript', { hint: true })
    ready()
    expect(await screen.findByRole('alert')).toHaveTextContent(DOCUMENT_MESSAGES.noAccess)
    fireEvent.click(screen.getByRole('button', { name: 'Track' }))
    expect(repo.addDocuments).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    expect(repo.loadDocuments).toHaveBeenCalledTimes(2)
  })

  it('shows the sign-in panel when the session turns out to be signed out', async () => {
    const { session } = await renderToggle('hs-transcript', { hint: true })
    act(() => session.userChanged(null))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Track' })).toHaveAttribute('aria-expanded', 'false'))
    fireEvent.click(screen.getByRole('button', { name: 'Track' }))
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/account?next=%2Fdocuments%2Fhs-transcript')
    expect(repo.loadDocuments).not.toHaveBeenCalled()
  })
})

describe('on the public Document Guide page', () => {
  async function renderPage(path: string) {
    vi.resetModules()
    const { DocumentPage } = await import('../../pages/DocumentPage')
    const router = createMemoryRouter([{ path: '/documents/:docId', element: <DocumentPage /> }], { initialEntries: [path] })
    render(<RouterProvider router={router} />)
    await screen.findByRole('heading', { level: 1 })
  }

  it('without Firebase settings (the live site) there is no Track button', async () => {
    stubSettings(false)
    await renderPage('/documents/hs-transcript')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('High-school transcript (No. 10)')
    expect(screen.queryByRole('button', { name: /^Track/ })).not.toBeInTheDocument()
  })

  it('with accounts, the page has a Track button by its title', async () => {
    stubSettings(true)
    await renderPage('/documents/hs-transcript')
    expect(await screen.findByRole('button', { name: 'Track' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('a document the guide doesn’t have still says so, with no Track button', async () => {
    stubSettings(true)
    await renderPage('/documents/not-a-document')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Document not found')
    expect(screen.queryByRole('button', { name: /^Track/ })).not.toBeInTheDocument()
  })
})

describe('what the Track button loads', () => {
  const sources = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'], { query: '?raw', import: 'default', eager: true })

  /** Static imports of a file (type-only imports are erased, dynamic import() is left out on purpose). */
  function staticImports(code: string): string[] {
    return [...code.matchAll(/^\s*(?:import|export)\s+(?!type\s)[^;]*?\sfrom\s+['"]([^'"]+)['"]/gm), ...code.matchAll(/^\s*import\s+['"]([^'"]+)['"]/gm)].map((m) => m[1])
  }

  function resolve(from: string, spec: string): string | null {
    if (!spec.startsWith('.')) return spec
    const base = new URL(spec, `https://x${from}`).pathname
    for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`]) if (candidate in sources) return candidate
    return null
  }

  it('reaches no Firebase code until the device is marked as signed in', () => {
    const seen = new Set<string>()
    const packages = new Set<string>()
    const queue = ['/src/workspace/track/TrackToggle.tsx']
    while (queue.length) {
      const file = queue.pop()!
      if (seen.has(file)) continue
      seen.add(file)
      for (const spec of staticImports(sources[file])) {
        const target = resolve(file, spec)
        if (target === null) continue
        if (target.startsWith('/')) queue.push(target)
        else packages.add(target)
      }
    }
    expect([...packages].filter((p) => p.includes('firebase'))).toEqual([])
    expect([...seen].filter((f) => f.startsWith('/src/workspace/') && !f.startsWith('/src/workspace/track/')).sort()).toEqual([
      '/src/workspace/nextPath.ts',
      '/src/workspace/signedInHint.ts',
    ])
    expect(seen).not.toContain('/src/workspace/track/SignedInTrack.tsx')
  })
})
