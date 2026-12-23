import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PREVIEW_NOTICE } from '../domain/account'
import { emptyProfileFields, type ProfileFields } from '../domain/profile'
import type { SavedChoices } from '../domain/saved'

// The page reaches Firestore only through the repositories, replaced here by fakes kept in memory.
const repo = vi.hoisted(() => ({ listSaved: vi.fn(), createSaved: vi.fn(), updateSavedChoices: vi.fn(), removeSaved: vi.fn() }))
vi.mock('../data/savedRepository', async () => {
  const actual = await vi.importActual<typeof import('../data/savedRepository')>('../data/savedRepository')
  return { ...actual, ...repo }
})
const profiles = vi.hoisted(() => ({ getProfile: vi.fn(), updateProfile: vi.fn() }))
vi.mock('../data/profileRepository', async () => {
  const { ProfileValidationError } = await vi.importActual<typeof import('../data/profileRepository')>('../data/profileRepository')
  return { ...profiles, ProfileValidationError }
})
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))
vi.mock('../auth/actions', () => ({ startSession: vi.fn() }))

const alice = { uid: 'alice', email: 'alice@example.com', emailVerified: true }
const fbError = (code: string) => Object.assign(new Error(code), { name: 'FirebaseError', code })

type Rec = SavedChoices & { universityId: string; departmentId?: string; applicationYear: number; schemaVersion: number; createdAt: unknown; updatedAt: unknown }
const time = (ms: number) => ({ toMillis: () => ms })
const uni = (id: string, p: Partial<SavedChoices> = {}): Rec => ({
  schemaVersion: 1,
  universityId: id,
  applicationYear: 2027,
  status: 'interested',
  priority: null,
  privateNote: null,
  createdAt: time(1),
  updatedAt: time(1),
  ...p,
})
const dept = (id: string, universityId: string, p: Partial<SavedChoices> = {}): Rec => ({ ...uni(universityId, p), departmentId: id })

/** The fake Firestore: the account's saved records. */
let saved: { universities: Rec[]; departments: Rec[] }
let profile: ProfileFields

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

/** A fresh page, session and store for each test (they live in modules), opened for Alice. */
async function openPage({ signIn = true } = {}) {
  vi.resetModules()
  const { MyUniversitiesPage } = await import('./MyUniversitiesPage')
  const { session } = await import('../auth/session')
  const router = createMemoryRouter(
    [
      { path: '/workspace/universities', element: <MyUniversitiesPage /> },
      { path: '/workspace', element: <h1>Overview</h1> },
      { path: '/account', element: <h1>Account</h1> },
    ],
    { initialEntries: ['/workspace/universities'] },
  )
  render(<RouterProvider router={router} />)
  if (signIn)
    act(() => {
      session.userChanged(alice)
      session.setupSucceeded(alice.uid)
    })
  return { router, session }
}

/** The page once its list shows. */
async function openList() {
  const page = await openPage()
  await screen.findByRole('heading', { name: /^Saved (universities|departments)$/ })
  return page
}

const card = (name: string) => screen.getByRole('article', { name })
const findCard = (name: string) => screen.findByRole('article', { name }, { timeout: 15_000 })

async function showDepartments() {
  fireEvent.click(screen.getByRole('button', { name: /^Departments \(\d+\)$/ }))
  await screen.findByRole('heading', { name: 'Saved departments' })
}

