import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GKSU_2027_TIMELINE } from '../../content/gksu-2027/timeline'
import { UNIVERSITIES } from '../../content/universities'
import type { StoredDocument } from '../data/documentRepository'
import { PREVIEW_NOTICE } from '../domain/account'
import type { DeadlineFields } from '../domain/deadlines'
import { deadlineFromEvent } from '../domain/officialDeadlines'
import { emptyProfileFields, type ProfileFields } from '../domain/profile'
import type { TaskFields } from '../domain/tasks'
import type { FakeDeadlineState } from './deadlines/fakeRepository.testkit'
import { storedDeadline } from './deadlines/fakeRepository.testkit'
import type { FakeState } from './roadmap/fakeRepository.testkit'
import { storedTask } from './roadmap/fakeRepository.testkit'

// The page reaches Firestore only through the repositories, replaced here by fakes kept in memory.
const fake = vi.hoisted(() => ({
  deadlines: { deadlines: new Map(), clock: 1000, nextId: 1 } as unknown as FakeDeadlineState,
  roadmap: { roadmaps: new Map(), tasks: new Map(), clock: 1000, nextId: 1 } as unknown as FakeState,
  documents: [] as unknown[],
  profile: null as Record<string, unknown> | null,
  failDeadlines: 0,
}))
vi.mock('../data/deadlineRepository', async () => {
  const actual = await vi.importActual<typeof import('../data/deadlineRepository')>('../data/deadlineRepository')
  const { fakeDeadlineRepository } = await import('./deadlines/fakeRepository.testkit')
  const repo = fakeDeadlineRepository(fake.deadlines, actual)
  const load = repo.loadDeadlines
  return {
    ...repo,
    loadDeadlines: vi.fn(async (uid: string) => {
      if (fake.failDeadlines > 0) {
        fake.failDeadlines--
        throw Object.assign(new Error('unavailable'), { name: 'FirebaseError', code: 'unavailable' })
      }
      return load(uid)
    }),
  }
})
vi.mock('../data/taskRepository', async () => {
  const actual = await vi.importActual<typeof import('../data/taskRepository')>('../data/taskRepository')
  const { fakeRepository } = await import('./roadmap/fakeRepository.testkit')
  return fakeRepository(fake.roadmap, actual)
})
vi.mock('../data/documentRepository', async () => {
  const actual = await vi.importActual<typeof import('../data/documentRepository')>('../data/documentRepository')
  return { ...actual, loadDocuments: vi.fn(async () => fake.documents) }
})
vi.mock('../data/profileRepository', async () => {
  const { ProfileValidationError } = await vi.importActual<typeof import('../data/profileRepository')>('../data/profileRepository')
  return { getProfile: vi.fn(async () => (fake.profile ? { ...fake.profile } : null)), updateProfile: vi.fn(), ProfileValidationError }
})
vi.mock('./deadlines/download', () => ({ downloadCalendar: vi.fn() }))
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))
vi.mock('../auth/actions', () => ({ startSession: vi.fn() }))

const alice = { uid: 'alice', email: 'alice@example.com', emailVerified: true }
const PROFILE: Partial<ProfileFields> = { programme: 'gks-u', intendedYear: 2027, track: 'embassy', citizenshipCountry: 'IN', timezone: 'Asia/Kolkata' }

function setProfile(p: Partial<ProfileFields>) {
  fake.profile = { ...emptyProfileFields(), schemaVersion: 1, noticeVersion: '2026-12-30', createdAt: 't0', updatedAt: 't0', ...p }
}

