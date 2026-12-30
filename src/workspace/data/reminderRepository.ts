import { collection, doc, getDoc, getDocs, runTransaction, serverTimestamp, type DocumentData, type DocumentReference } from 'firebase/firestore'
import { getFirebase } from '../firebase'
import {
  DEFAULT_REMINDER_SETTINGS,
  NOTIFICATION_SCHEMA_VERSION,
  notificationProblems,
  REMINDER_SETTINGS_ID,
  REMINDER_SETTINGS_SCHEMA_VERSION,
  reminderSettingsProblems,
  type NotificationFields,
  type ReminderSettings,
} from '../domain/reminders'

/**
 * In-app reminders (PRD §12, §17.2; docs/phase-2/stage-4-plan.md §6, D52–D54), under the person's own record:
 *
 *   users/{uid}/settings/reminders            the reminder settings (missing: the defaults)
 *   users/{uid}/notifications/{reminderId}    one record per reminder shown
 *
 * The pages never call Firestore themselves; they go through these functions (PRD §22.3). Everything is checked with
 * the rules of src/workspace/domain/reminders.ts before it is sent, and firestore.rules checks the same again: every
 * key present, the server's times, email and phone always off, and on a reminder record only `readAt`,
 * `dismissedAt` and `updatedAt` ever change. Firestore's times are turned into milliseconds here, so no Firebase type
 * leaves this file.
 */

/** The settings as stored. Times in milliseconds since 1970; after a save, a local estimate until read again. */
export interface StoredReminderSettings extends ReminderSettings {
  createdAt: number | null
  updatedAt: number | null
}

/** A reminder record as stored, with its ID. Times in milliseconds; after a change, a local estimate until read again. */
export interface StoredReminderRecord extends NotificationFields {
  id: string
  schemaVersion: number
  /** When it was first shown. */
  deliveredAt: number | null
  readAt: number | null
  dismissedAt: number | null
  createdAt: number | null
  updatedAt: number | null
}

/** What a reminder record is made from: its ID and fixed fields (a Reminder from domain/reminderPlan.ts has them). */
export type ReminderKey = Pick<StoredReminderRecord, 'id' | 'type' | 'entityType' | 'entityId' | 'date'>

/** The settings a person can change, in the order of REMINDER_SETTINGS_KEYS. Only these are ever copied into a write. */
export const REMINDER_SETTING_FIELDS = [
  'inAppEnabled',
  'emailEnabled',
  'pushEnabled',
  'taskReminders',
  'deadlineReminders',
  'documentExpiryReminders',
  'daysBefore',
  'expiryDaysBefore',
  'pausedUntil',
] as const satisfies readonly (keyof ReminderSettings)[]

/** Refused before sending: the settings break the rules in src/workspace/domain/reminders.ts. */
export class ReminderSettingsValidationError extends Error {
  readonly problems: (keyof ReminderSettings)[]
  constructor(problems: (keyof ReminderSettings)[]) {
    super(`Reminder settings not valid: ${problems.join(', ')}`)
    this.name = 'ReminderSettingsValidationError'
    this.problems = problems
  }
}

/** Refused before sending: a reminder record that breaks the rules in src/workspace/domain/reminders.ts. */
export class ReminderRecordValidationError extends Error {
  readonly problems: string[]
  constructor(id: string, problems: string[]) {
    super(`Reminder ${id} not valid: ${problems.join(', ')}`)
    this.name = 'ReminderRecordValidationError'
    this.problems = problems
  }
}

/** Most records one transaction creates (Firestore allows 500 writes; reminders shown at once are far fewer). */
const RECORDS_PER_TRANSACTION = 100

function db() {
  return getFirebase().db
}

function settingsRef(uid: string): DocumentReference {
  return doc(db(), 'users', uid, 'settings', REMINDER_SETTINGS_ID)
}

function recordRef(uid: string, id: string): DocumentReference {
  return doc(db(), 'users', uid, 'notifications', id)
}

function millis(value: unknown): number | null {
  if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') return (value.toMillis as () => number).call(value)
  return null
}

/** Only the settings' own fields, so nothing else can slip into a write. */
function pickSettings(settings: ReminderSettings): ReminderSettings {
  return Object.fromEntries(REMINDER_SETTING_FIELDS.map((key) => [key, settings[key]])) as unknown as ReminderSettings
}

/** Stored settings, read from their document. A value missing or unreadable falls back to the default. */
export function toStoredSettings(data: DocumentData): StoredReminderSettings {
  const settings = Object.fromEntries(REMINDER_SETTING_FIELDS.map((key) => [key, data[key] ?? DEFAULT_REMINDER_SETTINGS[key]])) as unknown as ReminderSettings
  return { ...settings, emailEnabled: false, pushEnabled: false, createdAt: millis(data.createdAt), updatedAt: millis(data.updatedAt) }
}

/** A stored reminder record, read from its document. */
export function toStoredRecord(id: string, data: DocumentData): StoredReminderRecord {
  return {
    id,
    schemaVersion: data.schemaVersion,
    type: data.type,
    entityType: data.entityType,
    entityId: data.entityId,
    date: data.date,
    channel: data.channel,
    deliveredAt: millis(data.deliveredAt),
    readAt: millis(data.readAt),
    dismissedAt: millis(data.dismissedAt),
    createdAt: millis(data.createdAt),
    updatedAt: millis(data.updatedAt),
  }
}

/** The person's reminder settings, or null when they have never saved any (the defaults apply then). */
export async function loadReminderSettings(uid: string): Promise<StoredReminderSettings | null> {
  const snapshot = await getDoc(settingsRef(uid))
  return snapshot.exists() ? toStoredSettings(snapshot.data()) : null
}

