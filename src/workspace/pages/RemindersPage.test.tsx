import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { StoredDeadline } from '../data/deadlineRepository'
import type { StoredDocument } from '../data/documentRepository'
import type { ReminderKey, StoredReminderRecord, StoredReminderSettings } from '../data/reminderRepository'
import type { StoredTask } from '../data/taskRepository'
import { PREVIEW_NOTICE } from '../domain/account'
import { emptyProfileFields, type ProfileFields } from '../domain/profile'
import { DEFAULT_REMINDER_SETTINGS, type ReminderSettings } from '../domain/reminders'

// The page reaches Firestore only through the repositories, replaced here by fakes kept in memory.
const fake = vi.hoisted(() => ({
  profile: null as Record<string, unknown> | null,
  settings: null as StoredReminderSettings | null,
  records: new Map<string, StoredReminderRecord>(),
  tasks: [] as StoredTask[],
  documents: [] as StoredDocument[],
  deadlines: [] as StoredDeadline[],
  failRead: false,
  failDismiss: false,
}))
vi.mock('../data/reminderRepository', async () => {
  const actual = await vi.importActual<typeof import('../data/reminderRepository')>('../data/reminderRepository')
  return {
    ...actual,
    loadReminderSettings: vi.fn(async () => (fake.settings ? { ...fake.settings } : null)),
    saveReminderSettings: vi.fn(async (_uid: string, settings: ReminderSettings, saved: ReminderSettings | null) => {
      const sent = actual.REMINDER_SETTING_FIELDS.filter((k) => saved === null || settings[k] !== saved[k])
      fake.settings = { ...settings, createdAt: 1, updatedAt: 2 }
      return sent
    }),
    loadReminderRecords: vi.fn(async () => {
      if (fake.failRead) throw Object.assign(new Error('unavailable'), { code: 'unavailable' })
      return [...fake.records.values()].map((r) => ({ ...r }))
    }),
    recordShown: vi.fn(async (_uid: string, reminders: ReminderKey[]) => {
      const made = reminders.filter((r) => !fake.records.has(r.id)).map((r) => actual.localNewRecord(r, 10))
      for (const r of made) fake.records.set(r.id, r)
      return made
    }),
    setDismissed: vi.fn(async (_uid: string, reminder: ReminderKey, dismissed: boolean) => {
      if (fake.failDismiss) throw Object.assign(new Error('internal'), { code: 'internal' })
      const next = { ...(fake.records.get(reminder.id) ?? actual.localNewRecord(reminder, 10)), dismissedAt: dismissed ? 50 : null, updatedAt: 50 }
      fake.records.set(reminder.id, next)
      return { ...next }
    }),
  }
})
vi.mock('../data/taskRepository', async () => ({
  ...(await vi.importActual<typeof import('../data/taskRepository')>('../data/taskRepository')),
  loadRoadmapRecords: vi.fn(async () => ({ roadmaps: [], tasks: fake.tasks })),
}))
vi.mock('../data/documentRepository', async () => ({
  ...(await vi.importActual<typeof import('../data/documentRepository')>('../data/documentRepository')),
  loadDocuments: vi.fn(async () => fake.documents),
}))
vi.mock('../data/deadlineRepository', async () => ({
  ...(await vi.importActual<typeof import('../data/deadlineRepository')>('../data/deadlineRepository')),
  loadDeadlines: vi.fn(async () => fake.deadlines),
}))
vi.mock('../data/profileRepository', async () => {
  const { ProfileValidationError } = await vi.importActual<typeof import('../data/profileRepository')>('../data/profileRepository')
  return { getProfile: vi.fn(async () => (fake.profile ? { ...fake.profile } : null)), updateProfile: vi.fn(), ProfileValidationError }
})
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))
vi.mock('../auth/actions', () => ({ startSession: vi.fn() }))

const alice = { uid: 'alice', email: 'alice@example.com', emailVerified: true }

function setProfile(p: Partial<ProfileFields>) {
  fake.profile = { ...emptyProfileFields(), schemaVersion: 1, noticeVersion: '2026-12-23', createdAt: 't0', updatedAt: 't0', ...p }
}

