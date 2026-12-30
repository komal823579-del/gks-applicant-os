import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PROFILE_MESSAGES, SAVE_SLOW_MS } from '../data/useProfileRecord'
import { PREVIEW_NOTICE } from '../domain/account'
import { emptyProfileFields, PROFILE_FIELDS, type ProfileFields } from '../domain/profile'

// The page reaches Firestore only through the profile repository, replaced here by a fake one kept in memory.
const repo = vi.hoisted(() => ({ getProfile: vi.fn(), updateProfile: vi.fn() }))
vi.mock('../data/profileRepository', async () => {
  const { ProfileValidationError } = await vi.importActual<typeof import('../data/profileRepository')>('../data/profileRepository')
  return { getProfile: repo.getProfile, updateProfile: repo.updateProfile, ProfileValidationError }
})
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))
vi.mock('../auth/actions', () => ({ startSession: vi.fn() }))

type Stored = ProfileFields & { schemaVersion: number; noticeVersion: string; createdAt: string; updatedAt: string }
const stored = (p: Partial<ProfileFields> = {}): Stored => ({ ...emptyProfileFields(), schemaVersion: 1, noticeVersion: '2026-12-21', createdAt: 't0', updatedAt: 't0', ...p })

/** The fake Firestore: profiles by account ID. */
let db: Record<string, Stored>

const alice = { uid: 'alice', email: 'alice@example.com', emailVerified: true }
const bob = { uid: 'bob', email: 'bob@example.com', emailVerified: true }

const fbError = (code: string) => Object.assign(new Error(code), { name: 'FirebaseError', code })

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

/** A fresh page and session for each test (the session store lives in a module). */
async function renderPage() {
  vi.resetModules()
  const { ProfilePage } = await import('./ProfilePage')
  const { session } = await import('../auth/session')
  const { ProfileValidationError } = await import('../data/profileRepository')
  const router = createMemoryRouter(
    [
      { path: '/workspace/profile', element: <ProfilePage /> },
      { path: '/workspace', element: <h1>Dashboard</h1> },
      { path: '/account', element: <h1>Account</h1> },
    ],
    { initialEntries: ['/workspace/profile'] },
  )
  render(<RouterProvider router={router} />)
  const ready = (user = alice) =>
    act(() => {
      session.userChanged(user)
      session.setupSucceeded(user.uid)
    })
  return { session, ready, ProfileValidationError, router }
}

/** Opens the page for Alice with this profile, once its parts show. */
async function openWith(profile: Partial<ProfileFields> = {}) {
  db.alice = stored(profile)
  const page = await renderPage()
  page.ready()
  await screen.findByRole('form', { name: 'Your GKS plan' })
  return page
}

const part = (name: 'Your GKS plan' | 'Your education' | 'About you') => screen.getByRole('form', { name })
const saveIn = (name: Parameters<typeof part>[0]) => within(part(name)).getByRole('button', { name: 'Save' })
const sentFields = (call = 0) => repo.updateProfile.mock.calls[call][1] as ProfileFields

