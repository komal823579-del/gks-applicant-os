import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryStore } from '../../storage/kv'
import type { Profile as DeviceProfile } from '../../storage/schema'
import { AppStore, getStore, setStore } from '../../storage/store'
import { session } from '../auth/session'
import { PROFILE_MESSAGES } from '../data/useProfileRecord'
import { PREVIEW_NOTICE } from '../domain/account'
import { emptyProfileFields, type ProfileFields } from '../domain/profile'

const repo = vi.hoisted(() => ({ getProfile: vi.fn(), updateProfile: vi.fn() }))
vi.mock('../data/profileRepository', async () => {
  const { ProfileValidationError } = await vi.importActual<typeof import('../data/profileRepository')>('../data/profileRepository')
  return { getProfile: repo.getProfile, updateProfile: repo.updateProfile, ProfileValidationError }
})
// The real repository module imports Firebase; the actual import above only needs its error class.
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))
vi.mock('../auth/actions', () => ({ startSession: vi.fn() }))

import { DashboardPage } from './DashboardPage'

const fbError = (code: string) => Object.assign(new Error(code), { name: 'FirebaseError', code })
const stored = (p: Partial<ProfileFields> = {}) => ({ ...emptyProfileFields(), schemaVersion: 1, noticeVersion: '2026-12-21', createdAt: 't0', updatedAt: 't0', ...p })
const fields = (p: Partial<ProfileFields> = {}): ProfileFields => ({ ...emptyProfileFields(), ...p })
const FULL: ProfileFields = {
  displayName: 'Alice',
  citizenshipCountry: 'IN',
  residenceCountry: 'IN',
  preferredLanguage: null,
  timezone: 'Asia/Kolkata',
  programme: 'gks-u',
  intendedYear: 2027,
  intendedLevel: 'bachelor',
  currentEducation: 'secondary',
  graduationStatus: 'graduated',
  intendedMajor: 'Physics',
  preferredStudyLanguage: 'english',
  stage: 'waiting',
  track: 'embassy',
  preparationStartDate: '2026-06-01',
}

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

function setDevice(p: Partial<DeviceProfile>) {
  getStore().update((d) => ({ ...d, profile: { ...d.profile, ...p } }))
}

function ready(uid: string) {
  act(() => {
    session.userChanged({ uid, email: `${uid}@example.com`, emailVerified: true })
    session.setupSucceeded(uid)
  })
}

function renderPage() {
  const router = createMemoryRouter([{ path: '*', element: <DashboardPage /> }], { initialEntries: ['/workspace'] })
  return render(<RouterProvider router={router} />)
}

/** Renders the dashboard for a ready account whose record is `profile`, and waits for it. */
async function openDashboard(profile: Partial<ProfileFields> = {}, uid = 'alice') {
  repo.getProfile.mockResolvedValue(stored(profile))
  renderPage()
  ready(uid)
  await screen.findByRole('heading', { level: 2, name: 'What to do next' })
}

const section = (name: string | RegExp) => screen.getByRole('heading', { level: 2, name }).closest('section')!
const item = (name: string | RegExp) => screen.getByRole('heading', { level: 3, name }).closest('li')!

