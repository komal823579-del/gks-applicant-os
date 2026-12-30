/**
 * Reminder records and reminder settings (docs/phase-2/stage-4-plan.md §6 and §7, D42, D52 to D54). Reminder
 * records: each reminder type with the kind of record it is about, the ID that is the reminder's de-duplication key,
 * the server's times, and that afterwards only readAt, dismissedAt and updatedAt change. Settings: only
 * settings/reminders, email and phone notifications never on, the allowed choices. Lists are read from
 * src/workspace/domain/reminders.ts. Every refused case differs from an allowed record in one field only, and that
 * record is shown to be allowed first. Who can reach them, their keys and createdAt and updatedAt:
 * collections.test.ts.
 */
import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { DATE_PATTERN } from '../../src/workspace/domain/profile'
import {
  DAYS_BEFORE_CHOICES,
  DEFAULT_REMINDER_SETTINGS,
  ENTITY_ID_PATTERN,
  ENTITY_TYPES,
  EXPIRY_DAYS_BEFORE_CHOICES,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_KEYS,
  NOTIFICATION_SCHEMA_VERSION,
  REMINDER_ENTITY,
  REMINDER_SETTINGS_ID,
  REMINDER_SETTINGS_KEYS,
  REMINDER_SETTINGS_SCHEMA_VERSION,
  REMINDER_TYPES,
  reminderId,
  type NotificationFields,
  type ReminderSettings,
} from '../../src/workspace/domain/reminders'
import { firestoreOf, readWithoutRules, rulesAllow, rulesText, startTestEnvironment, STORED_CREATED_AT, STORED_UPDATED_AT } from './helpers'
import {
  asRulesPattern,
  CHANGED_REMINDER_SETTINGS,
  createThroughRestAt,
  CUSTOM_DEADLINE_ID,
  CUSTOM_DOCUMENT_ID,
  CUSTOM_TASK_ID,
  GUIDE_DOCUMENT_ID,
  LONGEST_RECORD_ID,
  newNotification,
  newReminderSettings,
  NOTIFICATION_FIELDS,
  NOTIFICATION_ID,
  notificationIdOf,
  OFFICIAL_DEADLINE_ID,
  quoted,
  recordRef,
  rulesFunctionList,
  rulesFunctionPattern,
  seedRecord,
  STORED_DELIVERED_AT,
  STORED_DISMISSED_AT,
  STORED_READ_AT,
  storedNotification,
  storedReminderSettings,
  TEMPLATE_TASK_ID,
} from './records'

let env: RulesTestEnvironment
let alice: Firestore

beforeAll(async () => {
  env = await startTestEnvironment()
  alice = firestoreOf(env.authenticatedContext('alice', { email_verified: true }))
})

beforeEach(async () => {
  await env.clearFirestore()
})

afterAll(async () => {
  await env?.cleanup()
})

// ---- Reminder records ----

const notificationRef = (id: string) => recordRef(alice, 'alice', 'notifications', id)

/** Tries to create Alice's reminder record as the app would, at its own ID unless `id` is given. Leaves the database empty. */
async function create(fields: NotificationFields, overrides: Record<string, unknown> = {}, id: string = notificationIdOf(fields)): Promise<boolean> {
  const allowed = await rulesAllow(setDoc(notificationRef(id), newNotification(fields, overrides)))
  if (allowed) await env.clearFirestore()
  return allowed
}

/** Creates `base` with `field` set (at the ID it gives) and expects the rules to allow or refuse it, after `base` itself is allowed. */
async function expectField(base: NotificationFields, field: keyof NotificationFields, value: unknown, allowed: boolean) {
  const label = `${base.type} reminder, ${field} = ${JSON.stringify(value)}`
  if (!allowed) expect(await create(base), `${label}: the same reminder with ${field} = ${JSON.stringify(base[field])}`).toBe(true)
  const fields = { ...base, [field]: value } as NotificationFields
  expect(await create(fields, {}, reminderId(fields.type, String(fields.date), String(fields.entityId))), label).toBe(allowed)
}