const event = (id: string) => GKSU_2027_TIMELINE.find((e) => e.id === id)!
const official = (id: string, p: Partial<DeadlineFields> = {}) => {
  const fields = { ...deadlineFromEvent(event(id)), ...p }
  fake.deadlines.deadlines.set(`official--${id}`, storedDeadline(`official--${id}`, fields))
}
const own = (id: string, p: Partial<DeadlineFields> = {}) => {
  const fields: DeadlineFields = {
    kind: 'personal',
    title: `Own ${id}`,
    description: null,
    dueDate: '2027-01-20',
    dueTime: null,
    timezone: 'Asia/Kolkata',
    eventId: null,
    sourceId: null,
    programme: null,
    applicationYear: null,
    track: null,
    countryCode: null,
    institutionId: null,
    relatedTaskId: null,
    relatedDocumentId: null,
    status: 'active',
    reminderEnabled: true,
    ...p,
  }
  fake.deadlines.deadlines.set(`custom-${id.padEnd(12, '0')}`, storedDeadline(`custom-${id.padEnd(12, '0')}`, fields))
}
const task = (id: string, title: string) => {
  const fields: TaskFields = {
    roadmapId: null,
    templateItemId: null,
    templateHash: null,
    origin: 'custom',
    title,
    description: null,
    stage: 'documents',
    requirement: 'personal',
    needsReview: false,
    status: 'not-started',
    priority: null,
    startDate: null,
    dueDate: null,
    notApplicableReason: null,
    privateNote: null,
  }
  fake.roadmap.tasks.set(id, storedTask(id, fields))
}

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

/** A fresh page and session (the session and the records live in modules), opened for Alice. */
async function open(state?: { notice: string }) {
  cleanup()
  vi.resetModules()
  const { MyDeadlinesPage } = await import('./MyDeadlinesPage')
  const { session } = await import('../auth/session')
  const repo = await import('../data/deadlineRepository')
  const { downloadCalendar } = await import('./deadlines/download')
  const router = createMemoryRouter(
    [
      { path: '/workspace/deadlines', element: <MyDeadlinesPage /> },
      { path: '/workspace/deadlines/:deadlineId', element: <h1>Deadline page</h1> },
      { path: '/workspace/profile', element: <h1>Profile page</h1> },
      { path: '/workspace', element: <h1>Overview</h1> },
      { path: '/account', element: <h1>Account</h1> },
    ],
    { initialEntries: [{ pathname: '/workspace/deadlines', state }] },
  )
  render(<RouterProvider router={router} />)
  act(() => {
    session.userChanged(alice)
    session.setupSucceeded('alice')
  })
  await waitFor(() => expect(screen.queryByText('Opening your deadlines…')).not.toBeInTheDocument())
  return { router, repo, session, downloadCalendar: vi.mocked(downloadCalendar) }
}

const listSection = () => screen.getByRole('heading', { level: 2, name: 'Your deadlines' }).closest('section')!
const officialCard = () => screen.getByRole('heading', { name: 'Add an official date' }).closest('section')!
const ownForm = () => screen.getByRole('form', { name: 'Add your own deadline' })
const group = (name: RegExp) => screen.getByRole('heading', { level: 3, name }).closest('section')!

