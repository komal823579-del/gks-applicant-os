import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOT_VERIFIED_MESSAGE } from '../../content/config'
import { PREVIEW_NOTICE } from '../domain/account'
import { emptyProfileFields, type ProfileFields } from '../domain/profile'
import { GKSU_2027_TEMPLATE, itemHash, planRoadmap } from '../domain/roadmapTemplate'
import type { TaskFields } from '../domain/tasks'
import type { FakeState } from './roadmap/fakeRepository.testkit'
import { storedRoadmap, storedTask } from './roadmap/fakeRepository.testkit'

// The page reaches Firestore only through the repository, replaced here by a fake kept in memory.
const fake = vi.hoisted(() => ({ state: { roadmaps: new Map(), tasks: new Map(), clock: 1000, nextId: 1 } as unknown as FakeState }))
vi.mock('../data/taskRepository', async () => {
  const actual = await vi.importActual<typeof import('../data/taskRepository')>('../data/taskRepository')
  const { fakeRepository } = await import('./roadmap/fakeRepository.testkit')
  return fakeRepository(fake.state, actual)
})
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))
vi.mock('../auth/actions', () => ({ startSession: vi.fn() }))

const alice = { uid: 'alice', email: 'alice@example.com', emailVerified: true }
const PROFILE: Partial<ProfileFields> = { track: 'embassy', intendedLevel: 'bachelor', citizenshipCountry: 'IN' }
const item = (id: string) => GKSU_2027_TEMPLATE.items.find((i) => i.id === id)!

/** A roadmap made with these details, every planned task stored, changed as given. */
function seedRoadmap(p: Partial<ProfileFields> = PROFILE, change: (id: string) => Partial<TaskFields> = () => ({})) {
  const plan = planRoadmap(GKSU_2027_TEMPLATE, { ...emptyProfileFields(), ...p })
  fake.state.roadmaps.set('gksu-2027', storedRoadmap(plan.roadmap))
  for (const t of plan.tasks) fake.state.tasks.set(t.id, storedTask(t.id, { ...t.fields, ...change(t.item.id) }))
}