beforeEach(() => {
  vi.clearAllMocks()
  repo.getProfile.mockReset()
  repo.updateProfile.mockReset()
  session.reset()
  setStore(new AppStore({ ...createMemoryStore(), persistent: true }))
  setOnline(true)
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-22T12:00:00+09:00'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('DashboardPage: the gate and loading', () => {
  it('shows the preview notice, and nothing of the workspace until an account is ready', async () => {
    renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'My workspace' })).toBeInTheDocument()
    expect(screen.getByText(PREVIEW_NOTICE)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Opening your workspace' })).toBeInTheDocument()
    act(() => session.userChanged(null))
    expect(screen.getByRole('heading', { name: 'Sign in to open your workspace' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'What to do next' })).not.toBeInTheDocument()
    expect(repo.getProfile).not.toHaveBeenCalled()
  })

  it('says it is opening while the profile is read', async () => {
    repo.getProfile.mockReturnValue(new Promise(() => {}))
    renderPage()
    ready('alice')
    expect(await screen.findByText('Opening your workspace…')).toHaveAttribute('role', 'status')
    expect(repo.getProfile).toHaveBeenCalledWith('alice')
  })

  it('explains a failed read and reads again on “Try again”, then moves focus to the dashboard', async () => {
    repo.getProfile.mockRejectedValueOnce(fbError('unavailable'))
    renderPage()
    ready('alice')
    expect(await screen.findByRole('alert')).toHaveTextContent(PROFILE_MESSAGES.loadFailed)
    repo.getProfile.mockResolvedValueOnce(stored())
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    const heading = await screen.findByRole('heading', { level: 2, name: 'Your GKS plan' })
    expect(repo.getProfile).toHaveBeenCalledTimes(2)
    await waitFor(() => expect(heading).toHaveFocus())
  })

  it('keeps focus on the message when trying again fails again', async () => {
    repo.getProfile.mockRejectedValue(fbError('permission-denied'))
    renderPage()
    ready('alice')
    await screen.findByRole('alert')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(repo.getProfile).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveFocus())
    expect(screen.getByRole('alert')).toHaveTextContent(PROFILE_MESSAGES.noAccess)
  })

  it('sends an account without a record to the account page', async () => {
    repo.getProfile.mockResolvedValue(null)
    renderPage()
    ready('alice')
    expect(await screen.findByText('Your account isn’t fully set up yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the account page' })).toHaveAttribute('href', '/account')
    expect(screen.queryByRole('heading', { name: 'What to do next' })).not.toBeInTheDocument()
  })
})

describe('DashboardPage: a new, empty profile', () => {
  it('shows the five sections in order, each with a useful empty state', async () => {
    await openDashboard()
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Your GKS plan',
      'What to do next',
      'Upcoming official dates',
      'Your details',
      'Continue in the guides',
    ])

    const welcome = section('Your GKS plan')
    expect(within(welcome).getByText('Add your programme, GKS year and stage to see dates and guides for you.')).toBeInTheDocument()
    expect(within(welcome).getByRole('link', { name: 'Edit profile' })).toHaveAttribute('href', '/workspace/profile')

    const next = section('What to do next')
    expect(within(next).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Add your GKS plan details', 'Compare the two tracks'])
    expect(within(item('Add your GKS plan details')).getByText('Your dashboard uses your programme, GKS year and stage to pick dates and guides.')).toBeInTheDocument()
    expect(within(item('Add your GKS plan details')).getByRole('link', { name: 'Open my profile' })).toHaveAttribute('href', '/workspace/profile')
    expect(within(item('Compare the two tracks')).getByText('You haven’t chosen a track yet.')).toBeInTheDocument()
    expect(within(item('Compare the two tracks')).getByRole('link', { name: 'Embassy vs University Track' })).toHaveAttribute('href', '/tracks')

    const dates = section('Upcoming official dates')
    expect(within(dates).getByText('Choose your programme and GKS year in your profile to see official dates.')).toBeInTheDocument()
    expect(within(dates).getByRole('link', { name: 'Open my profile' })).toHaveAttribute('href', '/workspace/profile')
    expect(within(dates).queryByText('Official')).not.toBeInTheDocument()

    const details = section('Your details')
    expect(within(details).getByText('0 of 14 details filled in')).toBeInTheDocument()
    expect(within(details).getByRole('link', { name: 'Fill in more' })).toHaveAttribute('href', '/workspace/profile')

    const guides = section('Continue in the guides')
    expect(within(guides).getAllByRole('link').map((l) => [l.getAttribute('href'), within(l).getAllByText(/./)[0].textContent])).toEqual([
      ['/timeline', 'Timeline'],
      ['/checklist', 'Master Checklist'],
      ['/documents', 'Document Guide'],
      ['/universities', 'University Explorer'],
      ['/eligibility', 'Eligibility Guide'],
    ])
    expect(within(guides).getByText('Your checklist and document marks are still saved only on this device.')).toBeInTheDocument()
  })

  it('shows no score or percentage anywhere', async () => {
    await openDashboard()
    expect(document.body.textContent).not.toMatch(/%|score|readiness/i)
  })
})

