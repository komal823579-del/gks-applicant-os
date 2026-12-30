import { describe, expect, it } from 'vitest'
import {
  DAYS_BEFORE_CHOICES,
  DEFAULT_REMINDER_SETTINGS,
  ENTITY_TYPES,
  EXPIRY_DAYS_BEFORE_CHOICES,
  NOTIFICATION_KEYS,
  notificationProblems,
  REMINDER_ENTITY,
  REMINDER_SETTINGS_ID,
  REMINDER_SETTINGS_KEYS,
  REMINDER_TYPES,
  reminderId,
  reminderSettingsProblems,
  type NotificationFields,
  type ReminderSettings,
} from './reminders'

const settings = (p: Partial<Record<keyof ReminderSettings, unknown>> = {}) => ({ ...DEFAULT_REMINDER_SETTINGS, ...p }) as ReminderSettings
const record = (p: Partial<Record<keyof NotificationFields, unknown>> = {}) =>
  ({ type: 'task-due', entityType: 'task', entityId: 'gksu-2027--passport', date: '2026-12-08', channel: 'in-app', ...p }) as NotificationFields

describe('reminder settings', () => {
  it('default to reminders in the app on, every category on, 3 and 60 days, no pause; email and phone off', () => {
    expect(DEFAULT_REMINDER_SETTINGS).toEqual({
      inAppEnabled: true,
      emailEnabled: false,
      pushEnabled: false,
      taskReminders: true,
      deadlineReminders: true,
      documentExpiryReminders: true,
      daysBefore: 3,
      expiryDaysBefore: 60,
      pausedUntil: null,
    })
    expect(reminderSettingsProblems(DEFAULT_REMINDER_SETTINGS)).toEqual([])
    expect(REMINDER_SETTINGS_ID).toBe('reminders')
  })

  it('list every stored key: the settings, the schema version and both times', () => {
    expect([...REMINDER_SETTINGS_KEYS].sort()).toEqual([...Object.keys(DEFAULT_REMINDER_SETTINGS), 'schemaVersion', 'createdAt', 'updatedAt'].sort())
  })

  it('accept every offered choice and a pause date', () => {
    for (const daysBefore of DAYS_BEFORE_CHOICES) expect(reminderSettingsProblems(settings({ daysBefore }))).toEqual([])
    for (const expiryDaysBefore of EXPIRY_DAYS_BEFORE_CHOICES) expect(reminderSettingsProblems(settings({ expiryDaysBefore }))).toEqual([])
    expect(reminderSettingsProblems(settings({ pausedUntil: '2027-01-31', inAppEnabled: false, taskReminders: false }))).toEqual([])
  })

  it('refuse email or phone notifications switched on (not available, D42)', () => {
    expect(reminderSettingsProblems(settings({ emailEnabled: true }))).toEqual(['emailEnabled'])
    expect(reminderSettingsProblems(settings({ pushEnabled: true }))).toEqual(['pushEnabled'])
  })

  it('refuse anything else', () => {
    expect(
      reminderSettingsProblems(
        settings({ inAppEnabled: 'yes', taskReminders: 1, deadlineReminders: null, documentExpiryReminders: undefined, daysBefore: 2, expiryDaysBefore: 45, pausedUntil: '31/01/2027' }),
      ),
    ).toEqual(['inAppEnabled', 'taskReminders', 'deadlineReminders', 'documentExpiryReminders', 'daysBefore', 'expiryDaysBefore', 'pausedUntil'])
    expect(reminderSettingsProblems(settings({ daysBefore: '3' }))).toEqual(['daysBefore'])
    expect(reminderSettingsProblems(settings({ pausedUntil: '2027-13-01' }))).toEqual(['pausedUntil'])
  })
})

describe('reminder records', () => {
  it('are named by type, date and record, so one reminder is only ever one record', () => {
    expect(reminderId('task-due', '2026-12-08', 'gksu-2027--passport')).toBe('task-due--2026-12-08--gksu-2027--passport')
    expect(reminderId('official-date-changed', '2027-01-08', 'official--u27-final-results')).toBe('official-date-changed--2027-01-08--official--u27-final-results')
  })

  it('say which kind of record each type is about', () => {
    expect(REMINDER_ENTITY).toEqual({
      'task-due': 'task',
      'task-overdue': 'task',
      'deadline-due': 'deadline',
      'deadline-overdue': 'deadline',
      'document-expiring': 'document',
      'document-expired': 'document',
      'official-date-changed': 'deadline',
    })
    expect(Object.keys(REMINDER_ENTITY).sort()).toEqual([...REMINDER_TYPES].sort())
    expect(new Set(Object.values(REMINDER_ENTITY))).toEqual(new Set(ENTITY_TYPES))
  })

  it('keep no titles or text of the person’s records, only what the reminder is and when', () => {
    expect([...NOTIFICATION_KEYS]).toEqual(['schemaVersion', 'type', 'entityType', 'entityId', 'date', 'channel', 'deliveredAt', 'readAt', 'dismissedAt', 'createdAt', 'updatedAt'])
  })

  it('accept a record that fits its ID, for every type', () => {
    for (const type of REMINDER_TYPES) {
      const fields = record({ type, entityType: REMINDER_ENTITY[type] })
      expect(notificationProblems(reminderId(type, fields.date, fields.entityId), fields), type).toEqual([])
    }
  })

  it('refuse a type, kind of record, ID, date or channel that is not valid', () => {
    const id = 'task-due--2026-12-08--gksu-2027--passport'
    expect(notificationProblems(id, record())).toEqual([])
    expect(notificationProblems(id, record({ type: 'task-soon' }))).toEqual(['type'])
    expect(notificationProblems(id, record({ entityType: 'document' }))).toEqual(['entityType'])
    expect(notificationProblems(id, record({ entityId: 'Has Spaces' }))).toEqual(['entityId'])
    expect(notificationProblems(id, record({ entityId: 'a'.repeat(121) }))).toEqual(['entityId'])
    expect(notificationProblems(id, record({ date: '2026-12-8' }))).toEqual(['date'])
    expect(notificationProblems(id, record({ channel: 'email' }))).toEqual(['channel'])
  })

  it('refuse a record whose ID doesn’t fit its fields', () => {
    expect(notificationProblems('task-due--2026-12-09--gksu-2027--passport', record())).toEqual(['id'])
    expect(notificationProblems('task-overdue--2026-12-08--gksu-2027--passport', record())).toEqual(['id'])
    expect(notificationProblems('task-due--2026-12-08--other', record())).toEqual(['id'])
  })
})
