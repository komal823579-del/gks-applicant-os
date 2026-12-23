import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CONTACT_EMAIL } from '../domain/account'
import { MESSAGES } from '../auth/messages'

// The page talks to Firebase only through ../auth/actions, replaced here: no Firebase in unit tests.
const actions = vi.hoisted(() => ({
  startSession: vi.fn(),
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  sendReset: vi.fn(),
  resendVerification: vi.fn(),
  refreshVerification: vi.fn(),
  retrySetup: vi.fn(),
}))
vi.mock('../auth/actions', () => actions)

const fbError = (code: string) => Object.assign(new Error(code), { name: 'FirebaseError', code })
const alice = { uid: 'alice', email: 'alice@example.com', emailVerified: false }

/** A fresh page module for each test (it keeps the typed email in memory between visits) and its session. */
async function renderPage(initialEntry = '/account') {
  vi.resetModules()
  const { AccountPage } = await import('./AccountPage')
  const { session } = await import('../auth/session')
  const router = createMemoryRouter(
    [
      { path: '/account', element: <AccountPage /> },
      { path: '/privacy', element: <h1>Privacy notice</h1> },
      { path: '/workspace', element: <h1>My workspace</h1> },
      { path: '/universities/:uniId', element: <h1>A university</h1> },
    ],
    { initialEntries: [initialEntry] },
  )
  render(<RouterProvider router={router} />)
  return { session, router }
}

const emailField = () => screen.getByLabelText('Email address')
const passwordField = () => screen.getByLabelText('Password')
const alert = () => screen.getByRole('alert')