describe('DashboardPage: a filled-in profile', () => {
  it('greets by name and shows the plan details filled in', async () => {
    await openDashboard(FULL)
    const welcome = section('Hello, Alice')
    expect(within(welcome).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'GKS year: 2027 GKS',
      'Programme: Undergraduate (GKS-U)',
      'Degree level: Bachelor’s degree',
      'Track: Embassy Track',
      'Your stage: Waiting for results',
    ])
    expect(within(welcome).queryByText(/Add your programme/)).not.toBeInTheDocument()
  })

  it('shows only the plan details that are filled in, without a name', async () => {
    await openDashboard({ intendedYear: 2028, track: 'university' })
    const welcome = section('Your GKS plan')
    expect(within(welcome).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['GKS year: 2028 GKS', 'Track: University Track'])
  })

  it('suggests the stage’s next steps from Start Here, marked as our guidance', async () => {
    await openDashboard(FULL)
    const next = section('What to do next')
    expect(within(next).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Next for “Waiting for results”'])
    const stage = item('Next for “Waiting for results”')
    expect(within(stage).getByText('Platform guidance')).toBeInTheDocument()
    expect(within(stage).getByText('Suggested because your stage is “Waiting for results”.')).toBeInTheDocument()
    expect(within(stage).getByText('Keep your e-mail and phone reachable.')).toBeInTheDocument()
    expect(within(stage).getByRole('link', { name: 'See Start here' })).toHaveAttribute('href', '/start')
    expect(within(stage).getByRole('link', { name: 'Official updates' })).toHaveAttribute('href', '/updates')
  })

  it('counts the details filled in, and offers to edit when all are', async () => {
    await openDashboard(FULL)
    const details = section('Your details')
    expect(within(details).getByText('14 of 14 details filled in')).toBeInTheDocument()
    expect(within(details).getByRole('link', { name: 'Edit profile' })).toHaveAttribute('href', '/workspace/profile')
    expect(within(details).queryByRole('link', { name: 'Fill in more' })).not.toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/%|score|readiness/i)
  })
})

