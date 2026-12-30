import { describe, expect, it } from 'vitest'
import { DEFAULT_REMINDER_SETTINGS, reminderSettingsProblems } from '../../domain/reminders'
import { DAYS_BEFORE_OPTIONS, EXPIRY_DAYS_BEFORE_OPTIONS, fromValues, settingsChanged, settingsProblems, toValues } from './settingsForm'

const TODAY = '2026-12-06'

describe('reminder settings form', () => {
  it('offers the choices of D54', () => {
    expect(DAYS_BEFORE_OPTIONS.map((o) => o.label)).toEqual(['1 day before', '3 days before', '7 days before', '14 days before'])
    expect(EXPIRY_DAYS_BEFORE_OPTIONS.map((o) => o.label)).toEqual(['30 days before', '60 days before', '90 days before'])
  })

  it('turns settings into values and back, email and phone always off', () => {
    const settings = { ...DEFAULT_REMINDER_SETTINGS, daysBefore: 7 as const, pausedUntil: '2027-01-10' }
    const values = toValues(settings)
    expect(values).toEqual({
      inAppEnabled: true,
      taskReminders: true,
      deadlineReminders: true,
      documentExpiryReminders: true,
      daysBefore: '7',
      expiryDaysBefore: '60',
      pausedUntil: '2027-01-10',
    })
    expect(fromValues(values)).toEqual(settings)
    expect(fromValues({ ...values, pausedUntil: '' }).pausedUntil).toBeNull()
    expect(reminderSettingsProblems(fromValues(values))).toEqual([])
  })

  it('knows when something changed', () => {
    const values = toValues(DEFAULT_REMINDER_SETTINGS)
    expect(settingsChanged(DEFAULT_REMINDER_SETTINGS, values)).toBe(false)
    expect(settingsChanged(DEFAULT_REMINDER_SETTINGS, { ...values, taskReminders: false })).toBe(true)
    expect(settingsChanged(DEFAULT_REMINDER_SETTINGS, { ...values, pausedUntil: '2027-01-01' })).toBe(true)
  })

  it('asks for a real pause date, today or later', () => {
    const values = toValues(DEFAULT_REMINDER_SETTINGS)
    expect(settingsProblems({ ...values, pausedUntil: TODAY }, DEFAULT_REMINDER_SETTINGS, TODAY)).toEqual([])
    expect(settingsProblems({ ...values, pausedUntil: '2026-12-05' }, DEFAULT_REMINDER_SETTINGS, TODAY)).toEqual([{ field: 'pausedUntil', message: 'Choose today or a later date.' }])
    expect(settingsProblems({ ...values, pausedUntil: '2027-02-30' }, DEFAULT_REMINDER_SETTINGS, TODAY)).toEqual([{ field: 'pausedUntil', message: 'Enter a real date.' }])
    // A pause saved earlier that has ended since is no problem: it is left as it is.
    const saved = { ...DEFAULT_REMINDER_SETTINGS, pausedUntil: '2026-11-30' }
    expect(settingsProblems(toValues(saved), saved, TODAY)).toEqual([])
  })

  it('asks to choose from the lists', () => {
    const values = { ...toValues(DEFAULT_REMINDER_SETTINGS), daysBefore: '5', expiryDaysBefore: '' }
    expect(settingsProblems(values, DEFAULT_REMINDER_SETTINGS, TODAY).map((p) => p.field)).toEqual(['daysBefore', 'expiryDaysBefore'])
  })
})