beforeEach(() => {
  vi.clearAllMocks()
  for (const fn of Object.values(actions)) fn.mockResolvedValue(undefined)
  actions.startSession.mockReturnValue(undefined)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Account page', () => {
  it('starts the session, says it is a preview, and waits for Firebase', async () => {
    await renderPage()
    expect(actions.startSession).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('heading', { level: 1, name: 'Account' })).toBeInTheDocument()
    expect(screen.getByText('Preview: accounts are for testing; your data may be deleted.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Checking your account' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Privacy notice' })).toHaveAttribute('href', '/privacy')
  })

  it('opens the create-account form when a link asks for it (?mode=create)', async () => {
    const { session } = await renderPage('/account?mode=create')
    act(() => session.userChanged(null))
    expect(screen.getByRole('heading', { name: 'Create an account' })).toBeInTheDocument()
    expect(passwordField()).toHaveAttribute('autocomplete', 'new-password')
  })

  it('signs in, and shows one message for a wrong email or password, keeping what was typed', async () => {
    const user = userEvent.setup()
    const { session } = await renderPage()
    act(() => session.userChanged(null))
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(emailField()).toHaveAttribute('autocomplete', 'email')
    expect(passwordField()).toHaveAttribute('autocomplete', 'current-password')

    actions.signIn.mockRejectedValueOnce(fbError('auth/invalid-credential'))
    await user.type(emailField(), 'alice@example.com')
    await user.type(passwordField(), 'wrong password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(actions.signIn).toHaveBeenCalledWith('alice@example.com', 'wrong password')
    expect(await screen.findByRole('alert')).toHaveTextContent('The email or password is incorrect.')
    expect(emailField()).toHaveValue('alice@example.com')
    expect(passwordField()).toHaveValue('wrong password')
  })

  it('shows the disabled-account message with the contact address', async () => {
    const user = userEvent.setup()
    const { session } = await renderPage()
    act(() => session.userChanged(null))
    actions.signIn.mockRejectedValueOnce(fbError('auth/user-disabled'))
    await user.type(emailField(), 'alice@example.com')
    await user.type(passwordField(), 'some password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES.disabled)
    expect(within(alert()).getByRole('link', { name: CONTACT_EMAIL })).toHaveAttribute('href', `mailto:${CONTACT_EMAIL}`)
  })

  it('sends nothing twice while a request runs', async () => {
    const user = userEvent.setup()
    const { session } = await renderPage()
    act(() => session.userChanged(null))
    actions.signIn.mockReturnValue(new Promise(() => {}))
    await user.type(emailField(), 'alice@example.com')
    await user.type(passwordField(), 'a password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    const busy = screen.getByRole('button', { name: 'Signing in…' })
    expect(busy).toBeDisabled()
    // The other forms can't be opened halfway through either.
    expect(screen.getByRole('button', { name: 'Forgot your password?' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Create an account' })).toBeDisabled()
    fireEvent.submit(busy.closest('form')!)
    expect(actions.signIn).toHaveBeenCalledTimes(1)
  })

  it('checks the email, the password rule and the privacy notice box before creating an account', async () => {
    const user = userEvent.setup()
    const { session } = await renderPage()
    act(() => session.userChanged(null))
    await user.click(screen.getByRole('button', { name: 'Create an account' }))
    expect(screen.getByRole('heading', { name: 'Create an account' })).toHaveFocus()
    expect(passwordField()).toHaveAttribute('autocomplete', 'new-password')
    expect(screen.getByText('At least 10 characters')).toBeInTheDocument()
    expect(passwordField()).toHaveAccessibleDescription('At least 10 characters Create a new password for this app. Don’t use your email password.')
    const create = () => screen.getByRole('button', { name: 'Create account' })

    await user.type(emailField(), 'not-an-email')
    await user.click(create())
    expect(alert()).toHaveTextContent(MESSAGES.invalidEmail)
    expect(emailField()).toHaveAttribute('aria-invalid', 'true')
    expect(emailField()).toHaveFocus()

    await user.clear(emailField())
    await user.type(emailField(), 'alice@example.com')
    await user.type(passwordField(), '123456789')
    await user.click(create())
    expect(alert()).toHaveTextContent('Use at least 10 characters.')
    expect(passwordField()).toHaveFocus()

    await user.type(passwordField(), '0')
    await user.click(create())
    expect(alert()).toHaveTextContent(MESSAGES.noticeNotConfirmed)
    const box = screen.getByRole('checkbox', { name: 'I have read the privacy notice' })
    expect(box).toHaveFocus()
    expect(within(box.parentElement!).getByRole('link', { name: 'privacy notice' })).toHaveAttribute('href', '/privacy')
    expect(actions.signUp).not.toHaveBeenCalled()

    await user.click(box)
    actions.signUp.mockResolvedValueOnce({ uid: 'alice', emailSent: true })
    await user.click(create())
    expect(actions.signUp).toHaveBeenCalledWith('alice@example.com', '1234567890')
  })

  it('shows and hides the password with a toggle button', async () => {
    const user = userEvent.setup()
    const { session } = await renderPage()
    act(() => session.userChanged(null))
    const toggle = screen.getByRole('button', { name: 'Show password' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(passwordField()).toHaveAttribute('type', 'password')
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(passwordField()).toHaveAttribute('type', 'text')
  })

  it('says “email in use” without hiding the way to sign in', async () => {
    const user = userEvent.setup()
    const { session } = await renderPage()
    act(() => session.userChanged(null))
    await user.click(screen.getByRole('button', { name: 'Create an account' }))
    actions.signUp.mockRejectedValueOnce(fbError('auth/email-already-in-use'))
    await user.type(emailField(), 'alice@example.com')
    await user.type(passwordField(), '1234567890')
    await user.click(screen.getByRole('checkbox', { name: 'I have read the privacy notice' }))
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES.emailInUse)
    expect(screen.getByRole('button', { name: 'Sign in instead' })).toBeInTheDocument()
  })

  it('answers a reset request with the neutral message, and keeps the typed email between forms', async () => {
    const user = userEvent.setup()
    const { session } = await renderPage()
    act(() => session.userChanged(null))
    await user.type(emailField(), 'someone@example.com')
    await user.click(screen.getByRole('button', { name: 'Forgot your password?' }))
    expect(screen.getByRole('heading', { name: 'Reset your password' })).toHaveFocus()
    expect(emailField()).toHaveValue('someone@example.com')
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(actions.sendReset).toHaveBeenCalledWith('someone@example.com')
    expect(await screen.findByText('If an account exists for this address, we’ve sent a reset link. No account yet? Create one first.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    // Plan §6: after a link (for example one that expired), the app offers a new one.
    actions.sendReset.mockRejectedValueOnce(fbError('auth/too-many-requests'))
    await user.click(screen.getByRole('button', { name: 'Send a new link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES.tooManyAttempts)

    await user.click(screen.getByRole('button', { name: 'Back to sign in' }))
    expect(screen.getByRole('heading', { name: 'Sign in' })).toHaveFocus()
  })

  it('checks the email format before sending a reset link', async () => {
    const user = userEvent.setup()
    const { session } = await renderPage()
    act(() => session.userChanged(null))
    await user.click(screen.getByRole('button', { name: 'Forgot your password?' }))
    await user.type(emailField(), 'someone')
    await user.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(alert()).toHaveTextContent(MESSAGES.invalidEmail)
    expect(actions.sendReset).not.toHaveBeenCalled()
  })

  it('sends nothing while offline, and keeps what was typed', async () => {
    const user = userEvent.setup()
    const { session } = await renderPage()
    act(() => session.userChanged(null))
    await user.type(emailField(), 'alice@example.com')
    await user.type(passwordField(), 'a password')
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(alert()).toHaveTextContent('You’re offline. Check your connection and try again.')
    expect(actions.signIn).not.toHaveBeenCalled()
    expect(emailField()).toHaveValue('alice@example.com')
    expect(passwordField()).toHaveValue('a password')
  })

  it('shows the offline message for a network failure', async () => {
    const user = userEvent.setup()
    const { session } = await renderPage()
    act(() => session.userChanged(null))
    actions.signIn.mockRejectedValueOnce(fbError('auth/network-request-failed'))
    await user.type(emailField(), 'alice@example.com')
    await user.type(passwordField(), 'a password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES.offline)
  })
})

describe('Verify step', () => {
  it('moves from sign-up to the verify step and says when the email could not be sent', async () => {
    const user = userEvent.setup()
    const { session } = await renderPage()
    act(() => session.userChanged(null))
    await user.click(screen.getByRole('button', { name: 'Create an account' }))
    actions.signUp.mockImplementationOnce(async () => {
      session.userChanged(alice)
      session.verificationFailed('alice', MESSAGES.emailLimit)
      return { uid: 'alice', emailSent: false, error: fbError('auth/quota-exceeded') }
    })
    await user.type(emailField(), 'alice@example.com')
    await user.type(passwordField(), '1234567890')
    await user.click(screen.getByRole('checkbox', { name: 'I have read the privacy notice' }))
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('heading', { name: 'Verify your email' })).toHaveFocus()
    expect(screen.getByText(/Check your inbox at/)).toHaveTextContent('Check your inbox at alice@example.com.')
    expect(await screen.findByRole('alert')).toHaveTextContent('We can’t send more emails today. Please try again tomorrow.')
  })

  it('counts down before “Resend email” works again', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-21T10:00:00Z'))
    const { session } = await renderPage()
    act(() => {
      session.userChanged(alice)
      session.verificationSent('alice', Date.now())
    })
    const resend = () => screen.getByRole('button', { name: /^Resend email/ })
    expect(resend()).toHaveTextContent('Resend email in 60 s')
    expect(resend()).toBeDisabled()
    act(() => vi.advanceTimersByTime(15_000))
    expect(resend()).toHaveTextContent('Resend email in 45 s')
    act(() => vi.advanceTimersByTime(45_000))
    expect(resend()).toHaveTextContent(/^Resend email$/)
    expect(resend()).toBeEnabled()

    actions.resendVerification.mockImplementationOnce(async () => {
      session.verificationSent('alice', Date.now())
      return true
    })
    await act(async () => {
      fireEvent.click(resend())
    })
    expect(actions.resendVerification).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Email sent. It can take a few minutes to arrive.')).toBeInTheDocument()
    expect(resend()).toHaveTextContent('Resend email in 60 s')
  })

  it('goes from “I’ve verified” to setting up to ready, never claiming success early', async () => {
    const user = userEvent.setup()
    const { session, router } = await renderPage()
    act(() => session.userChanged(alice))
    let finishSetup = () => {}
    actions.refreshVerification.mockImplementationOnce(async () => {
      session.userChanged({ ...alice, emailVerified: true })
      await new Promise<void>((resolve) => (finishSetup = resolve))
      session.setupSucceeded('alice')
      return true
    })
    await user.click(screen.getByRole('button', { name: 'I’ve verified' }))
    expect(await screen.findByRole('heading', { name: 'Setting up your account' })).toBeInTheDocument()
    expect(screen.queryByText('Your account is ready')).not.toBeInTheDocument()

    await act(async () => finishSetup())
    // Ready because of something done on this page: on to the dashboard (PRD §5.3 step 10).
    expect(await screen.findByRole('heading', { name: 'My workspace' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/workspace')
  })

  it('stays on the page for an account that was already ready, with a link to the workspace', async () => {
    const user = userEvent.setup()
    const { session, router } = await renderPage()
    act(() => session.userChanged({ ...alice, emailVerified: true }))
    act(() => session.setupSucceeded('alice'))
    expect(await screen.findByRole('heading', { name: 'Your account is ready' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/account')
    expect(screen.getByText('alice@example.com')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open my workspace' })).toHaveAttribute('href', '/workspace')

    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(actions.signOut).toHaveBeenCalledTimes(1)
  })

  it('says so when the address is not verified yet', async () => {
    const user = userEvent.setup()
    const { session } = await renderPage()
    act(() => session.userChanged(alice))
    actions.refreshVerification.mockResolvedValueOnce(false)
    await user.click(screen.getByRole('button', { name: 'I’ve verified' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES.notVerifiedYet)
    expect(screen.getByRole('heading', { name: 'Verify your email' })).toBeInTheDocument()
  })

  it('“Use a different email” signs out and opens an empty sign-up form', async () => {
    const user = userEvent.setup()
    const { session } = await renderPage()
    act(() => session.userChanged(alice))
    actions.signOut.mockImplementationOnce(async () => session.userChanged(null))
    await user.click(screen.getByRole('button', { name: 'Use a different email' }))
    expect(actions.signOut).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('heading', { name: 'Create an account' })).toHaveFocus()
    expect(emailField()).toHaveValue('')
  })
})

describe('Setting up and switching accounts', () => {
  it('offers “Try again” when setting up failed', async () => {
    const user = userEvent.setup()
    const { session } = await renderPage()
    act(() => {
      session.userChanged({ ...alice, emailVerified: true })
      session.setupFailed('alice', MESSAGES.setupFailed)
    })
    expect(alert()).toHaveTextContent('We couldn’t finish setting up your account. Try again.')
    expect(screen.queryByText('Your account is ready')).not.toBeInTheDocument()
    actions.retrySetup.mockImplementationOnce(async () => session.setupSucceeded('alice'))
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(actions.retrySetup).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('heading', { name: 'My workspace' })).toBeInTheDocument()
  })

  it('after signing in, goes back to the page in ?next= (PRD §19.2), and ignores one outside the app', async () => {
    const first = await renderPage('/account?next=%2Funiversities%2Fajou')
    act(() => first.session.userChanged(null))
    act(() => {
      first.session.userChanged({ ...alice, emailVerified: true })
      first.session.setupSucceeded('alice')
    })
    expect(await screen.findByRole('heading', { name: 'A university' })).toBeInTheDocument()
    expect(first.router.state.location.pathname).toBe('/universities/ajou')
    cleanup()

    const second = await renderPage('/account?next=%2F%2Fevil.example')
    act(() => second.session.userChanged(null))
    act(() => {
      second.session.userChanged({ ...alice, emailVerified: true })
      second.session.setupSucceeded('alice')
    })
    expect(await screen.findByRole('heading', { name: 'My workspace' })).toBeInTheDocument()
  })

  it('shows nothing of the first account once another one is signed in', async () => {
    const { session } = await renderPage()
    act(() => {
      session.userChanged({ ...alice, emailVerified: true })
      session.setupSucceeded('alice')
    })
    expect(screen.getByText('alice@example.com')).toBeInTheDocument()
    act(() => session.userChanged({ uid: 'bob', email: 'bob@example.com', emailVerified: false }))
    expect(screen.getByRole('heading', { name: 'Verify your email' })).toBeInTheDocument()
    expect(screen.getByText('bob@example.com')).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent('alice@example.com')
  })

  it('forgets the email typed to sign in once someone is signed in', async () => {
    const user = userEvent.setup()
    const { session, router } = await renderPage()
    act(() => session.userChanged(null))
    await user.type(emailField(), 'alice@example.com')
    act(() => {
      session.userChanged({ ...alice, emailVerified: true })
      session.setupSucceeded('alice')
    })
    expect(await screen.findByRole('heading', { name: 'My workspace' })).toBeInTheDocument()
    act(() => session.userChanged(null))
    await act(() => router.navigate('/account'))
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(emailField()).toHaveValue('')
  })

  it('returns to the sign-in form when the session ends', async () => {
    const { session } = await renderPage()
    act(() => {
      session.userChanged({ ...alice, emailVerified: true })
      session.setupSucceeded('alice')
    })
    act(() => session.userChanged(null))
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent('alice@example.com')
  })
})