/** A record each reminder type could be about. */
const ENTITY_ID_FOR = { task: TEMPLATE_TASK_ID, deadline: OFFICIAL_DEADLINE_ID, document: GUIDE_DOCUMENT_ID } as const

/** A reminder of `type` about a record of the kind it is about. */
const reminderOf = (type: (typeof REMINDER_TYPES)[number]): NotificationFields => {
  const entityType = REMINDER_ENTITY[type]
  return { type, entityType, entityId: ENTITY_ID_FOR[entityType], date: '2027-01-15', channel: 'in-app' }
}

describe('reminder records: the type and the record it is about', () => {
  it.each(REMINDER_TYPES)('%s about the kind of record REMINDER_ENTITY gives is allowed; any other kind is refused', async (type) => {
    const base = reminderOf(type)
    expect(await create(base)).toBe(true)
    for (const entityType of ENTITY_TYPES.filter((e) => e !== base.entityType)) await expectField(base, 'entityType', entityType, false)
  })

  it.each(['', 'Task-due', 'task_due', 'task-reminder', 'deadline-changed', 'email', null, 1])('type %j is refused', async (type) => {
    // The ID is built from the type, so the record differs from an allowed one in its type only.
    await expectField(NOTIFICATION_FIELDS, 'type', type, false)
  })

  it.each(['', 'Task', 'tasks', 'profile', null, 1])('entityType %j is refused', async (entityType) => {
    await expectField(NOTIFICATION_FIELDS, 'entityType', entityType, false)
  })

  it('entityId: a task, deadline or document ID of 1 to 120 characters', async () => {
    for (const value of [TEMPLATE_TASK_ID, CUSTOM_TASK_ID, CUSTOM_DEADLINE_ID, CUSTOM_DOCUMENT_ID, LONGEST_RECORD_ID, 'a']) {
      expect(ENTITY_ID_PATTERN.test(value), value).toBe(true)
      await expectField(NOTIFICATION_FIELDS, 'entityId', value, true)
    }
    for (const value of [`${LONGEST_RECORD_ID}x`, 'Custom-a1b2', 'a_b', 'a.b', 'a b', '']) await expectField(NOTIFICATION_FIELDS, 'entityId', value, false)
  })

  it('date: the DATE_PATTERN form (the due, expiry or new official date)', async () => {
    for (const value of ['2027-01-31', '2026-12-30', '2028-02-29']) await expectField(NOTIFICATION_FIELDS, 'date', value, true)
    for (const value of ['2027-13-01', '2027-1-1', '31-01-2027', '2027/01/31', '']) {
      expect(DATE_PATTERN.test(value), value).toBe(false)
      await expectField(NOTIFICATION_FIELDS, 'date', value, false)
    }
  })

  it('channel: only in the app (D42)', async () => {
    expect([...NOTIFICATION_CHANNELS]).toEqual(['in-app'])
    for (const value of ['email', 'push', 'In-app', '', null, 1]) await expectField(NOTIFICATION_FIELDS, 'channel', value, false)
  })
})

describe('reminder records: the ID is reminderId(type, date, entityId), the de-duplication key', () => {
  it('the record at its own ID is allowed; at any other ID it is refused', async () => {
    expect(NOTIFICATION_ID).toBe(`task-due--2027-01-15--${TEMPLATE_TASK_ID}`)
    expect(await create(NOTIFICATION_FIELDS)).toBe(true)
    for (const id of [
      reminderId('task-overdue', NOTIFICATION_FIELDS.date, NOTIFICATION_FIELDS.entityId),
      reminderId('task-due', '2027-01-16', NOTIFICATION_FIELDS.entityId),
      reminderId('task-due', NOTIFICATION_FIELDS.date, CUSTOM_TASK_ID),
      `task-due-2027-01-15-${TEMPLATE_TASK_ID}`,
      `task-due--2027-01-15--${TEMPLATE_TASK_ID}-`,
      `2027-01-15--task-due--${TEMPLATE_TASK_ID}`,
      TEMPLATE_TASK_ID,
    ])
      expect(await create(NOTIFICATION_FIELDS, {}, id), id).toBe(false)
  })

  it('the same reminder is only ever one record: creating it a second time is refused', async () => {
    await assertSucceeds(setDoc(notificationRef(NOTIFICATION_ID), newNotification()))
    await assertFails(setDoc(notificationRef(NOTIFICATION_ID), newNotification()))
  })
})

