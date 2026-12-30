import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_REMINDER_SETTINGS, type ReminderSettings } from '../domain/reminders'
import type { StoredDeadline } from './deadlineRepository'
import type { StoredDocument } from './documentRepository'
import type { StoredReminderRecord, StoredReminderSettings } from './reminderRepository'
import type { StoredTask } from './taskRepository'
import { SAVE_SLOW_MS } from './useProfileRecord'

// The hook reaches Firestore only through the repositories, replaced here; their error classes and helpers are real.
const repo = vi.hoisted(() => ({
  loadReminderSettings: vi.fn(),
  loadReminderRecords: vi.fn(),
  saveReminderSettings: vi.fn(),
  recordShown: vi.fn(),
  setDismissed: vi.fn(),
  loadRoadmapRecords: vi.fn(),
  loadDocuments: vi.fn(),
  loadDeadlines: vi.fn(),
}))
vi.mock('./reminderRepository', async () => {
  const actual = await vi.importActual<typeof import('./reminderRepository')>('./reminderRepository')
  return { ...actual, loadReminderSettings: repo.loadReminderSettings, loadReminderRecords: repo.loadReminderRecords, saveReminderSettings: repo.saveReminderSettings, recordShown: repo.recordShown, setDismissed: repo.setDismissed }
})
vi.mock('./taskRepository', async () => ({ ...(await vi.importActual<typeof import('./taskRepository')>('./taskRepository')), loadRoadmapRecords: repo.loadRoadmapRecords }))
vi.mock('./documentRepository', async () => ({ ...(await vi.importActual<typeof import('./documentRepository')>('./documentRepository')), loadDocuments: repo.loadDocuments }))
vi.mock('./deadlineRepository', async () => ({ ...(await vi.importActual<typeof import('./deadlineRepository')>('./deadlineRepository')), loadDeadlines: repo.loadDeadlines }))
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))

const fbError = (code: string) => Object.assign(new Error(code), { name: 'FirebaseError', code })

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

const task = (id: string, p: Partial<StoredTask> = {}) => ({ id, title: `Task ${id}`, status: 'not-started', dueDate: null, archivedAt: null, ...p }) as StoredTask
const deadline = (id: string, p: Partial<StoredDeadline> = {}) =>
  ({ id, title: `Deadline ${id}`, kind: 'personal', status: 'active', reminderEnabled: true, dueDate: '2026-12-08', dueTime: null, timezone: 'Asia/Seoul', eventId: null, ...p }) as StoredDeadline
const doc = (id: string, p: Partial<StoredDocument> = {}) => ({ id, name: `Document ${id}`, status: 'not-started', expiryDate: null, archivedAt: null, ...p }) as StoredDocument
const record = (id: string, p: Partial<StoredReminderRecord> = {}): StoredReminderRecord => {
  const [type, date, entityId] = id.split(/--(\d{4}-\d{2}-\d{2})--/)
  const entityType = type.startsWith('task') ? 'task' : type.startsWith('document') ? 'document' : 'deadline'
  return { id, schemaVersion: 1, type, entityType, entityId, date, channel: 'in-app', deliveredAt: 1, readAt: null, dismissedAt: null, createdAt: 1, updatedAt: 1, ...p } as StoredReminderRecord
}
const storedSettings = (p: Partial<ReminderSettings> = {}): StoredReminderSettings => ({ ...DEFAULT_REMINDER_SETTINGS, ...p, createdAt: 1, updatedAt: 1 })

const DUE_TODAY = 'task-due--2026-12-06--gksu-2027--passport'
const DEADLINE_DUE = 'deadline-due--2026-12-08--custom-aaaaaaaaaaaa'
const EXPIRED = 'document-expired--2026-12-01--custom-bbbbbbbbbbbb'

