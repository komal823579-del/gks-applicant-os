import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PREVIEW_NOTICE } from '../domain/account'
import { emptyProfileFields, type ProfileFields } from '../domain/profile'
import { addDays, GKSU_2027_TEMPLATE, itemHash, localToday, planRoadmap } from '../domain/roadmapTemplate'
import type { TaskFields } from '../domain/tasks'
import type { FakeState } from './roadmap/fakeRepository.testkit'
import { storedRoadmap, storedTask } from './roadmap/fakeRepository.testkit'

// The page reaches Firestore only through the repositories, replaced here by fakes kept in memory.
const fake = vi.hoisted(() => ({
  state: { roadmaps: new Map(), tasks: new Map(), clock: 1000, nextId: 1 } as unknown as FakeState,
  profile: null as Record<string, unknown> | null,
}))
vi.mock('../data/taskRepository', async () => {
  const actual = await vi.importActual<typeof import('../data/taskRepository')>('../data/taskRepository')
  const { fakeRepository } = await import('./roadmap/fakeRepository.testkit')
  return fakeRepository(fake.state, actual)
})
vi.mock('../data/profileRepository', async () => {
  const { ProfileValidationError } = await vi.importActual<typeof import('../data/profileRepository')>('../data/profileRepository')
  return { getProfile: vi.fn(async () => (fake.profile ? { ...fake.profile } : null)), updateProfile: vi.fn(), ProfileValidationError }
})
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))
vi.mock('../auth/actions', () => ({ startSession: vi.fn() }))

const alice = { uid: 'alice', email: 'alice@example.com', emailVerified: true }
const PROFILE: Partial<ProfileFields> = { programme: 'gks-u', intendedYear: 2027, intendedLevel: 'bachelor', track: 'embassy', citizenshipCountry: 'IN', stage: 'preparing' }

function setProfile(p: Partial<ProfileFields>) {
  fake.profile = { ...emptyProfileFields(), schemaVersion: 1, noticeVersion: '2026-12-23', createdAt: 't0', updatedAt: 't0', ...p }
}

/** Puts a roadmap made from this profile in the fake store, with its tasks changed as given. */
function seedRoadmap(p: Partial<ProfileFields> = PROFILE, change: (id: string, f: TaskFields) => Partial<TaskFields> | null = () => ({})) {
  const plan = planRoadmap(GKSU_2027_TEMPLATE, { ...emptyProfileFields(), ...p })
  fake.state.roadmaps.set('gksu-2027', storedRoadmap(plan.roadmap))
  for (const t of plan.tasks) {
    const extra = change(t.item.id, t.fields)
    if (extra) fake.state.tasks.set(t.id, storedTask(t.id, { ...t.fields, ...extra }))
  }
  return plan
}

const own = (p: Partial<TaskFields> = {}): TaskFields => ({
  roadmapId: null,
  templateItemId: null,
  templateHash: null,
  origin: 'custom',
  title: 'Ask the school for a class rank letter',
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
  ...p,
})

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

/** A fresh page and session for each test (the session and the records live in modules). */
async function renderPage() {
  vi.resetModules()
  const { MyRoadmapPage } = await import('./MyRoadmapPage')
  const { session } = await import('../auth/session')
  const repo = await import('../data/taskRepository')
  const router = createMemoryRouter(
    [
      { path: '/workspace/roadmap', element: <MyRoadmapPage /> },
      { path: '/workspace/tasks/:taskId', element: <h1>Task page</h1> },
      { path: '/workspace/profile', element: <h1>Profile page</h1> },
      { path: '/workspace', element: <h1>Overview</h1> },
      { path: '/account', element: <h1>Account</h1> },
    ],
    { initialEntries: ['/workspace/roadmap'] },
  )
  render(<RouterProvider router={router} />)
  const ready = () =>
    act(() => {
      session.userChanged(alice)
      session.setupSucceeded('alice')
    })
  return { session, ready, router, repo }
}

async function open() {
  const page = await renderPage()
  page.ready()
  await waitFor(() => expect(screen.queryByText('Opening your roadmap…')).not.toBeInTheDocument())
  return page
}

