import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryStore } from '../../storage/kv'
import type { Profile as DeviceProfile } from '../../storage/schema'
import { AppStore, getStore, setStore } from '../../storage/store'
import { session } from '../auth/session'
import { deadlineStore } from '../data/useDeadlines'
import { documentStore } from '../data/useDocuments'
import { PROFILE_MESSAGES } from '../data/useProfileRecord'
import { reminderRecordStore, reminderSettingsStore } from '../data/useReminders'
import { EMPTY_DEADLINES_SUMMARY, type DeadlinesSummary, type DeadlinesSummaryLoad } from '../data/useDeadlinesSummary'
import { EMPTY_DOCUMENTS_SUMMARY, type DocumentsSummary, type DocumentsSummaryLoad } from '../data/useDocumentsSummary'
import type { RemindersLoad } from '../data/useReminders'
import { EMPTY_ROADMAP_SUMMARY, type RoadmapSummary, type RoadmapSummaryLoad } from '../data/useRoadmapSummary'
import { EMPTY_SAVED_SUMMARY, type SavedSummary, type SavedSummaryLoad } from '../data/useSavedSummary'
import { PREVIEW_NOTICE } from '../domain/account'
import { emptyProfileFields, type ProfileFields } from '../domain/profile'
import type { Reminder } from '../domain/reminderPlan'
import { DEFAULT_REMINDER_SETTINGS, type ReminderSettings } from '../domain/reminders'

const repo = vi.hoisted(() => ({ getProfile: vi.fn(), updateProfile: vi.fn() }))
vi.mock('../data/profileRepository', async () => {
  const { ProfileValidationError } = await vi.importActual<typeof import('../data/profileRepository')>('../data/profileRepository')
  return { getProfile: repo.getProfile, updateProfile: repo.updateProfile, ProfileValidationError }
})
// The real repository module imports Firebase; the actual import above only needs its error class.
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))
vi.mock('../auth/actions', () => ({ startSession: vi.fn() }))

// The roadmap, saved-universities, reminders, documents and deadlines summaries, set by each test (loaded and empty
// unless a test says otherwise).
const records = vi.hoisted(() => ({
  roadmap: null as unknown as RoadmapSummaryLoad,
  saved: null as unknown as SavedSummaryLoad,
  reminders: null as unknown as RemindersLoad,
  documents: null as unknown as DocumentsSummaryLoad,
  deadlines: null as unknown as DeadlinesSummaryLoad,
  reloadRoadmap: vi.fn(),
  reloadSaved: vi.fn(),
  reloadReminders: vi.fn(),
  reloadDocuments: vi.fn(),
  reloadDeadlines: vi.fn(),
  zones: [] as string[],
}))
vi.mock('../data/useRoadmapSummary', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../data/useRoadmapSummary')>()),
  useRoadmapSummary: () => ({ load: records.roadmap, reload: records.reloadRoadmap }),
}))
vi.mock('../data/useSavedSummary', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../data/useSavedSummary')>()),
  useSavedSummary: () => ({ load: records.saved, reload: records.reloadSaved }),
}))
vi.mock('../data/useReminders', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../data/useReminders')>()),
  useReminders: (_uid: string, zone: string) => {
    records.zones.push(zone)
    return { load: records.reminders, reload: records.reloadReminders, actions: {} }
  },
}))
vi.mock('../data/useDocumentsSummary', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../data/useDocumentsSummary')>()),
  useDocumentsSummary: () => ({ load: records.documents, reload: records.reloadDocuments }),
}))
vi.mock('../data/useDeadlinesSummary', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../data/useDeadlinesSummary')>()),
  useDeadlinesSummary: () => ({ load: records.deadlines, reload: records.reloadDeadlines }),
}))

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
  const view = renderPage()
  ready(uid)
  await screen.findByRole('heading', { level: 2, name: 'What to do next' })
  return view
}

const section = (name: string | RegExp) => screen.getByRole('heading', { level: 2, name }).closest('section')!
const item = (name: string | RegExp) => screen.getByRole('heading', { level: 3, name }).closest('li')!
const nextTitles = () => within(section('What to do next')).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
/** The hero's tiles as [number, what it counts]. */
const heroTiles = (hero: HTMLElement) => [...hero.querySelectorAll('dl > div')].map((d) => [d.querySelector('dd')!.textContent, d.querySelector('dt')!.textContent])
/** A card's counts as [number, what it counts]. */
const counts = (card: HTMLElement) => [...card.querySelectorAll('dl > div')].map((d) => [d.querySelector('dd')!.textContent, d.querySelector('dt')!.textContent])