/** Alice's records, as the stores read them. */
function seed(p: { settings?: StoredReminderSettings | null; records?: StoredReminderRecord[]; tasks?: StoredTask[]; documents?: StoredDocument[]; deadlines?: StoredDeadline[] } = {}) {
  repo.loadReminderSettings.mockResolvedValue(p.settings ?? null)
  repo.loadReminderRecords.mockResolvedValue(p.records ?? [])
  repo.loadRoadmapRecords.mockResolvedValue({ roadmaps: [], tasks: p.tasks ?? [task('gksu-2027--passport', { title: 'Get your passport', dueDate: '2026-12-06' })] })
  repo.loadDocuments.mockResolvedValue(p.documents ?? [doc('custom-bbbbbbbbbbbb', { name: 'Passport', expiryDate: '2026-12-01' })])
  repo.loadDeadlines.mockResolvedValue(p.deadlines ?? [deadline('custom-aaaaaaaaaaaa', { title: 'Ask for the letter' })])
}

/** Fresh modules (the stores and the session live in modules) and a signed-in Alice. */
async function fresh() {
  vi.resetModules()
  const hooks = await import('./useReminders')
  const { session } = await import('../auth/session')
  act(() => {
    session.userChanged({ uid: 'alice', email: 'alice@example.com', emailVerified: true })
    session.setupSucceeded('alice')
  })
  return { ...hooks, session }
}

async function opened(zone: string | null = 'Asia/Seoul') {
  const m = await fresh()
  const view = renderHook(({ z }) => m.useReminders('alice', z), { initialProps: { z: zone } })
  if (zone !== null) await waitFor(() => expect(view.result.current.load.state).toBe('loaded'))
  return { ...m, view }
}

function loaded(view: { result: { current: { load: unknown } } }) {
  const load = view.result.current.load as import('./useReminders').RemindersLoad
  if (load.state !== 'loaded') throw new Error(`not loaded: ${load.state}`)
  return load
}

beforeEach(() => {
  vi.clearAllMocks()
  setOnline(true)
  repo.recordShown.mockImplementation(async (_uid: string, reminders: { id: string }[]) => reminders.map((r) => record(r.id, { deliveredAt: 5, createdAt: 5, updatedAt: 5 })))
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-06T12:00:00+09:00'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('reading', () => {
  it('reads the settings, records, tasks, documents and deadlines once, and works the reminders out', async () => {
    seed()
    const m = await opened()
    const load = loaded(m.view)
    expect(load.current.map((r) => [r.id, r.title, r.dueText])).toEqual([
      [EXPIRED, 'Passport', 'Expired on 1 December'],
      [DUE_TODAY, 'Get your passport', 'Due today'],
      [DEADLINE_DUE, 'Ask for the letter', 'Due in 2 days'],
    ])
    expect(load).toMatchObject({ dismissed: [], history: [], settings: DEFAULT_REMINDER_SETTINGS, stored: null, zone: 'Asia/Seoul', today: '2026-12-06' })
    for (const read of [repo.loadReminderSettings, repo.loadReminderRecords, repo.loadDocuments, repo.loadDeadlines]) expect(read).toHaveBeenCalledWith('alice')
    renderHook(() => m.useReminders('alice', 'Asia/Seoul'))
    expect(repo.loadReminderRecords).toHaveBeenCalledTimes(1)
    expect(repo.loadRoadmapRecords).toHaveBeenCalledTimes(1)
  })

  it('works nothing out while the zone is not known, and counts days in the zone given', async () => {
    seed({ tasks: [task('a', { dueDate: '2026-12-06' })], documents: [], deadlines: [] })
    // 7 December, 00:30 in Korea; still 6 December in India.
    vi.setSystemTime(new Date('2026-12-07T00:30:00+09:00'))
    const m = await opened(null)
    await waitFor(() => expect(repo.loadDeadlines).toHaveBeenCalled())
    expect(m.view.result.current.load).toEqual({ state: 'loading' })
    m.view.rerender({ z: 'Asia/Kolkata' })
    await waitFor(() => expect(loaded(m.view).current.map((r) => r.id)).toEqual(['task-due--2026-12-06--a']))
    m.view.rerender({ z: 'Asia/Seoul' })
    expect(loaded(m.view).current.map((r) => r.id)).toEqual(['task-overdue--2026-12-06--a'])
  })

  it('uses the settings saved, and leaves dismissed reminders out of the current ones', async () => {
    seed({ settings: storedSettings({ documentExpiryReminders: false }), records: [record(DUE_TODAY, { dismissedAt: 10, updatedAt: 10 }), record('task-due--2026-11-01--gone', { updatedAt: 3 })] })
    const m = await opened()
    const load = loaded(m.view)
    expect(load.current.map((r) => r.id)).toEqual([DEADLINE_DUE])
    expect(load.dismissed.map((r) => r.id)).toEqual([DUE_TODAY])
    expect(load.stored).toEqual({ ...DEFAULT_REMINDER_SETTINGS, documentExpiryReminders: false })
    expect(load.history.map((h) => [h.id, h.dismissed, h.reminder?.id ?? null, h.title])).toEqual([
      [DUE_TODAY, true, DUE_TODAY, 'Get your passport'],
      ['task-due--2026-11-01--gone', false, null, null],
    ])
  })

  it('says when something can’t be read, and reads again only what failed', async () => {
    seed()
    repo.loadDocuments.mockRejectedValueOnce(fbError('unavailable'))
    const m = await fresh()
    const view = renderHook(() => m.useReminders('alice', 'Asia/Seoul'))
    await waitFor(() => expect(view.result.current.load).toEqual({ state: 'error', message: 'We couldn’t open your documents. Check your connection and try again.' }))
    act(() => view.result.current.reload())
    await waitFor(() => expect(view.result.current.load.state).toBe('loaded'))
    expect(repo.loadDocuments).toHaveBeenCalledTimes(2)
    expect(repo.loadReminderRecords).toHaveBeenCalledTimes(1)
    expect(repo.loadDeadlines).toHaveBeenCalledTimes(1)
  })

  it('names its own records when those can’t be read', async () => {
    seed()
    repo.loadReminderRecords.mockRejectedValueOnce(fbError('permission-denied'))
    const m = await fresh()
    const view = renderHook(() => m.useReminders('alice', 'Asia/Seoul'))
    await waitFor(() => expect(view.result.current.load).toEqual({ state: 'error', message: m.REMINDER_MESSAGES.noAccess }))
  })

  it('takes the profile’s zone if known, else the device’s', async () => {
    const m = await fresh()
    expect(m.reminderZone('Asia/Kolkata')).toBe('Asia/Kolkata')
    expect(m.reminderZone('Mars/Olympus_Mons')).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone)
    expect(m.reminderZone(null)).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone)
  })
})