const taskTitle = (itemId: string) => GKSU_2027_TEMPLATE.items.find((i) => i.id === itemId)!.title
const toggle = (title: string) => screen.getByRole('button', { name: `Complete “${title}”` })

beforeEach(() => {
  vi.clearAllMocks()
  setOnline(true)
  fake.state.roadmaps = new Map()
  fake.state.tasks = new Map()
  fake.state.clock = 1000
  fake.state.nextId = 1
  setProfile(PROFILE)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('My roadmap: before a roadmap exists', () => {
  it('shows the header, the tabs and the preview notice, and the gate until signed in', async () => {
    const { session } = await renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'My roadmap' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Workspace' })).toBeInTheDocument()
    expect(screen.getByText(PREVIEW_NOTICE)).toBeInTheDocument()
    act(() => session.userChanged(null))
    expect(screen.getByRole('heading', { name: 'Sign in to open your workspace' })).toBeInTheDocument()
  })

  it('asks for the programme and GKS year first', async () => {
    setProfile({ track: 'embassy' })
    await open()
    expect(screen.getByRole('heading', { name: 'Create your roadmap' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add your programme and GKS year in My profile' })).toHaveAttribute('href', '/workspace/profile')
    expect(screen.queryByRole('button', { name: 'Create my roadmap' })).not.toBeInTheDocument()
  })

  it.each([
    [{ programme: 'gks-g', intendedYear: 2027, intendedLevel: 'master' }, 'Your profile says 2027 GKS-G. You can still add your own tasks.'],
    [{ programme: 'gks-u', intendedYear: 2028 }, 'Your profile says 2028 GKS-U. You can still add your own tasks.'],
  ] as const)('says honestly when the app has no checklist for the plan (%o)', async (p, text) => {
    setProfile(p)
    await open()
    expect(screen.getByRole('heading', { name: 'No checklist for your plan yet' })).toBeInTheDocument()
    expect(screen.getByText('The app has a checklist for 2027 GKS-U only.')).toBeInTheDocument()
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Create my roadmap' })).not.toBeInTheDocument()
    // Own tasks still work.
    expect(screen.getByRole('form', { name: 'Add your own task' })).toBeInTheDocument()
  })

  it('previews the roadmap: details used, tasks by stage, what needs review and what is left out', async () => {
    setProfile({ programme: 'gks-u', intendedYear: 2027, track: 'university', stage: 'documents' })
    await open()
    const plan = planRoadmap(GKSU_2027_TEMPLATE, { ...emptyProfileFields(), track: 'university' })
    const card = screen.getByRole('heading', { name: 'Create your roadmap' }).closest('section')!
    const details = within(card).getByRole('heading', { name: 'Planning details used' }).parentElement!
    expect(within(details).getByText('Track:').nextSibling).toHaveTextContent('University Track')
    // Missing details are marked.
    expect(within(details).getByText('Degree level:').nextSibling).toHaveTextContent('Not added')
    expect(within(details).getByText('Citizenship:').nextSibling).toHaveTextContent('Not added')
    expect(within(card).getByRole('heading', { name: `Your roadmap: ${plan.tasks.length} tasks` })).toBeInTheDocument()
    const review = plan.tasks.filter((t) => t.fields.needsReview).length
    expect(review).toBeGreaterThan(0)
    expect(within(card).getByText(new RegExp(`^${review} tasks need review`))).toBeInTheDocument()
    expect(within(card).getByText('Your stage').closest('li')).toHaveTextContent('Collect, translate and authenticate documents')
    expect(within(card).getByRole('heading', { name: `Left out: ${plan.leftOut.length} items` })).toBeInTheDocument()
    expect(within(card).getByText(`Embassy Track only: ${plan.leftOut.length}`)).toBeInTheDocument()
    expect(within(card).getByText(/aren’t copied: your account roadmap starts fresh/)).toBeInTheDocument()
    expect(within(card).getByText(/Every task starts as Not started, with no dates/)).toBeInTheDocument()
  })

  it('creates the roadmap in one go, then shows it', async () => {
    const { repo } = await open()
    const user = userEvent.setup()
    const plan = planRoadmap(GKSU_2027_TEMPLATE, { ...emptyProfileFields(), ...PROFILE })
    await user.click(screen.getByRole('button', { name: 'Create my roadmap' }))
    expect(await screen.findByText('Your roadmap is ready.')).toHaveAttribute('role', 'status')
    expect(repo.createRoadmap).toHaveBeenCalledTimes(1)
    expect(vi.mocked(repo.createRoadmap).mock.calls[0][1]).toEqual(plan.roadmap)
    expect(fake.state.tasks.size).toBe(plan.tasks.length)
    expect(screen.getByRole('heading', { name: '2027 GKS-U roadmap' })).toHaveFocus()
    expect(screen.getByText(`0 of ${plan.tasks.length}`)).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Made for' })).toHaveTextContent('Bachelor’s degreeEmbassy TrackIndia')
    expect(screen.queryByRole('button', { name: 'Create my roadmap' })).not.toBeInTheDocument()
    // Opened at the person's stage ("preparing" → choose).
    const choose = screen.getByRole('heading', { name: /Choose a track, universities and departments$/ }).closest('details')!
    expect(choose).toHaveAttribute('open')
    expect(screen.getByRole('heading', { name: /Check your eligibility$/ }).closest('details')).not.toHaveAttribute('open')
  })

  it('made already in another tab: nothing is written again, and the existing roadmap shows', async () => {
    const { repo } = await open()
    // Another tab creates it after this page was opened.
    seedRoadmap(PROFILE, (id) => (id === 'elig-citizenship' ? { status: 'completed' } : {}))
    const before = new Map(fake.state.tasks)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Create my roadmap' }))
    expect(await screen.findByText('Your roadmap was made already, so nothing new was added. Here it is.')).toBeInTheDocument()
    expect(fake.state.tasks).toEqual(before)
    expect(toggle(taskTitle('elig-citizenship'))).toHaveAttribute('aria-pressed', 'true')
    expect(repo.createRoadmap).toHaveBeenCalledTimes(1)
  })

  it('a second tap while creating does nothing', async () => {
    const { repo } = await open()
    let finish: () => void = () => {}
    const real = vi.mocked(repo.createRoadmap).getMockImplementation()!
    vi.mocked(repo.createRoadmap).mockImplementationOnce((...args) => new Promise((resolve) => (finish = () => resolve(real(...args)))))
    const button = screen.getByRole('button', { name: 'Create my roadmap' })
    await userEvent.setup().click(button)
    expect(screen.getByRole('button', { name: 'Creating…' })).toBeDisabled()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Creating…' }))
    await act(async () => finish())
    await screen.findByText('Your roadmap is ready.')
    expect(repo.createRoadmap).toHaveBeenCalledTimes(1)
  })

  it('says why it couldn’t create the roadmap, and nothing is shown as made', async () => {
    const { repo } = await open()
    vi.mocked(repo.createRoadmap).mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'internal' }))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Create my roadmap' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('We couldn’t save this change. Try again.')
    expect(screen.getByRole('button', { name: 'Create my roadmap' })).toBeEnabled()
    setOnline(false)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Create my roadmap' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You’re offline. Nothing was saved: try again when you’re back online.')
    expect(repo.createRoadmap).toHaveBeenCalledTimes(1)
  })

  it('says when the records can’t be read, and tries again', async () => {
    const page = await renderPage()
    vi.mocked(page.repo.loadRoadmapRecords).mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'permission-denied' }))
    page.ready()
    expect(await screen.findByRole('alert')).toHaveTextContent('We couldn’t open your roadmap. Sign out, sign in again, and try once more.')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('button', { name: 'Create my roadmap' })).toBeInTheDocument()
  })
})