const ROADMAP: RoadmapSummary = {
  roadmap: { templateId: 'gksu-2027', title: '2027 GKS-U Master Checklist' },
  total: 40,
  completed: 12,
  requiredTotal: 30,
  requiredCompleted: 9,
  needsReview: 1,
  dueSoon: [
    { id: 'gksu-2027--passport', title: 'Get your passport', dueDate: '2026-12-20', status: 'in-progress' },
    { id: 'custom-abcdefghijkl', title: 'Ask a teacher for a recommendation', dueDate: '2026-12-28', status: 'not-started' },
  ],
  currentStage: 'documents',
}
const SAVED: SavedSummary = {
  universities: 3,
  departments: 1,
  shortlisted: 2,
  recent: [
    { kind: 'department', id: 'snu-physics', name: 'Physics', status: 'shortlisted' },
    { kind: 'university', id: 'snu', name: 'Seoul National University', status: 'researching' },
  ],
}

/** Reminders as the Reminders page works them out, loaded with these due now. */
const remindersLoaded = (current: Reminder[], settings: Partial<ReminderSettings> = {}): RemindersLoad => ({
  state: 'loaded',
  current,
  dismissed: [],
  history: [],
  settings: { ...DEFAULT_REMINDER_SETTINGS, ...settings },
  stored: null,
  zone: 'Asia/Kolkata',
  today: '2026-12-22',
})
const reminder = (id: string, p: Partial<Reminder>): Reminder => ({
  id,
  type: 'task-due',
  entityType: 'task',
  entityId: id.split('--').slice(2).join('--'),
  date: '2026-12-22',
  title: id,
  href: '/workspace/tasks/x',
  dueText: 'Due today',
  severity: 'soon',
  ...p,
})
const REMINDERS: Reminder[] = [
  reminder('document-expired--2026-12-01--custom-bbbbbbbbbbbb', {
    type: 'document-expired',
    entityType: 'document',
    title: 'Bank statement',
    href: '/workspace/documents/custom-bbbbbbbbbbbb',
    dueText: 'Expired on 1 December',
    severity: 'overdue',
  }),
  reminder('task-due--2026-12-22--gksu-2027--passport', { title: 'Get your passport', href: '/workspace/tasks/gksu-2027--passport' }),
  reminder('official-date-changed--2026-12-24--official--u27-topik-certificate', {
    type: 'official-date-changed',
    entityType: 'deadline',
    title: 'Send a new TOPIK 5 or 6 certificate',
    href: '/workspace/deadlines/official--u27-topik-certificate',
    dueText: 'Official date changed to 24 December 2026',
    severity: 'changed',
  }),
  reminder('deadline-due--2026-12-25--custom-aaaaaaaaaaaa', {
    type: 'deadline-due',
    entityType: 'deadline',
    title: 'Ask for the letter',
    href: '/workspace/deadlines/custom-aaaaaaaaaaaa',
    dueText: 'Due in 3 days',
  }),
]
const DOCUMENTS: DocumentsSummary = {
  tracked: 12,
  ready: 4,
  inProgress: 3,
  notStarted: 4,
  needsRenewal: 1,
  required: 8,
  requiredReady: 3,
  expiring: [
    { id: 'custom-bbbbbbbbbbbb', name: 'Bank statement', expiryDate: '2026-12-01', expired: true, text: 'Expired on 1 December' },
    { id: 'gksu-2027--passport', name: 'Passport', expiryDate: '2027-02-10', expired: false, text: 'Expires in 50 days' },
  ],
}
const DEADLINES: DeadlinesSummary = {
  total: 5,
  active: 4,
  officialActive: 2,
  overdue: 1,
  upcoming: [
    { id: 'official--u27-topik-certificate', title: 'Send a new TOPIK 5 or 6 certificate', kind: 'official', dueText: 'Due in 2 days', when: '24 December 2026', changed: false },
    { id: 'custom-aaaaaaaaaaaa', title: 'Ask for the letter', kind: 'personal', dueText: 'Due in 3 days', when: '25 December 2026, 18:00 GMT+5:30', changed: false },
    { id: 'custom-bbbbbbbbbbbb', title: 'First draft done', kind: 'milestone', dueText: 'Due in 9 days', when: '31 December 2026', changed: false },
  ],
}

