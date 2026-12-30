import { describe, expect, it } from 'vitest'
import { kstAt, kstDay } from '../../content/kst'
import type { TimelineEvent } from '../../content/model'
import { currentReminders, dayText, HISTORY_MAX, orderReminders, reminderHistory, remindersOff, type DeadlineInput, type DocumentInput, type PlanInput, type ReminderRecordInput, type TaskInput } from './reminderPlan'
import { DEFAULT_REMINDER_SETTINGS, reminderId, type ReminderSettings } from './reminders'
import { todayIn } from './zonedTime'

const KOREA = 'Asia/Seoul'
const INDIA = 'Asia/Kolkata'
/** 6 December 2026, noon in Korea. */
const NOW = Date.parse('2026-12-06T12:00:00+09:00')

const task = (id: string, p: Partial<TaskInput> = {}): TaskInput => ({ id, title: `Task ${id}`, status: 'not-started', dueDate: null, archivedAt: null, ...p })
const deadline = (id: string, p: Partial<DeadlineInput> = {}): DeadlineInput => ({
  id,
  title: `Deadline ${id}`,
  kind: 'personal',
  status: 'active',
  reminderEnabled: true,
  dueDate: '2026-12-08',
  dueTime: null,
  timezone: KOREA,
  eventId: null,
  ...p,
})
const doc = (id: string, p: Partial<DocumentInput> = {}): DocumentInput => ({ id, name: `Document ${id}`, status: 'not-started', expiryDate: null, archivedAt: null, ...p })

const event = (id: string, date: TimelineEvent['date']): TimelineEvent => ({
  id,
  program: 'gks-u',
  year: 2027,
  layer: 'current',
  phase: 'final-results',
  title: `Event ${id}`,
  date,
  track: 'all',
  sourceIds: ['S1'],
  verification: 'confirmed',
})

/** Works the reminders out at `now` in `zone`, with today taken from them. */
function plan(p: Partial<Omit<PlanInput, 'settings'>> & { settings?: Partial<ReminderSettings> } = {}) {
  const zone = p.zone ?? KOREA
  const now = p.now ?? NOW
  return currentReminders({
    tasks: [],
    deadlines: [],
    documents: [],
    today: todayIn(zone, now),
    timelines: [],
    ...p,
    zone,
    now,
    settings: { ...DEFAULT_REMINDER_SETTINGS, ...p.settings },
  })
}
const ids = (p: Parameters<typeof plan>[0]) => plan(p).map((r) => r.id)

describe('settings', () => {
  it('give nothing while reminders are off, or paused through today', () => {
    const tasks = [task('a', { dueDate: '2026-12-06' })]
    expect(ids({ tasks })).toEqual(['task-due--2026-12-06--a'])
    expect(plan({ tasks, settings: { inAppEnabled: false } })).toEqual([])
    expect(plan({ tasks, settings: { pausedUntil: '2026-12-06' } })).toEqual([])
    expect(plan({ tasks, settings: { pausedUntil: '2027-01-31' } })).toEqual([])
    expect(ids({ tasks, settings: { pausedUntil: '2026-12-05' } })).toEqual(['task-due--2026-12-06--a'])
    expect(remindersOff(DEFAULT_REMINDER_SETTINGS, '2026-12-06')).toBe(false)
  })

  it('leave out each category that is off', () => {
    const input = {
      tasks: [task('t', { dueDate: '2026-12-07' })],
      deadlines: [deadline('custom-aaaaaaaaaaaa')],
      documents: [doc('custom-bbbbbbbbbbbb', { expiryDate: '2026-12-20' })],
    }
    expect(plan(input).map((r) => r.type)).toEqual(['task-due', 'deadline-due', 'document-expiring'])
    expect(plan({ ...input, settings: { taskReminders: false } }).map((r) => r.type)).toEqual(['deadline-due', 'document-expiring'])
    expect(plan({ ...input, settings: { deadlineReminders: false } }).map((r) => r.type)).toEqual(['task-due', 'document-expiring'])
    expect(plan({ ...input, settings: { documentExpiryReminders: false } }).map((r) => r.type)).toEqual(['task-due', 'deadline-due'])
  })
})