describe('reminder records: created when first shown', () => {
  it('deliveredAt is the server’s time', async () => {
    expect(await create(NOTIFICATION_FIELDS)).toBe(true)
    for (const deliveredAt of [Timestamp.fromMillis(Date.now() - 1_000), STORED_DELIVERED_AT, null, '2027-01-15']) expect(await create(NOTIFICATION_FIELDS, { deliveredAt })).toBe(false)
  })

  it('readAt is null, or the server’s time when it is read as it is shown', async () => {
    expect(await create(NOTIFICATION_FIELDS, { readAt: null })).toBe(true)
    expect(await create(NOTIFICATION_FIELDS, { readAt: serverTimestamp() })).toBe(true)
    for (const readAt of [Timestamp.fromMillis(Date.now() - 1_000), STORED_READ_AT, true]) expect(await create(NOTIFICATION_FIELDS, { readAt })).toBe(false)
  })

  it('dismissedAt is null', async () => {
    expect(await create(NOTIFICATION_FIELDS)).toBe(true)
    for (const dismissedAt of [serverTimestamp(), STORED_DISMISSED_AT, true]) expect(await create(NOTIFICATION_FIELDS, { dismissedAt })).toBe(false)
  })

  it('schemaVersion 1.0 stored as a floating-point number is refused', async () => {
    const path = `users/alice/notifications/${NOTIFICATION_ID}`
    expect(await createThroughRestAt('alice', path, newNotification(), ['schemaVersion'])).toBe(false)
    expect(await createThroughRestAt('alice', path, newNotification())).toBe(true)
  })
})

