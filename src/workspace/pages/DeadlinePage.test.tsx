import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GKSU_2027_TIMELINE } from '../../content/gksu-2027/timeline'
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
  profile: null as Record<string, unknown> | null,
}))
vi.mock('../data/deadlineRepository', async () => {
  const actual = await vi.importActual<typeof import('../data/deadlineRepository')>('../data/deadlineRepository')
  const { fakeDeadlineRepository } = await import('./deadlines/fakeRepository.testkit')
  return fakeDeadlineRepository(fake.deadlines, actual)
})
vi.mock('../data/taskRepository', async () => {
  const actual = await vi.importActual<typeof import('../data/taskRepository')>('../data/taskRepository')
  const { fakeRepository } = await import('./roadmap/fakeRepository.testkit')
  return fakeRepository(fake.roadmap, actual)
})
vi.mock('../data/documentRepository', async () => {
  const actual = await vi.importActual<typeof import('../data/documentRepository')>('../data/documentRepository')
  return { ...actual, loadDocuments: vi.fn(async () => []) }
})
vi.mock('../data/profileRepository', async () => {
  const { ProfileValidationError } = await vi.importActual<typeof import('../data/profileRepository')>('../data/profileRepository')
  return { getProfile: vi.fn(async () => (fake.profile ? { ...fake.profile } : null)), updateProfile: vi.fn(), ProfileValidationError }
})
vi.mock('./deadlines/download', () => ({ downloadCalendar: vi.fn() }))
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))
vi.mock('../auth/actions', () => ({ startSession: vi.fn() }))

const alice = { uid: 'alice', email: 'alice@example.com', emailVerified: true }
const OFFICIAL_ID = 'official--u27-final-choice'
const OWN_ID = 'custom-aaaaaaaaaaaa'
const EVENT = GKSU_2027_TIMELINE.find((e) => e.id === 'u27-final-choice')!

const ownFields = (p: Partial<DeadlineFields> = {}): DeadlineFields => ({
  kind: 'personal',
  title: 'Book the apostille appointment',
  description: 'At the branch secretariat.',
  dueDate: '2026-12-20',
  dueTime: '10:00',
  timezone: 'Asia/Kolkata',
  eventId: null,
  sourceId: null,
  programme: null,
  applicationYear: null,
  track: null,
  countryCode: null,
  institutionId: null,
  relatedTaskId: 'custom-task00000000',
  relatedDocumentId: null,
  status: 'active',
  reminderEnabled: true,
  ...p,
})

function seedOwn(p: Partial<DeadlineFields> = {}) {
  fake.deadlines.deadlines.set(OWN_ID, storedDeadline(OWN_ID, ownFields(p)))
}
function seedOfficial(p: Partial<DeadlineFields> = {}) {
  fake.deadlines.deadlines.set(OFFICIAL_ID, storedDeadline(OFFICIAL_ID, { ...deadlineFromEvent(EVENT), ...p }))
}

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

/** Stands in for My deadlines: shows the notice handed over. */
function ListStub() {
  const location = useLocation()
  return (
    <>
      <h1>My deadlines</h1>
      <p>{(location.state as { notice?: string } | null)?.notice}</p>
    </>
  )
}

/** A fresh deadline page for this deadline, with Alice signed in, once it has opened. */
async function open(deadlineId: string) {
  cleanup()
  vi.resetModules()
  const { DeadlinePage } = await import('./DeadlinePage')
  const { session } = await import('../auth/session')
  const repo = await import('../data/deadlineRepository')
  const { downloadCalendar } = await import('./deadlines/download')
  const router = createMemoryRouter(
    [
      { path: '/workspace/deadlines/:deadlineId', element: <DeadlinePage /> },
      { path: '/workspace/deadlines', element: <ListStub /> },
      { path: '/workspace', element: <h1>Overview</h1> },
    ],
    { initialEntries: [`/workspace/deadlines/${deadlineId}`] },
  )
  render(<RouterProvider router={router} />)
  act(() => {
    session.userChanged(alice)
    session.setupSucceeded('alice')
  })
  await waitFor(() => expect(screen.queryByText('Opening your deadline…')).not.toBeInTheDocument())
  return { router, repo, downloadCalendar: vi.mocked(downloadCalendar) }
}