const task = (id: string, p: Partial<StoredTask> = {}) => ({ id, title: `Task ${id}`, status: 'not-started', dueDate: null, archivedAt: null, version: 1, ...p }) as StoredTask
const deadline = (id: string, p: Partial<StoredDeadline> = {}) =>
  ({ id, title: `Deadline ${id}`, kind: 'personal', status: 'active', reminderEnabled: true, dueDate: '2026-12-08', dueTime: null, timezone: 'Asia/Kolkata', eventId: null, version: 1, ...p }) as StoredDeadline
const doc = (id: string, p: Partial<StoredDocument> = {}) => ({ id, name: `Document ${id}`, status: 'not-started', expiryDate: null, archivedAt: null, version: 1, ...p }) as StoredDocument

const PASSPORT_TASK = 'task-due--2026-12-06--gksu-2027--passport'
const LETTER = 'deadline-due--2026-12-08--custom-aaaaaaaaaaaa'

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

/** A fresh page and session for each test (the session and the records live in modules). */
async function renderPage() {
  vi.resetModules()
  const { RemindersPage } = await import('./RemindersPage')
  const { session } = await import('../auth/session')
  const repo = await import('../data/reminderRepository')
  const router = createMemoryRouter(
    [
      { path: '/workspace/reminders', element: <RemindersPage /> },
      { path: '/workspace/tasks/:taskId', element: <h1>Task page</h1> },
      { path: '/workspace/deadlines/:deadlineId', element: <h1>Deadline page</h1> },
      { path: '/workspace/documents/:documentId', element: <h1>Document page</h1> },
      { path: '/workspace/profile', element: <h1>Profile page</h1> },
      { path: '/workspace', element: <h1>Overview</h1> },
      { path: '/account', element: <h1>Account</h1> },
    ],
    { initialEntries: ['/workspace/reminders'] },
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
  await waitFor(() => expect(screen.queryByText('Opening your reminders…')).not.toBeInTheDocument())
  return page
}

const nowCard = () => screen.getByRole('heading', { level: 2, name: 'Now' }).closest('section')!
const settingsCard = () => screen.getByRole('heading', { level: 2, name: 'Reminder settings' }).closest('section')!
const earlier = () => screen.getByRole('heading', { level: 2, name: 'Earlier' }).closest('section')!
const dueNow = () => within(nowCard()).queryAllByRole('listitem').map((li) => within(li).getAllByRole('link')[0].textContent)

beforeEach(() => {
  vi.clearAllMocks()
  setOnline(true)
  setProfile({ timezone: 'Asia/Kolkata' })
  fake.settings = null
  fake.records = new Map()
  fake.tasks = [task('gksu-2027--passport', { title: 'Get your passport', dueDate: '2026-12-06' }), task('done', { status: 'completed', dueDate: '2026-12-06' })]
  fake.documents = [doc('custom-bbbbbbbbbbbb', { name: 'Bank statement', expiryDate: '2026-12-01' })]
  fake.deadlines = [deadline('custom-aaaaaaaaaaaa', { title: 'Ask for the recommendation letter' })]
  fake.failRead = false
  fake.failDismiss = false
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-06T12:00:00+05:30'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Reminders: the page', () => {
  it('shows the header, the tabs, the preview notice, and the gate until signed in', async () => {
    const { session } = await renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'Reminders' })).toBeInTheDocument()
    // Reminders belong to the Overview's tab (D58).
    const nav = screen.getByRole('navigation', { name: 'Workspace' })
    expect(within(nav).getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText(PREVIEW_NOTICE)).toBeInTheDocument()
    act(() => session.userChanged(null))
    expect(screen.getByRole('heading', { name: 'Sign in to open your workspace' })).toBeInTheDocument()
  })

  it('says it is opening, then lists what is due now, overdue first, each linked to its record', async () => {
    const page = await renderPage()
    page.ready()
    expect(await screen.findByText('Opening your reminders…')).toHaveAttribute('role', 'status')
    await waitFor(() => expect(screen.queryByText('Opening your reminders…')).not.toBeInTheDocument())
    expect(within(nowCard()).getByText('3 reminders due')).toBeInTheDocument()
    expect(dueNow()).toEqual(['Bank statement', 'Get your passport', 'Ask for the recommendation letter'])
    const [expired, passport, letter] = within(nowCard()).getAllByRole('listitem')
    expect(within(expired).getByRole('link', { name: 'Bank statement' })).toHaveAttribute('href', '/workspace/documents/custom-bbbbbbbbbbbb')
    expect(within(expired).getByText('Expired on 1 December')).toBeInTheDocument()
    expect(within(expired).getByText('Document')).toBeInTheDocument()
    expect(within(passport).getByRole('link', { name: 'Get your passport' })).toHaveAttribute('href', '/workspace/tasks/gksu-2027--passport')
    expect(within(passport).getByText('Due today')).toBeInTheDocument()
    expect(within(passport).getByText('Task')).toBeInTheDocument()
    expect(within(letter).getByText('Due in 2 days')).toBeInTheDocument()
    expect(within(letter).getByText('Deadline')).toBeInTheDocument()
    expect(within(letter).getByRole('button', { name: 'Dismiss: “Ask for the recommendation letter”' })).toBeInTheDocument()
    // Each reminder shown is recorded once (D52).
    await waitFor(() => expect(page.repo.recordShown).toHaveBeenCalledTimes(1))
    expect(fake.records.size).toBe(3)
  })

  it('labels a reminder about an official deadline Official, and says when its date changed', async () => {
    fake.tasks = []
    fake.documents = []
    // The app's timeline gives 24 December 2026 for the TOPIK certificate; this deadline was added with another date.
    fake.deadlines = [deadline('official--u27-topik-certificate', { kind: 'official', eventId: 'u27-topik-certificate', title: 'Send a new TOPIK 5 or 6 certificate', dueDate: '2026-12-20', timezone: 'Asia/Seoul' })]
    await open()
    const items = within(nowCard()).getAllByRole('listitem')
    expect(items.length).toBeGreaterThan(0)
    const changed = items.find((li) => within(li).queryByText(/^Official date changed to /))
    expect(changed).toBeDefined()
    expect(within(changed!).getByText('Official')).toBeInTheDocument()
  })

  it('says when nothing is due', async () => {
    fake.tasks = []
    fake.documents = []
    fake.deadlines = []
    await open()
    expect(within(nowCard()).getByText('Nothing due right now')).toBeInTheDocument()
    expect(within(nowCard()).getByText('Nothing due')).toBeInTheDocument()
    expect(within(earlier()).getByText('Nothing here yet.')).toBeInTheDocument()
  })

  it('explains a failed read and reads again on “Try again”', async () => {
    fake.failRead = true
    const page = await renderPage()
    page.ready()
    expect(await screen.findByRole('alert')).toHaveTextContent('We couldn’t open your reminders. Check your connection and try again.')
    fake.failRead = false
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Now' })).toBeInTheDocument()
  })

  it('sends an account without a record to the account page', async () => {
    fake.profile = null
    await open()
    expect(screen.getByText('Your account isn’t fully set up yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the account page' })).toHaveAttribute('href', '/account')
  })

  it('never asks for notification permission, and shows no score or percentage', async () => {
    const requestPermission = vi.fn()
    vi.stubGlobal('Notification', { permission: 'default', requestPermission })
    await open()
    expect(requestPermission).not.toHaveBeenCalled()
    expect(document.body.textContent).not.toMatch(/%|score|readiness|streak/i)
    vi.unstubAllGlobals()
  })
})

