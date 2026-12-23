import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SIGNED_IN_HINT_KEY } from '../signedInHint'

// The account code is replaced by fakes: the session is started by hand and Firestore is the fake repository.
const actions = vi.hoisted(() => ({ startSession: vi.fn() }))
vi.mock('../auth/actions', () => actions)
const repo = vi.hoisted(() => ({ listSaved: vi.fn(), createSaved: vi.fn(), updateSavedChoices: vi.fn(), removeSaved: vi.fn() }))
vi.mock('../data/savedRepository', async () => {
  const actual = await vi.importActual<typeof import('../data/savedRepository')>('../data/savedRepository')
  return { ...actual, ...repo }
})
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))

const alice = { uid: 'alice', email: 'alice@example.com', emailVerified: true }
const UNI = { kind: 'university' as const, universityId: 'ajou', applicationYear: 2027 }
const DEPT = { kind: 'department' as const, departmentId: 'ajou-e1-3', universityId: 'ajou', applicationYear: 2027 }
const fbError = (code: string) => Object.assign(new Error(code), { name: 'FirebaseError', code })
const record = (id: string) => ({ schemaVersion: 1, universityId: id, applicationYear: 2027, status: 'interested', priority: null, privateNote: null, createdAt: null, updatedAt: null })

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

/** A fresh button (and session) on a University page address and a Departments page address. */
async function renderToggle(path: string, { hint = false } = {}) {
  vi.resetModules()
  if (hint) window.localStorage.setItem(SIGNED_IN_HINT_KEY, '1')
  const { SaveToggle } = await import('./SaveToggle')
  const { session } = await import('../auth/session')
  const { SAVED_MESSAGES } = await import('../data/savedStore')
  const routes: RouteObject[] = [
    { path: '/universities/:uniId', element: <SaveToggle target={UNI} /> },
    { path: '/departments', element: <SaveToggle target={DEPT} name="Mechanical Engineering" align="end" /> },
    { path: '/workspace/universities', element: <h1>My universities</h1> },
    { path: '/account', element: <h1>Account</h1> },
  ]
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  const ready = () =>
    act(() => {
      session.userChanged(alice)
      session.setupSucceeded(alice.uid)
    })
  return { session, ready, router, SAVED_MESSAGES }
}

/** The button once it has settled (not busy); the element changes while the account code loads. */
async function settled(name: string) {
  await waitFor(() => expect(screen.getByRole('button', { name })).not.toHaveAttribute('aria-busy'), { timeout: 5000 })
  return screen.getByRole('button', { name })
}