beforeEach(() => {
  vi.clearAllMocks()
  // 6 December 2026, 12:00 in India.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-06T12:00:00+05:30'))
  setOnline(true)
  fake.deadlines.deadlines = new Map()
  fake.deadlines.clock = 1000
  fake.deadlines.nextId = 1
  fake.roadmap.roadmaps = new Map()
  fake.roadmap.tasks = new Map()
  fake.documents = []
  fake.failDeadlines = 0
  setProfile(PROFILE)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('My deadlines', () => {
  it('shows the header, the tabs and the preview notice, and the gate until signed in', async () => {
    const { session } = await open()
    expect(screen.getByRole('heading', { level: 1, name: 'My deadlines' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Workspace' })).toBeInTheDocument()
    expect(screen.getByText(PREVIEW_NOTICE)).toBeInTheDocument()
    act(() => session.userChanged(null))
    expect(screen.getByRole('heading', { name: 'Sign in to open your workspace' })).toBeInTheDocument()
  })

  it('says when the deadlines can’t be read, and reads again on Try again', async () => {
    fake.failDeadlines = 1
    await open()
    expect(screen.getByRole('alert')).toHaveTextContent('We couldn’t open your deadlines. Check your connection and try again.')
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Your deadlines' })).toBeInTheDocument()
  })

  it('starts empty, with the official dates the app can add for the profile', async () => {
    await open()
    expect(within(listSection()).getByText('No active deadlines')).toBeInTheDocument()
    expect(screen.getByText('active deadlines').previousSibling).toHaveTextContent('0')
    expect(screen.queryByText('overdue')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Download all/ })).not.toBeInTheDocument()
    const card = officialCard()
    expect(within(card).getByText(/From the app’s verified 2027 GKS-U timeline/)).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: 'See the timeline' })).toHaveAttribute('href', '/timeline')
    const items = within(within(card).getByRole('list', { name: 'Official dates you can add' })).getAllByRole('heading', { level: 3 })
    expect(items.map((h) => h.textContent)).toEqual([
      '3rd round: universities evaluate Embassy Track candidates',
      '3rd-round results (universities)',
      'Send a new TOPIK 5 or 6 certificate',
      'Choose your final university on My Page',
      'Final graduation documents to NIIED',
      'Final results',
    ])
    const choice = within(card).getByRole('heading', { name: 'Choose your final university on My Page' }).closest('li')!
    expect(within(choice).getByText('Official')).toBeInTheDocument()
    expect(within(choice).getByText('Embassy Track')).toBeInTheDocument()
    expect(within(choice).getByText('Source: NIIED notice of 2 Dec 2026')).toBeInTheDocument()
    expect(within(choice).getByText('29 December 2026, 18:00 Korea time (KST)')).toBeInTheDocument()
    expect(within(choice).getByText('Your time: 29 December, 14:30')).toBeInTheDocument()
    expect(within(choice).getByText('For: Candidates accepted in the 3rd round')).toBeInTheDocument()
    expect(within(card).getByRole('heading', { name: 'Final results' }).closest('li')).toHaveTextContent('Tentative')
  })

  it('adds an official date with one tap; it then leaves the choices and shows in the list', async () => {
    const { repo } = await open()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Add: “Choose your final university on My Page”' }))
    expect(await within(officialCard()).findByText('“Choose your final university on My Page” added to your deadlines.')).toBeInTheDocument()
    expect(repo.addOfficialDeadline).toHaveBeenCalledTimes(1)
    expect(within(officialCard()).getByRole('link', { name: 'Open “Choose your final university on My Page”' })).toHaveAttribute(
      'href',
      '/workspace/deadlines/official--u27-final-choice',
    )
    expect(screen.queryByRole('button', { name: 'Add: “Choose your final university on My Page”' })).not.toBeInTheDocument()
    expect(fake.deadlines.deadlines.get('official--u27-final-choice')).toMatchObject({ kind: 'official', dueDate: '2026-12-29', dueTime: '18:00', timezone: 'Asia/Seoul' })
    const later = group(/^Later/)
    expect(within(later).getByRole('link', { name: 'Choose your final university on My Page' })).toHaveAttribute('href', '/workspace/deadlines/official--u27-final-choice')
    expect(screen.getByText('official dates').previousSibling).toHaveTextContent('1')
  })

  it('asks for the programme and GKS year before offering official dates, and says when all are followed', async () => {
    setProfile({ ...PROFILE, programme: null })
    await open()
    expect(within(officialCard()).getByText('Choose your programme and GKS year in your profile to add official dates.')).toBeInTheDocument()
    expect(within(officialCard()).getByRole('link', { name: 'Open my profile' })).toHaveAttribute('href', '/workspace/profile')

    setProfile(PROFILE)
    for (const id of ['u27-embassy-round3', 'u27-embassy-round3-results', 'u27-topik-certificate', 'u27-final-choice', 'u27-graduation-documents', 'u27-final-results']) official(id)
    await open()
    expect(within(officialCard()).getByText('You follow every upcoming official date the app has for 2027 GKS-U.')).toBeInTheDocument()
  })

  it('groups deadlines: overdue, this week, later, then done and dismissed in a fold; with counts', async () => {
    own('over', { title: 'Overdue one', dueDate: '2026-12-01' })
    own('week', { title: 'This week one', dueDate: '2026-12-10', kind: 'milestone' })
    own('later', { title: 'Later one', dueDate: '2027-02-01' })
    own('done', { title: 'Done one', status: 'completed' })
    own('gone', { title: 'Dismissed one', status: 'dismissed' })
    official('u27-final-results')
    await open()
    expect(within(group(/^Overdue/)).getByRole('heading')).toHaveTextContent('Overdue (1)')
    const overdue = within(group(/^Overdue/)).getByRole('link', { name: 'Overdue one' }).closest('li')!
    expect(within(overdue).getByText('Overdue')).toBeInTheDocument()
    expect(within(overdue).getByText('Personal')).toBeInTheDocument()
    expect(within(overdue).getByText('1 December 2026')).toBeInTheDocument()
    const week = within(group(/^This week/)).getByRole('link', { name: 'This week one' }).closest('li')!
    expect(within(week).getByText('Milestone')).toBeInTheDocument()
    expect(within(week).getByText('In 4 days')).toBeInTheDocument()
    expect(within(group(/^Later/)).getAllByRole('link').map((l) => l.textContent)).toEqual(['Final results', 'Later one'])
    const results = within(group(/^Later/)).getByRole('link', { name: 'Final results' }).closest('li')!
    expect(within(results).getByText('Official')).toBeInTheDocument()
    expect(within(results).getByText('7 January 2027')).toBeInTheDocument()
    expect(within(results).getByText('Your time: until 7 January, 20:29')).toBeInTheDocument()
    const fold = screen.getByText('Done and dismissed (2)').closest('details')!
    expect(fold).not.toHaveAttribute('open')
    expect(within(fold).getByText('Done', { selector: 'span' })).toBeInTheDocument()
    expect(within(fold).getByText('Dismissed')).toBeInTheDocument()
    expect(screen.getByText('active deadlines').previousSibling).toHaveTextContent('4')
    expect(screen.getByText('official dates').previousSibling).toHaveTextContent('1')
    expect(screen.getByText('overdue').previousSibling).toHaveTextContent('1')
  })

  it('flags an official date the timeline has changed or dropped', async () => {
    official('u27-final-choice', { dueDate: '2026-12-28' })
    official('u27-guideline', { dueDate: '2027-02-01', eventId: 'u27-gone', title: 'Gone event' })
    fake.deadlines.deadlines.set('official--u27-gone', { ...fake.deadlines.deadlines.get('official--u27-guideline')!, id: 'official--u27-gone' })
    fake.deadlines.deadlines.delete('official--u27-guideline')
    await open()
    expect(within(listSection()).getByRole('link', { name: 'Choose your final university on My Page' }).closest('li')).toHaveTextContent('Official date changed')
    expect(within(listSection()).getByRole('link', { name: 'Gone event' }).closest('li')).toHaveTextContent('No longer in the app’s timeline')
  })

  it('shows the names of linked tasks, documents and universities', async () => {
    task('custom-task00000000', 'Ask the school for a letter')
    fake.documents = [{ id: 'custom-doc000000000', name: 'Passport', customLabel: 'My passport', archivedAt: null } as unknown as StoredDocument]
    const uni = UNIVERSITIES[0]
    own('linked', { title: 'Linked one', relatedTaskId: 'custom-task00000000', relatedDocumentId: 'custom-doc000000000', institutionId: uni.id })
    await open()
    const card = within(listSection()).getByRole('link', { name: 'Linked one' }).closest('li')!
    const links = within(card).getByRole('list', { name: 'Linked to' })
    await waitFor(() => expect(within(links).getByRole('link', { name: 'Ask the school for a letter' })).toHaveAttribute('href', '/workspace/tasks/custom-task00000000'))
    expect(within(links).getByRole('link', { name: 'My passport' })).toHaveAttribute('href', '/workspace/documents/custom-doc000000000')
    expect(within(links).getByRole('link', { name: uni.nameEn })).toHaveAttribute('href', `/universities/${uni.id}`)
  })

  it('marks a deadline done with one tap, and back', async () => {
    own('one', { title: 'Send the transcript', dueDate: '2026-12-10' })
    const { repo } = await open()
    const user = userEvent.setup()
    const toggle = () => screen.getByRole('button', { name: 'Done: “Send the transcript”' })
    expect(toggle()).toHaveAttribute('aria-pressed', 'false')
    await user.click(toggle())
    expect(await screen.findByText('“Send the transcript” marked done.')).toBeInTheDocument()
    expect(toggle()).toHaveAttribute('aria-pressed', 'true')
    // The deadline moved to the fold: focus goes to the list's heading.
    expect(screen.getByRole('heading', { level: 2, name: 'Your deadlines' })).toHaveFocus()
    expect(vi.mocked(repo.updateDeadline).mock.calls[0][2]).toMatchObject({ status: 'completed' })
    expect(screen.getByText('Done and dismissed (1)')).toBeInTheDocument()
    expect(fake.deadlines.deadlines.get('custom-one000000000')).toMatchObject({ status: 'completed', version: 2 })
    await user.click(toggle())
    expect(await screen.findByText('“Send the transcript” is active again.')).toBeInTheDocument()
    expect(fake.deadlines.deadlines.get('custom-one000000000')).toMatchObject({ status: 'active', version: 3 })
  })

  it('says why a quick Done failed, puts the status back and offers Try again', async () => {
    own('one', { title: 'Send the transcript', dueDate: '2026-12-10' })
    const { repo } = await open()
    vi.mocked(repo.updateDeadline).mockRejectedValueOnce(Object.assign(new Error('internal'), { code: 'internal' }))
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Done: “Send the transcript”' }))
    expect(await screen.findByText('We couldn’t save this change. Try again.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Done: “Send the transcript”' })).toHaveAttribute('aria-pressed', 'false')
    await user.click(screen.getByRole('button', { name: 'Try again: “Send the transcript”' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Done: “Send the transcript”' })).toHaveAttribute('aria-pressed', 'true'))
  })

  it('adds an own deadline in the person’s zone, with the reminder on', async () => {
    const { repo } = await open()
    const user = userEvent.setup()
    const form = ownForm()
    expect(within(form).getByLabelText('Time zone')).toHaveValue('Asia/Kolkata')
    expect(within(form).getByLabelText(/Remind me/)).toBeChecked()
    await user.type(within(form).getByLabelText('Title'), '  Call the embassy  ')
    await user.type(within(form).getByLabelText('Date'), '2026-12-20')
    await user.type(within(form).getByLabelText('Time (optional)'), '10:15')
    await user.click(within(form).getByRole('button', { name: 'Add deadline' }))
    expect(await within(form).findByText('“Call the embassy” added.')).toBeInTheDocument()
    expect(vi.mocked(repo.createCustomDeadline).mock.calls[0][1]).toMatchObject({
      kind: 'personal',
      title: 'Call the embassy',
      dueDate: '2026-12-20',
      dueTime: '10:15',
      timezone: 'Asia/Kolkata',
      reminderEnabled: true,
      status: 'active',
    })
    expect(within(form).getByLabelText('Title')).toHaveValue('')
    const card = within(group(/^Later/)).getByRole('link', { name: 'Call the embassy' }).closest('li')!
    expect(within(card).getByText('20 December 2026, 10:15 (Asia/Kolkata)')).toBeInTheDocument()
    expect(within(form).getByRole('link', { name: 'Open “Call the embassy”' })).toHaveAttribute('href', '/workspace/deadlines/custom-000000000001')
  })

  it('adds a milestone in another zone, linked to a university, with no reminder', async () => {
    const uni = UNIVERSITIES[0]
    const { repo } = await open()
    const user = userEvent.setup()
    const form = ownForm()
    await user.click(within(form).getByRole('radio', { name: /Milestone/ }))
    await user.type(within(form).getByLabelText('Title'), 'All documents ready')
    await user.type(within(form).getByLabelText('Date'), '2027-01-10')
    await user.selectOptions(within(form).getByLabelText('Time zone'), 'Asia/Seoul')
    await user.click(within(form).getByText('More details (optional)'))
    await user.selectOptions(within(form).getByLabelText('University (optional)'), uni.id)
    await user.type(within(form).getByLabelText('Description (optional)'), 'Originals and copies.')
    await user.click(within(form).getByLabelText(/Remind me/))
    await user.click(within(form).getByRole('button', { name: 'Add milestone' }))
    expect(await within(form).findByText('“All documents ready” added.')).toBeInTheDocument()
    expect(vi.mocked(repo.createCustomDeadline).mock.calls[0][1]).toMatchObject({
      kind: 'milestone',
      timezone: 'Asia/Seoul',
      institutionId: uni.id,
      description: 'Originals and copies.',
      reminderEnabled: false,
    })
  })

  it('shows problems at the fields before sending anything', async () => {
    const { repo } = await open()
    const user = userEvent.setup()
    const form = ownForm()
    await user.click(within(form).getByRole('button', { name: 'Add deadline' }))
    expect(within(form).getByRole('alert')).toHaveTextContent('Some details need a change before the deadline can be added.')
    expect(within(form).getByText('Give your deadline a title.')).toBeInTheDocument()
    expect(within(form).getByText('Choose a date.')).toBeInTheDocument()
    expect(within(form).getByLabelText('Title')).toHaveAttribute('aria-invalid', 'true')
    await waitFor(() => expect(within(form).getByLabelText('Title')).toHaveFocus())
    expect(repo.createCustomDeadline).not.toHaveBeenCalled()
  })

  it('refuses to add while offline, keeping what was typed', async () => {
    const { repo } = await open()
    const user = userEvent.setup()
    const form = ownForm()
    await user.type(within(form).getByLabelText('Title'), 'Call the embassy')
    await user.type(within(form).getByLabelText('Date'), '2026-12-20')
    setOnline(false)
    await user.click(within(form).getByRole('button', { name: 'Add deadline' }))
    expect(await within(form).findByText('You’re offline. Nothing was saved: try again when you’re back online.')).toBeInTheDocument()
    expect(within(form).getByLabelText('Title')).toHaveValue('Call the embassy')
    expect(repo.createCustomDeadline).not.toHaveBeenCalled()
  })

  it('downloads a calendar file of the active deadlines', async () => {
    own('one', { title: 'Send the transcript', dueDate: '2026-12-10' })
    own('done', { title: 'Done one', status: 'completed' })
    official('u27-final-choice')
    const { downloadCalendar } = await open()
    const user = userEvent.setup()
    expect(screen.getByText('Calendar apps won’t update from it: download it again after a change.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Download all (.ics)' }))
    expect(downloadCalendar).toHaveBeenCalledTimes(1)
    const [name, text] = downloadCalendar.mock.calls[0]
    expect(name).toBe('gks-deadlines.ics')
    expect(text).toContain('SUMMARY:Send the transcript')
    expect(text).toContain('SUMMARY:Official: Choose your final university on My Page')
    expect(text).toContain('DTSTART:20261229T090000Z')
    expect(text).not.toContain('Done one')
  })

  it('shows a notice handed over by a deadline’s page', async () => {
    await open({ notice: '“Call the embassy” deleted.' })
    expect(screen.getByText('“Call the embassy” deleted.')).toHaveAttribute('role', 'status')
  })
})