describe('reminder records: afterwards only readAt, dismissedAt and updatedAt change', () => {
  const path = `users/alice/notifications/${NOTIFICATION_ID}`
  const seed = (overrides: Record<string, unknown> = {}) => seedRecord(env, 'alice', 'notifications', NOTIFICATION_ID, storedNotification(NOTIFICATION_FIELDS, overrides))
  const update = (change: Record<string, unknown>) => rulesAllow(updateDoc(notificationRef(NOTIFICATION_ID), { ...change, updatedAt: serverTimestamp() }))

  it.each([
    ['deliveredAt', 'the server’s time now', serverTimestamp()],
    ['deliveredAt', 'another past time', STORED_READ_AT],
    ['createdAt', 'another past time', STORED_UPDATED_AT],
    ['schemaVersion', '2', 2],
    ['channel', '"email"', 'email'],
    ['date', 'another day', '2027-01-16'],
    ['entityId', 'another task', CUSTOM_TASK_ID],
    ['entityType', '"deadline"', 'deadline'],
    ['type', '"task-overdue"', 'task-overdue'],
  ])('%s changed to %s is refused (reading it is allowed)', async (field, _label, value) => {
    await seed()
    expect(await update({ [field]: value })).toBe(false)
    expect(await update({ readAt: serverTimestamp() })).toBe(true)
  })

  it('a change of deliveredAt to another time is refused although the record stays valid (hasOnly, not the record check)', async () => {
    await seed()
    expect(await update({ deliveredAt: serverTimestamp(), readAt: serverTimestamp() })).toBe(false)
    expect(await update({ deliveredAt: STORED_DELIVERED_AT, readAt: serverTimestamp() })).toBe(true)
  })

  describe('readAt', () => {
    it('read: the server’s time is allowed; a device time is refused', async () => {
      await seed()
      expect(await update({ readAt: Timestamp.fromMillis(Date.now() - 1_000) })).toBe(false)
      expect(await update({ readAt: STORED_READ_AT })).toBe(false)
      expect(await update({ readAt: '2027-01-15' })).toBe(false)
      expect(await update({ readAt: serverTimestamp() })).toBe(true)
      const stored = await readWithoutRules(env, path)
      expect(stored?.readAt).toEqual(stored?.updatedAt)
    })

    it('once read, it keeps its time: read again, or back to unread, is refused', async () => {
      await seed({ readAt: STORED_READ_AT })
      expect(await update({ readAt: serverTimestamp() })).toBe(false)
      expect(await update({ readAt: null })).toBe(false)
      expect(await update({ readAt: STORED_CREATED_AT })).toBe(false)
      expect(await update({ readAt: STORED_READ_AT, dismissedAt: serverTimestamp() })).toBe(true)
      await seed({ readAt: STORED_READ_AT })
      expect(await update({ dismissedAt: serverTimestamp() })).toBe(true)
    })

    it('a stored readAt that is not a time cannot be kept', async () => {
      await seed({ readAt: 'yesterday' })
      expect(await update({ dismissedAt: serverTimestamp() })).toBe(false)
    })
  })

  describe('dismissedAt', () => {
    it('dismiss: the server’s time is allowed; a device time is refused', async () => {
      await seed()
      expect(await update({ dismissedAt: Timestamp.fromMillis(Date.now() - 1_000) })).toBe(false)
      expect(await update({ dismissedAt: STORED_DISMISSED_AT })).toBe(false)
      expect(await update({ dismissedAt: true })).toBe(false)
      expect(await update({ dismissedAt: serverTimestamp() })).toBe(true)
      const stored = await readWithoutRules(env, path)
      expect(stored?.dismissedAt).toEqual(stored?.updatedAt)
    })

    it('stay dismissed: the stored time is kept (sent again or left out)', async () => {
      await seed({ readAt: STORED_READ_AT, dismissedAt: STORED_DISMISSED_AT })
      expect(await update({ dismissedAt: STORED_DISMISSED_AT })).toBe(true)
    })

    it('a dismissed reminder may not move to another earlier time', async () => {
      await seed({ dismissedAt: STORED_DISMISSED_AT })
      expect(await update({ dismissedAt: STORED_CREATED_AT })).toBe(false)
      expect(await update({ dismissedAt: Timestamp.fromMillis(Date.now() - 1_000) })).toBe(false)
    })

    it('Undo: back to null is allowed, and it can be dismissed again', async () => {
      await seed({ dismissedAt: STORED_DISMISSED_AT })
      expect(await update({ dismissedAt: null })).toBe(true)
      expect(await update({ dismissedAt: serverTimestamp() })).toBe(true)
    })

    it('dismissing again while dismissed takes the server’s time (as the rule allows: null, kept, or now)', async () => {
      await seed({ dismissedAt: STORED_DISMISSED_AT })
      expect(await update({ dismissedAt: serverTimestamp() })).toBe(true)
    })

    it('read and dismissed in one change', async () => {
      await seed()
      expect(await update({ readAt: serverTimestamp(), dismissedAt: serverTimestamp() })).toBe(true)
    })
  })

  it('a replace (set) that keeps every fixed field is an allowed change', async () => {
    await seed()
    expect(await rulesAllow(setDoc(notificationRef(NOTIFICATION_ID), storedNotification(NOTIFICATION_FIELDS, { readAt: serverTimestamp(), updatedAt: serverTimestamp() })))).toBe(true)
  })
})

// ---- Reminder settings ----

const settingsRef = (id: string = REMINDER_SETTINGS_ID) => doc(alice, 'users', 'alice', 'settings', id)

/** Tries to create Alice's reminder settings; leaves the database empty. */
async function createSettings(settings: Partial<Record<keyof ReminderSettings, unknown>>, overrides: Record<string, unknown> = {}): Promise<boolean> {
  const allowed = await rulesAllow(setDoc(settingsRef(), newReminderSettings({ ...DEFAULT_REMINDER_SETTINGS, ...settings } as ReminderSettings, overrides)))
  if (allowed) await env.clearFirestore()
  return allowed
}

/** The defaults with `field` set: allowed or refused as expected, after the defaults themselves are allowed. */
async function expectSetting(field: keyof ReminderSettings, value: unknown, allowed: boolean) {
  if (!allowed) expect(await createSettings({}), 'the defaults').toBe(true)
  expect(await createSettings({ [field]: value }), `${field} = ${JSON.stringify(value)}`).toBe(allowed)
}

