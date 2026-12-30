import { DATE_PATTERN } from '../../domain/profile'
import { DAYS_BEFORE_CHOICES, EXPIRY_DAYS_BEFORE_CHOICES, type DaysBefore, type ExpiryDaysBefore, type ReminderSettings } from '../../domain/reminders'

/**
 * The reminder settings form (PRD §12.1; docs/phase-2/stage-4-plan.md D54): what the controls hold, turned into the
 * settings to save, and the problems to show before anything is sent. Pure, for the Reminders page.
 */

export interface SettingsValues {
  inAppEnabled: boolean
  taskReminders: boolean
  deadlineReminders: boolean
  documentExpiryReminders: boolean
  /** One of DAYS_BEFORE_CHOICES, as the list's value. */
  daysBefore: string
  /** One of EXPIRY_DAYS_BEFORE_CHOICES, as the list's value. */
  expiryDaysBefore: string
  /** YYYY-MM-DD, or '' for no pause. */
  pausedUntil: string
}

export type SettingsField = keyof SettingsValues
export type SettingsProblem = { field: SettingsField; message: string }

export const DAYS_BEFORE_OPTIONS = DAYS_BEFORE_CHOICES.map((n) => ({ value: String(n), label: n === 1 ? '1 day before' : `${n} days before` }))
export const EXPIRY_DAYS_BEFORE_OPTIONS = EXPIRY_DAYS_BEFORE_CHOICES.map((n) => ({ value: String(n), label: `${n} days before` }))

export function toValues(s: ReminderSettings): SettingsValues {
  return {
    inAppEnabled: s.inAppEnabled,
    taskReminders: s.taskReminders,
    deadlineReminders: s.deadlineReminders,
    documentExpiryReminders: s.documentExpiryReminders,
    daysBefore: String(s.daysBefore),
    expiryDaysBefore: String(s.expiryDaysBefore),
    pausedUntil: s.pausedUntil ?? '',
  }
}

/** The settings the values stand for. Email and phone are always off (D42). Check settingsProblems first. */
export function fromValues(v: SettingsValues): ReminderSettings {
  return {
    inAppEnabled: v.inAppEnabled,
    emailEnabled: false,
    pushEnabled: false,
    taskReminders: v.taskReminders,
    deadlineReminders: v.deadlineReminders,
    documentExpiryReminders: v.documentExpiryReminders,
    daysBefore: Number(v.daysBefore) as DaysBefore,
    expiryDaysBefore: Number(v.expiryDaysBefore) as ExpiryDaysBefore,
    pausedUntil: v.pausedUntil === '' ? null : v.pausedUntil,
  }
}

function isRealDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

/**
 * Problems with the values, worded for the person. A pause date must be a real date, and a new one today or later; a
 * pause saved before that has ended since is left as it is.
 */
export function settingsProblems(v: SettingsValues, saved: ReminderSettings, today: string): SettingsProblem[] {
  const problems: SettingsProblem[] = []
  if (!DAYS_BEFORE_OPTIONS.some((o) => o.value === v.daysBefore)) problems.push({ field: 'daysBefore', message: 'Choose from the list.' })
  if (!EXPIRY_DAYS_BEFORE_OPTIONS.some((o) => o.value === v.expiryDaysBefore)) problems.push({ field: 'expiryDaysBefore', message: 'Choose from the list.' })
  if (v.pausedUntil !== '' && v.pausedUntil !== (saved.pausedUntil ?? '')) {
    if (!isRealDate(v.pausedUntil)) problems.push({ field: 'pausedUntil', message: 'Enter a real date.' })
    else if (v.pausedUntil < today) problems.push({ field: 'pausedUntil', message: 'Choose today or a later date.' })
  }
  return problems
}

/** True when the values differ from the settings shown. */
export function settingsChanged(saved: ReminderSettings, v: SettingsValues): boolean {
  const shown = toValues(saved)
  return (Object.keys(shown) as SettingsField[]).some((key) => shown[key] !== v[key])
}