describe('tasks', () => {
  it('are due from N days before, and overdue once the date has passed', () => {
    const tasks = [
      task('today', { dueDate: '2026-12-06' }),
      task('three', { dueDate: '2026-12-09' }),
      task('four', { dueDate: '2026-12-10' }),
      task('late', { dueDate: '2026-12-05', title: 'Get your passport' }),
    ]
    const reminders = plan({ tasks })
    expect(reminders.map((r) => [r.type, r.entityId, r.dueText])).toEqual([
      ['task-overdue', 'late', 'Overdue since 5 December'],
      ['task-due', 'today', 'Due today'],
      ['task-due', 'three', 'Due in 3 days'],
    ])
    expect(reminders[0]).toEqual({
      id: 'task-overdue--2026-12-05--late',
      type: 'task-overdue',
      entityType: 'task',
      entityId: 'late',
      date: '2026-12-05',
      title: 'Get your passport',
      href: '/workspace/tasks/late',
      dueText: 'Overdue since 5 December',
      severity: 'overdue',
    })
    expect(ids({ tasks, settings: { daysBefore: 14 } })).toContain('task-due--2026-12-10--four')
    expect(plan({ tasks: [task('t', { dueDate: '2026-12-07' })], settings: { daysBefore: 1 } })[0].dueText).toBe('Due tomorrow')
    expect(plan({ tasks: [task('t', { dueDate: '2026-12-08' })], settings: { daysBefore: 1 } })).toEqual([])
  })

  it('only when open, not archived and with a due date', () => {
    const tasks = [
      task('done', { dueDate: '2026-12-05', status: 'completed' }),
      task('na', { dueDate: '2026-12-05', status: 'not-applicable' }),
      task('archived', { dueDate: '2026-12-05', archivedAt: 5 }),
      task('undated'),
      task('waiting', { dueDate: '2026-12-05', status: 'waiting' }),
      task('going', { dueDate: '2026-12-05', status: 'in-progress' }),
    ]
    expect(plan({ tasks }).map((r) => r.entityId)).toEqual(['going', 'waiting'])
  })

  it('count days in the person’s zone: just after midnight in Korea it is still the day before in India', () => {
    // 7 December, 00:30 in Korea; 6 December, 21:00 in India.
    const now = Date.parse('2026-12-07T00:30:00+09:00')
    const tasks = [task('a', { dueDate: '2026-12-06' })]
    expect(plan({ tasks, now, zone: KOREA }).map((r) => [r.type, r.dueText])).toEqual([['task-overdue', 'Overdue since 6 December']])
    expect(plan({ tasks, now, zone: INDIA }).map((r) => [r.type, r.dueText])).toEqual([['task-due', 'Due today']])
  })

  it('give the year in dates of another year', () => {
    const now = Date.parse('2027-01-03T12:00:00+09:00')
    expect(plan({ tasks: [task('a', { dueDate: '2026-12-30' })], now })[0].dueText).toBe('Overdue since 30 December 2026')
    expect(dayText('2027-01-02', '2027-01-03')).toBe('2 January')
  })
})

describe('deadlines', () => {
  it('a whole day lasts until midnight in its zone: due that day, overdue the next', () => {
    const deadlines = [deadline('custom-aaaaaaaaaaaa', { dueDate: '2026-12-06' })]
    expect(plan({ deadlines }).map((r) => [r.id, r.dueText])).toEqual([['deadline-due--2026-12-06--custom-aaaaaaaaaaaa', 'Due today']])
    const late = plan({ deadlines, now: Date.parse('2026-12-07T00:00:00+09:00') })
    expect(late.map((r) => [r.type, r.dueText, r.href, r.severity])).toEqual([
      ['deadline-overdue', 'Overdue since 6 December', '/workspace/deadlines/custom-aaaaaaaaaaaa', 'overdue'],
    ])
  })

  it('a time of day is the deadline: overdue from that moment', () => {
    const deadlines = [deadline('official--x', { kind: 'official', eventId: null, dueDate: '2026-12-06', dueTime: '18:00' })]
    expect(plan({ deadlines, now: Date.parse('2026-12-06T17:59:00+09:00') }).map((r) => r.type)).toEqual(['deadline-due'])
    expect(plan({ deadlines, now: Date.parse('2026-12-06T18:00:00+09:00') }).map((r) => r.type)).toEqual(['deadline-overdue'])
  })

  it('are due from N days before, in the person’s calendar days', () => {
    const deadlines = [deadline('custom-aaaaaaaaaaaa', { dueDate: '2026-12-09' }), deadline('custom-bbbbbbbbbbbb', { dueDate: '2026-12-10' })]
    expect(plan({ deadlines }).map((r) => [r.entityId, r.dueText])).toEqual([['custom-aaaaaaaaaaaa', 'Due in 3 days']])
    expect(plan({ deadlines, settings: { daysBefore: 7 } }).map((r) => r.dueText)).toEqual(['Due in 3 days', 'Due in 4 days'])
  })

  it('a Korea-time deadline at 18:00 is 14:30 in India: overdue there from 14:30', () => {
    const deadlines = [deadline('official--x', { kind: 'official', dueDate: '2026-12-07', dueTime: '18:00' })]
    expect(plan({ deadlines, zone: INDIA, now: Date.parse('2026-12-07T14:29:00+05:30') }).map((r) => [r.type, r.dueText])).toEqual([['deadline-due', 'Due today']])
    expect(plan({ deadlines, zone: INDIA, now: Date.parse('2026-12-07T14:30:00+05:30') }).map((r) => r.type)).toEqual(['deadline-overdue'])
  })

  it('a whole day in India ends at 03:29 the next day in Korea: due “today” there until then', () => {
    const deadlines = [deadline('custom-aaaaaaaaaaaa', { dueDate: '2026-12-07', timezone: INDIA })]
    const now = Date.parse('2026-12-08T01:00:00+09:00')
    expect(plan({ deadlines, now, zone: KOREA }).map((r) => [r.type, r.dueText])).toEqual([['deadline-due', 'Due today']])
    expect(plan({ deadlines, now, zone: INDIA }).map((r) => [r.type, r.dueText])).toEqual([['deadline-due', 'Due today']])
    expect(plan({ deadlines, now: Date.parse('2026-12-08T03:30:00+09:00') }).map((r) => r.type)).toEqual(['deadline-overdue'])
  })

  it('only while active with the reminder on', () => {
    const due = { dueDate: '2026-12-07' }
    const deadlines = [
      deadline('custom-aaaaaaaaaaaa', { ...due, status: 'completed' }),
      deadline('custom-bbbbbbbbbbbb', { ...due, status: 'dismissed' }),
      deadline('custom-cccccccccccc', { ...due, reminderEnabled: false }),
      deadline('custom-dddddddddddd', due),
    ]
    expect(plan({ deadlines }).map((r) => r.entityId)).toEqual(['custom-dddddddddddd'])
  })

  it('skip a deadline whose zone this browser doesn’t know', () => {
    expect(plan({ deadlines: [deadline('custom-aaaaaaaaaaaa', { timezone: 'Mars/Olympus_Mons' })] })).toEqual([])
  })
})