describe('reminder settings', () => {
  it('the defaults, and every choice changed, are allowed', async () => {
    expect(await createSettings({})).toBe(true)
    expect(await createSettings(CHANGED_REMINDER_SETTINGS)).toBe(true)
  })

  it.each(['inAppEnabled', 'taskReminders', 'deadlineReminders', 'documentExpiryReminders'] as const)('%s: true or false', async (field) => {
    await expectSetting(field, true, true)
    await expectSetting(field, false, true)
    for (const value of ['true', 1, 0, null]) await expectSetting(field, value, false)
  })

  it.each(['emailEnabled', 'pushEnabled'] as const)('%s is always false: not configured (D42)', async (field) => {
    await expectSetting(field, false, true)
    for (const value of [true, 'false', 0, null]) await expectSetting(field, value, false)
  })

  it.each(['emailEnabled', 'pushEnabled'] as const)('%s can never be turned on afterwards', async (field) => {
    await seedRecord(env, 'alice', 'settings', REMINDER_SETTINGS_ID, storedReminderSettings())
    await assertFails(updateDoc(settingsRef(), { [field]: true, updatedAt: serverTimestamp() }))
    await assertFails(setDoc(settingsRef(), storedReminderSettings(DEFAULT_REMINDER_SETTINGS, { [field]: true, updatedAt: serverTimestamp() })))
    await assertSucceeds(updateDoc(settingsRef(), { inAppEnabled: false, updatedAt: serverTimestamp() }))
  })

  it('a stored setting with email on cannot be kept', async () => {
    await seedRecord(env, 'alice', 'settings', REMINDER_SETTINGS_ID, storedReminderSettings(DEFAULT_REMINDER_SETTINGS, { emailEnabled: true }))
    await assertFails(updateDoc(settingsRef(), { daysBefore: 7, updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(settingsRef(), { daysBefore: 7, emailEnabled: false, updatedAt: serverTimestamp() }))
  })

  it.each(DAYS_BEFORE_CHOICES)('daysBefore %i is allowed', async (value) => {
    await expectSetting('daysBefore', value, true)
  })

  it.each([0, 2, 5, 30, -3, 3.5, '3', null])('daysBefore %j is refused', async (value) => {
    await expectSetting('daysBefore', value, false)
  })

  it.each(EXPIRY_DAYS_BEFORE_CHOICES)('expiryDaysBefore %i is allowed', async (value) => {
    await expectSetting('expiryDaysBefore', value, true)
  })

  it.each([0, 14, 45, 120, 60.5, '60', null])('expiryDaysBefore %j is refused', async (value) => {
    await expectSetting('expiryDaysBefore', value, false)
  })

  it('3.0 and 60.0 stored as floating-point numbers are refused (only a client other than the app could send them)', async () => {
    const path = `users/alice/settings/${REMINDER_SETTINGS_ID}`
    expect(await createThroughRestAt('alice', path, newReminderSettings(), ['daysBefore'])).toBe(false)
    expect(await createThroughRestAt('alice', path, newReminderSettings(), ['expiryDaysBefore'])).toBe(false)
    expect(await createThroughRestAt('alice', path, newReminderSettings())).toBe(true)
  })

  it('pausedUntil: null or a date with the DATE_PATTERN form', async () => {
    for (const value of [null, '2027-01-31', '2028-02-29']) await expectSetting('pausedUntil', value, true)
    for (const value of ['2027-13-01', '2027-1-1', '2027-01-31T00:00', '', 20270131, true]) await expectSetting('pausedUntil', value, false)
  })

  it('every choice can change, and the pause can be cleared', async () => {
    await seedRecord(env, 'alice', 'settings', REMINDER_SETTINGS_ID, storedReminderSettings(CHANGED_REMINDER_SETTINGS))
    await assertSucceeds(updateDoc(settingsRef(), { ...DEFAULT_REMINDER_SETTINGS, updatedAt: serverTimestamp() }))
    expect((await readWithoutRules(env, `users/alice/settings/${REMINDER_SETTINGS_ID}`))?.pausedUntil).toBeNull()
  })
})

describe('only settings/reminders: every other settings document is refused, even with valid settings', () => {
  it.each(['preferences', 'notifications', 'Reminders', 'reminders-2', 'email'])('settings/%s', async (id) => {
    await assertFails(setDoc(settingsRef(id), newReminderSettings()))
    await seedRecord(env, 'alice', 'settings', id, storedReminderSettings())
    await assertFails(getDoc(settingsRef(id)))
    await assertFails(updateDoc(settingsRef(id), { daysBefore: 7, updatedAt: serverTimestamp() }))
    await assertFails(deleteDoc(settingsRef(id)))
    await assertSucceeds(setDoc(settingsRef(), newReminderSettings()))
    await assertSucceeds(getDoc(settingsRef()))
    await assertSucceeds(deleteDoc(settingsRef()))
  })

  it('the settings collection cannot be listed, even by the owner', async () => {
    await seedRecord(env, 'alice', 'settings', REMINDER_SETTINGS_ID, storedReminderSettings())
    await assertFails(getDocs(collection(alice, 'users', 'alice', 'settings')))
    await assertSucceeds(getDoc(settingsRef()))
  })
})

describe('firestore.rules spells out the same lists as reminders.ts', () => {
  const rules = rulesText()

  it('notificationKeys() is NOTIFICATION_KEYS and reminderSettingsKeys() is REMINDER_SETTINGS_KEYS, in order', () => {
    expect(rulesFunctionList(rules, 'notificationKeys')).toEqual([...NOTIFICATION_KEYS])
    expect(rulesFunctionList(rules, 'reminderSettingsKeys')).toEqual([...REMINDER_SETTINGS_KEYS])
  })

  it('reminderEntity() is REMINDER_ENTITY: every reminder type and its kind of record', () => {
    const found = /function reminderEntity\(\) \{\s*return \{([^}]*)\};/.exec(rules)
    expect(found).not.toBeNull()
    const pairs = quoted(found![1])
    const map = Object.fromEntries(Array.from({ length: pairs.length / 2 }, (_, i) => [pairs[2 * i], pairs[2 * i + 1]]))
    expect(map).toEqual(REMINDER_ENTITY)
    expect(Object.keys(map)).toEqual([...REMINDER_TYPES])
    expect(new Set(Object.values(map))).toEqual(new Set(ENTITY_TYPES))
  })

  it('NOTIFICATION_CHANNELS, ENTITY_ID_PATTERN and the reminder ID', () => {
    expect(rules).toContain(`oneOf(n.channel, ['${NOTIFICATION_CHANNELS.join("', '")}'])`)
    expect(rulesFunctionPattern(rules, 'recordIdPattern')).toBe(asRulesPattern(ENTITY_ID_PATTERN))
    expect(rules).toContain('n.entityId.matches(recordIdPattern())')
    expect(reminderId('task-due', '2027-01-15', 'x')).toBe('task-due--2027-01-15--x')
    expect(rules).toContain("reminderId == n.type + '--' + n.date + '--' + n.entityId")
  })

  it('DAYS_BEFORE_CHOICES, EXPIRY_DAYS_BEFORE_CHOICES, REMINDER_SETTINGS_ID and the schema versions', () => {
    expect(rules).toContain(`s.daysBefore is int && s.daysBefore in [${DAYS_BEFORE_CHOICES.join(', ')}]`)
    expect(rules).toContain(`s.expiryDaysBefore is int && s.expiryDaysBefore in [${EXPIRY_DAYS_BEFORE_CHOICES.join(', ')}]`)
    expect(rules.match(new RegExp(`settingId == '${REMINDER_SETTINGS_ID}'`, 'g'))).toHaveLength(3)
    expect(rules).toContain(`n.schemaVersion is int && n.schemaVersion == ${NOTIFICATION_SCHEMA_VERSION}`)
    expect(rules).toContain(`s.schemaVersion is int && s.schemaVersion == ${REMINDER_SETTINGS_SCHEMA_VERSION}`)
  })
})