const own = (p: Partial<TaskFields> = {}): TaskFields => ({
  roadmapId: null,
  templateItemId: null,
  templateHash: null,
  origin: 'custom',
  title: 'Book the apostille appointment',
  description: 'At the branch secretariat.',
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
const OWN_ID = 'custom-aaaaaaaaaaaa'

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

/** A fresh task page for this task, with Alice signed in, once it has opened. */
async function open(taskId: string) {
  cleanup()
  vi.resetModules()
  const { TaskPage } = await import('./TaskPage')
  const { session } = await import('../auth/session')
  const repo = await import('../data/taskRepository')
  const router = createMemoryRouter(
    [
      { path: '/workspace/tasks/:taskId', element: <TaskPage /> },
      { path: '/workspace/roadmap', element: <RoadmapStub /> },
      { path: '/workspace', element: <h1>Overview</h1> },
    ],
    { initialEntries: [`/workspace/tasks/${taskId}`] },
  )
  render(<RouterProvider router={router} />)
  act(() => {
    session.userChanged(alice)
    session.setupSucceeded('alice')
  })
  await waitFor(() => expect(screen.queryByText('Opening your task…')).not.toBeInTheDocument())
  return { router, repo }
}

/** Stands in for My roadmap: shows the notice handed over. */
function RoadmapStub() {
  const location = useLocation()
  return (
    <>
      <h1>My roadmap</h1>
      <p>{(location.state as { notice?: string } | null)?.notice}</p>
    </>
  )
}

const form = () => screen.getByRole('form', { name: 'Your plan for this task' })

beforeEach(() => {
  vi.clearAllMocks()
  setOnline(true)
  fake.state.roadmaps = new Map()
  fake.state.tasks = new Map()
  fake.state.clock = 1000
  fake.state.nextId = 1
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Task page', () => {
  it('shows the header, the tabs, the preview notice and a way back', async () => {
    seedRoadmap()
    await open('gksu-2027--elig-citizenship')
    expect(screen.getByRole('heading', { level: 1, name: 'Task' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'My roadmap' })).toHaveAttribute('href', '/workspace/roadmap')
    expect(screen.getByRole('navigation', { name: 'Workspace' })).toBeInTheDocument()
    expect(screen.getByText(PREVIEW_NOTICE)).toBeInTheDocument()
  })

  it('says clearly when the task doesn’t exist', async () => {
    seedRoadmap()
    await open('custom-zzzzzzzzzzzz')
    expect(screen.getByRole('heading', { name: 'Task not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to My roadmap' })).toHaveAttribute('href', '/workspace/roadmap')
  })

  it('shows what a checklist task is, from the checklist as it is now', async () => {
    seedRoadmap()
    await open('gksu-2027--rec-embassy-original')
    const it = item('rec-embassy-original')
    expect(screen.getByRole('heading', { level: 2, name: it.title })).toBeInTheDocument()
    expect(screen.getByText('Stage 5: Write your forms and get a recommendation')).toBeInTheDocument()
    const about = screen.getByRole('heading', { name: 'What it is' }).closest('section')!
    expect(within(about).getByText(it.description)).toBeInTheDocument()
    expect(within(about).getByText('Embassy Track only')).toBeInTheDocument()
    // Do first: links to the task in the roadmap, never blocking.
    const first = within(about).getByRole('heading', { name: 'Do first' }).parentElement!
    expect(within(first).getByRole('link', { name: item('rec-letter').title })).toHaveAttribute('href', '/workspace/tasks/gksu-2027--rec-letter')
    expect(within(first).getByText('Not started')).toBeInTheDocument()
    expect(within(about).getByRole('link', { name: 'This stage in the public roadmap' })).toHaveAttribute('href', '/roadmap#writing')
    expect(within(about).getByRole('link', { name: 'This item in the Master Checklist' })).toHaveAttribute('href', '/checklist#item-rec-embassy-original')
  })

  it('shows the official date of a task with one, labelled Official, and the Document Guide entry', async () => {
    seedRoadmap()
    await open('gksu-2027--sub-embassy-online')
    const about = screen.getByRole('heading', { name: 'What it is' }).closest('section')!
    expect(within(about).getByText('Official')).toBeInTheDocument()
    expect(within(about).getByText('Embassy Track online application (2027 GKS-U)')).toBeInTheDocument()
    expect(within(about).getByText(/15 September 2026, 11:00 – 30 September 2026, 18:00/)).toBeInTheDocument()
    // The official date is never copied into the person's own due date.
    expect(within(form()).getByLabelText('Due date')).toHaveValue('')
  })

  it('links a document task to its Document Guide entry, and says when an item is not verified', async () => {
    const withDoc = GKSU_2027_TEMPLATE.items.find((i) => i.documentId)!
    const unverified = GKSU_2027_TEMPLATE.items.find((i) => i.requirement === 'needs-verification' && !i.appliesTo)
    seedRoadmap()
    await open(`gksu-2027--${withDoc.id}`)
    expect(screen.getByRole('link', { name: /^Document Guide: / })).toHaveAttribute('href', `/documents/${withDoc.documentId}`)
    if (unverified) {
      await open(`gksu-2027--${unverified.id}`)
      expect(screen.getAllByText(NOT_VERIFIED_MESSAGE).length).toBeGreaterThan(0)
    }
  })

  it('saves the person’s plan from the version shown, sending only what changed', async () => {
    seedRoadmap()
    const { repo } = await open('gksu-2027--elig-citizenship')
    const user = userEvent.setup()
    await user.selectOptions(within(form()).getByLabelText('Status'), 'in-progress')
    await user.selectOptions(within(form()).getByLabelText('Priority'), 'high')
    await user.type(within(form()).getByLabelText('Start date'), '2027-01-02')
    await user.type(within(form()).getByLabelText('Due date'), '2027-01-20')
    await user.type(within(form()).getByLabelText('Private note'), '  Ask the embassy  ')
    expect(within(form()).getByText('Not saved yet')).toBeInTheDocument()
    expect(within(form()).getByText('19 of 2000 characters')).toBeInTheDocument()
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(await within(form()).findByText('Saved.')).toBeInTheDocument()
    const [, id, next, version] = vi.mocked(repo.updateTask).mock.calls[0]
    expect(id).toBe('gksu-2027--elig-citizenship')
    expect(version).toBe(1)
    expect(next).toMatchObject({ status: 'in-progress', priority: 'high', startDate: '2027-01-02', dueDate: '2027-01-20', privateNote: 'Ask the embassy' })
    expect(fake.state.tasks.get('gksu-2027--elig-citizenship')).toMatchObject({ version: 2, privateNote: 'Ask the embassy', title: item('elig-citizenship').title })
    expect(within(form()).queryByText('Not saved yet')).not.toBeInTheDocument()
    expect(within(form()).getByLabelText('Private note')).toHaveValue('Ask the embassy')
    // Saving again with nothing changed sends nothing.
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(within(form()).getByText('No changes to save.')).toBeInTheDocument()
    expect(repo.updateTask).toHaveBeenCalledTimes(1)
  })

  it('checks the fields first: due date before start date, and a reason only with Not applicable', async () => {
    seedRoadmap()
    const { repo } = await open('gksu-2027--elig-citizenship')
    const user = userEvent.setup()
    await user.type(within(form()).getByLabelText('Start date'), '2027-02-10')
    await user.type(within(form()).getByLabelText('Due date'), '2027-02-01')
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(within(form()).getByRole('alert')).toHaveTextContent('Some details need a change before they can be saved.')
    expect(within(form()).getByText('The due date can’t be before the start date.')).toBeInTheDocument()
    expect(within(form()).getByLabelText('Due date')).toHaveAttribute('aria-invalid', 'true')
    expect(within(form()).getByLabelText('Due date')).toHaveFocus()
    expect(repo.updateTask).not.toHaveBeenCalled()

    expect(within(form()).queryByLabelText('Why it doesn’t apply (optional)')).not.toBeInTheDocument()
    await user.clear(within(form()).getByLabelText('Due date'))
    await user.selectOptions(within(form()).getByLabelText('Status'), 'not-applicable')
    await user.type(within(form()).getByLabelText('Why it doesn’t apply (optional)'), 'Dual citizen check done')
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(await within(form()).findByText('Saved.')).toBeInTheDocument()
    expect(fake.state.tasks.get('gksu-2027--elig-citizenship')).toMatchObject({ status: 'not-applicable', notApplicableReason: 'Dual citizen check done' })
  })

  it('a change made on another device is never overwritten: the latest shows, and the typed changes stay', async () => {
    seedRoadmap()
    const { repo } = await open('gksu-2027--elig-citizenship')
    const id = 'gksu-2027--elig-citizenship'
    // Another device saves first.
    fake.state.tasks.set(id, { ...fake.state.tasks.get(id)!, status: 'completed', privateNote: 'From my laptop', version: 2 })
    const user = userEvent.setup()
    await user.selectOptions(within(form()).getByLabelText('Priority'), 'low')
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(await within(form()).findByRole('alert')).toHaveTextContent('This task changed on another device. The latest is shown below; your changes are kept.')
    expect(fake.state.tasks.get(id)).toMatchObject({ priority: null, version: 2 })
    const latest = within(form()).getByText('Saved on your other device').parentElement!
    expect(latest).toHaveTextContent('Status:Completed')
    expect(latest).toHaveTextContent('Private note:From my laptop')
    // The form shows the latest, with the typed change on top.
    expect(within(form()).getByLabelText('Status')).toHaveValue('completed')
    expect(within(form()).getByLabelText('Private note')).toHaveValue('From my laptop')
    expect(within(form()).getByLabelText('Priority')).toHaveValue('low')
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(await within(form()).findByText('Saved.')).toBeInTheDocument()
    expect(vi.mocked(repo.updateTask).mock.calls[1][3]).toBe(2)
    expect(fake.state.tasks.get(id)).toMatchObject({ status: 'completed', privateNote: 'From my laptop', priority: 'low', version: 3 })
  })

  it('asks before leaving with changes not saved', async () => {
    seedRoadmap()
    const { router } = await open('gksu-2027--elig-citizenship')
    const user = userEvent.setup()
    await user.type(within(form()).getByLabelText('Private note'), 'Draft')
    await act(() => router.navigate('/workspace'))
    expect(screen.getByRole('alertdialog', { name: 'Leave without saving?' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Leave without saving' }))
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument()
  })

  it('a task added while a detail was missing: keep it, or mark it Not applicable', async () => {
    seedRoadmap({ ...PROFILE, track: null })
    await open('gksu-2027--sub-university')
    const user = userEvent.setup()
    expect(screen.getByText(/it’s for University Track only\. Check whether it applies to you\./)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mark Not applicable' }))
    expect(await screen.findByText('Marked Not applicable.')).toBeInTheDocument()
    expect(fake.state.tasks.get('gksu-2027--sub-university')).toMatchObject({ status: 'not-applicable', needsReview: false })
    expect(within(form()).getByLabelText('Status')).toHaveValue('not-applicable')

    await open('gksu-2027--sub-embassy-online')
    await user.click(screen.getByRole('button', { name: 'Keep this task' }))
    expect(await screen.findByText('Kept in your roadmap.')).toBeInTheDocument()
    expect(fake.state.tasks.get('gksu-2027--sub-embassy-online')).toMatchObject({ status: 'not-started', needsReview: false })
  })

  it('a task whose item changed: shows the new text, and marking it reviewed keeps status, dates and note', async () => {
    seedRoadmap(PROFILE, (id) => (id === 'elig-age' ? { title: 'Age (old wording)', templateHash: '00000000', status: 'in-progress', dueDate: '2027-01-05', privateNote: 'Mine' } : {}))
    await open('gksu-2027--elig-age')
    const user = userEvent.setup()
    expect(screen.getByText(`Title now: ${item('elig-age').title}`)).toBeInTheDocument()
    expect(screen.getAllByText('Changed in the checklist').length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Mark as reviewed' }))
    expect(await screen.findByText('Marked as reviewed.')).toBeInTheDocument()
    expect(fake.state.tasks.get('gksu-2027--elig-age')).toMatchObject({
      title: item('elig-age').title,
      templateHash: itemHash(item('elig-age')),
      status: 'in-progress',
      dueDate: '2027-01-05',
      privateNote: 'Mine',
    })
    expect(screen.getByRole('heading', { level: 2, name: item('elig-age').title })).toBeInTheDocument()
  })

  it('a task whose item left the checklist can be archived and restored, never deleted', async () => {
    seedRoadmap()
    fake.state.tasks.set(
      'gksu-2027--gone-item',
      storedTask('gksu-2027--gone-item', { ...own(), origin: 'template', roadmapId: 'gksu-2027', templateItemId: 'gone-item', templateHash: '12345678', requirement: 'required', description: null, title: 'Removed item' }),
    )
    await open('gksu-2027--gone-item')
    const user = userEvent.setup()
    expect(screen.getAllByText('No longer in the checklist').length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Archive' }))
    expect(await screen.findByText('Task archived.')).toBeInTheDocument()
    expect(fake.state.tasks.get('gksu-2027--gone-item')?.archivedAt).not.toBeNull()
    await user.click(screen.getByRole('button', { name: 'Restore' }))
    expect(await screen.findByText('Task restored.')).toBeInTheDocument()
    expect(fake.state.tasks.get('gksu-2027--gone-item')?.archivedAt).toBeNull()
    expect(screen.queryByRole('button', { name: 'Delete task' })).not.toBeInTheDocument()
  })

  it('checklist tasks are not deleted or archived', async () => {
    seedRoadmap()
    await open('gksu-2027--elig-citizenship')
    expect(screen.queryByRole('button', { name: 'Delete task' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Archive' })).not.toBeInTheDocument()
    expect(screen.getByText(/If one doesn’t apply to you, set its status to Not applicable\./)).toBeInTheDocument()
    expect(within(form()).queryByLabelText('Title')).not.toBeInTheDocument()
  })
})

describe('Task page: own tasks', () => {
  it('edits the title, description and stage too', async () => {
    fake.state.tasks.set(OWN_ID, storedTask(OWN_ID, own()))
    await open(OWN_ID)
    const user = userEvent.setup()
    expect(within(screen.getByRole('heading', { name: 'What it is' }).closest('section')!).getByText('At the branch secretariat.')).toBeInTheDocument()
    await user.clear(within(form()).getByLabelText('Title'))
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(within(form()).getByText('Give your task a title.')).toBeInTheDocument()
    await user.type(within(form()).getByLabelText('Title'), 'Book the MEA apostille')
    await user.clear(within(form()).getByLabelText('Description (optional)'))
    await user.selectOptions(within(form()).getByLabelText('Stage'), 'apply')
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(await within(form()).findByText('Saved.')).toBeInTheDocument()
    expect(fake.state.tasks.get(OWN_ID)).toMatchObject({ title: 'Book the MEA apostille', description: null, stage: 'apply', version: 2 })
    expect(screen.getByRole('heading', { level: 2, name: 'Book the MEA apostille' })).toBeInTheDocument()
  })

  it('archives and restores', async () => {
    fake.state.tasks.set(OWN_ID, storedTask(OWN_ID, own()))
    await open(OWN_ID)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Archive' }))
    expect(await screen.findByText('Task archived.')).toBeInTheDocument()
    expect(screen.getAllByText('Archived').length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Restore' }))
    expect(await screen.findByText('Task restored.')).toBeInTheDocument()
    expect(fake.state.tasks.get(OWN_ID)).toMatchObject({ archivedAt: null, version: 3 })
  })

  it('deletes after asking, then goes back to My roadmap', async () => {
    fake.state.tasks.set(OWN_ID, storedTask(OWN_ID, own()))
    const { repo } = await open(OWN_ID)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Delete task' }))
    expect(screen.getByText('Delete “Book the apostille appointment”? This can’t be undone.')).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Delete task' })).toHaveFocus()
    expect(repo.deleteCustomTask).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Delete task' }))
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'My roadmap' })).toBeInTheDocument()
    expect(screen.getByText('“Book the apostille appointment” deleted.')).toBeInTheDocument()
    expect(fake.state.tasks.has(OWN_ID)).toBe(false)
  })

  it('says why it couldn’t delete, and keeps the task', async () => {
    fake.state.tasks.set(OWN_ID, storedTask(OWN_ID, own()))
    await open(OWN_ID)
    const user = userEvent.setup()
    setOnline(false)
    await user.click(screen.getByRole('button', { name: 'Delete task' }))
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You’re offline. Nothing was saved: try again when you’re back online.')
    expect(fake.state.tasks.has(OWN_ID)).toBe(true)
    expect(screen.getByRole('heading', { level: 2, name: 'Book the apostille appointment' })).toBeInTheDocument()
  })
})