describe('official dates that changed', () => {
  const official = (p: Partial<DeadlineInput> = {}) =>
    deadline('official--u27-x', { kind: 'official', eventId: 'u27-x', title: 'Final results', dueDate: '2027-01-07', dueTime: null, ...p })

  it('say so, with the new date, and remind by the timeline’s date', () => {
    const timelines = [event('u27-x', kstDay('2026-12-08', '8 December 2026'))]
    const reminders = plan({ deadlines: [official()], timelines })
    expect(reminders.map((r) => [r.id, r.dueText, r.severity])).toEqual([
      ['official-date-changed--2026-12-08--official--u27-x', 'Official date changed to 8 December 2026', 'changed'],
      ['deadline-due--2026-12-08--official--u27-x', 'Due in 2 days', 'soon'],
    ])
    expect(reminders[0]).toMatchObject({ entityType: 'deadline', href: '/workspace/deadlines/official--u27-x', title: 'Final results', date: '2026-12-08' })
  })

  it('give the new time in Korea time when the timeline has one', () => {
    const timelines = [event('u27-x', kstAt('2027-01-08', '10:00', '8 January 2027, 10:00'))]
    expect(plan({ deadlines: [official()], timelines })[0].dueText).toBe('Official date changed to 8 January 2027, 10:00 Korea time')
  })

  it('show even with deadline reminders or the deadline’s reminder off, but not when reminders are off or it is done', () => {
    const timelines = [event('u27-x', kstDay('2027-01-08', 'x'))]
    expect(plan({ deadlines: [official()], timelines, settings: { deadlineReminders: false } }).map((r) => r.type)).toEqual(['official-date-changed'])
    expect(plan({ deadlines: [official({ reminderEnabled: false })], timelines }).map((r) => r.type)).toEqual(['official-date-changed'])
    expect(plan({ deadlines: [official()], timelines, settings: { inAppEnabled: false } })).toEqual([])
    expect(plan({ deadlines: [official({ status: 'completed' })], timelines })).toEqual([])
  })

  it('say nothing when the date is the same, or the event is no longer in the timeline', () => {
    expect(plan({ deadlines: [official()], timelines: [event('u27-x', kstDay('2027-01-07', 'x'))] })).toEqual([])
    expect(plan({ deadlines: [official({ dueDate: '2026-12-07' })], timelines: [] }).map((r) => r.type)).toEqual(['deadline-due'])
  })
})