describe('My roadmap: the tasks', () => {
  it('counts what is marked, never a percentage', async () => {
    const plan = seedRoadmap(PROFILE, (id) => (id === 'elig-citizenship' || id === 'uni-balance' ? { status: 'completed' } : {}))
    const required = plan.tasks.filter((t) => t.fields.requirement === 'required').length
    await open()
    expect(screen.getByText(`2 of ${plan.tasks.length}`).parentElement).toHaveTextContent('tasks completed')
    expect(screen.getByText(`1 of ${required}`).parentElement).toHaveTextContent('required tasks completed')
    expect(screen.getByRole('heading', { name: '2027 GKS-U roadmap' }).closest('section')!.textContent).not.toMatch(/%/)
  })

  it('marks a task complete at once, and reopens it', async () => {
    seedRoadmap()
    const { repo } = await open()
    const title = taskTitle('elig-citizenship')
    let finish: () => void = () => {}
    const real = vi.mocked(repo.updateTask).getMockImplementation()!
    vi.mocked(repo.updateTask).mockImplementationOnce((...args) => new Promise((resolve) => (finish = () => resolve(real(...args)))))
    const user = userEvent.setup()
    await user.click(toggle(title))
    // Shown before Firestore answers.
    expect(toggle(title)).toHaveAttribute('aria-pressed', 'true')
    await act(async () => finish())
    expect(await screen.findByText(`“${title}” marked complete.`)).toBeInTheDocument()
    expect(fake.state.tasks.get(`gksu-2027--elig-citizenship`)).toMatchObject({ status: 'completed', version: 2 })
    await user.click(toggle(title))
    expect(await screen.findByText(`“${title}” reopened.`)).toBeInTheDocument()
    expect(fake.state.tasks.get(`gksu-2027--elig-citizenship`)).toMatchObject({ status: 'in-progress', completedAt: null, version: 3 })
    expect(toggle(title)).toHaveAttribute('aria-pressed', 'false')
  })

  it('puts the old status back when saving fails, and offers to try again', async () => {
    seedRoadmap()
    const { repo } = await open()
    const title = taskTitle('elig-citizenship')
    vi.mocked(repo.updateTask).mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'unavailable' }))
    const user = userEvent.setup()
    await user.click(toggle(title))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('We couldn’t save this change. Try again.')
    expect(toggle(title)).toHaveAttribute('aria-pressed', 'false')
    expect(fake.state.tasks.get('gksu-2027--elig-citizenship')?.status).toBe('not-started')
    await user.click(within(alert).getByRole('button', { name: `Try again: “${title}”` }))
    await waitFor(() => expect(toggle(title)).toHaveAttribute('aria-pressed', 'true'))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(fake.state.tasks.get('gksu-2027--elig-citizenship')?.status).toBe('completed')
  })

  it('filters and sorts all tasks', async () => {
    const today = localToday(new Date())
    seedRoadmap(PROFILE, (id) => {
      if (id === 'elig-citizenship') return { status: 'completed', priority: 'high' }
      if (id === 'elig-age') return { dueDate: addDays(today, -3), priority: 'low' }
      if (id === 'elig-education') return { dueDate: addDays(today, 10), priority: 'high' }
      if (id === 'ps-write') return { dueDate: addDays(today, 5) }
      return {}
    })
    await open()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'All tasks' }))
    const filters = screen.getByRole('group', { name: 'Filters' })
    const total = fake.state.tasks.size
    expect(screen.getByText(`Showing ${total} of ${total} tasks`)).toBeInTheDocument()

    await user.selectOptions(within(filters).getByLabelText('Status'), 'completed')
    expect(screen.getByText(`Showing 1 of ${total} tasks`)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: taskTitle('elig-citizenship') })).toBeInTheDocument()

    await user.selectOptions(within(filters).getByLabelText('Status'), 'all')
    await user.selectOptions(within(filters).getByLabelText('Due date'), 'overdue')
    expect(screen.getByText(`Showing 1 of ${total} tasks`)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: taskTitle('elig-age') })).toBeInTheDocument()

    await user.selectOptions(within(filters).getByLabelText('Due date'), 'next-30')
    await user.selectOptions(within(filters).getByLabelText('Sort by'), 'due')
    const links = () => screen.getAllByRole('link').filter((l) => l.getAttribute('href')?.startsWith('/workspace/tasks/')).map((l) => l.textContent)
    expect(links()).toEqual([taskTitle('ps-write'), taskTitle('elig-education')])

    await user.selectOptions(within(filters).getByLabelText('Due date'), 'all')
    await user.selectOptions(within(filters).getByLabelText('Priority'), 'high')
    await user.selectOptions(within(filters).getByLabelText('Sort by'), 'roadmap')
    expect(links()).toEqual([taskTitle('elig-citizenship'), taskTitle('elig-education')])

    await user.selectOptions(within(filters).getByLabelText('Stage'), 'arrival')
    expect(screen.getByText('No tasks match')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByText(`Showing ${total} of ${total} tasks`)).toBeInTheDocument()
  })

  it('adds an own task, after checking it', async () => {
    seedRoadmap()
    const { repo } = await open()
    const user = userEvent.setup()
    const form = screen.getByRole('form', { name: 'Add your own task' })
    await user.click(within(form).getByRole('button', { name: 'Add task' }))
    expect(within(form).getByText('Give your task a title.')).toBeInTheDocument()
    expect(within(form).getByLabelText('Title')).toHaveFocus()
    expect(within(form).getByLabelText('Title')).toHaveAttribute('aria-invalid', 'true')
    expect(repo.createCustomTask).not.toHaveBeenCalled()

    await user.type(within(form).getByLabelText('Title'), '  Book the apostille appointment ')
    // The stage starts at the person's own stage.
    expect(within(form).getByLabelText('Stage')).toHaveValue('choose')
    await user.selectOptions(within(form).getByLabelText('Stage'), 'documents')
    await user.selectOptions(within(form).getByLabelText('Priority'), 'high')
    await user.type(within(form).getByLabelText('Due date'), '2027-01-15')
    await user.click(within(form).getByRole('button', { name: 'Add task' }))
    expect(await within(form).findByText('“Book the apostille appointment” added.')).toBeInTheDocument()
    expect(vi.mocked(repo.createCustomTask).mock.calls[0][1]).toEqual(
      own({ title: 'Book the apostille appointment', stage: 'documents', priority: 'high', dueDate: '2027-01-15' }),
    )
    expect(within(form).getByLabelText('Title')).toHaveValue('')
    expect(screen.getByRole('link', { name: 'Book the apostille appointment' })).toHaveAttribute('href', '/workspace/tasks/custom-000000000001')
  })

  it('asks before leaving with an own task not added yet', async () => {
    seedRoadmap()
    const { router } = await open()
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Title'), 'Half typed')
    await act(() => router.navigate('/workspace'))
    expect(screen.getByRole('alertdialog', { name: 'Leave without saving?' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Stay on this page' }))
    expect(screen.getByLabelText('Title')).toHaveValue('Half typed')
  })

  it('archived tasks fold away and can be restored', async () => {
    seedRoadmap()
    fake.state.tasks.set('custom-aaaaaaaaaaaa', storedTask('custom-aaaaaaaaaaaa', own({ title: 'Old idea' }), { archivedAt: 5 }))
    await open()
    expect(screen.queryByRole('link', { name: 'Old idea' })).not.toBeVisible()
    const user = userEvent.setup()
    await user.click(screen.getByText('Archived (1)'))
    await user.click(screen.getByRole('button', { name: 'Restore “Old idea”' }))
    expect(await screen.findByText('“Old idea” restored.')).toBeInTheDocument()
    expect(fake.state.tasks.get('custom-aaaaaaaaaaaa')?.archivedAt).toBeNull()
    expect(screen.getByText('Archived (0)')).toBeInTheDocument()
  })

  it('with no tasks left, says so', async () => {
    fake.state.roadmaps.set('gksu-2027', storedRoadmap(planRoadmap(GKSU_2027_TEMPLATE, { ...emptyProfileFields(), ...PROFILE }).roadmap))
    await open()
    expect(screen.getByText('No tasks yet')).toBeInTheDocument()
  })
})

describe('My roadmap: changes (D30)', () => {
  it('offers to update the roadmap when the profile changed, then flags what no longer applies', async () => {
    // Made before a track was chosen: tasks for both tracks, marked Needs review.
    seedRoadmap({ ...PROFILE, track: null })
    await open()
    const changes = () => screen.getByRole('heading', { name: 'Changes to review' }).closest('section')!
    expect(within(changes()).getByRole('heading', { name: 'Your profile changed' })).toBeInTheDocument()
    expect(within(changes()).getByText(/Not chosen → Embassy Track/)).toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(within(changes()).getByRole('button', { name: 'Update my roadmap' }))
    expect(await within(changes()).findByText('Your roadmap now uses your profile’s details.')).toBeInTheDocument()
    expect(fake.state.roadmaps.get('gksu-2027')?.track).toBe('embassy')

    // University Track tasks: flagged, never changed by themselves.
    const uni = taskTitle('sub-university')
    expect(fake.state.tasks.get('gksu-2027--sub-university')?.status).toBe('not-started')
    expect(within(changes()).getByRole('heading', { name: /^May not apply to you any more/ })).toBeInTheDocument()
    await user.click(within(changes()).getByRole('button', { name: `Mark Not applicable: “${uni}”` }))
    expect(await within(changes()).findByText(`“${uni}” marked Not applicable.`)).toBeInTheDocument()
    expect(fake.state.tasks.get('gksu-2027--sub-university')).toMatchObject({ status: 'not-applicable', needsReview: false })

    // Embassy Track tasks marked Needs review now apply.
    expect(within(changes()).getByRole('heading', { name: /^Now known to apply/ })).toBeInTheDocument()
    await user.click(within(changes()).getByRole('button', { name: 'Keep these tasks' }))
    await within(changes()).findByText(/kept\.$/)
    expect(fake.state.tasks.get('gksu-2027--sub-embassy-online')?.needsReview).toBe(false)
  })

  it('offers checklist items that have no task yet', async () => {
    seedRoadmap(PROFILE, (id) => (id === 'ps-write' ? null : {}))
    await open()
    const title = taskTitle('ps-write')
    expect(screen.getByRole('heading', { name: 'Tasks you can add (1)' })).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: `Add “${title}”` }))
    expect(await screen.findByText(`“${title}” added.`)).toBeInTheDocument()
    expect(fake.state.tasks.get('gksu-2027--ps-write')).toMatchObject({ status: 'not-started', version: 1 })
    expect(screen.queryByRole('heading', { name: /^Tasks you can add/ })).not.toBeInTheDocument()
  })

  it('flags tasks changed or removed in the checklist, keeping the person’s own marks', async () => {
    seedRoadmap(PROFILE, (id, f) => (id === 'elig-age' ? { templateHash: '00000000', title: 'Old title', privateNote: 'Mine' } : f))
    fake.state.tasks.set(
      'gksu-2027--gone-item',
      storedTask('gksu-2027--gone-item', { ...own(), origin: 'template', roadmapId: 'gksu-2027', templateItemId: 'gone-item', templateHash: '12345678', requirement: 'required', title: 'An item that was removed' }),
    )
    await open()
    expect(screen.getByRole('heading', { name: 'Changed in the checklist (1)' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Review “Old title”' })).toHaveAttribute('href', '/workspace/tasks/gksu-2027--elig-age')
    expect(screen.getByRole('heading', { name: 'No longer in the checklist (1)' })).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Archive “An item that was removed”' }))
    expect(await screen.findByText('“An item that was removed” archived.')).toBeInTheDocument()
    expect(fake.state.tasks.get('gksu-2027--gone-item')?.archivedAt).not.toBeNull()
    expect(fake.state.tasks.get('gksu-2027--elig-age')).toMatchObject({ privateNote: 'Mine', templateHash: '00000000' })
    expect(itemHash(GKSU_2027_TEMPLATE.items[0])).toMatch(/^[0-9a-f]{8}$/)
  })

  it('a profile for another plan changes nothing', async () => {
    seedRoadmap()
    setProfile({ ...PROFILE, intendedYear: 2028 })
    await open()
    expect(screen.getByText('Your profile says 2028 GKS-U. This roadmap is for 2027 GKS-U and stays as it is.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Update my roadmap' })).not.toBeInTheDocument()
  })
})