beforeEach(() => {
  vi.clearAllMocks()
  setOnline(true)
  saved = { universities: [], departments: [] }
  profile = emptyProfileFields()
  profiles.getProfile.mockImplementation(async () => ({ ...profile, schemaVersion: 1, noticeVersion: '2026-12-23', createdAt: 't0', updatedAt: 't0' }))
  repo.listSaved.mockImplementation(async () => ({ universities: saved.universities.map((r) => ({ ...r })), departments: saved.departments.map((r) => ({ ...r })) }))
  repo.updateSavedChoices.mockImplementation(async (_uid: string, kind: string, id: string, choices: SavedChoices, before: SavedChoices) => {
    const changed = (['status', 'priority', 'privateNote'] as const).filter((k) => choices[k] !== before[k])
    const list = kind === 'university' ? saved.universities : saved.departments
    const record = list.find((r) => (kind === 'university' ? r.universityId : r.departmentId) === id)!
    Object.assign(record, Object.fromEntries(changed.map((k) => [k, choices[k]])))
    return changed
  })
  repo.removeSaved.mockImplementation(async (_uid: string, kind: string, id: string) => {
    if (kind === 'university') saved.universities = saved.universities.filter((r) => r.universityId !== id)
    else saved.departments = saved.departments.filter((r) => r.departmentId !== id)
  })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('My universities: the page', () => {
  it('shows the header, tabs and preview notice, and the gate until someone is signed in', async () => {
    await openPage({ signIn: false })
    expect(screen.getByRole('heading', { level: 1, name: 'My universities' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Workspace' })).toBeInTheDocument()
    expect(screen.getByText(PREVIEW_NOTICE)).toBeInTheDocument()
    expect(screen.getByText('2027 GKS-U')).toBeInTheDocument()
    expect(repo.listSaved).not.toHaveBeenCalled()
  })

  it('has a useful empty state with links to the explorers', async () => {
    await openPage()
    expect(await screen.findByText('Nothing saved yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'University Explorer' })).toHaveAttribute('href', '/universities')
    expect(screen.getByRole('link', { name: 'Department Explorer' })).toHaveAttribute('href', '/departments')
  })

  it('says when the list can’t be read, and reads it again', async () => {
    repo.listSaved.mockRejectedValueOnce(fbError('unavailable'))
    await openPage()
    expect(await screen.findByRole('alert')).toHaveTextContent('We couldn’t open your saved universities. Check your connection and try again.')
    saved.universities = [uni('ajou')]
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await findCard('Ajou University')).toBeInTheDocument()
  })
})

describe('saved universities', () => {
  it('lists each entry with the current public data, the person’s status and the counts of both views', async () => {
    saved = { universities: [uni('kangwon'), uni('ajou', { status: 'shortlisted', priority: 'high', privateNote: 'Ask about dorms' })], departments: [dept('ajou-e1-3', 'ajou')] }
    await openList()
    expect(screen.getByRole('button', { name: 'Universities (2)' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Departments (1)' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('A saved entry doesn’t reserve a place or confirm eligibility.')).toBeInTheDocument()
    // Alphabetical.
    const names = screen.getAllByRole('article').map((a) => within(a).getByRole('heading', { level: 3 }).textContent)
    expect(names).toEqual(['Ajou University', 'Kangwon National University'])
    const ajou = card('Ajou University')
    expect(within(ajou).getByRole('link', { name: 'Ajou University' })).toHaveAttribute('href', '/universities/ajou')
    expect(within(ajou).getByText('아주대학교')).toBeInTheDocument()
    expect(within(ajou).getByText('Incheon & Gyeonggi')).toBeInTheDocument()
    expect(within(ajou).getByText('Embassy Track · Type A')).toBeInTheDocument()
    expect(within(ajou).getByText('UIC · bachelor’s')).toBeInTheDocument()
    expect(within(ajou).getByText('Shortlisted')).toBeInTheDocument()
    expect(within(ajou).getByText('High priority')).toBeInTheDocument()
    expect(within(ajou).getByText('Ask about dorms')).toBeInTheDocument()
    expect(within(card('Kangwon National University')).getByText('Embassy Track · Type B')).toBeInTheDocument()
    expect(within(card('Kangwon National University')).getByText('Interested')).toBeInTheDocument()
  })

  it('edits status, priority and the private note in place, sending only what changed', async () => {
    saved.universities = [uni('ajou')]
    await openList()
    const ajou = card('Ajou University')
    fireEvent.click(within(ajou).getByRole('button', { name: 'Edit: Ajou University' }))
    const status = within(ajou).getByLabelText('Status')
    await waitFor(() => expect(status).toHaveFocus())
    fireEvent.change(status, { target: { value: 'shortlisted' } })
    fireEvent.change(within(ajou).getByLabelText('Priority'), { target: { value: 'medium' } })
    const note = within(ajou).getByLabelText('Private note')
    fireEvent.change(note, { target: { value: '  Open day in May ' } })
    expect(within(ajou).getByText('Only you can see it. 18 of 1000 characters.')).toBeInTheDocument()
    expect(within(ajou).getByText('Not saved yet')).toBeInTheDocument()
    fireEvent.click(within(ajou).getByRole('button', { name: 'Save: Ajou University' }))
    await waitFor(() => expect(within(ajou).getByRole('status')).toHaveTextContent('Saved.'))
    expect(repo.updateSavedChoices).toHaveBeenCalledWith(
      'alice',
      'university',
      'ajou',
      { status: 'shortlisted', priority: 'medium', privateNote: 'Open day in May' },
      { status: 'interested', priority: null, privateNote: null },
    )
    expect(within(ajou).queryByLabelText('Status')).not.toBeInTheDocument()
    expect(within(ajou).getByText('Shortlisted')).toBeInTheDocument()
    expect(within(ajou).getByText('Medium priority')).toBeInTheDocument()
    expect(within(ajou).getByText('Open day in May')).toBeInTheDocument()
    await waitFor(() => expect(within(ajou).getByRole('button', { name: 'Edit: Ajou University' })).toHaveFocus())
  })

  it('cancels without sending anything', async () => {
    saved.universities = [uni('ajou', { privateNote: 'Keep' })]
    await openList()
    const ajou = card('Ajou University')
    fireEvent.click(within(ajou).getByRole('button', { name: 'Edit: Ajou University' }))
    expect(within(ajou).getByLabelText('Private note')).toHaveValue('Keep')
    fireEvent.change(within(ajou).getByLabelText('Private note'), { target: { value: 'Changed' } })
    fireEvent.click(within(ajou).getByRole('button', { name: 'Cancel' }))
    expect(repo.updateSavedChoices).not.toHaveBeenCalled()
    expect(within(ajou).getByText('Keep')).toBeInTheDocument()
    await waitFor(() => expect(within(ajou).getByRole('button', { name: 'Edit: Ajou University' })).toHaveFocus())
  })

  it('keeps the edits when saving fails or the device is offline', async () => {
    saved.universities = [uni('ajou')]
    await openList()
    const ajou = card('Ajou University')
    fireEvent.click(within(ajou).getByRole('button', { name: 'Edit: Ajou University' }))
    fireEvent.change(within(ajou).getByLabelText('Private note'), { target: { value: 'Draft' } })
    setOnline(false)
    fireEvent.click(within(ajou).getByRole('button', { name: 'Save: Ajou University' }))
    expect(await within(ajou).findByRole('alert')).toHaveTextContent('You’re offline. Your changes are still on this screen: save again when you’re back online.')
    expect(within(ajou).getByLabelText('Private note')).toHaveValue('Draft')
    setOnline(true)
    repo.updateSavedChoices.mockRejectedValueOnce(fbError('internal'))
    fireEvent.click(within(ajou).getByRole('button', { name: 'Save: Ajou University' }))
    await waitFor(() => expect(within(ajou).getByRole('alert')).toHaveTextContent('We couldn’t save your changes. They’re still on this screen: try again.'))
    expect(within(ajou).getByLabelText('Private note')).toHaveValue('Draft')
  })

  it('asks before leaving with edits not saved, and keeps them when switching views', async () => {
    saved = { universities: [uni('ajou')], departments: [dept('ajou-e1-3', 'ajou')] }
    const { router } = await openList()
    fireEvent.click(within(card('Ajou University')).getByRole('button', { name: 'Edit: Ajou University' }))
    fireEvent.change(within(card('Ajou University')).getByLabelText('Private note'), { target: { value: 'Not yet saved' } })
    await showDepartments()
    fireEvent.click(screen.getByRole('button', { name: 'Universities (1)' }))
    expect(within(card('Ajou University')).getByLabelText('Private note')).toHaveValue('Not yet saved')
    await act(() => router.navigate('/workspace'))
    expect(screen.getByRole('alertdialog', { name: 'Leave without saving?' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }))
    expect(screen.getByRole('heading', { level: 1, name: 'My universities' })).toBeInTheDocument()
  })

  it('asks before removing an entry with a private note; removes one without a note at once', async () => {
    saved.universities = [uni('ajou', { privateNote: 'My note' }), uni('kangwon')]
    await openList()
    const ajou = card('Ajou University')
    fireEvent.click(within(ajou).getByRole('button', { name: 'Remove: Ajou University' }))
    const question = within(ajou).getByRole('group', { name: 'Remove this entry? Your private note will be deleted too.' })
    await waitFor(() => expect(within(question).getByRole('button', { name: 'Keep it' })).toHaveFocus())
    fireEvent.click(within(question).getByRole('button', { name: 'Keep it' }))
    expect(repo.removeSaved).not.toHaveBeenCalled()
    fireEvent.click(within(ajou).getByRole('button', { name: 'Remove: Ajou University' }))
    fireEvent.click(within(within(ajou).getByRole('group')).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(screen.queryByRole('article', { name: 'Ajou University' })).not.toBeInTheDocument())
    expect(repo.removeSaved).toHaveBeenCalledWith('alice', 'university', 'ajou')
    expect(screen.getByText('Removed Ajou University.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Saved universities' })).toHaveFocus())

    fireEvent.click(within(card('Kangwon National University')).getByRole('button', { name: 'Remove: Kangwon National University' }))
    await waitFor(() => expect(repo.removeSaved).toHaveBeenCalledWith('alice', 'university', 'kangwon'))
    // Nothing left: the page says so, and focus stays on the page.
    expect(await screen.findByText('Nothing saved yet')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Removed Kangwon National University.')
    await waitFor(() => expect(document.activeElement).not.toBe(document.body))
  })

  it('filters by status and programme', async () => {
    saved.universities = [uni('ajou', { status: 'shortlisted' }), uni('kangwon'), uni('dong-eui')]
    await openList()
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'shortlisted' } })
    expect(screen.getAllByRole('article').map((a) => a.getAttribute('aria-labelledby') && within(a).getByRole('heading').textContent)).toEqual(['Ajou University'])
    expect(screen.getByText('1 of 3 shown')).toBeInTheDocument()
    expect(screen.getByText('Filters (1 on)')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'all' } })
    fireEvent.change(screen.getByLabelText('Programme'), { target: { value: 'type-b' } })
    expect(screen.getAllByRole('article').map((a) => within(a).getByRole('heading').textContent)).toEqual(['Kangwon National University'])
    fireEvent.change(screen.getByLabelText('Programme'), { target: { value: 'associate' } })
    expect(screen.getAllByRole('article').map((a) => within(a).getByRole('heading').textContent)).toEqual(['Dong-Eui Institute of Technology'])
    fireEvent.change(screen.getByLabelText('Programme'), { target: { value: 'type-a' } })
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'not-pursuing' } })
    expect(screen.getByText('Nothing here matches these filters')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0])
    expect(screen.getAllByRole('article')).toHaveLength(3)
  })

  it('compares two or three universities on cards, field by field', async () => {
    saved.universities = [uni('ajou', { status: 'shortlisted' }), uni('kangwon'), uni('dong-eui'), uni('ewha')]
    await openList()
    expect(screen.getByText('Tick Compare on 2 or 3 universities to see them side by side.')).toBeInTheDocument()
    fireEvent.click(within(card('Ajou University')).getByRole('checkbox', { name: 'Compare: Ajou University' }))
    expect(screen.queryByRole('button', { name: 'Show comparison' })).not.toBeInTheDocument()
    fireEvent.click(within(card('Dong-Eui Institute of Technology')).getByRole('checkbox', { name: 'Compare: Dong-Eui Institute of Technology' }))
    fireEvent.click(within(card('Kangwon National University')).getByRole('checkbox', { name: 'Compare: Kangwon National University' }))
    // Three at most.
    expect(within(card('Ewha Womans University')).getByRole('checkbox', { name: 'Compare: Ewha Womans University' })).toBeDisabled()
    expect(screen.getByText('3 chosen, up to 3.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show comparison' }))
    const heading = screen.getByRole('heading', { name: 'Comparing 3 universities' })
    await waitFor(() => expect(heading).toHaveFocus())
    const compare = heading.closest('section')!
    const field = (label: string) => within(compare).getByRole('heading', { level: 3, name: label }).closest('li')!
    expect(within(field('Embassy Track')).getAllByRole('definition').map((d) => d.textContent)).toEqual(['Type A', 'Not in the 2027 files', 'Type B'])
    expect(within(field('Embassy Track')).getAllByRole('term').map((d) => d.textContent)).toEqual([
      'Ajou University',
      'Dong-Eui Institute of Technology',
      'Kangwon National University',
    ])
    expect(within(field('Your status')).getAllByRole('definition').map((d) => d.textContent)).toEqual(['Shortlisted', 'Interested', 'Interested'])
    fireEvent.click(within(compare).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('heading', { name: 'Comparing 3 universities' })).not.toBeInTheDocument()
  })

  it('keeps an entry no longer in the app’s information, with its note, and lets it be removed', async () => {
    saved.universities = [uni('closed-uni', { status: 'researching', privateNote: 'Old note' })]
    await openList()
    const gone = card('No longer in the app’s university information')
    expect(within(gone).getByText('Saved as “closed-uni”. Your status and note are kept.')).toBeInTheDocument()
    expect(within(gone).getByText('Researching')).toBeInTheDocument()
    expect(within(gone).getByText('Old note')).toBeInTheDocument()
    expect(within(gone).queryByRole('link')).not.toBeInTheDocument()
    expect(within(gone).queryByRole('checkbox')).not.toBeInTheDocument()
    fireEvent.click(within(gone).getByRole('button', { name: 'Remove: No longer in the app’s university information' }))
    fireEvent.click(within(within(gone).getByRole('group')).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(repo.removeSaved).toHaveBeenCalledWith('alice', 'university', 'closed-uni'))
  })

  it('labels entries that don’t fit the profile, without hiding them (PRD §8.3)', async () => {
    profile = { ...emptyProfileFields(), programme: 'gks-u', intendedYear: 2027, track: 'embassy', intendedLevel: 'bachelor' }
    saved.universities = [uni('ajou'), uni('dong-eui')]
    await openList()
    await waitFor(() => expect(within(card('Dong-Eui Institute of Technology')).getByText('Not on the Embassy Track in the 2027 files')).toBeInTheDocument())
    expect(within(card('Dong-Eui Institute of Technology')).getByText('No bachelor’s degree in the 2027 files')).toBeInTheDocument()
    expect(within(card('Ajou University')).queryByText(/in the 2027 files/)).not.toBeInTheDocument()
  })

  it('says once when the profile is for another programme or year', async () => {
    profile = { ...emptyProfileFields(), programme: 'gks-g', intendedYear: 2028 }
    saved.universities = [uni('ajou')]
    await openList()
    expect(await screen.findByText('Saved entries come from the 2027 GKS-U (undergraduate) files. Your profile says Graduate (GKS-G), 2028.')).toBeInTheDocument()
  })
})

