import { act, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MESSAGES } from '../auth/messages'

vi.mock('../auth/actions', () => ({ startSession: vi.fn() }))

const alice = { uid: 'alice', email: 'alice@example.com', emailVerified: true }

async function renderGate(path = '/workspace') {
  vi.resetModules()
  const { WorkspaceGate } = await import('./WorkspaceGate')
  const { session } = await import('../auth/session')
  const actions = await import('../auth/actions')
  const router = createMemoryRouter([{ path: '*', element: <WorkspaceGate>{(user) => <p>Workspace of {user.uid}</p>}</WorkspaceGate> }], {
    initialEntries: [path],
  })
  render(<RouterProvider router={router} />)
  return { session, actions }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('WorkspaceGate', () => {
  it('starts the session and waits for Firebase', async () => {
    const { actions } = await renderGate()
    expect(actions.startSession).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('heading', { name: 'Opening your workspace' })).toBeInTheDocument()
    expect(screen.queryByText(/Workspace of/)).not.toBeInTheDocument()
  })

  it('explains why an account is needed, with ways to sign in or create one', async () => {
    const { session } = await renderGate()
    act(() => session.userChanged(null))
    expect(screen.getByRole('heading', { name: 'Sign in to open your workspace' })).toBeInTheDocument()
    expect(screen.getByText(/The guides stay open to everyone, without an account/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/account')
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/account?mode=create')
  })

  it('on another workspace page, the sign-in links come back to it', async () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'demo-key')
    vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', 'demo-gks-applicant-os.firebaseapp.com')
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'demo-gks-applicant-os')
    vi.stubEnv('VITE_FIREBASE_APP_ID', '1:1:web:1')
    try {
      const { session } = await renderGate('/workspace/roadmap')
      act(() => session.userChanged(null))
      expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/account?next=%2Fworkspace%2Froadmap')
      expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/account?mode=create&next=%2Fworkspace%2Froadmap')
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('sends an unverified account to the account page, showing nothing of the workspace', async () => {
    const { session } = await renderGate()
    act(() => session.userChanged({ ...alice, emailVerified: false }))
    expect(screen.getByRole('heading', { name: 'Verify your email first' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the account page' })).toHaveAttribute('href', '/account')
    expect(screen.queryByText(/Workspace of/)).not.toBeInTheDocument()
  })

  it('waits while the account is set up, and explains a failed setup', async () => {
    const { session } = await renderGate()
    act(() => session.userChanged(alice))
    expect(screen.getByRole('heading', { name: 'Setting up your account' })).toBeInTheDocument()
    act(() => session.setupFailed('alice', MESSAGES.setupFailed))
    expect(screen.getByRole('heading', { name: 'Your account isn’t ready yet' })).toBeInTheDocument()
    expect(screen.getByText(MESSAGES.setupFailed)).toBeInTheDocument()
    expect(screen.queryByText(/Workspace of/)).not.toBeInTheDocument()
  })

  it('says so when accounts can’t be used in this browser', async () => {
    const { session } = await renderGate()
    act(() => session.unavailable())
    expect(screen.getByRole('heading', { name: 'Accounts unavailable' })).toBeInTheDocument()
  })

  it('shows the page for a ready account, and only for the account signed in now', async () => {
    const { session } = await renderGate()
    act(() => {
      session.userChanged(alice)
      session.setupSucceeded('alice')
    })
    expect(screen.getByText('Workspace of alice')).toBeInTheDocument()
    act(() => session.userChanged({ uid: 'bob', email: 'bob@example.com', emailVerified: true }))
    expect(screen.queryByText('Workspace of alice')).not.toBeInTheDocument()
    act(() => session.setupSucceeded('bob'))
    expect(screen.getByText('Workspace of bob')).toBeInTheDocument()
    act(() => session.userChanged(null))
    expect(screen.queryByText(/Workspace of/)).not.toBeInTheDocument()
  })
})