describe('DashboardPage: official dates', () => {
  it('lists the next verified dates for the profile’s programme, year and track, labelled and sourced', async () => {
    await openDashboard(FULL)
    const dates = section('Upcoming official dates')
    expect(within(dates).getByText('For 2027 GKS-U, Embassy Track.')).toBeInTheDocument()
    expect(within(dates).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      '3rd round: universities evaluate Embassy Track candidates',
      'Send a new TOPIK 5 or 6 certificate',
      '3rd-round results (universities)',
    ])
    for (const h of within(dates).getAllByRole('heading', { level: 3 })) {
      const li = h.closest('li')!
      expect(within(li).getByText('Official')).toBeInTheDocument()
      expect(within(li).getByRole('link', { name: 'Timeline' })).toHaveAttribute('href', '/timeline')
    }
    const results = item('3rd-round results (universities)')
    expect(within(results).getByText('Tentative')).toBeInTheDocument()
    expect(within(results).getByText('Embassy Track')).toBeInTheDocument()
    expect(within(results).getByText('Date changed:')).toBeInTheDocument()
    expect(within(results).getByText('24 December 2026, 10:00 (tentative)')).toBeInTheDocument()
    // The profile's time zone gives the person's own time next to Korea time.
    expect(within(results).getByText(/^Your time:/)).toBeInTheDocument()
    expect(within(item('Send a new TOPIK 5 or 6 certificate')).queryByText('Embassy Track')).not.toBeInTheDocument()
    expect(within(dates).getByText('Dates are in Korea time (KST), as NIIED gives them.')).toBeInTheDocument()
  })

  it('uses the device’s time zone when the profile’s is one this browser doesn’t know', async () => {
    await openDashboard({ ...FULL, timezone: 'Mars/Olympus_Mons' })
    expect(within(item('3rd-round results (universities)')).getByText('24 December 2026, 10:00 (tentative)')).toBeInTheDocument()
  })

  it('shows both tracks’ dates when no track is chosen, and marks dates taken from the Korean text', async () => {
    vi.setSystemTime(new Date('2026-11-01T00:00:00+09:00'))
    await openDashboard({ programme: 'gks-u', intendedYear: 2027 })
    const dates = section('Upcoming official dates')
    expect(within(dates).getByText('For 2027 GKS-U, both tracks.')).toBeInTheDocument()
    const first = item('1st-round results (universities)')
    expect(within(first).getByText('Our translation of the Korean')).toBeInTheDocument()
    expect(within(first).getByText('Tentative')).toBeInTheDocument()
    expect(within(first).getByText('University Track')).toBeInTheDocument()
  })

  it('links to NIIED’s notice for a date it changed', async () => {
    vi.setSystemTime(new Date('2026-12-01T09:00:00+09:00'))
    await openDashboard({ programme: 'gks-u', intendedYear: 2027, track: 'embassy' })
    const round2 = item('2nd-round results (NIIED, Embassy Track)')
    expect(within(round2).getByRole('link', { name: /Official notice/ })).toHaveAttribute('href', expect.stringContaining('4546'))
    expect(within(round2).getByText('Date changed:')).toBeInTheDocument()
  })

  it('says when the app has no verified dates for that year and programme', async () => {
    await openDashboard({ programme: 'gks-g', intendedYear: 2027 })
    const dates = section('Upcoming official dates')
    expect(
      within(dates).getByText('No verified official dates for 2027 GKS-G in this app yet. NIIED publishes each year’s dates in its guideline.'),
    ).toBeInTheDocument()
    expect(within(dates).getByRole('link', { name: 'Official updates' })).toHaveAttribute('href', '/updates')
    expect(within(dates).queryByText('Official')).not.toBeInTheDocument()
  })

  it('says when every date has passed', async () => {
    vi.setSystemTime(new Date('2027-03-01T00:00:00+09:00'))
    await openDashboard({ programme: 'gks-u', intendedYear: 2027 })
    const dates = section('Upcoming official dates')
    expect(within(dates).getByText('All official dates for 2027 GKS-U in this app have passed.')).toBeInTheDocument()
    expect(within(dates).getByRole('link', { name: 'Timeline' })).toHaveAttribute('href', '/timeline')
  })
})