describe('recording reminders shown (D52)', () => {
  it('makes the records of reminders shown for the first time, once, in the background', async () => {
    seed({ records: [record(DEADLINE_DUE)] })
    const m = await opened()
    await waitFor(() => expect(repo.recordShown).toHaveBeenCalledTimes(1))
    const [uid, sent] = repo.recordShown.mock.calls[0]
    expect(uid).toBe('alice')
    expect(sent.map((r: { id: string }) => r.id)).toEqual([EXPIRED, DUE_TODAY])
    // Shown again (another page, a minute later): nothing is made twice.
    renderHook(() => m.useReminders('alice', 'Asia/Seoul'))
    await act(async () => vi.setSystemTime(new Date('2026-12-06T12:05:00+09:00')))
    m.view.rerender({ z: 'Asia/Seoul' })
    expect(repo.recordShown).toHaveBeenCalledTimes(1)
  })

  it('makes none while offline, or while reminders are off', async () => {
    seed()
    setOnline(false)
    await opened()
    expect(repo.recordShown).not.toHaveBeenCalled()
    setOnline(true)
    seed({ settings: storedSettings({ inAppEnabled: false }) })
    const m = await opened()
    expect(loaded(m.view).current).toEqual([])
    expect(repo.recordShown).not.toHaveBeenCalled()
  })

  it('a failure is silent, and tried again the next time the page opens', async () => {
    seed()
    repo.recordShown.mockRejectedValueOnce(fbError('unavailable'))
    const m = await opened()
    await waitFor(() => expect(repo.recordShown).toHaveBeenCalledTimes(1))
    expect(loaded(m.view).current).toHaveLength(3)
    m.view.rerender({ z: 'Asia/Seoul' })
    expect(repo.recordShown).toHaveBeenCalledTimes(1)
    m.view.unmount()
    renderHook(() => m.useReminders('alice', 'Asia/Seoul'))
    await waitFor(() => expect(repo.recordShown).toHaveBeenCalledTimes(2))
  })

  it('reads the records again when some were made on another device meanwhile', async () => {
    seed()
    repo.recordShown.mockResolvedValueOnce([])
    // The second read finds them, one dismissed on the other device.
    repo.loadReminderRecords.mockResolvedValueOnce([]).mockResolvedValueOnce([record(DUE_TODAY, { dismissedAt: 9 }), record(DEADLINE_DUE), record(EXPIRED)])
    const m = await opened()
    await waitFor(() => expect(repo.loadReminderRecords).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(loaded(m.view).dismissed.map((r) => r.id)).toEqual([DUE_TODAY]))
  })
})

