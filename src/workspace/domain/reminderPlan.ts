import type { TimelineEvent } from '../../content/model'
import type { DeadlineFields } from './deadlines'
import type { DocumentStatus } from './documents'
import { checkOfficial } from './officialDeadlines'
import { OFFICIAL_TIMELINES } from './officialDates'
import { REMINDER_ENTITY, reminderId, type EntityType, type ReminderSettings, type ReminderType } from './reminders'
import type { TaskStatus } from './tasks'
import { daysBetween, instantOf, longDate, wallClock } from './zonedTime'

/**
 * Which reminders are due now (PRD §12.2; docs/phase-2/stage-4-plan.md D51–D53): worked out in the app each time it
 * opens, from the person's tasks, deadlines and documents, in the person's time zone. Pure: the clock, the zone and
 * the timeline are passed in. Each reminder's ID is its de-duplication key (type, date, record), so however often it
 * comes up it is one record (src/workspace/domain/reminders.ts).
 */

/** What a task needs for its reminders (StoredTask has it). */
export interface TaskInput {
  id: string
  title: string
  status: TaskStatus
  dueDate: string | null
  archivedAt: number | null
}

/** What a deadline needs for its reminders (StoredDeadline has it). */
export type DeadlineInput = { id: string } & Pick<DeadlineFields, 'title' | 'kind' | 'status' | 'reminderEnabled' | 'dueDate' | 'dueTime' | 'timezone' | 'eventId'>

/** What a document needs for its reminders (StoredDocument has it). */
export interface DocumentInput {
  id: string
  name: string
  status: DocumentStatus
  expiryDate: string | null
  archivedAt: number | null
}

/** How pressing a reminder is: its date has passed, it is coming up, or an official date changed. */
export type ReminderSeverity = 'overdue' | 'soon' | 'changed'

export interface Reminder {
  /** reminderId(type, date, entityId): the record's ID. */
  id: string
  type: ReminderType
  entityType: EntityType
  entityId: string
  /** The date it is about (YYYY-MM-DD): the due date, the expiry date, or the new official date. */
  date: string
  /** The record's current title or name (never stored with the reminder, PRD §12.4). */
  title: string
  /** The record's page. */
  href: string
  /** "Due in 3 days", "Overdue since 2 January", "Expires in 45 days", "Official date changed to 8 January 2027". */
  dueText: string
  severity: ReminderSeverity
}

export interface PlanInput {
  tasks: readonly TaskInput[]
  deadlines: readonly DeadlineInput[]
  documents: readonly DocumentInput[]
  settings: ReminderSettings
  /** Today in the person's zone (YYYY-MM-DD). */
  today: string
  /** Now, in milliseconds since 1970. */
  now: number
  /** The person's time zone (the profile's, else the device's). */
  zone: string
  /** The app's verified timeline, for official dates that changed (tests pass their own). */
  timelines?: readonly TimelineEvent[]
}

const SEVERITY: Record<ReminderType, ReminderSeverity> = {
  'task-due': 'soon',
  'task-overdue': 'overdue',
  'deadline-due': 'soon',
  'deadline-overdue': 'overdue',
  'document-expiring': 'soon',
  'document-expired': 'overdue',
  'official-date-changed': 'changed',
}

const PAGES: Record<EntityType, string> = {
  task: '/workspace/tasks/',
  deadline: '/workspace/deadlines/',
  document: '/workspace/documents/',
}

/** The page of the record a reminder is about. */
export function reminderHref(entityType: EntityType, entityId: string): string {
  return `${PAGES[entityType]}${entityId}`
}

/** "2 January" in the current year, "2 January 2027" otherwise. */
export function dayText(date: string, today: string): string {
  const long = longDate(date)
  return date.slice(0, 4) === today.slice(0, 4) ? long.replace(/ \d{4}$/, '') : long
}

/** "Due today", "Due tomorrow", "Due in 3 days" (or "Expires …"), for a date that hasn't passed. */
export function inDays(days: number, verb: 'Due' | 'Expires'): string {
  if (days === 0) return `${verb} today`
  if (days === 1) return `${verb} tomorrow`
  return `${verb} in ${days} days`
}

/** "Expires in 45 days", or "Expired on 1 December" once the expiry date has passed. */
export function expiryText(expiryDate: string, today: string): string {
  const days = daysBetween(today, expiryDate)
  return days < 0 ? `Expired on ${dayText(expiryDate, today)}` : inDays(days, 'Expires')
}