const form = () => screen.getByRole('form', { name: 'Edit this deadline' })
const statusGroup = () => screen.getByRole('group', { name: 'Status' })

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
  fake.profile = { ...emptyProfileFields(), programme: 'gks-u', intendedYear: 2027, track: 'embassy', timezone: 'Asia/Kolkata', schemaVersion: 1 } satisfies Partial<ProfileFields> & Record<string, unknown>
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Deadline page', () => {
  it('shows the header, the tabs, the preview notice and a way back', async () => {
    seedOwn()
    await open(OWN_ID)
    expect(screen.getByRole('heading', { level: 1, name: 'Deadline' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'My deadlines' })).toHaveAttribute('href', '/workspace/deadlines')
    expect(screen.getByRole('navigation', { name: 'Workspace' })).toBeInTheDocument()
    expect(screen.getByText(PREVIEW_NOTICE)).toBeInTheDocument()
  })

  it('says clearly when the deadline isn’t there', async () => {
    await open('custom-zzzzzzzzzzzz')
    expect(screen.getByRole('heading', { name: 'Not in your deadlines' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to My deadlines' })).toHaveAttribute('href', '/workspace/deadlines')
  })

  it('shows an official deadline in Korea time and the person’s, with what the timeline says and its source', async () => {
    seedOfficial()
    await open(OFFICIAL_ID)
    const head = screen.getByRole('heading', { level: 2, name: EVENT.title }).closest('section')!
    expect(within(head).getByText('Official deadline')).toBeInTheDocument()
    expect(within(head).getByText('Official')).toBeInTheDocument()
    expect(within(head).getByText('29 December 2026, 18:00 Korea time (KST)')).toBeInTheDocument()
    expect(within(head).getByText('Your time: 29 December, 14:30')).toBeInTheDocument()
    expect(within(head).getByText('Time zone: Korea time (Asia/Seoul)')).toBeInTheDocument()
    const timeline = screen.getByRole('heading', { name: 'From the app’s timeline' }).closest('section')!
    expect(within(timeline).getByText('2027 GKS-U, Embassy Track')).toBeInTheDocument()
    expect(within(timeline).getByText(EVENT.detail!)).toBeInTheDocument()
    expect(within(timeline).getByText(`For: ${EVENT.who}`)).toBeInTheDocument()
    expect(within(timeline).getByText(/Source: NIIED notice of 2 Dec 2026/)).toBeInTheDocument()
    expect(within(timeline).getByRole('link', { name: 'See it in the timeline' })).toHaveAttribute('href', '/timeline')
    // Never editable: no form, and "Stop following" instead of "Delete".
    expect(screen.queryByRole('form', { name: 'Edit this deadline' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Stop following' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })

  it('flags an official date the timeline has changed, and takes the new date on request', async () => {
    seedOfficial({ dueDate: '2026-12-28', dueTime: '17:00' })
    const { repo } = await open(OFFICIAL_ID)
    const flag = screen.getByText('Official date changed', { selector: 'p' }).parentElement!
    expect(within(flag).getByText('The app’s timeline now gives: 29 December 2026, 18:00 Korea time (KST).')).toBeInTheDocument()
    expect(within(flag).getByText('Your time: 29 December, 14:30')).toBeInTheDocument()
    expect(within(flag).getByText('You added it with: 28 December 2026, 17:00 Korea time (KST).')).toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(within(flag).getByRole('button', { name: 'Use the new date' }))
    expect(await screen.findByText('The new date is saved.')).toBeInTheDocument()
    expect(repo.refreshOfficialDate).toHaveBeenCalledWith('alice', OFFICIAL_ID, 1, expect.any(Function))
    expect(fake.deadlines.deadlines.get(OFFICIAL_ID)).toMatchObject({ dueDate: '2026-12-29', dueTime: '18:00', version: 2 })
    expect(screen.queryByText('Official date changed')).not.toBeInTheDocument()
  })

  it('says when an official date is no longer in the app’s timeline', async () => {
    fake.deadlines.deadlines.set('official--u27-gone', storedDeadline('official--u27-gone', { ...deadlineFromEvent(EVENT), eventId: 'u27-gone', title: 'Gone event' }))
    await open('official--u27-gone')
    expect(screen.getAllByText('No longer in the app’s timeline').length).toBeGreaterThan(0)
    expect(screen.getByText('This date is no longer in the app’s verified timeline.')).toBeInTheDocument()
  })

  it('sets the status and the reminder at once', async () => {
    seedOfficial()
    const { repo } = await open(OFFICIAL_ID)
    const user = userEvent.setup()
    expect(within(statusGroup()).getByRole('button', { name: 'Active' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(within(statusGroup()).getByRole('button', { name: 'Done' }))
    expect(await screen.findByText('Marked done.')).toBeInTheDocument()
    expect(within(statusGroup()).getByRole('button', { name: 'Done' })).toHaveAttribute('aria-pressed', 'true')
    expect(vi.mocked(repo.updateDeadline).mock.calls[0][2]).toMatchObject({ status: 'completed', reminderEnabled: true })
    const remind = screen.getByRole('button', { name: 'Remind me' })
    expect(remind).toHaveAttribute('aria-pressed', 'true')
    await user.click(remind)
    expect(await screen.findByText('Reminder off.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remind me' })).toHaveAttribute('aria-pressed', 'false')
    expect(fake.deadlines.deadlines.get(OFFICIAL_ID)).toMatchObject({ status: 'completed', reminderEnabled: false, version: 3 })
  })

  it('shows the latest when the status changed on another device', async () => {
    seedOwn()
    await open(OWN_ID)
    fake.deadlines.deadlines.set(OWN_ID, storedDeadline(OWN_ID, ownFields({ status: 'dismissed' }), { version: 2 }))
    const user = userEvent.setup()
    await user.click(within(statusGroup()).getByRole('button', { name: 'Done' }))
    expect(await screen.findByText('This deadline changed on another device. The latest is shown.')).toBeInTheDocument()
    expect(within(statusGroup()).getByRole('button', { name: 'Dismissed' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows an own deadline with its description and linked task, and saves edits from the version shown', async () => {
    const task: TaskFields = {
      roadmapId: null,
      templateItemId: null,
      templateHash: null,
      origin: 'custom',
      title: 'Ask the school for a letter',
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
    fake.roadmap.tasks.set('custom-task00000000', storedTask('custom-task00000000', task))
    seedOwn()
    const { repo } = await open(OWN_ID)
    const head = screen.getByRole('heading', { level: 2, name: 'Book the apostille appointment' }).closest('section')!
    expect(within(head).getByText('Personal deadline')).toBeInTheDocument()
    expect(within(head).getByText('20 December 2026, 10:00 (Asia/Kolkata)')).toBeInTheDocument()
    expect(within(head).queryByText(/^Your time/)).not.toBeInTheDocument()
    expect(within(head).getByText('At the branch secretariat.')).toBeInTheDocument()
    await waitFor(() => expect(within(head).getByRole('link', { name: 'Ask the school for a letter' })).toHaveAttribute('href', '/workspace/tasks/custom-task00000000'))

    const user = userEvent.setup()
    const title = within(form()).getByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'Book the apostille')
    await user.clear(within(form()).getByLabelText('Time (optional)'))
    expect(within(form()).getByText('Not saved yet')).toBeInTheDocument()
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(await within(form()).findByText('Saved.')).toBeInTheDocument()
    const [, id, next, version] = vi.mocked(repo.updateDeadline).mock.calls[0]
    expect([id, version]).toEqual([OWN_ID, 1])
    expect(next).toMatchObject({ title: 'Book the apostille', dueTime: null, kind: 'personal', status: 'active' })
    expect(fake.deadlines.deadlines.get(OWN_ID)).toMatchObject({ title: 'Book the apostille', dueTime: null, version: 2 })
    expect(screen.getByRole('heading', { level: 2, name: 'Book the apostille' })).toBeInTheDocument()
    expect(within(form()).queryByText('Not saved yet')).not.toBeInTheDocument()
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(within(form()).getByText('No changes to save.')).toBeInTheDocument()
    expect(repo.updateDeadline).toHaveBeenCalledTimes(1)
  })

  it('checks the fields first, and Cancel puts the saved values back', async () => {
    seedOwn()
    const { repo } = await open(OWN_ID)
    const user = userEvent.setup()
    await user.clear(within(form()).getByLabelText('Title'))
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(within(form()).getByRole('alert')).toHaveTextContent('Some details need a change before they can be saved.')
    expect(within(form()).getByText('Give your deadline a title.')).toBeInTheDocument()
    expect(within(form()).getByLabelText('Title')).toHaveFocus()
    expect(repo.updateDeadline).not.toHaveBeenCalled()
    await user.click(within(form()).getByRole('button', { name: 'Cancel' }))
    expect(within(form()).getByLabelText('Title')).toHaveValue('Book the apostille appointment')
    expect(within(form()).getByText('Changes undone.')).toBeInTheDocument()
  })

  it('on a conflict, keeps what was typed and shows what the other device saved', async () => {
    seedOwn()
    await open(OWN_ID)
    fake.deadlines.deadlines.set(OWN_ID, storedDeadline(OWN_ID, ownFields({ title: 'Changed elsewhere' }), { version: 2 }))
    const user = userEvent.setup()
    await user.type(within(form()).getByLabelText('Description (optional)'), ' Bring copies.')
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(await within(form()).findByText('This deadline changed on another device. The latest is shown below; your changes are kept.')).toBeInTheDocument()
    expect(within(form()).getByText('Saved on your other device')).toBeInTheDocument()
    expect(within(form()).getByLabelText('Description (optional)')).toHaveValue('At the branch secretariat. Bring copies.')
    expect(screen.getByRole('heading', { level: 2, name: 'Changed elsewhere' })).toBeInTheDocument()
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(await within(form()).findByText('Saved.')).toBeInTheDocument()
    expect(fake.deadlines.deadlines.get(OWN_ID)).toMatchObject({ title: 'Changed elsewhere', description: 'At the branch secretariat. Bring copies.', version: 3 })
  })

  it('downloads a calendar file of this deadline', async () => {
    seedOwn()
    const { downloadCalendar } = await open(OWN_ID)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Download (.ics)' }))
    const [name, text] = downloadCalendar.mock.calls[0]
    expect(name).toBe(`gks-deadline-${OWN_ID}.ics`)
    expect(text).toContain('SUMMARY:Book the apostille appointment')
    expect(text).toContain('DTSTART:20261220T043000Z')
  })

  it('deletes an own deadline after asking, then goes back to the list', async () => {
    seedOwn()
    const { router } = await open(OWN_ID)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(screen.getByText('Delete “Book the apostille appointment”? This can’t be undone.')).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/workspace/deadlines'))
    expect(screen.getByText('“Book the apostille appointment” deleted.')).toBeInTheDocument()
    expect(fake.deadlines.deadlines.has(OWN_ID)).toBe(false)
  })

  it('stops following an official date after asking', async () => {
    seedOfficial()
    const { router } = await open(OFFICIAL_ID)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Stop following' }))
    expect(screen.getByText(`Stop following “${EVENT.title}”? You can add it again from the timeline while it’s ahead.`)).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Stop following' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Stop following' }))
    await user.click(screen.getByRole('button', { name: 'Yes, stop following' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/workspace/deadlines'))
    expect(screen.getByText(`Stopped following “${EVENT.title}”.`)).toBeInTheDocument()
  })

  it('refuses changes while offline and says so', async () => {
    seedOwn()
    const { repo } = await open(OWN_ID)
    setOnline(false)
    const user = userEvent.setup()
    await user.click(within(statusGroup()).getByRole('button', { name: 'Dismissed' }))
    expect(await screen.findByText('You’re offline. Nothing was saved: try again when you’re back online.')).toBeInTheDocument()
    expect(repo.updateDeadline).not.toHaveBeenCalled()
  })
})