describe('DashboardPage: answers saved on this device', () => {
  const DEVICE: Partial<DeviceProfile> = { stage: 'waiting', program: 'gks-u', level: 'bachelor', track: 'embassy', country: 'IN' }

  it('offers none when the device has no answers to add', async () => {
    setDevice({ track: 'undecided', country: 'other' })
    await openDashboard()
    expect(screen.queryByRole('heading', { name: 'Use the answers saved on this device' })).not.toBeInTheDocument()
  })

  it('adds them with one tap, filling only empty details, and keeps the device’s answers', async () => {
    setDevice(DEVICE)
    const saved = fields({ programme: 'gks-u', intendedYear: 2027, displayName: 'Alice' })
    await openDashboard(saved)
    const offer = item('Use the answers saved on this device')
    expect(within(offer).getByText('You answered these in Start here on this device.')).toBeInTheDocument()
    expect(within(offer).getByText('Nothing on this device changes.')).toBeInTheDocument()
    // The profile already has the programme: it is not offered.
    expect(within(offer).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Your stage: Waiting for results',
      'Degree level: Bachelor’s degree',
      'Track: Embassy Track',
      'Citizenship: India',
    ])

    let finish: (keys: string[]) => void = () => {}
    repo.updateProfile.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    const after = { ...saved, stage: 'waiting' as const, intendedLevel: 'bachelor' as const, track: 'embassy' as const, citizenshipCountry: 'IN' }
    repo.getProfile.mockResolvedValue(stored(after))
    const user = userEvent.setup()
    await user.click(within(offer).getByRole('button', { name: 'Use these answers' }))
    expect(within(offer).getByRole('button', { name: 'Saving…' })).toBeDisabled()
    expect(repo.updateProfile).toHaveBeenCalledTimes(1)
    expect(repo.updateProfile).toHaveBeenCalledWith('alice', after, saved)

    await act(async () => finish(['stage', 'intendedLevel', 'track', 'citizenshipCountry']))
    const status = await within(section('What to do next')).findByText('Added 4 answers to your profile.')
    expect(status).toHaveAttribute('role', 'status')
    // The button went away with its item: focus moves to the message.
    await waitFor(() => expect(status.parentElement).toHaveFocus())
    expect(screen.queryByRole('heading', { name: 'Use the answers saved on this device' })).not.toBeInTheDocument()
    expect(item('Next for “Waiting for results”')).toBeInTheDocument()
    expect(within(section('Hello, Alice')).getByText('Embassy Track')).toBeInTheDocument()
    expect(getStore().getSnapshot().profile).toEqual({ ...DEVICE })
  })

  it('says “1 answer” for one', async () => {
    setDevice({ track: 'university' })
    await openDashboard({ programme: 'gks-u' })
    repo.updateProfile.mockResolvedValueOnce(['track'])
    repo.getProfile.mockResolvedValue(stored({ programme: 'gks-u', track: 'university' }))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Use these answers' }))
    expect(await screen.findByText('Added 1 answer to your profile.')).toBeInTheDocument()
  })

  it('keeps the offer and says why when saving fails', async () => {
    setDevice(DEVICE)
    await openDashboard()
    repo.updateProfile.mockRejectedValueOnce(fbError('internal'))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Use these answers' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(PROFILE_MESSAGES.saveFailed)
    expect(item('Use the answers saved on this device')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Use these answers' })).toBeEnabled()
    expect(screen.queryByText(/Added \d+ answers?/)).not.toBeInTheDocument()
  })

  it('sends nothing while offline', async () => {
    setDevice(DEVICE)
    await openDashboard()
    setOnline(false)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Use these answers' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(PROFILE_MESSAGES.offline)
    expect(repo.updateProfile).not.toHaveBeenCalled()
  })
})

describe('DashboardPage: switching accounts', () => {
  it('shows nothing of the first account to the next', async () => {
    await openDashboard({ displayName: 'Alice', programme: 'gks-u', intendedYear: 2027 })
    expect(screen.getByRole('heading', { name: 'Hello, Alice' })).toBeInTheDocument()
    let answer: (p: unknown) => void = () => {}
    repo.getProfile.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    act(() => session.userChanged({ uid: 'bob', email: 'bob@example.com', emailVerified: true }))
    expect(screen.queryByText(/Alice/)).not.toBeInTheDocument()
    act(() => session.setupSucceeded('bob'))
    expect(repo.getProfile).toHaveBeenLastCalledWith('bob')
    expect(screen.getByText('Opening your workspace…')).toBeInTheDocument()
    expect(screen.queryByText(/Alice|2027 GKS/)).not.toBeInTheDocument()
    await act(async () => answer(stored({ displayName: 'Bob' })))
    expect(await screen.findByRole('heading', { name: 'Hello, Bob' })).toBeInTheDocument()
    expect(screen.queryByText(/Alice|2027 GKS/)).not.toBeInTheDocument()
  })
})