/**
 * The date and time a deadline is due by: its own, or for an official deadline whose date the app's timeline has
 * changed, the timeline's (the one its page shows, D45).
 */
export function deadlineDue(
  d: Pick<DeadlineInput, 'kind' | 'eventId' | 'dueDate' | 'dueTime'>,
  timelines: readonly TimelineEvent[] = OFFICIAL_TIMELINES,
): { dueDate: string; dueTime: string | null; changed: boolean } {
  const check = checkOfficial(d, timelines)
  return check.kind === 'changed' ? { dueDate: check.dueDate, dueTime: check.dueTime, changed: true } : { dueDate: d.dueDate, dueTime: d.dueTime, changed: false }
}

/** "Official date changed to 8 January 2027", with the time when the timeline gives one (Korea time). */
function changedText(dueDate: string, dueTime: string | null): string {
  return `Official date changed to ${longDate(dueDate)}${dueTime ? `, ${dueTime} Korea time` : ''}`
}

function make(type: ReminderType, entityId: string, date: string, title: string, dueText: string): Reminder {
  const entityType = REMINDER_ENTITY[type]
  return { id: reminderId(type, date, entityId), type, entityType, entityId, date, title, href: reminderHref(entityType, entityId), dueText, severity: SEVERITY[type] }
}

/** True when reminders are off, or paused through today (PRD §12.1). */
export function remindersOff(settings: ReminderSettings, today: string): boolean {
  return !settings.inAppEnabled || (settings.pausedUntil !== null && settings.pausedUntil >= today)
}

function taskReminders(tasks: readonly TaskInput[], settings: ReminderSettings, today: string): Reminder[] {
  const out: Reminder[] = []
  for (const t of tasks) {
    if (t.archivedAt !== null || t.status === 'completed' || t.status === 'not-applicable' || t.dueDate === null) continue
    const days = daysBetween(today, t.dueDate)
    if (days < 0) out.push(make('task-overdue', t.id, t.dueDate, t.title, `Overdue since ${dayText(t.dueDate, today)}`))
    else if (days <= settings.daysBefore) out.push(make('task-due', t.id, t.dueDate, t.title, inDays(days, 'Due')))
  }
  return out
}

/**
 * Deadlines: the due instant is the date and time in the deadline's own zone (the whole day without a time, D56).
 * Passed: overdue. Otherwise due when the person's calendar day of that instant is within the days before. An
 * official deadline whose date the timeline has changed is reminded by the timeline's date (the one its page shows,
 * D45), and its change is a reminder of its own, whatever the person's categories (it can't be missed).
 */
function deadlineReminders(deadlines: readonly DeadlineInput[], settings: ReminderSettings, input: Pick<PlanInput, 'today' | 'now' | 'zone' | 'timelines'>): Reminder[] {
  const { today, now, zone } = input
  const out: Reminder[] = []
  for (const d of deadlines) {
    if (d.status !== 'active') continue
    const due = deadlineDue(d, input.timelines)
    if (due.changed) out.push(make('official-date-changed', d.id, due.dueDate, d.title, changedText(due.dueDate, due.dueTime)))
    if (!settings.deadlineReminders || !d.reminderEnabled) continue
    let at: number
    try {
      at = instantOf(due.dueDate, due.dueTime, d.timezone)
    } catch {
      // A date, time or zone this browser can't read: nothing can be worked out from it.
      continue
    }
    if (at <= now) {
      out.push(make('deadline-overdue', d.id, due.dueDate, d.title, `Overdue since ${dayText(due.dueDate, today)}`))
      continue
    }
    const days = daysBetween(today, wallClock(at, zone).date)
    if (days <= settings.daysBefore) out.push(make('deadline-due', d.id, due.dueDate, d.title, inDays(days, 'Due')))
  }
  return out
}

/** Documents with an expiry date the person entered (D51): from the expiry days before, then "Expired". */
function documentReminders(documents: readonly DocumentInput[], settings: ReminderSettings, today: string): Reminder[] {
  const out: Reminder[] = []
  for (const doc of documents) {
    if (doc.archivedAt !== null || doc.status === 'not-applicable' || doc.expiryDate === null) continue
    const days = daysBetween(today, doc.expiryDate)
    if (days < 0) out.push(make('document-expired', doc.id, doc.expiryDate, doc.name, expiryText(doc.expiryDate, today)))
    else if (days <= settings.expiryDaysBefore) out.push(make('document-expiring', doc.id, doc.expiryDate, doc.name, expiryText(doc.expiryDate, today)))
  }
  return out
}

