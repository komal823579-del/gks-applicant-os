import { DATE_PATTERN } from './profile'

/**
 * In-app reminders (PRD §12, §17.2 `notification_preferences` and `notifications`; docs/phase-2/stage-4-plan.md §6).
 * Owner decision D42: in the app only. Email and phone notifications need a server that sends them (on Firebase, the
 * paid Blaze plan); they are not configured, so they are stored as off and shown as "Not available yet", never as
 * on (PRD §12.3). Under the person's own record:
 *
 *   users/{uid}/settings/reminders            the person's reminder settings (missing: the defaults below)
 *   users/{uid}/notifications/{reminderId}    one record per reminder shown: "<type>--<date>--<record ID>"
 *
 * A reminder's ID is its de-duplication key (PRD §12.4): the same reminder for the same task and date can only ever
 * be one record. Reminders are worked out in the app from tasks, deadlines and documents each time it opens; the
 * records keep when each was first shown, read and dismissed, so that this is the same on every device, and keep
 * the history. They hold no titles, notes or other text of the person's records: the app shows the record's
 * current title (PRD §12.4 "avoid exposing sensitive details").
 * firestore.rules checks the same keys and values; the rules tests read this file.
 */

export const REMINDER_SETTINGS_SCHEMA_VERSION = 1
export const NOTIFICATION_SCHEMA_VERSION = 1

/** The settings record's document ID: users/{uid}/settings/reminders. */
export const REMINDER_SETTINGS_ID = 'reminders'

/** How many days before a task's or deadline's date its reminder starts. */
export const DAYS_BEFORE_CHOICES = [1, 3, 7, 14] as const
/** How many days before a document's expiry date its reminder starts (renewing takes time). */
export const EXPIRY_DAYS_BEFORE_CHOICES = [30, 60, 90] as const

export type DaysBefore = (typeof DAYS_BEFORE_CHOICES)[number]
export type ExpiryDaysBefore = (typeof EXPIRY_DAYS_BEFORE_CHOICES)[number]

/** Keys of users/{uid}/settings/reminders, all always present. */
export const REMINDER_SETTINGS_KEYS = [
  'schemaVersion',
  'inAppEnabled',
  'emailEnabled',
  'pushEnabled',
  'taskReminders',
  'deadlineReminders',
  'documentExpiryReminders',
  'daysBefore',
  'expiryDaysBefore',
  'pausedUntil',
  'createdAt',
  'updatedAt',
] as const

export interface ReminderSettings {
  /** Reminders in the app at all (PRD §12.1 "enable/disable reminders globally"). */
  inAppEnabled: boolean
  /** Always false: email delivery is not configured (D42). */
  emailEnabled: false
  /** Always false: phone (push) notifications are not configured (D42). */
  pushEnabled: false
  taskReminders: boolean
  deadlineReminders: boolean
  documentExpiryReminders: boolean
  daysBefore: DaysBefore
  expiryDaysBefore: ExpiryDaysBefore
  /** No reminders until the end of this date (YYYY-MM-DD, in the person's time zone), or null. */
  pausedUntil: string | null
}

/** Used until the person saves settings of their own. */
export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  inAppEnabled: true,
  emailEnabled: false,
  pushEnabled: false,
  taskReminders: true,
  deadlineReminders: true,
  documentExpiryReminders: true,
  daysBefore: 3,
  expiryDaysBefore: 60,
  pausedUntil: null,
}

/** Checks reminder settings the way firestore.rules does; returns the fields that are not valid. */
export function reminderSettingsProblems(s: ReminderSettings): (keyof ReminderSettings)[] {
  const problems: (keyof ReminderSettings)[] = []
  for (const key of ['inAppEnabled', 'taskReminders', 'deadlineReminders', 'documentExpiryReminders'] as const)
    if (typeof s[key] !== 'boolean') problems.push(key)
  if (s.emailEnabled !== false) problems.push('emailEnabled')
  if (s.pushEnabled !== false) problems.push('pushEnabled')
  if (!DAYS_BEFORE_CHOICES.includes(s.daysBefore)) problems.push('daysBefore')
  if (!EXPIRY_DAYS_BEFORE_CHOICES.includes(s.expiryDaysBefore)) problems.push('expiryDaysBefore')
  if (s.pausedUntil !== null && !DATE_PATTERN.test(s.pausedUntil)) problems.push('pausedUntil')
  return problems
}

/**
 * PRD §12.2. Due: the date is within the settings' days before. Overdue or expired: the date has passed and the task
 * is still open, the deadline still active, the document not renewed. Official date changed: the app's timeline now
 * gives another date than the one the person added (PRD §11.3); this is the only "update to a public requirement"
 * reminder, because it is the only one the app can detect (PRD §12.2: no claim of watching official sites).
 */
export const REMINDER_TYPES = ['task-due', 'task-overdue', 'deadline-due', 'deadline-overdue', 'document-expiring', 'document-expired', 'official-date-changed'] as const
export const ENTITY_TYPES = ['task', 'deadline', 'document'] as const
/** Only in the app (D42). */
export const NOTIFICATION_CHANNELS = ['in-app'] as const

export type ReminderType = (typeof REMINDER_TYPES)[number]
export type EntityType = (typeof ENTITY_TYPES)[number]

/** Which kind of record each reminder is about. */
export const REMINDER_ENTITY: Record<ReminderType, EntityType> = {
  'task-due': 'task',
  'task-overdue': 'task',
  'deadline-due': 'deadline',
  'deadline-overdue': 'deadline',
  'document-expiring': 'document',
  'document-expired': 'document',
  'official-date-changed': 'deadline',
}

/** The ID of a task, deadline or document a reminder is about. */
export const ENTITY_ID_PATTERN = /^[a-z0-9-]{1,120}$/

/** A reminder's ID and de-duplication key: type, the date it is about, and the record. */
export function reminderId(type: ReminderType, date: string, entityId: string): string {
  return `${type}--${date}--${entityId}`
}

/** Keys of users/{uid}/notifications/{reminderId}, all always present (null when not yet). */
export const NOTIFICATION_KEYS = [
  'schemaVersion',
  'type',
  'entityType',
  'entityId',
  'date',
  'channel',
  'deliveredAt',
  'readAt',
  'dismissedAt',
  'createdAt',
  'updatedAt',
] as const

/** A reminder record's fields that never change (the times are the server's). */
export interface NotificationFields {
  type: ReminderType
  entityType: EntityType
  entityId: string
  /** The date the reminder is about: the due date, the expiry date, or the new official date (YYYY-MM-DD). */
  date: string
  channel: (typeof NOTIFICATION_CHANNELS)[number]
}

/** Checks a reminder record's fixed fields and how its ID fits them, the way firestore.rules does. */
export function notificationProblems(id: string, n: NotificationFields): string[] {
  const problems: string[] = []
  if (!REMINDER_TYPES.includes(n.type)) problems.push('type')
  else if (n.entityType !== REMINDER_ENTITY[n.type]) problems.push('entityType')
  if (!ENTITY_ID_PATTERN.test(n.entityId)) problems.push('entityId')
  if (!DATE_PATTERN.test(n.date)) problems.push('date')
  if (!NOTIFICATION_CHANNELS.includes(n.channel)) problems.push('channel')
  if (problems.length === 0 && id !== reminderId(n.type, n.date, n.entityId)) problems.push('id')
  return problems
}