describe('dismiss and undo', () => {
  it('dismiss takes the reminder away at once, and Undo brings it back', async () => {
    seed({ records: [record(DUE_TODAY), record(DEADLINE_DUE), record(EXPIRED)] })
    const m = await opened()
    const reminder = loaded(m.view).current.find((r) => r.id === DUE_TODAY)!
    let finish: (v: StoredReminderRecord) => void = () => {}
    repo.setDismissed.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    let pending: Promise<unknown> = Promise.resolve()
    act(() => {
      pending = m.view.result.current.actions.dismiss(reminder)
    })
    expect(loaded(m.view).current.map((r) => r.id)).not.toContain(DUE_TODAY)
    expect(loaded(m.view).dismissed.map((r) => r.id)).toEqual([DUE_TODAY])
    expect(repo.setDismissed).toHaveBeenCalledWith('alice', reminder, true, expect.any(Function))
    await act(async () => finish(record(DUE_TODAY, { dismissedAt: 20, updatedAt: 20 })))
    await expect(pending).resolves.toMatchObject({ ok: true })

    repo.setDismissed.mockResolvedValueOnce(record(DUE_TODAY, { updatedAt: 30 }))
    let result: unknown
    await act(async () => {
      result = await m.view.result.current.actions.restore(reminder)
    })
    expect(result).toMatchObject({ ok: true })
    expect(repo.setDismissed).toHaveBeenLastCalledWith('alice', reminder, false, expect.any(Function))
    expect(loaded(m.view).current.map((r) => r.id)).toContain(DUE_TODAY)
  })

  it('puts the reminder back when dismissing fails, and says why', async () => {
    seed({ records: [record(DUE_TODAY), record(DEADLINE_DUE), record(EXPIRED)] })
    const m = await opened()
    const reminder = loaded(m.view).current.find((r) => r.id === DUE_TODAY)!
    repo.setDismissed.mockRejectedValueOnce(fbError('internal'))
    let result: unknown
    await act(async () => {
      result = await m.view.result.current.actions.dismiss(reminder)
    })
    expect(result).toEqual({ ok: false, reason: 'failed', message: m.REMINDER_MESSAGES.saveFailed })
    expect(loaded(m.view).current.map((r) => r.id)).toContain(DUE_TODAY)
    repo.setDismissed.mockRejectedValueOnce(fbError('permission-denied'))
    await act(async () => {
      result = await m.view.result.current.actions.dismiss(reminder)
    })
    expect(result).toMatchObject({ reason: 'no-access', message: m.REMINDER_MESSAGES.noAccessSave })
  })

  it('dismissing one without a record yet takes it away, and a failure leaves it as it was', async () => {
    seed()
    repo.recordShown.mockReturnValue(new Promise(() => {}))
    const m = await opened()
    const reminder = loaded(m.view).current.find((r) => r.id === DUE_TODAY)!
    repo.setDismissed.mockRejectedValueOnce(fbError('internal'))
    let pending: Promise<unknown> = Promise.resolve()
    act(() => {
      pending = m.view.result.current.actions.dismiss(reminder)
    })
    expect(loaded(m.view).current.map((r) => r.id)).not.toContain(DUE_TODAY)
    await act(async () => {
      await pending
    })
    expect(loaded(m.view).current.map((r) => r.id)).toContain(DUE_TODAY)
  })

  it('refuses while offline, changing nothing', async () => {
    seed({ records: [record(DUE_TODAY), record(DEADLINE_DUE), record(EXPIRED)] })
    const m = await opened()
    setOnline(false)
    const reminder = loaded(m.view).current[1]
    await expect(m.view.result.current.actions.dismiss(reminder)).resolves.toEqual({ ok: false, reason: 'offline', message: m.REMINDER_MESSAGES.offline })
    expect(repo.setDismissed).not.toHaveBeenCalled()
    expect(loaded(m.view).current).toHaveLength(3)
  })
})