/**
 * Saves the settings. `settings` is the whole set as it should be; `saved` is what the page showed (null: nothing was
 * stored, the defaults were shown). In one transaction: if there is no settings record yet, it is created with every
 * key and both of the server's times; otherwise only the keys the person changed are sent, with the server's time as
 * `updatedAt`, so a change made on another device to another setting is kept. Nothing is sent when nothing changed.
 * Returns the keys sent (all of them on a create).
 */
export async function saveReminderSettings(uid: string, settings: ReminderSettings, saved: ReminderSettings | null): Promise<(keyof ReminderSettings)[]> {
  const problems = reminderSettingsProblems(settings)
  if (problems.length > 0) throw new ReminderSettingsValidationError(problems)
  const next = pickSettings(settings)
  const changed = REMINDER_SETTING_FIELDS.filter((key) => saved === null || next[key] !== saved[key])
  const ref = settingsRef(uid)
  return runTransaction(db(), async (transaction) => {
    const snapshot = await transaction.get(ref)
    if (!snapshot.exists()) {
      const time = serverTimestamp()
      transaction.set(ref, { schemaVersion: REMINDER_SETTINGS_SCHEMA_VERSION, ...next, createdAt: time, updatedAt: time })
      return [...REMINDER_SETTING_FIELDS]
    }
    if (changed.length === 0) return []
    transaction.update(ref, { ...Object.fromEntries(changed.map((key) => [key, next[key]])), updatedAt: serverTimestamp() })
    return changed
  })
}

/** Every reminder record of the person, read once. */
export async function loadReminderRecords(uid: string): Promise<StoredReminderRecord[]> {
  const snapshot = await getDocs(collection(db(), 'users', uid, 'notifications'))
  return snapshot.docs.map((d) => toStoredRecord(d.id, d.data()))
}

function fixedFields(key: ReminderKey): NotificationFields {
  return { type: key.type, entityType: key.entityType, entityId: key.entityId, date: key.date, channel: 'in-app' }
}

function check(key: ReminderKey) {
  const problems = notificationProblems(key.id, fixedFields(key))
  if (problems.length > 0) throw new ReminderRecordValidationError(key.id, problems)
}

/** A new reminder record: every key present, first shown now (the server's time), not read, not dismissed. */
export function newRecordData(key: ReminderKey) {
  const time = serverTimestamp()
  return { schemaVersion: NOTIFICATION_SCHEMA_VERSION, ...fixedFields(key), deliveredAt: time, readAt: null, dismissedAt: null, createdAt: time, updatedAt: time }
}

/** The record as it will be once written, with the local time standing in for the server's. */
export function localNewRecord(key: ReminderKey, now: number): StoredReminderRecord {
  return { id: key.id, schemaVersion: NOTIFICATION_SCHEMA_VERSION, ...fixedFields(key), deliveredAt: now, readAt: null, dismissedAt: null, createdAt: now, updatedAt: now }
}

/**
 * Records that these reminders were shown (PRD §12.4): in transactions that read each record first and create only
 * those that are not there, so a record made on another device (or dismissed there) is never written over. Returns
 * the records created, as they will be stored.
 */
export async function recordShown(uid: string, reminders: readonly ReminderKey[], now: () => number = Date.now): Promise<StoredReminderRecord[]> {
  for (const r of reminders) check(r)
  const unique = [...new Map(reminders.map((r) => [r.id, r])).values()]
  const created: StoredReminderRecord[] = []
  for (let start = 0; start < unique.length; start += RECORDS_PER_TRANSACTION) {
    const chunk = unique.slice(start, start + RECORDS_PER_TRANSACTION)
    const made = await runTransaction(db(), async (transaction) => {
      const found = await Promise.all(chunk.map((r) => transaction.get(recordRef(uid, r.id))))
      const missing = chunk.filter((_, i) => !found[i].exists())
      for (const r of missing) transaction.set(recordRef(uid, r.id), newRecordData(r))
      const time = now()
      return missing.map((r) => localNewRecord(r, time))
    })
    created.push(...made)
  }
  return created
}

/**
 * Dismisses a reminder (sets `dismissedAt` to the server's time) or undoes that (clears it), with `updatedAt`; nothing
 * else on the record changes. A reminder whose record is not made yet (it was shown while offline) gets it first.
 * Returns the record as stored now (times are local estimates until it is read again).
 */
export async function setDismissed(uid: string, reminder: ReminderKey, dismissed: boolean, now: () => number = Date.now): Promise<StoredReminderRecord> {
  check(reminder)
  const ref = recordRef(uid, reminder.id)
  const attempt = () =>
    runTransaction(db(), async (transaction) => {
      const snapshot = await transaction.get(ref)
      if (!snapshot.exists()) return null
      const stored = toStoredRecord(reminder.id, snapshot.data())
      if ((stored.dismissedAt !== null) === dismissed) return stored
      const time = serverTimestamp()
      transaction.update(ref, { dismissedAt: dismissed ? time : null, updatedAt: time })
      const at = now()
      return { ...stored, dismissedAt: dismissed ? at : null, updatedAt: at }
    })
  const first = await attempt()
  if (first) return first
  // Not there yet: make it (a new record is never dismissed, as firestore.rules requires), then dismiss it.
  await recordShown(uid, [reminder], now)
  const second = await attempt()
  if (!second) throw new ReminderRecordValidationError(reminder.id, ['missing'])
  return second
}