beforeEach(() => {
  vi.clearAllMocks()
  setOnline(true)
  repo.listSaved.mockResolvedValue({ universities: [], departments: [] })
  repo.createSaved.mockResolvedValue({ outcome: 'created' })
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('on a device where nobody is signed in', () => {
  it('explains that saving needs an account, with sign-in links that come back to this page', async () => {
    await renderToggle('/universities/ajou')
    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).not.toHaveAttribute('aria-pressed')
    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Save universities to your workspace')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/account?next=%2Funiversities%2Fajou')
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/account?mode=create&next=%2Funiversities%2Fajou')
    // Nothing of the account code ran.
    expect(actions.startSession).not.toHaveBeenCalled()
    expect(repo.listSaved).not.toHaveBeenCalled()
  })

  it('names the department for screen readers and keeps the search in the address to come back to', async () => {
    await renderToggle('/departments?uni=ajou&q=mech')
    fireEvent.click(screen.getByRole('button', { name: 'Save: Mechanical Engineering, Ajou University' }))
    expect(screen.getByText('Save departments to your workspace')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', `/account?next=${encodeURIComponent('/departments?uni=ajou&q=mech')}`)
  })
})

describe('on a device marked as signed in', () => {
  it('starts the session, then saves with one tap and says where to find it', async () => {
    const { ready } = await renderToggle('/universities/ajou', { hint: true })
    await waitFor(() => expect(actions.startSession).toHaveBeenCalled())
    ready()
    const button = await settled('Save')
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(repo.listSaved).toHaveBeenCalledWith('alice')
    fireEvent.click(button)
    const saved = await screen.findByRole('button', { name: 'Saved' })
    expect(saved).toHaveAttribute('aria-pressed', 'true')
    expect(repo.createSaved).toHaveBeenCalledWith('alice', UNI)
    expect(screen.getByRole('status')).toHaveTextContent('Saved to My universities.')
    expect(screen.getByRole('link', { name: 'Open My universities' })).toHaveAttribute('href', '/workspace/universities')
  })

  it('shows an entry already saved as Saved; a tap never removes it but points to My universities', async () => {
    repo.listSaved.mockResolvedValue({ universities: [record('ajou')], departments: [] })
    const { ready } = await renderToggle('/universities/ajou', { hint: true })
    ready()
    const button = await settled('Saved')
    expect(button).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(button)
    const link = await screen.findByRole('link', { name: 'Open My universities' })
    await waitFor(() => expect(link).toHaveFocus())
    expect(repo.createSaved).not.toHaveBeenCalled()
    expect(repo.removeSaved).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Saved' })).toBeInTheDocument()
  })

  it('says what to do when saving is refused or the device is offline, and stays unsaved', async () => {
    const { ready, SAVED_MESSAGES } = await renderToggle('/universities/ajou', { hint: true })
    ready()
    const button = await settled('Save')
    repo.createSaved.mockRejectedValueOnce(fbError('permission-denied'))
    fireEvent.click(button)
    expect(await screen.findByRole('alert')).toHaveTextContent(SAVED_MESSAGES.saveNoAccess)
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-pressed', 'false')
    setOnline(false)
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(SAVED_MESSAGES.offline))
    expect(repo.createSaved).toHaveBeenCalledTimes(1)
  })

  it('shows the sign-in panel when the session turns out to be signed out', async () => {
    const { session } = await renderToggle('/departments', { hint: true })
    act(() => session.userChanged(null))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save: Mechanical Engineering, Ajou University' })).toHaveAttribute('aria-expanded', 'false'))
    fireEvent.click(screen.getByRole('button', { name: 'Save: Mechanical Engineering, Ajou University' }))
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/account?next=%2Fdepartments')
    expect(repo.listSaved).not.toHaveBeenCalled()
  })

  it('saves a department with its university and the department file’s year', async () => {
    const { ready } = await renderToggle('/departments', { hint: true })
    ready()
    fireEvent.click(await settled('Save: Mechanical Engineering, Ajou University'))
    expect(await screen.findByRole('button', { name: 'Saved: Mechanical Engineering, Ajou University' })).toHaveAttribute('aria-pressed', 'true')
    expect(repo.createSaved).toHaveBeenCalledWith('alice', DEPT)
  })
})

describe('on the public pages', () => {
  async function renderPage(path: string) {
    vi.resetModules()
    const { UniversityPage } = await import('../../pages/UniversityPage')
    const { DepartmentsPage } = await import('../../pages/DepartmentsPage')
    const router = createMemoryRouter(
      [
        { path: '/universities/:uniId', element: <UniversityPage /> },
        { path: '/departments', element: <DepartmentsPage /> },
      ],
      { initialEntries: [path] },
    )
    render(<RouterProvider router={router} />)
    await screen.findByRole('heading', { level: 1 })
  }

  it('without Firebase settings (the live site) there is no Save button', async () => {
    stubSettings(false)
    await renderPage('/universities/ajou')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ajou University')
    expect(screen.queryByRole('button', { name: /^Save/ })).not.toBeInTheDocument()
  })

  it('without Firebase settings the department cards have no Save button', async () => {
    stubSettings(false)
    await renderPage('/departments?uni=ajou')
    await screen.findByText(/of 3,089 departments/, undefined, { timeout: 15_000 })
    expect(screen.queryByRole('button', { name: /^Save/ })).not.toBeInTheDocument()
  })

  it('with accounts, a University page has a Save button by its title', async () => {
    stubSettings(true)
    await renderPage('/universities/ajou')
    expect(await screen.findByRole('button', { name: 'Save' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('with accounts, each department card has its own Save button', async () => {
    stubSettings(true)
    await renderPage('/departments?uni=ajou')
    await screen.findByText(/of 3,089 departments/, undefined, { timeout: 15_000 })
    const cards = document.querySelectorAll('li details').length
    expect(cards).toBeGreaterThan(1)
    await waitFor(() => expect(screen.getAllByRole('button', { name: /^Save: .+, Ajou University$/ })).toHaveLength(cards))
    expect(screen.getByRole('button', { name: 'Save: Mechanical Engineering, Ajou University' })).toBeInTheDocument()
  })
})

describe('what the Save button loads', () => {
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
    const queue = ['/src/workspace/save/SaveToggle.tsx']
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
    expect([...seen].filter((f) => f.startsWith('/src/workspace/') && !f.startsWith('/src/workspace/save/')).sort()).toEqual([
      '/src/workspace/nextPath.ts',
      '/src/workspace/signedInHint.ts',
    ])
    expect(seen).not.toContain('/src/workspace/save/SignedInSave.tsx')
  })
})