beforeEach(() => {
  vi.clearAllMocks()
  records.roadmap = { state: 'loaded', summary: EMPTY_ROADMAP_SUMMARY }
  records.saved = { state: 'loaded', summary: EMPTY_SAVED_SUMMARY }
  records.reminders = remindersLoaded([])
  records.documents = { state: 'loaded', summary: EMPTY_DOCUMENTS_SUMMARY }
  records.deadlines = { state: 'loaded', summary: EMPTY_DEADLINES_SUMMARY }
  records.zones = []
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
    const nav = screen.getByRole('navigation', { name: 'Workspace' })
    expect(within(nav).getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Roadmap' })).not.toHaveAttribute('aria-current')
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

  it('starts reading documents, deadlines and reminders alongside the profile, not after it', async () => {
    const stores = [documentStore, deadlineStore, reminderSettingsStore, reminderRecordStore]
    const spies = stores.map((store) => vi.spyOn(store, 'ensure').mockImplementation(() => {}))
    repo.getProfile.mockReturnValue(new Promise(() => {}))
    renderPage()
    ready('alice')
    expect(await screen.findByText('Opening your workspace…')).toBeInTheDocument()
    for (const spy of spies) expect(spy).toHaveBeenCalledWith('alice')
    for (const spy of spies) spy.mockRestore()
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
  it('shows the sections in order, each with a useful empty state', async () => {
    await openDashboard()
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Your GKS plan',
      'What to do next',
      'Reminders',
      'Upcoming official dates',
      'My roadmap',
      'My universities',
      'My documents',
      'My deadlines',
      'Your details',
      'Continue in the guides',
    ])

    const welcome = section('Your GKS plan')
    expect(within(welcome).getByText('Add your programme, GKS year and stage to see dates and guides for you.')).toBeInTheDocument()
    expect(within(welcome).getByRole('link', { name: 'Edit profile' })).toHaveAttribute('href', '/workspace/profile')
    expect(heroTiles(welcome)).toEqual([
      ['0 of 14', 'details filled in'],
      ['Add programme and year', 'to see official dates'],
    ])

    expect(nextTitles()).toEqual(['Add your GKS plan details', 'Save universities you’re considering', 'Compare the two tracks'])
    expect(within(section('What to do next')).getByRole('list', { name: 'Next steps' })).toBeInTheDocument()
    expect(within(item('Add your GKS plan details')).getByText('Your dashboard uses your programme, GKS year and stage to pick dates and guides.')).toBeInTheDocument()
    expect(within(item('Add your GKS plan details')).getByRole('link', { name: 'Open my profile' })).toHaveAttribute('href', '/workspace/profile')
    expect(within(item('Save universities you’re considering')).getByText('You haven’t saved any universities or departments yet.')).toBeInTheDocument()
    expect(within(item('Save universities you’re considering')).getByRole('link', { name: 'University Explorer' })).toHaveAttribute('href', '/universities')
    expect(within(item('Compare the two tracks')).getByText('You haven’t chosen a track yet.')).toBeInTheDocument()
    expect(within(item('Compare the two tracks')).getByRole('link', { name: 'Embassy vs University Track' })).toHaveAttribute('href', '/tracks')

    const dates = section('Upcoming official dates')
    expect(within(dates).getByText('Choose your programme and GKS year in your profile to see official dates.')).toBeInTheDocument()
    expect(within(dates).getByRole('link', { name: 'Open my profile' })).toHaveAttribute('href', '/workspace/profile')
    expect(within(dates).queryByText('Official')).not.toBeInTheDocument()

    const roadmap = section('My roadmap')
    expect(within(roadmap).getByText('Your own task list from the 2027 GKS-U Master Checklist, with statuses, due dates and notes.')).toBeInTheDocument()
    expect(within(roadmap).getByText('It needs Undergraduate (GKS-U) and GKS year 2027 in your profile.')).toBeInTheDocument()
    expect(within(roadmap).getByRole('link', { name: 'Open my profile' })).toHaveAttribute('href', '/workspace/profile')
    expect(within(roadmap).queryByRole('link', { name: 'Create your roadmap' })).not.toBeInTheDocument()

    const universities = section('My universities')
    expect(within(universities).getByText('Nothing saved yet')).toBeInTheDocument()
    expect(within(universities).getByRole('link', { name: 'University Explorer' })).toHaveAttribute('href', '/universities')

    expect(within(welcome).getByRole('link', { name: 'Reminders' })).toHaveAttribute('href', '/workspace/reminders')
    const reminders = section('Reminders')
    expect(within(reminders).getByText('Nothing due right now')).toBeInTheDocument()
    expect(within(reminders).getByRole('link', { name: 'Open reminders' })).toHaveAttribute('href', '/workspace/reminders')

    const documents = section('My documents')
    expect(within(documents).getByText('No documents tracked yet')).toBeInTheDocument()
    expect(within(documents).getByRole('link', { name: 'Start your document list' })).toHaveAttribute('href', '/workspace/documents')

    const deadlines = section('My deadlines')
    expect(within(deadlines).getByText('No deadlines yet')).toBeInTheDocument()
    expect(within(deadlines).getByRole('link', { name: 'Add an official date' })).toHaveAttribute('href', '/workspace/deadlines')

    const details = section('Your details')
    expect(within(details).getByText('0 of 14 details filled in')).toBeInTheDocument()
    expect(within(details).getByText('Still empty')).toBeInTheDocument()
    expect(within(details).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Programme', 'GKS year', 'Degree level', 'Track', 'and 10 more'])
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
    // The 3rd round is under way; the next date to come is the TOPIK certificate on 24 December. No roadmap: no task count.
    expect(heroTiles(welcome)).toEqual([
      ['14 of 14', 'details filled in'],
      ['In 2 days', 'next official date'],
    ])
  })

  it('shows only the plan details that are filled in, without a name', async () => {
    await openDashboard({ intendedYear: 2028, track: 'university' })
    const welcome = section('Your GKS plan')
    expect(within(welcome).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['GKS year: 2028 GKS', 'Track: University Track'])
  })

  it('suggests the stage’s next steps from Start Here, marked as our guidance', async () => {
    await openDashboard(FULL)
    // A 2027 GKS-U plan without a roadmap yet, and nothing saved: those come first and last.
    expect(nextTitles()).toEqual(['Create your roadmap', 'Next for “Waiting for results”', 'Save universities you’re considering'])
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
    expect(within(details).queryByText('Still empty')).not.toBeInTheDocument()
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

describe('DashboardPage: the roadmap and saved universities', () => {
  const PLAN_2027: Partial<ProfileFields> = { displayName: 'Alice', programme: 'gks-u', intendedYear: 2027, track: 'embassy', stage: 'documents', timezone: 'Asia/Kolkata' }

  it('says each card is opening while its records are read, and suggests nothing from them yet', async () => {
    records.roadmap = { state: 'loading' }
    records.saved = { state: 'loading' }
    await openDashboard(PLAN_2027)
    expect(within(section('My roadmap')).getByRole('status')).toHaveTextContent('Opening your roadmap…')
    expect(within(section('My universities')).getByRole('status')).toHaveTextContent('Opening your saved universities…')
    expect(nextTitles()).toEqual(['Next for “Organizing documents”'])
    expect(heroTiles(section('Hello, Alice')).map(([, label]) => label)).toEqual(['details filled in', 'next official date'])
  })

  it('explains a failed read in its own card, with “Try again”, and keeps the rest of the dashboard', async () => {
    records.roadmap = { state: 'error', message: 'Your roadmap couldn’t be opened.' }
    records.saved = { state: 'error', message: 'Your saved universities couldn’t be opened.' }
    await openDashboard(PLAN_2027)
    const roadmap = section('My roadmap')
    expect(within(roadmap).getByRole('alert')).toHaveTextContent('Your roadmap couldn’t be opened.')
    await userEvent.setup().click(within(roadmap).getByRole('button', { name: 'Try again' }))
    expect(records.reloadRoadmap).toHaveBeenCalledTimes(1)
    const universities = section('My universities')
    expect(within(universities).getByRole('alert')).toHaveTextContent('Your saved universities couldn’t be opened.')
    await userEvent.setup().click(within(universities).getByRole('button', { name: 'Try again' }))
    expect(records.reloadSaved).toHaveBeenCalledTimes(1)
    expect(section('Upcoming official dates')).toBeInTheDocument()
    expect(nextTitles()).toEqual(['Next for “Organizing documents”'])
  })

  it('offers to create the roadmap for a 2027 GKS-U plan', async () => {
    await openDashboard(PLAN_2027)
    expect(within(section('My roadmap')).getByRole('link', { name: 'Create your roadmap' })).toHaveAttribute('href', '/workspace/roadmap')
    const tile = item('Create your roadmap')
    expect(within(tile).getByText('You plan to apply for 2027 GKS-U and haven’t made a roadmap yet.')).toBeInTheDocument()
    expect(within(tile).getByRole('link', { name: 'Open my roadmap' })).toHaveAttribute('href', '/workspace/roadmap')
  })

  it('shows the roadmap’s counts and the tasks due soonest, marking one that is overdue', async () => {
    records.roadmap = { state: 'loaded', summary: ROADMAP }
    await openDashboard(PLAN_2027)
    expect(heroTiles(section('Hello, Alice'))).toEqual([
      ['6 of 14', 'details filled in'],
      ['In 2 days', 'next official date'],
      ['12 of 40', 'tasks completed'],
    ])
    const card = section('My roadmap')
    expect(within(card).getByText('2027 GKS-U Master Checklist')).toBeInTheDocument()
    expect(counts(card)).toEqual([
      ['12 of 40', 'tasks completed'],
      ['9 of 30', 'required tasks completed'],
      ['1', 'task to review'],
    ])
    expect(within(card).getByRole('heading', { level: 3, name: 'Due soon' })).toBeInTheDocument()
    const passport = within(card).getByRole('link', { name: /^Get your passport/ })
    expect(passport).toHaveAttribute('href', '/workspace/tasks/gksu-2027--passport')
    expect(within(passport).getByText('Due 20 December 2026')).toBeInTheDocument()
    expect(within(passport).getByText('Overdue')).toBeInTheDocument()
    expect(within(passport).getByText('In progress')).toBeInTheDocument()
    const letter = within(card).getByRole('link', { name: /^Ask a teacher/ })
    expect(letter).toHaveAttribute('href', '/workspace/tasks/custom-abcdefghijkl')
    expect(within(letter).getByText('Due 28 December 2026')).toBeInTheDocument()
    expect(within(letter).queryByText('Overdue')).not.toBeInTheDocument()
    expect(within(card).getByRole('link', { name: 'Open my roadmap' })).toHaveAttribute('href', '/workspace/roadmap')

    // The task due soonest is the first thing to do.
    expect(nextTitles()[0]).toBe('Get your passport')
    const tile = item('Get your passport')
    expect(within(tile).getByText('Your due date: 20 December 2026.')).toBeInTheDocument()
    expect(within(tile).getByText('In progress')).toBeInTheDocument()
    expect(within(tile).getByText('Overdue')).toBeInTheDocument()
    expect(within(tile).getByRole('link', { name: 'Open task' })).toHaveAttribute('href', '/workspace/tasks/gksu-2027--passport')
  })

  it('marks a task due soonest as overdue only once its date has passed', async () => {
    records.roadmap = { state: 'loaded', summary: { ...ROADMAP, dueSoon: [ROADMAP.dueSoon[1]] } }
    await openDashboard(PLAN_2027)
    expect(within(item('Ask a teacher for a recommendation')).getByText('Your due date: 28 December 2026.')).toBeInTheDocument()
    expect(within(item('Ask a teacher for a recommendation')).queryByText('Overdue')).not.toBeInTheDocument()
    expect(within(item('Ask a teacher for a recommendation')).getByText('Not started')).toBeInTheDocument()
  })

  it('without due dates, says where to carry on in the roadmap', async () => {
    records.roadmap = { state: 'loaded', summary: { ...ROADMAP, dueSoon: [] } }
    await openDashboard(PLAN_2027)
    expect(within(section('My roadmap')).queryByRole('heading', { name: 'Due soon' })).not.toBeInTheDocument()
    expect(within(item('Continue your roadmap')).getByText('Your first stage with open tasks: “Collect, translate and authenticate documents”.')).toBeInTheDocument()
  })

  it('shows what is saved, the latest with their status, and suggests comparing the shortlist', async () => {
    records.saved = { state: 'loaded', summary: SAVED }
    await openDashboard(PLAN_2027)
    const card = section('My universities')
    expect(counts(card)).toEqual([
      ['3', 'universities'],
      ['1', 'department'],
      ['2', 'shortlisted'],
    ])
    expect(within(card).getByRole('heading', { level: 3, name: 'Recently changed' })).toBeInTheDocument()
    expect(within(card).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['PhysicsDepartmentShortlisted', 'Seoul National UniversityUniversityResearching'])
    expect(within(card).getByRole('link', { name: 'Open my universities' })).toHaveAttribute('href', '/workspace/universities')
    expect(within(item('Compare your shortlist')).getByText('You’ve marked 2 as Shortlisted.')).toBeInTheDocument()
    expect(nextTitles()).not.toContain('Save universities you’re considering')
  })

  it('shows counts, never a score or percentage, with everything filled in', async () => {
    records.roadmap = { state: 'loaded', summary: ROADMAP }
    records.saved = { state: 'loaded', summary: SAVED }
    await openDashboard(FULL)
    expect(document.body.textContent).not.toMatch(/%|score|readiness|streak/i)
  })
})

describe('DashboardPage: reminders, documents and deadlines', () => {
  const PLAN_2027: Partial<ProfileFields> = { displayName: 'Alice', programme: 'gks-u', intendedYear: 2027, track: 'embassy', stage: 'documents', timezone: 'Asia/Kolkata' }

  it('counts the reminders due by the bell, which opens the Reminders page', async () => {
    records.reminders = remindersLoaded(REMINDERS)
    await openDashboard(PLAN_2027)
    expect(within(section('Hello, Alice')).getByRole('link', { name: 'Reminders: 4 due' })).toHaveAttribute('href', '/workspace/reminders')
    // Days are counted in the profile's zone.
    expect(records.zones.at(-1)).toBe('Asia/Kolkata')
  })

  it('counts days in the device’s zone when the profile’s is unknown', async () => {
    await openDashboard({ ...PLAN_2027, timezone: 'Mars/Olympus_Mons' })
    expect(records.zones.at(-1)).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone)
  })

  it('shows the first three reminders, each linked to its record, and the way to the rest', async () => {
    records.reminders = remindersLoaded(REMINDERS)
    await openDashboard(PLAN_2027)
    const card = section('Reminders')
    const links = within(card).getAllByRole('link')
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/workspace/documents/custom-bbbbbbbbbbbb',
      '/workspace/tasks/gksu-2027--passport',
      '/workspace/deadlines/official--u27-topik-certificate',
      '/workspace/reminders',
    ])
    expect(within(links[0]).getByText('Bank statement')).toBeInTheDocument()
    expect(within(links[0]).getByText('Expired on 1 December')).toBeInTheDocument()
    expect(within(links[0]).getByText('Document')).toBeInTheDocument()
    expect(within(links[1]).getByText('Task')).toBeInTheDocument()
    expect(within(links[2]).getByText('Official date changed to 24 December 2026')).toBeInTheDocument()
    expect(within(links[2]).getByText('Official')).toBeInTheDocument()
    expect(within(card).getByText('And 1 more.')).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: 'Open reminders' })).toBeInTheDocument()
  })

  it('says when reminders are off or paused', async () => {
    records.reminders = remindersLoaded([], { inAppEnabled: false })
    const view = await openDashboard(PLAN_2027)
    expect(within(section('Reminders')).getByText('Reminders are off.')).toBeInTheDocument()
    expect(within(section('Reminders')).getByRole('link', { name: 'Reminder settings' })).toHaveAttribute('href', '/workspace/reminders')
    view.unmount()
    records.reminders = remindersLoaded([], { pausedUntil: '2027-01-10' })
    await openDashboard(PLAN_2027)
    expect(within(section('Reminders')).getByText('Reminders are paused until the end of 10 January 2027.')).toBeInTheDocument()
  })

  it('shows the counts of documents, the expiry dates coming up or passed, and the way in', async () => {
    records.documents = { state: 'loaded', summary: DOCUMENTS }
    await openDashboard(PLAN_2027)
    const card = section('My documents')
    expect(within(card).getByText('12 tracked')).toBeInTheDocument()
    expect(counts(card)).toEqual([
      ['3 of 8', 'required ready'],
      ['4', 'ready'],
      ['3', 'in progress'],
      ['4', 'not started'],
      ['1', 'need renewal'],
    ])
    expect(within(card).getByText('Ready means ready by your own check. It is not a check by NIIED, an embassy or a university.')).toBeInTheDocument()
    expect(within(card).getByRole('heading', { level: 3, name: 'Expiry dates' })).toBeInTheDocument()
    const statement = within(card).getByRole('link', { name: /^Bank statement/ })
    expect(statement).toHaveAttribute('href', '/workspace/documents/custom-bbbbbbbbbbbb')
    expect(within(statement).getByText('Expired on 1 December')).toBeInTheDocument()
    expect(within(within(card).getByRole('link', { name: /^Passport/ })).getByText('Expires in 50 days')).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: 'Open my documents' })).toHaveAttribute('href', '/workspace/documents')
  })

  it('shows the next deadlines, labelled Official, Personal or Milestone, the counts and the way in', async () => {
    records.deadlines = { state: 'loaded', summary: DEADLINES }
    await openDashboard(PLAN_2027)
    const card = section('My deadlines')
    expect(counts(card)).toEqual([
      ['4', 'active'],
      ['2', 'official'],
      ['1', 'overdue'],
    ])
    expect(within(card).getByRole('heading', { level: 3, name: 'Coming up' })).toBeInTheDocument()
    const topik = within(card).getByRole('link', { name: /^Send a new TOPIK/ })
    expect(topik).toHaveAttribute('href', '/workspace/deadlines/official--u27-topik-certificate')
    expect(within(topik).getByText('Official')).toBeInTheDocument()
    expect(within(topik).getByText('Due in 2 days')).toBeInTheDocument()
    expect(within(topik).getByText('24 December 2026')).toBeInTheDocument()
    expect(within(within(card).getByRole('link', { name: /^Ask for the letter/ })).getByText('Personal')).toBeInTheDocument()
    expect(within(within(card).getByRole('link', { name: /^First draft done/ })).getByText('Milestone')).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: 'Open my deadlines' })).toHaveAttribute('href', '/workspace/deadlines')
  })

  it('says each card is opening while its records are read', async () => {
    records.reminders = { state: 'loading' }
    records.documents = { state: 'loading' }
    records.deadlines = { state: 'loading' }
    await openDashboard(PLAN_2027)
    expect(within(section('Reminders')).getByRole('status')).toHaveTextContent('Opening your reminders…')
    expect(within(section('My documents')).getByRole('status')).toHaveTextContent('Opening your documents…')
    expect(within(section('My deadlines')).getByRole('status')).toHaveTextContent('Opening your deadlines…')
    expect(within(section('Hello, Alice')).getByRole('link', { name: 'Reminders' })).toBeInTheDocument()
  })

  it('explains a failed read in its own card, with “Try again”, and keeps the rest of the dashboard', async () => {
    records.reminders = { state: 'error', message: 'Your reminders couldn’t be opened.' }
    records.documents = { state: 'error', message: 'Your documents couldn’t be opened.' }
    records.deadlines = { state: 'error', message: 'Your deadlines couldn’t be opened.' }
    await openDashboard(PLAN_2027)
    const user = userEvent.setup()
    for (const [name, message, reload] of [
      ['Reminders', 'Your reminders couldn’t be opened.', records.reloadReminders],
      ['My documents', 'Your documents couldn’t be opened.', records.reloadDocuments],
      ['My deadlines', 'Your deadlines couldn’t be opened.', records.reloadDeadlines],
    ] as const) {
      const card = section(name)
      expect(within(card).getByRole('alert')).toHaveTextContent(message)
      await user.click(within(card).getByRole('button', { name: 'Try again' }))
      expect(reload).toHaveBeenCalledTimes(1)
    }
    expect(section('My roadmap')).toBeInTheDocument()
    expect(section('Upcoming official dates')).toBeInTheDocument()
  })

  it('shows counts, never a score or percentage, with everything filled in', async () => {
    records.roadmap = { state: 'loaded', summary: ROADMAP }
    records.saved = { state: 'loaded', summary: SAVED }
    records.reminders = remindersLoaded(REMINDERS)
    records.documents = { state: 'loaded', summary: DOCUMENTS }
    records.deadlines = { state: 'loaded', summary: DEADLINES }
    await openDashboard(FULL)
    expect(document.body.textContent).not.toMatch(/%|score|readiness|streak/i)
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
    expect(screen.queryByText(/Alice|^2027 GKS$/)).not.toBeInTheDocument()
    await act(async () => answer(stored({ displayName: 'Bob' })))
    expect(await screen.findByRole('heading', { name: 'Hello, Bob' })).toBeInTheDocument()
    expect(screen.queryByText(/Alice|^2027 GKS$/)).not.toBeInTheDocument()
  })
})