const GROUP: Record<ReminderSeverity, number> = { overdue: 0, changed: 1, soon: 1 }
/** On the same date, an official change comes before the reminder that the date is near. */
const SAME_DAY: Record<ReminderSeverity, number> = { overdue: 0, changed: 0, soon: 1 }

/** Overdue and expired first (oldest first), then the rest soonest first; then by title, so the order is stable. */
export function orderReminders(reminders: readonly Reminder[]): Reminder[] {
  return [...reminders].sort(
    (a, b) =>
      GROUP[a.severity] - GROUP[b.severity] ||
      (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) ||
      SAME_DAY[a.severity] - SAME_DAY[b.severity] ||
      a.title.localeCompare(b.title) ||
      a.id.localeCompare(b.id),
  )
}

/** The reminders due now, in order; none while reminders are off or paused. */
export function currentReminders(input: PlanInput): Reminder[] {
  const { settings, today } = input
  if (remindersOff(settings, today)) return []
  return orderReminders([
    ...(settings.taskReminders ? taskReminders(input.tasks, settings, today) : []),
    ...deadlineReminders(input.deadlines, settings, input),
    ...(settings.documentExpiryReminders ? documentReminders(input.documents, settings, today) : []),
  ])
}

/** A reminder record as stored (src/workspace/data/reminderRepository.ts), as far as the history needs it. */
export interface ReminderRecordInput {
  id: string
  type: ReminderType
  entityType: EntityType
  entityId: string
  date: string
  deliveredAt: number | null
  dismissedAt: number | null
  updatedAt: number | null
}

/** One line of the history: a reminder shown before that is dismissed, or whose cause has gone. */
export interface HistoryEntry {
  id: string
  type: ReminderType
  entityType: EntityType
  entityId: string
  date: string
  /** The record's current title, or null when the record is no longer there. */
  title: string | null
  href: string | null
  /** What it was about, e.g. "Task due 2 January 2027". */
  text: string
  dismissed: boolean
  /** The reminder as it is now, when it is still due (then it can be restored). Null: "No longer due". */
  reminder: Reminder | null
  /** When it last changed (milliseconds), for the order. */
  at: number
}

const HISTORY_TEXT: Record<ReminderType, string> = {
  'task-due': 'Task due',
  'task-overdue': 'Task overdue, due',
  'deadline-due': 'Deadline due',
  'deadline-overdue': 'Deadline overdue, due',
  'document-expiring': 'Document expiring',
  'document-expired': 'Document expired',
  'official-date-changed': 'Official date changed to',
}

/** Most history lines kept on screen. */
export const HISTORY_MAX = 50

/** The title of a record, if it is still there. */
export type TitleOf = (entityType: EntityType, entityId: string) => string | null

/**
 * The stored reminder records, split: `current` are those still due and not dismissed; `past` are the history,
 * newest first, at most HISTORY_MAX: dismissed (and still due: can be restored), or no longer due (task completed,
 * date changed, deadline done or dismissed; D52).
 */
export function reminderHistory<R extends ReminderRecordInput>(
  records: readonly R[],
  current: readonly Reminder[],
  titleOf: TitleOf = () => null,
): { current: R[]; past: HistoryEntry[] } {
  const due = new Map(current.map((r) => [r.id, r]))
  const shown: R[] = []
  const past: HistoryEntry[] = []
  for (const record of records) {
    const reminder = due.get(record.id) ?? null
    const dismissed = record.dismissedAt !== null
    if (reminder && !dismissed) {
      shown.push(record)
      continue
    }
    const title = reminder?.title ?? titleOf(record.entityType, record.entityId)
    past.push({
      id: record.id,
      type: record.type,
      entityType: record.entityType,
      entityId: record.entityId,
      date: record.date,
      title,
      href: title === null ? null : reminderHref(record.entityType, record.entityId),
      text: `${HISTORY_TEXT[record.type]} ${longDate(record.date)}`,
      dismissed,
      reminder,
      at: record.updatedAt ?? record.dismissedAt ?? record.deliveredAt ?? 0,
    })
  }
  past.sort((a, b) => b.at - a.at || (a.date < b.date ? 1 : a.date > b.date ? -1 : 0) || a.id.localeCompare(b.id))
  return { current: shown, past: past.slice(0, HISTORY_MAX) }
}