describe('settings', () => {
  it('the first save sends the whole set against nothing stored; the next only against what is stored', async () => {
    seed()
    const m = await opened()
    repo.saveReminderSettings.mockResolvedValueOnce(['inAppEnabled', 'emailEnabled', 'pushEnabled', 'taskReminders', 'deadlineReminders', 'documentExpiryReminders', 'daysBefore', 'expiryDaysBefore', 'pausedUntil'])
    const next = { ...DEFAULT_REMINDER_SETTINGS, taskReminders: false }
    let result: unknown
    await act(async () => {
      result = await m.view.result.current.actions.saveSettings(next)
    })
    expect(result).toMatchObject({ ok: true })
    expect(repo.saveReminderSettings).toHaveBeenCalledWith('alice', next, null)
    expect(loaded(m.view)).toMatchObject({ settings: next, stored: next })
    expect(loaded(m.view).current.map((r) => r.type)).toEqual(['document-expired', 'deadline-due'])

    repo.saveReminderSettings.mockResolvedValueOnce(['daysBefore'])
    await act(async () => {
      await m.view.result.current.actions.saveSettings({ ...next, daysBefore: 1 })
    })
    expect(repo.saveReminderSettings).toHaveBeenLastCalledWith('alice', { ...next, daysBefore: 1 }, next)
    expect(loaded(m.view).current.map((r) => r.type)).toEqual(['document-expired'])
  })

  it('keeps what is shown when nothing was sent', async () => {
    seed({ settings: storedSettings() })
    const m = await opened()
    repo.saveReminderSettings.mockResolvedValueOnce([])
    await act(async () => {
      await m.view.result.current.actions.saveSettings(DEFAULT_REMINDER_SETTINGS)
    })
    expect(repo.saveReminderSettings).toHaveBeenCalledWith('alice', DEFAULT_REMINDER_SETTINGS, DEFAULT_REMINDER_SETTINGS)
    expect(loaded(m.view).stored).toEqual(DEFAULT_REMINDER_SETTINGS)
  })

  it('passes problems on, refuses while offline, says when slow', async () => {
    seed()
    const m = await opened()
    const { ReminderSettingsValidationError } = await import('./reminderRepository')
    repo.saveReminderSettings.mockRejectedValueOnce(new ReminderSettingsValidationError(['pausedUntil']))
    await expect(m.view.result.current.actions.saveSettings(DEFAULT_REMINDER_SETTINGS)).resolves.toEqual({
      ok: false,
      reason: 'invalid',
      message: m.REMINDER_MESSAGES.fixFields,
      problems: ['pausedUntil'],
    })
    setOnline(false)
    await expect(m.view.result.current.actions.saveSettings(DEFAULT_REMINDER_SETTINGS)).resolves.toMatchObject({ reason: 'offline' })
    setOnline(true)
    vi.useFakeTimers()
    let finish: (v: unknown) => void = () => {}
    repo.saveReminderSettings.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    const pending = m.view.result.current.actions.saveSettings({ ...DEFAULT_REMINDER_SETTINGS, daysBefore: 14 })
    await vi.advanceTimersByTimeAsync(SAVE_SLOW_MS)
    await expect(pending).resolves.toEqual({ ok: false, reason: 'slow', message: m.REMINDER_MESSAGES.saveSlow })
    // It still lands: the saved settings are used when it does.
    await act(async () => finish(['daysBefore']))
    expect(loaded(m.view).settings.daysBefore).toBe(14)
  })
})

describe('accounts', () => {
  it('forgets the records on sign-out', async () => {
    seed()
    const m = await opened()
    act(() => m.session.userChanged(null))
    expect(m.view.result.current.load).toEqual({ state: 'loading' })
  })
})