describe('saved departments', () => {
  it('loads the department information on demand and shows each entry’s published details', async () => {
    saved.departments = [dept('ajou-e1-3', 'ajou', { status: 'researching' })]
    await openList()
    await showDepartments()
    const mech = await findCard('Mechanical Engineering')
    expect(within(mech).getByRole('link', { name: 'Mechanical Engineering' })).toHaveAttribute('href', '/universities/ajou#dept-ajou-e1-3')
    expect(within(mech).getByText('기계공학과')).toBeInTheDocument()
    expect(within(mech).getByRole('link', { name: 'Ajou University' })).toHaveAttribute('href', '/universities/ajou')
    expect(within(mech).getByText('Embassy Track · Type A')).toBeInTheDocument()
    expect(within(mech).getByText('Engineering')).toBeInTheDocument()
    expect(within(mech).getByText('Bachelor’s degree, 4 years')).toBeInTheDocument()
    expect(within(mech).getByText('Korean 100%')).toBeInTheDocument()
    expect(within(mech).getByText('TOPIK 3 or above')).toBeInTheDocument()
    expect(within(mech).getByText('March or September')).toBeInTheDocument()
    expect(within(mech).getByText('Researching')).toBeInTheDocument()
  })

  it('says when the department information can’t be loaded, and tries again', async () => {
    saved.departments = [dept('ajou-e1-3', 'ajou')]
    const realFetch = globalThis.fetch
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementationOnce(async () => {
      throw new TypeError('Failed to fetch')
    })
    await openList()
    fireEvent.click(screen.getByRole('button', { name: 'Departments (1)' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('We couldn’t load the department information. Check your connection and try again.')
    spy.mockImplementation(realFetch)
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByText('Loading the department information…')).toBeInTheDocument()
    expect(await findCard('Mechanical Engineering')).toBeInTheDocument()
    spy.mockRestore()
  })

  it('keeps a department no longer in the files, and filters by degree and language', async () => {
    profile = { ...emptyProfileFields(), track: 'embassy', intendedLevel: 'bachelor' }
    saved.departments = [dept('ajou-e1-3', 'ajou'), dept('dong-eui-a1-4', 'dong-eui'), dept('ajou-x9-99', 'ajou')]
    await openList()
    await showDepartments()
    const gone = await findCard('No longer in the app’s department information')
    expect(within(gone).getByText('Saved as “ajou-x9-99” at Ajou University.')).toBeInTheDocument()
    const assoc = card('Dept. of Semiconductor Electronics Industry')
    await waitFor(() => expect(within(assoc).getByText('Listed for the University Track; your profile says Embassy Track')).toBeInTheDocument())
    expect(within(assoc).getByText('Associate degree; your profile says bachelor’s degree')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Degree'), { target: { value: 'associate' } })
    expect(screen.getAllByRole('article').map((a) => within(a).getByRole('heading').textContent)).toEqual(['Dept. of Semiconductor Electronics Industry'])
    fireEvent.change(screen.getByLabelText('Degree'), { target: { value: 'all' } })
    fireEvent.change(screen.getByLabelText('Language of teaching'), { target: { value: 'full' } })
    expect(screen.getByText('Nothing here matches these filters')).toBeInTheDocument()
  })

  it('compares two departments', async () => {
    saved.departments = [dept('ajou-e1-3', 'ajou'), dept('dong-eui-a1-4', 'dong-eui')]
    await openList()
    await showDepartments()
    await findCard('Mechanical Engineering')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Compare: Mechanical Engineering' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Compare: Dept. of Semiconductor Electronics Industry' }))
    fireEvent.click(screen.getByRole('button', { name: 'Show comparison' }))
    const compare = screen.getByRole('heading', { name: 'Comparing 2 departments' }).closest('section')!
    const field = (label: string) => within(compare).getByRole('heading', { level: 3, name: label }).closest('li')!
    expect(within(field('Degree')).getAllByRole('definition').map((d) => d.textContent)).toEqual(['Bachelor’s degree, 4 years', 'Associate degree, 2 years'])
    expect(within(field('Degree')).getAllByRole('term').map((d) => d.textContent)).toEqual([
      'Mechanical Engineering (Ajou University)',
      'Dept. of Semiconductor Electronics Industry (Dong-Eui Institute of Technology)',
    ])
  })
})