beforeEach(() => {
  vi.clearAllMocks()
  setOnline(true)
  db = {}
  repo.getProfile.mockImplementation(async (uid: string) => (db[uid] ? { ...db[uid] } : null))
  // Like the real repository: sends only what differs from the profile as read.
  repo.updateProfile.mockImplementation(async (uid: string, fields: ProfileFields, saved: ProfileFields) => {
    const changed = PROFILE_FIELDS.filter((key) => fields[key] !== saved[key])
    if (changed.length > 0) Object.assign(db[uid], Object.fromEntries(changed.map((key) => [key, fields[key]])), { updatedAt: 't1' })
    return changed
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('My profile page', () => {
  it('shows the header and the preview notice, and the gate’s messages until a ready account is signed in', async () => {
    const { session } = await renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'My profile' })).toBeInTheDocument()
    expect(screen.getByText('All optional. Fill in what you know and change it any time.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/workspace')
    expect(screen.getByText(PREVIEW_NOTICE)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Opening your workspace' })).toBeInTheDocument()
    act(() => session.userChanged(null))
    expect(screen.getByRole('heading', { name: 'Sign in to open your workspace' })).toBeInTheDocument()
    act(() => session.userChanged({ ...alice, emailVerified: false }))
    expect(screen.getByRole('heading', { name: 'Verify your email first' })).toBeInTheDocument()
    expect(repo.getProfile).not.toHaveBeenCalled()
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
  })

  it('says it is opening the profile, then shows the saved details', async () => {
    db.alice = stored({
      programme: 'gks-u',
      intendedYear: 2027,
      intendedLevel: 'bachelor',
      track: 'embassy',
      stage: 'preparing',
      intendedMajor: 'Physics',
      preferredStudyLanguage: 'korean',
      preparationStartDate: '2026-09-01',
      currentEducation: 'secondary',
      graduationStatus: 'studying',
      displayName: 'Alice',
      citizenshipCountry: 'IN',
      residenceCountry: 'AE',
      timezone: 'Asia/Dubai',
    })
    const { ready } = await renderPage()
    ready()
    expect(screen.getByText('Opening your profile…')).toHaveAttribute('role', 'status')
    await screen.findByRole('form', { name: 'Your GKS plan' })
    expect(repo.getProfile).toHaveBeenCalledWith('alice')

    expect(screen.getByLabelText('Programme')).toHaveValue('gks-u')
    expect(screen.getByLabelText('GKS year')).toHaveValue('2027')
    expect(screen.getByLabelText('Degree level')).toHaveValue('bachelor')
    expect(screen.getByLabelText('Track')).toHaveValue('embassy')
    expect(screen.getByLabelText('Your stage')).toHaveValue('preparing')
    expect(screen.getByLabelText('Field of study')).toHaveValue('Physics')
    expect(screen.getByLabelText('Language to study in')).toHaveValue('korean')
    const start = within(screen.getByRole('group', { name: 'Preparation start date' }))
    expect(start.getByRole('combobox', { name: 'Day' })).toHaveValue('1')
    expect(start.getByRole('combobox', { name: 'Month' })).toHaveValue('9')
    expect(start.getByRole('combobox', { name: 'Year' })).toHaveValue('2026')
    expect(screen.getByLabelText('Current or latest education')).toHaveValue('secondary')
    expect(screen.getByLabelText('Studying or graduated')).toHaveValue('studying')
    expect(screen.getByLabelText('Name to show')).toHaveValue('Alice')
    expect(screen.getByLabelText('Citizenship')).toHaveValue('IN')
    expect(screen.getByLabelText('Country you live in')).toHaveValue('AE')
    expect(screen.getByLabelText('Time zone')).toHaveValue('Asia/Dubai')

    expect(screen.getByText('14 of 14 details filled in')).toBeInTheDocument()
    expect(screen.getByText(/Your profile isn’t an eligibility check/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Eligibility Guide' })).toHaveAttribute('href', '/eligibility')
    expect(screen.getByRole('link', { name: 'Compare the tracks' })).toHaveAttribute('href', '/tracks')
    expect(screen.queryByText('Not saved yet')).not.toBeInTheDocument()
  })

  it('shows the three parts with their own Save buttons, and every choice list starts with “Not chosen”', async () => {
    await openWith()
    for (const name of ['Your GKS plan', 'Your education', 'About you'] as const) {
      expect(within(part(name)).getByRole('heading', { level: 2, name })).toBeInTheDocument()
      expect(saveIn(name)).toHaveAttribute('type', 'submit')
    }
    // The date's Day, Month and Year lists start with their own names instead.
    const date = within(screen.getByRole('group', { name: 'Preparation start date' }))
    const dateLists = new Map(['Day', 'Month', 'Year'].map((name) => [date.getByRole('combobox', { name }), name]))
    for (const select of screen.getAllByRole('combobox')) {
      expect(within(select).getAllByRole('option')[0]).toHaveTextContent(dateLists.get(select) ?? 'Not chosen')
      expect(select).toHaveValue('')
    }
    expect(within(screen.getByLabelText('Programme')).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Not chosen',
      'Undergraduate (GKS-U)',
      'Graduate (GKS-G)',
    ])
    const years = within(screen.getByLabelText('GKS year')).getAllByRole('option').map((o) => o.textContent)
    expect(years[1]).toBe('2026')
    expect(years.at(-1)).toBe('2040')
    expect(within(screen.getByLabelText('Your stage')).getAllByRole('option')).toHaveLength(9)
    expect(screen.getByLabelText('GKS year')).toHaveAccessibleDescription('The year in the guideline’s name, as in “2027 GKS-U”.')
    expect(screen.getByLabelText('Country you live in')).toHaveAccessibleDescription('Can be different from your citizenship.')
    expect(screen.getByLabelText('Name to show')).toHaveAttribute('autocomplete', 'nickname')
    expect(screen.getByLabelText('Name to show')).toHaveAttribute('maxlength', '60')
    expect(screen.getByLabelText('Field of study')).toHaveAttribute('maxlength', '100')
    // Picked from Day, Month and Year lists, newest year first (D41).
    const startYears = within(within(screen.getByRole('group', { name: 'Preparation start date' })).getByRole('combobox', { name: 'Year' }))
      .getAllByRole('option')
      .map((o) => o.textContent)
    expect(startYears[0]).toBe('Year')
    expect(Number(startYears[1])).toBe(new Date().getFullYear() + 3)
    expect(screen.getByText('0 of 14 details filled in')).toBeInTheDocument()
  })

  it('never shows or changes the app language', async () => {
    await openWith({ preferredLanguage: 'en' })
    expect(screen.queryByLabelText('App language')).not.toBeInTheDocument()
    expect(screen.queryByText('App language')).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Name to show'), 'Alice')
    await userEvent.click(saveIn('About you'))
    await within(part('About you')).findByText('Saved.')
    expect(sentFields().preferredLanguage).toBe('en')
    expect(db.alice.preferredLanguage).toBe('en')
  })

  it('explains a profile that couldn’t be read, and reads it again', async () => {
    repo.getProfile.mockRejectedValueOnce(fbError('unavailable'))
    db.alice = stored({ displayName: 'Alice' })
    const { ready } = await renderPage()
    ready()
    expect(await screen.findByRole('alert')).toHaveTextContent(PROFILE_MESSAGES.loadFailed)
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await screen.findByRole('form', { name: 'About you' })
    expect(repo.getProfile).toHaveBeenCalledTimes(2)
    expect(screen.getByLabelText('Name to show')).toHaveValue('Alice')
  })

  it('sends someone without a profile record to the account page', async () => {
    const { ready } = await renderPage()
    ready()
    expect(await screen.findByText(PROFILE_MESSAGES.noProfile)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the account page' })).toHaveAttribute('href', '/account')
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
  })

  it('saves one part with only its own details: edits in another part are not sent', async () => {
    await openWith({ displayName: 'Alice', currentEducation: 'secondary', preferredLanguage: 'en' })
    await userEvent.selectOptions(screen.getByLabelText('Programme'), 'gks-g')
    await userEvent.clear(screen.getByLabelText('Name to show'))
    await userEvent.type(screen.getByLabelText('Name to show'), 'Someone else')
    expect(within(part('Your GKS plan')).getByText('Not saved yet')).toBeInTheDocument()
    expect(within(part('About you')).getByText('Not saved yet')).toBeInTheDocument()
    expect(within(part('Your education')).queryByText('Not saved yet')).not.toBeInTheDocument()

    await userEvent.click(saveIn('Your GKS plan'))
    await within(part('Your GKS plan')).findByText('Saved.')
    expect(repo.updateProfile).toHaveBeenCalledTimes(1)
    const [uid, fields, saved] = repo.updateProfile.mock.calls[0]
    expect(uid).toBe('alice')
    expect(fields).toEqual({ ...saved, programme: 'gks-g' })
    expect(db.alice).toMatchObject({ programme: 'gks-g', displayName: 'Alice', currentEducation: 'secondary' })

    expect(within(part('Your GKS plan')).queryByText('Not saved yet')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Name to show')).toHaveValue('Someone else')
    expect(within(part('About you')).getByText('Not saved yet')).toBeInTheDocument()
    // Changing the part again takes the "Saved." away.
    await userEvent.selectOptions(screen.getByLabelText('GKS year'), '2028')
    expect(within(part('Your GKS plan')).queryByText('Saved.')).not.toBeInTheDocument()
  })

  it('trims typed text, and saves an emptied field as not given', async () => {
    await openWith({ displayName: 'Alice' })
    await userEvent.type(screen.getByLabelText('Field of study'), '  Mechanical Engineering  ')
    await userEvent.click(saveIn('Your GKS plan'))
    await within(part('Your GKS plan')).findByText('Saved.')
    expect(sentFields(0).intendedMajor).toBe('Mechanical Engineering')
    expect(screen.getByLabelText('Field of study')).toHaveValue('Mechanical Engineering')

    await userEvent.clear(screen.getByLabelText('Name to show'))
    await userEvent.type(screen.getByLabelText('Name to show'), '   ')
    await userEvent.click(saveIn('About you'))
    await within(part('About you')).findByText('Saved.')
    expect(sentFields(1).displayName).toBeNull()
    expect(db.alice.displayName).toBeNull()
    expect(screen.getByLabelText('Name to show')).toHaveValue('')
  })

  it('says when there is nothing to save', async () => {
    await openWith({ intendedMajor: 'Physics' })
    await userEvent.type(screen.getByLabelText('Field of study'), ' ')
    expect(within(part('Your GKS plan')).queryByText('Not saved yet')).not.toBeInTheDocument()
    await userEvent.click(saveIn('Your GKS plan'))
    expect(await within(part('Your GKS plan')).findByRole('status')).toHaveTextContent('No changes to save.')
    expect(within(part('Your GKS plan')).queryByText('Saved.')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Field of study')).toHaveValue('Physics')
  })

  it('keeps a degree level that no longer fits the programme, says why at the field, and sends nothing', async () => {
    await openWith({ programme: 'gks-u', intendedLevel: 'bachelor' })
    const level = screen.getByLabelText('Degree level')
    expect(within(level).getAllByRole('option').map((o) => o.textContent)).toEqual(['Not chosen', 'Associate degree', 'Bachelor’s degree'])

    await userEvent.selectOptions(screen.getByLabelText('Programme'), 'gks-g')
    expect(level).toHaveValue('bachelor')
    expect(level).toHaveAttribute('aria-invalid', 'true')
    expect(level).toHaveAccessibleDescription('GKS-G is for master’s and doctoral degrees.')

    await userEvent.click(saveIn('Your GKS plan'))
    expect(within(part('Your GKS plan')).getByRole('alert')).toHaveTextContent('Some details need a change before they can be saved.')
    expect(level).toHaveFocus()
    expect(repo.updateProfile).not.toHaveBeenCalled()

    await userEvent.selectOptions(level, 'master')
    expect(level).not.toHaveAttribute('aria-invalid')
    expect(within(level).getAllByRole('option').map((o) => o.textContent)).toEqual(['Not chosen', 'Master’s degree', 'Doctoral degree'])
    await userEvent.click(saveIn('Your GKS plan'))
    await within(part('Your GKS plan')).findByText('Saved.')
    expect(db.alice).toMatchObject({ programme: 'gks-g', intendedLevel: 'master' })
  })

  it('shows a problem at its field, moves focus there, and sends nothing until it is fixed', async () => {
    await openWith()
    const name = screen.getByLabelText('Name to show')
    fireEvent.change(name, { target: { value: 'Al\uD800' } })
    await userEvent.click(saveIn('About you'))
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(name).toHaveAccessibleDescription(/This text has a character that can’t be saved\. Please type it again\./)
    expect(name).toHaveFocus()
    expect(within(part('About you')).getByRole('alert')).toHaveTextContent(PROFILE_MESSAGES.fixFields)
    expect(repo.updateProfile).not.toHaveBeenCalled()

    fireEvent.change(name, { target: { value: 'Alice' } })
    expect(name).not.toHaveAttribute('aria-invalid')
    expect(within(part('About you')).queryByRole('alert')).not.toBeInTheDocument()
    await userEvent.click(saveIn('About you'))
    await within(part('About you')).findByText('Saved.')
    expect(db.alice.displayName).toBe('Alice')
  })

  it('shows problems found by the save itself at their fields', async () => {
    const { ProfileValidationError } = await openWith()
    repo.updateProfile.mockRejectedValueOnce(new ProfileValidationError([{ field: 'intendedYear', message: 'Choose a year from 2026 to 2040.' }]))
    await userEvent.selectOptions(screen.getByLabelText('GKS year'), '2027')
    await userEvent.click(saveIn('Your GKS plan'))
    expect(await within(part('Your GKS plan')).findByRole('alert')).toHaveTextContent(PROFILE_MESSAGES.fixFields)
    const year = screen.getByLabelText('GKS year')
    expect(year).toHaveAttribute('aria-invalid', 'true')
    expect(year).toHaveAccessibleDescription(/Choose a year from 2026 to 2040\./)
    expect(year).toHaveFocus()
    expect(year).toHaveValue('2027')
  })

  it('keeps what was typed when offline, and sends nothing', async () => {
    await openWith()
    await userEvent.type(screen.getByLabelText('Field of study'), 'Physics')
    setOnline(false)
    await userEvent.click(saveIn('Your GKS plan'))
    expect(await within(part('Your GKS plan')).findByRole('alert')).toHaveTextContent(PROFILE_MESSAGES.offline)
    expect(repo.updateProfile).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Field of study')).toHaveValue('Physics')
    expect(within(part('Your GKS plan')).getByText('Not saved yet')).toBeInTheDocument()
    expect(screen.queryByText('Saved.')).not.toBeInTheDocument()
  })

  it('keeps what was typed when the save fails', async () => {
    await openWith()
    repo.updateProfile.mockRejectedValueOnce(fbError('internal'))
    await userEvent.selectOptions(screen.getByLabelText('Current or latest education'), 'bachelor')
    await userEvent.click(saveIn('Your education'))
    expect(await within(part('Your education')).findByRole('alert')).toHaveTextContent(PROFILE_MESSAGES.saveFailed)
    expect(screen.getByLabelText('Current or latest education')).toHaveValue('bachelor')
    expect(within(part('Your education')).getByText('Not saved yet')).toBeInTheDocument()
    expect(screen.queryByText('Saved.')).not.toBeInTheDocument()
    expect(screen.getByText('0 of 14 details filled in')).toBeInTheDocument()
  })

  it('says “Saved.” only once the save is confirmed, and saves one part at a time', async () => {
    await openWith()
    let finish: (changed: string[]) => void = () => {}
    repo.updateProfile.mockImplementationOnce(
      (_uid: string, fields: ProfileFields) =>
        new Promise((resolve) => {
          finish = (changed) => {
            Object.assign(db.alice, { programme: fields.programme })
            resolve(changed)
          }
        }),
    )
    await userEvent.selectOptions(screen.getByLabelText('Programme'), 'gks-u')
    await userEvent.click(saveIn('Your GKS plan'))
    const button = within(part('Your GKS plan')).getByRole('button', { name: 'Saving…' })
    expect(button).toBeDisabled()
    expect(saveIn('About you')).toBeDisabled()
    expect(saveIn('Your education')).toBeDisabled()
    expect(screen.queryByText('Saved.')).not.toBeInTheDocument()
    expect(screen.getByText('0 of 14 details filled in')).toBeInTheDocument()

    await act(async () => finish(['programme']))
    expect(await within(part('Your GKS plan')).findByText('Saved.')).toBeInTheDocument()
    expect(saveIn('Your GKS plan')).toBeEnabled()
    expect(saveIn('About you')).toBeEnabled()
    expect(screen.getByText('1 of 14 details filled in')).toBeInTheDocument()
  })

  it('keeps what is typed while a save is running', async () => {
    await openWith()
    let finish: () => void = () => {}
    repo.updateProfile.mockImplementationOnce(
      (_uid: string, fields: ProfileFields) =>
        new Promise((resolve) => {
          finish = () => {
            Object.assign(db.alice, { intendedMajor: fields.intendedMajor })
            resolve(['intendedMajor'])
          }
        }),
    )
    fireEvent.change(screen.getByLabelText('Field of study'), { target: { value: 'Physics' } })
    await userEvent.click(saveIn('Your GKS plan'))
    fireEvent.change(screen.getByLabelText('Field of study'), { target: { value: 'Physics and Maths' } })
    await act(async () => finish())
    await within(part('Your GKS plan')).findByText('Saved.')
    expect(sentFields().intendedMajor).toBe('Physics')
    expect(screen.getByLabelText('Field of study')).toHaveValue('Physics and Maths')
    expect(within(part('Your GKS plan')).getByText('Not saved yet')).toBeInTheDocument()
  })

  it('says so when a save takes too long, keeping what was typed', async () => {
    await openWith()
    fireEvent.change(screen.getByLabelText('Field of study'), { target: { value: 'Physics' } })
    vi.useFakeTimers()
    repo.updateProfile.mockReturnValueOnce(new Promise(() => {}))
    fireEvent.click(saveIn('Your GKS plan'))
    expect(within(part('Your GKS plan')).getByRole('button', { name: 'Saving…' })).toBeDisabled()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SAVE_SLOW_MS)
    })
    expect(within(part('Your GKS plan')).getByRole('alert')).toHaveTextContent(PROFILE_MESSAGES.saveSlow)
    expect(screen.getByLabelText('Field of study')).toHaveValue('Physics')
    expect(saveIn('Your GKS plan')).toBeEnabled()
    expect(screen.queryByText('Saved.')).not.toBeInTheDocument()
  })

  it('updates the filled count after a save', async () => {
    await openWith({ displayName: 'Alice' })
    expect(screen.getByText('1 of 14 details filled in')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('Your stage'), 'exploring')
    await userEvent.selectOptions(screen.getByLabelText('Track'), 'university')
    // Not counted until saved.
    expect(screen.getByText('1 of 14 details filled in')).toBeInTheDocument()
    await userEvent.click(saveIn('Your GKS plan'))
    await within(part('Your GKS plan')).findByText('Saved.')
    expect(screen.getByText('3 of 14 details filled in')).toBeInTheDocument()
  })

  it('after one part is saved, shows the profile as read again in parts without edits, and keeps edits elsewhere', async () => {
    await openWith({ displayName: 'Alice' })
    await userEvent.clear(screen.getByLabelText('Name to show'))
    await userEvent.type(screen.getByLabelText('Name to show'), 'Typed here')
    // Meanwhile, another device changes the education part and the name.
    Object.assign(db.alice, { currentEducation: 'bachelor', graduationStatus: 'graduated', displayName: 'From another device' })

    await userEvent.selectOptions(screen.getByLabelText('Programme'), 'gks-g')
    await userEvent.click(saveIn('Your GKS plan'))
    await within(part('Your GKS plan')).findByText('Saved.')
    expect(screen.getByLabelText('Current or latest education')).toHaveValue('bachelor')
    expect(screen.getByLabelText('Studying or graduated')).toHaveValue('graduated')
    expect(screen.getByLabelText('Name to show')).toHaveValue('Typed here')
    expect(within(part('About you')).getByText('Not saved yet')).toBeInTheDocument()
    // The plan part sent only its own detail, so the other device's changes stay.
    expect(db.alice).toMatchObject({ programme: 'gks-g', currentEducation: 'bachelor', displayName: 'From another device' })
  })

  it('shows nothing of one account once another is signed in', async () => {
    db.bob = stored({ displayName: 'Bob' })
    const { session } = await openWith({ displayName: 'Alice', intendedMajor: 'Physics' })
    await userEvent.type(screen.getByLabelText('Field of study'), ' and Maths')
    expect(screen.getByLabelText('Name to show')).toHaveValue('Alice')

    act(() => session.userChanged(bob))
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    expect(screen.queryByDisplayValue('Alice')).not.toBeInTheDocument()
    act(() => session.setupSucceeded('bob'))
    await screen.findByRole('form', { name: 'About you' })
    await waitFor(() => expect(screen.getByLabelText('Name to show')).toHaveValue('Bob'))
    expect(repo.getProfile).toHaveBeenLastCalledWith('bob')
    expect(screen.queryByDisplayValue(/Physics/)).not.toBeInTheDocument()
    expect(screen.queryByDisplayValue('Alice')).not.toBeInTheDocument()
    expect(screen.queryByText('Not saved yet')).not.toBeInTheDocument()
  })

  it('offers time zones including this device’s and UTC, and keeps the stored one', async () => {
    const real = Intl.DateTimeFormat.prototype.resolvedOptions
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function (this: Intl.DateTimeFormat) {
      return { ...real.call(this), timeZone: 'Asia/Kolkata' }
    })
    await openWith({ timezone: 'Asia/Seoul' })
    const zone = screen.getByLabelText('Time zone')
    expect(zone).toHaveValue('Asia/Seoul')
    expect(within(zone).getByRole('option', { name: 'Asia/Kolkata' })).toBeInTheDocument()
    expect(within(zone).getByRole('option', { name: 'UTC' })).toBeInTheDocument()
    expect(within(zone).getByRole('option', { name: 'America/New York' })).toHaveValue('America/New_York')
    expect(zone).toHaveAccessibleDescription('This device uses Asia/Kolkata.')

    await userEvent.selectOptions(zone, 'UTC')
    await userEvent.click(saveIn('About you'))
    await within(part('About you')).findByText('Saved.')
    expect(db.alice.timezone).toBe('UTC')

    // One tap for this device's zone, instead of a long list on a phone.
    await userEvent.click(within(part('About you')).getByRole('button', { name: 'Use this device’s zone' }))
    expect(zone).toHaveValue('Asia/Kolkata')
    expect(within(part('About you')).queryByRole('button', { name: 'Use this device’s zone' })).not.toBeInTheDocument()
    expect(within(part('About you')).getByText('Not saved yet')).toBeInTheDocument()
  })

  it('asks before leaving with changes not saved, and lets the person stay or leave', async () => {
    const user = userEvent.setup()
    const { router } = await openWith({ intendedMajor: 'Physics' })
    await user.clear(screen.getByLabelText('Field of study'))
    await user.type(screen.getByLabelText('Field of study'), 'Chemistry')
    await act(() => router.navigate('/workspace'))
    const ask = screen.getByRole('alertdialog', { name: 'Leave without saving?' })
    expect(ask).toHaveAccessibleDescription('Some changes on this page aren’t saved yet.')
    expect(within(ask).getByRole('button', { name: 'Stay on this page' })).toHaveFocus()
    await user.click(within(ask).getByRole('button', { name: 'Stay on this page' }))
    expect(router.state.location.pathname).toBe('/workspace/profile')
    expect(screen.getByLabelText('Field of study')).toHaveValue('Chemistry')

    await act(() => router.navigate('/workspace'))
    // Leaving loads the next page: wait for that inside act.
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Leave without saving' })))
    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(db.alice.intendedMajor).toBe('Physics')
  })

  it('leaves without asking once everything is saved', async () => {
    const user = userEvent.setup()
    const { router } = await openWith()
    await user.type(screen.getByLabelText('Field of study'), 'Chemistry')
    await user.click(saveIn('Your GKS plan'))
    await within(part('Your GKS plan')).findByText('Saved.')
    await act(() => router.navigate('/workspace'))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
  })
})