describe('documents', () => {
  it('expire from N days before (60 by default), then are expired', () => {
    const documents = [
      doc('today', { expiryDate: '2026-12-06' }),
      doc('sixty', { expiryDate: '2027-02-04' }),
      doc('sixty-one', { expiryDate: '2027-02-05' }),
      doc('gone', { expiryDate: '2026-12-01', name: 'Passport' }),
      doc('tomorrow', { expiryDate: '2026-12-07' }),
    ]
    expect(plan({ documents }).map((r) => [r.type, r.entityId, r.dueText])).toEqual([
      ['document-expired', 'gone', 'Expired on 1 December'],
      ['document-expiring', 'today', 'Expires today'],
      ['document-expiring', 'tomorrow', 'Expires tomorrow'],
      ['document-expiring', 'sixty', 'Expires in 60 days'],
    ])
    expect(plan({ documents })[0]).toMatchObject({ id: 'document-expired--2026-12-01--gone', entityType: 'document', title: 'Passport', href: '/workspace/documents/gone' })
    expect(ids({ documents, settings: { expiryDaysBefore: 90 } })).toContain('document-expiring--2027-02-05--sixty-one')
    expect(ids({ documents, settings: { expiryDaysBefore: 30 } })).not.toContain('document-expiring--2027-02-04--sixty')
  })

  it('only with an expiry date, not archived and not “Not applicable”', () => {
    const date = { expiryDate: '2026-12-20' }
    const documents = [doc('a', { ...date, archivedAt: 3 }), doc('b', { ...date, status: 'not-applicable' }), doc('c'), doc('d', { ...date, status: 'needs-renewal' })]
    expect(plan({ documents }).map((r) => [r.entityId, r.dueText])).toEqual([['d', 'Expires in 14 days']])
  })
})

describe('order', () => {
  it('puts overdue and expired first, oldest first, then the rest soonest first', () => {
    const reminders = plan({
      tasks: [task('t1', { dueDate: '2026-12-08' }), task('t2', { dueDate: '2026-12-01' })],
      deadlines: [deadline('custom-aaaaaaaaaaaa', { dueDate: '2026-12-06' }), deadline('custom-bbbbbbbbbbbb', { dueDate: '2026-12-03' })],
      documents: [doc('d1', { expiryDate: '2026-12-02' }), doc('d2', { expiryDate: '2026-12-07' })],
    })
    expect(reminders.map((r) => r.id)).toEqual([
      'task-overdue--2026-12-01--t2',
      'document-expired--2026-12-02--d1',
      'deadline-overdue--2026-12-03--custom-bbbbbbbbbbbb',
      'deadline-due--2026-12-06--custom-aaaaaaaaaaaa',
      'document-expiring--2026-12-07--d2',
      'task-due--2026-12-08--t1',
    ])
    expect(orderReminders([...reminders].reverse())).toEqual(reminders)
  })
})

describe('history', () => {
  const record = (type: ReminderRecordInput['type'], date: string, entityId: string, p: Partial<ReminderRecordInput> = {}): ReminderRecordInput => ({
    id: reminderId(type, date, entityId),
    type,
    entityType: type.startsWith('task') ? 'task' : type.startsWith('document') ? 'document' : 'deadline',
    entityId,
    date,
    deliveredAt: 100,
    dismissedAt: null,
    updatedAt: 100,
    ...p,
  })

  it('splits the records into those still due and the history: dismissed, or no longer due', () => {
    const current = plan({ tasks: [task('a', { dueDate: '2026-12-06' }), task('b', { dueDate: '2026-12-07', title: 'Ask a teacher' })] })
    const records = [
      record('task-due', '2026-12-06', 'a'),
      record('task-due', '2026-12-07', 'b', { dismissedAt: 300, updatedAt: 300 }),
      record('task-due', '2026-12-01', 'c', { updatedAt: 200 }),
      record('document-expiring', '2026-12-10', 'gone', { updatedAt: 50 }),
    ]
    const titles: Record<string, string> = { c: 'Get your passport' }
    const { current: shown, past } = reminderHistory(records, current, (_, id) => titles[id] ?? null)
    expect(shown.map((r) => r.id)).toEqual(['task-due--2026-12-06--a'])
    expect(past).toEqual([
      {
        id: 'task-due--2026-12-07--b',
        type: 'task-due',
        entityType: 'task',
        entityId: 'b',
        date: '2026-12-07',
        title: 'Ask a teacher',
        href: '/workspace/tasks/b',
        text: 'Task due 7 December 2026',
        dismissed: true,
        reminder: current[1],
        at: 300,
      },
      expect.objectContaining({ id: 'task-due--2026-12-01--c', title: 'Get your passport', href: '/workspace/tasks/c', dismissed: false, reminder: null, at: 200 }),
      expect.objectContaining({ id: 'document-expiring--2026-12-10--gone', title: null, href: null, text: 'Document expiring 10 December 2026', reminder: null }),
    ])
  })

  it('keeps at most 50, newest first', () => {
    const records = Array.from({ length: 60 }, (_, i) => record('task-due', '2026-11-01', `t${i}`, { updatedAt: i }))
    const { past } = reminderHistory(records, [])
    expect(past).toHaveLength(HISTORY_MAX)
    expect(past[0].entityId).toBe('t59')
    expect(past.at(-1)!.entityId).toBe('t10')
  })
})