describe('Reminders: dismiss, undo and restore', () => {
  it('dismiss takes the reminder away at once; Undo brings it back', async () => {
    const page = await open()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Dismiss: “Get your passport”' }))
    const status = await within(nowCard()).findByText('Dismissed: “Get your passport”.')
    expect(status).toHaveAttribute('role', 'status')
    expect(dueNow()).toEqual(['Bank statement', 'Ask for the recommendation letter'])
    expect(page.repo.setDismissed).toHaveBeenCalledWith('alice', expect.objectContaining({ id: PASSPORT_TASK }), true, expect.any(Function))
    // The button went away with the reminder: focus is on the message, with Undo next to it.
    await waitFor(() => expect(status.parentElement!.parentElement).toHaveFocus())
    expect(within(earlier()).getByRole('link', { name: 'Get your passport' })).toBeInTheDocument()
    expect(within(earlier()).getByText('Dismissed')).toBeInTheDocument()

    await user.click(within(nowCard()).getByRole('button', { name: 'Undo' }))
    expect(await within(nowCard()).findByText('Back in your reminders: “Get your passport”.')).toBeInTheDocument()
    expect(dueNow()).toEqual(['Bank statement', 'Get your passport', 'Ask for the recommendation letter'])
    expect(page.repo.setDismissed).toHaveBeenLastCalledWith('alice', expect.objectContaining({ id: PASSPORT_TASK }), false, expect.any(Function))
    expect(within(nowCard()).queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  })

  it('puts the reminder back and says why when dismissing fails', async () => {
    await open()
    fake.failDismiss = true
    await userEvent.setup().click(screen.getByRole('button', { name: 'Dismiss: “Get your passport”' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('We couldn’t save this change. Try again.')
    expect(dueNow()).toContain('Get your passport')
    expect(within(nowCard()).queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  })

  it('refuses while offline', async () => {
    await open()
    setOnline(false)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Dismiss: “Get your passport”' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You’re offline. Nothing was saved: try again when you’re back online.')
    expect(dueNow()).toContain('Get your passport')
  })

  it('lists earlier reminders: dismissed ones can be restored; those no longer due say so', async () => {
    fake.records.set(LETTER, { ...(await import('../data/reminderRepository')).localNewRecord({ id: LETTER, type: 'deadline-due', entityType: 'deadline', entityId: 'custom-aaaaaaaaaaaa', date: '2026-12-08' }, 5), dismissedAt: 20, updatedAt: 20 })
    const done = { id: 'task-due--2026-12-06--done', type: 'task-due', entityType: 'task', entityId: 'done', date: '2026-12-06' } as const
    const gone = { id: 'document-expiring--2026-12-30--custom-cccccccccccc', type: 'document-expiring', entityType: 'document', entityId: 'custom-cccccccccccc', date: '2026-12-30' } as const
    const { localNewRecord } = await import('../data/reminderRepository')
    fake.records.set(done.id, localNewRecord(done, 15))
    fake.records.set(gone.id, localNewRecord(gone, 12))
    await open()
    expect(dueNow()).toEqual(['Bank statement', 'Get your passport'])
    const fold = earlier()
    expect(within(fold).getByText('3 reminders')).toBeInTheDocument()
    const rows = within(fold).getAllByRole('listitem')
    expect(rows.map((li) => within(li).getAllByText(/./)[0].textContent)).toEqual(['Ask for the recommendation letter', 'Task done', 'A document no longer in your list'])
    expect(within(rows[0]).getByText('Deadline due 8 December 2026')).toBeInTheDocument()
    expect(within(rows[1]).getByText('No longer due')).toBeInTheDocument()
    expect(within(rows[1]).queryByRole('button')).not.toBeInTheDocument()
    expect(within(rows[2]).queryByRole('link')).not.toBeInTheDocument()

    await userEvent.setup().click(within(rows[0]).getByRole('button', { name: 'Restore: “Ask for the recommendation letter”' }))
    expect(await within(nowCard()).findByText('Back in your reminders: “Ask for the recommendation letter”.')).toBeInTheDocument()
    expect(dueNow()).toEqual(['Bank statement', 'Get your passport', 'Ask for the recommendation letter'])
  })
})

describe('Reminders: settings', () => {
  it('shows the defaults, the time zone and the channels, email and phone never on', async () => {
    await open()
    const card = settingsCard()
    expect(within(card).getByRole('checkbox', { name: 'Reminders in the app' })).toBeChecked()
    expect(within(card).getByRole('checkbox', { name: 'Tasks with a due date' })).toBeChecked()
    expect(within(card).getByRole('checkbox', { name: 'Deadlines' })).toBeChecked()
    expect(within(card).getByRole('checkbox', { name: 'Document expiry dates' })).toBeChecked()
    expect(within(card).getByRole('combobox', { name: 'Remind me before tasks and deadlines' })).toHaveValue('3')
    expect(within(card).getByRole('combobox', { name: 'Expiry reminders from' })).toHaveValue('60')
    expect(within(card).getByLabelText('Pause until')).toHaveValue('')
    expect(within(card).getByText(/^Times use your time zone: Asia\/Kolkata\./)).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: 'My profile' })).toHaveAttribute('href', '/workspace/profile')
    const channels = within(card).getAllByRole('listitem').map((li) => li.textContent)
    expect(channels).toEqual(['In the appOn', 'EmailNot available yet', 'Phone notificationsNot available yet'])
    expect(within(card).getByText('Reminders show when you open the app. Nothing is sent to your email or phone.')).toBeInTheDocument()
  })

  it('uses the device’s zone when the profile has none, and says where to set one', async () => {
    setProfile({ timezone: null })
    await open()
    expect(within(settingsCard()).getByText(/^Times use this device’s time zone: /)).toBeInTheDocument()
    expect(within(settingsCard()).getByText(/Set yours in/)).toBeInTheDocument()
  })

  it('saves what changed, says so once saved, and the reminders follow', async () => {
    const page = await open()
    const user = userEvent.setup()
    const card = settingsCard()
    await user.click(within(card).getByRole('checkbox', { name: 'Tasks with a due date' }))
    await user.selectOptions(within(card).getByRole('combobox', { name: 'Remind me before tasks and deadlines' }), '1')
    expect(within(card).getByText('Not saved yet')).toBeInTheDocument()
    await user.click(within(card).getByRole('button', { name: 'Save settings' }))
    expect(await within(card).findByText('Saved.')).toBeInTheDocument()
    expect(page.repo.saveReminderSettings).toHaveBeenCalledWith('alice', { ...DEFAULT_REMINDER_SETTINGS, taskReminders: false, daysBefore: 1 }, null)
    expect(within(card).queryByText('Not saved yet')).not.toBeInTheDocument()
    expect(dueNow()).toEqual(['Bank statement'])
    expect(within(card).getByRole('checkbox', { name: 'Tasks with a due date' })).not.toBeChecked()
  })

  it('says when nothing changed', async () => {
    fake.settings = { ...DEFAULT_REMINDER_SETTINGS, createdAt: 1, updatedAt: 1 }
    await open()
    await userEvent.setup().click(within(settingsCard()).getByRole('button', { name: 'Save settings' }))
    expect(await within(settingsCard()).findByText('No changes to save.')).toBeInTheDocument()
  })

  it('asks for a pause date from today on, then pauses reminders until the end of it', async () => {
    const page = await open()
    const user = userEvent.setup()
    const card = settingsCard()
    const pause = within(card).getByLabelText('Pause until')
    await user.type(pause, '2026-12-01')
    await user.click(within(card).getByRole('button', { name: 'Save settings' }))
    expect(await within(card).findByRole('alert')).toHaveTextContent('Some settings need a change before they can be saved.')
    expect(pause).toHaveAttribute('aria-invalid', 'true')
    expect(within(card).getByText('Choose today or a later date.')).toBeInTheDocument()
    await waitFor(() => expect(pause).toHaveFocus())
    expect(page.repo.saveReminderSettings).not.toHaveBeenCalled()

    await user.clear(pause)
    await user.type(pause, '2027-01-10')
    await user.click(within(card).getByRole('button', { name: 'Save settings' }))
    expect(await within(card).findByText('Saved.')).toBeInTheDocument()
    expect(within(nowCard()).getByText('Reminders are paused')).toBeInTheDocument()
    expect(within(nowCard()).getByText('Until the end of 10 January 2027. Change it in Reminder settings below.')).toBeInTheDocument()
    await user.click(within(card).getByRole('button', { name: 'No pause' }))
    expect(pause).toHaveValue('')
  })

  it('turning reminders off empties the list and shows In the app as Off', async () => {
    await open()
    const user = userEvent.setup()
    const card = settingsCard()
    await user.click(within(card).getByRole('checkbox', { name: 'Reminders in the app' }))
    expect(within(card).getAllByRole('listitem')[0]).toHaveTextContent('In the appOff')
    await user.click(within(card).getByRole('button', { name: 'Save settings' }))
    expect(await within(nowCard()).findByText('Reminders are off')).toBeInTheDocument()
    expect(dueNow()).toEqual([])
  })

  it('keeps the choices and says why when saving fails', async () => {
    const page = await open()
    vi.mocked(page.repo.saveReminderSettings).mockRejectedValueOnce(Object.assign(new Error('internal'), { code: 'internal' }))
    const user = userEvent.setup()
    const card = settingsCard()
    await user.click(within(card).getByRole('checkbox', { name: 'Deadlines' }))
    await user.click(within(card).getByRole('button', { name: 'Save settings' }))
    expect(await within(card).findByRole('alert')).toHaveTextContent('We couldn’t save this change. Try again.')
    expect(within(card).getByRole('checkbox', { name: 'Deadlines' })).not.toBeChecked()
    expect(within(card).getByText('Not saved yet')).toBeInTheDocument()
  })
})
