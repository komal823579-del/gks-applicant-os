import { useEffect, useMemo, useRef } from 'react'
import { useNow } from '../../pwa/usePwa'
import { errorCode } from '../auth/messages'
import { deviceTimeZone } from '../domain/profileForm'
import { currentReminders, reminderHistory, type HistoryEntry, type Reminder, type TitleOf } from '../domain/reminderPlan'
import { DEFAULT_REMINDER_SETTINGS, notificationProblems, REMINDER_SETTINGS_ID, type ReminderSettings } from '../domain/reminders'
import { isKnownTimeZone, todayIn } from '../domain/zonedTime'
import { RecordStore, useStoreRecords, type RecordsLoad } from './recordStore'
import {
  loadReminderRecords,
  loadReminderSettings,
  localNewRecord,
  recordShown,
  REMINDER_SETTING_FIELDS,
  ReminderSettingsValidationError,
  saveReminderSettings,
  setDismissed,
  type StoredReminderRecord,
  type StoredReminderSettings,
} from './reminderRepository'
import { useDeadlineRecords } from './useDeadlines'
import { useDocumentRecords } from './useDocuments'
import { SAVE_SLOW_MS } from './useProfileRecord'
import { useRoadmapRecords } from './useRoadmap'

/**
 * The person's in-app reminders (PRD §12; docs/phase-2/stage-4-plan.md D52–D55), for the Reminders page and the
 * Overview (bell and card). The settings and the reminder records are read once per account and kept in memory
 * (src/workspace/data/recordStore.ts), like the tasks, documents and deadlines the reminders are worked out from.
 *
 * The reminders due now are worked out here each time (src/workspace/domain/reminderPlan.ts). The first time one is
 * shown, its record is made in the background, once per reminder and session; showing reminders never waits for it,
 * and a failure is silent (it is tried again the next time the page opens). Dismiss and Undo show at once and are put
 * back if saving fails; saving the settings is shown only once Firestore has confirmed it.
 */

export const REMINDER_MESSAGES = {
  loadFailed: 'We couldn’t open your reminders. Check your connection and try again.',
  noAccess: 'We couldn’t open your reminders. Sign out, sign in again, and try once more.',
  saveFailed: 'We couldn’t save this change. Try again.',
  saveSlow: 'Saving is taking longer than usual. Check your connection, then try again.',
  offline: 'You’re offline. Nothing was saved: try again when you’re back online.',
  fixFields: 'Some settings need a change before they can be saved.',
  noAccessSave: 'We couldn’t save this change. Sign out, sign in again, and try once more.',
} as const

/** The settings record, held in a store as a list of one (none until the person saves settings). */
export interface SettingsRecord extends StoredReminderSettings {
  id: typeof REMINDER_SETTINGS_ID
}

export const reminderSettingsStore = new RecordStore<SettingsRecord>(async (uid) => {
  const settings = await loadReminderSettings(uid)
  return settings ? [{ id: REMINDER_SETTINGS_ID, ...settings }] : []
}, REMINDER_MESSAGES)

export const reminderRecordStore = new RecordStore<StoredReminderRecord>(loadReminderRecords, REMINDER_MESSAGES)

/** Reminders whose record was made, or is being made, this session ("<uid>/<reminder ID>"). */
const recorded = new Set<string>()

/** The zone reminders count days in: the profile's if this browser knows it, else the device's (UTC as a last resort). */
export function reminderZone(profileZone: string | null): string {
  if (profileZone !== null && isKnownTimeZone(profileZone)) return profileZone
  return deviceTimeZone() ?? 'UTC'
}

export interface RemindersView {
  /** Due now and not dismissed, in order (overdue first). */
  current: Reminder[]
  /** Due now, but dismissed (here or on another device). */
  dismissed: Reminder[]
  /** Dismissed, or no longer due; newest first. */
  history: HistoryEntry[]
  /** The person's settings, or the defaults until they save their own. */
  settings: ReminderSettings
  /** The settings as stored, or null when the person has never saved any. */
  stored: ReminderSettings | null
  /** The zone the days are counted in, and today there. */
  zone: string
  today: string
}

export type RemindersLoad = { state: 'loading' } | { state: 'error'; message: string } | ({ state: 'loaded' } & RemindersView)

export type ReminderWriteFailure = {
  ok: false
  reason: 'offline' | 'slow' | 'invalid' | 'no-access' | 'failed'
  message: string
  problems?: (keyof ReminderSettings)[]
}
export type ReminderWriteResult<T> = { ok: true; value: T } | ReminderWriteFailure

export interface ReminderActions {
  /** Dismiss (D53): gone from the list at once; put back if saving fails. */
  dismiss: (reminder: Reminder) => Promise<ReminderWriteResult<StoredReminderRecord>>
  /** Undo a dismissal, or Restore one from the history. */
  restore: (reminder: Reminder) => Promise<ReminderWriteResult<StoredReminderRecord>>
  /** Saves the whole set of settings; only what changed is sent. Resolves with the keys sent. */
  saveSettings: (settings: ReminderSettings) => Promise<ReminderWriteResult<(keyof ReminderSettings)[]>>
}

/** The fields of stored settings. */
export function settingsFields(stored: StoredReminderSettings): ReminderSettings {
  return Object.fromEntries(REMINDER_SETTING_FIELDS.map((key) => [key, stored[key]])) as unknown as ReminderSettings
}

const SLOW = Symbol('slow')

function failure(error: unknown): ReminderWriteFailure {
  if (error instanceof ReminderSettingsValidationError) return { ok: false, reason: 'invalid', message: REMINDER_MESSAGES.fixFields, problems: error.problems }
  const code = errorCode(error)
  if (code === 'permission-denied' || code === 'unauthenticated') return { ok: false, reason: 'no-access', message: REMINDER_MESSAGES.noAccessSave }
  return { ok: false, reason: 'failed', message: REMINDER_MESSAGES.saveFailed }
}

const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false

/**
 * Runs a write: refused while offline; the answer as soon as Firestore gives it, or "slow" after SAVE_SLOW_MS (the
 * write is not cancelled, and what it changes in memory still happens when it finishes).
 */
async function run<T>(write: () => Promise<T>): Promise<ReminderWriteResult<T>> {
  if (offline()) return { ok: false, reason: 'offline', message: REMINDER_MESSAGES.offline }
  let timer: ReturnType<typeof setTimeout> | undefined
  const settled = write().then(
    (value): ReminderWriteResult<T> => ({ ok: true, value }),
    (error: unknown) => failure(error),
  )
  const slow = new Promise<typeof SLOW>((resolve) => {
    timer = setTimeout(() => resolve(SLOW), SAVE_SLOW_MS)
  })
  try {
    const result = await Promise.race([settled, slow])
    return result === SLOW ? { ok: false, reason: 'slow', message: REMINDER_MESSAGES.saveSlow } : result
  } finally {
    clearTimeout(timer)
  }
}

/** The writes, for one account. */
export function reminderActions(uid: string, now: () => number = Date.now): ReminderActions {
  const setTo = (reminder: Reminder, dismissed: boolean) => {
    if (offline()) return Promise.resolve<ReminderWriteFailure>({ ok: false, reason: 'offline', message: REMINDER_MESSAGES.offline })
    const held = reminderRecordStore.record(uid, reminder.id)
    const time = now()
    const optimistic: StoredReminderRecord = { ...(held ?? localNewRecord(reminder, time)), dismissedAt: dismissed ? time : null, updatedAt: time }
    reminderRecordStore.put(uid, optimistic)
    return run(() =>
      setDismissed(uid, reminder, dismissed, now).then(
        (record) => {
          reminderRecordStore.put(uid, record)
          return record
        },
        (error: unknown) => {
          // Put it back as it was, unless something newer is shown by now.
          if (reminderRecordStore.record(uid, reminder.id) === optimistic) {
            if (held) reminderRecordStore.put(uid, held)
            else reminderRecordStore.drop(uid, reminder.id)
          }
          throw error
        },
      ),
    )
  }
  return {
    dismiss: (reminder) => setTo(reminder, true),
    restore: (reminder) => setTo(reminder, false),
    saveSettings: (settings) =>
      run(async () => {
        const held = reminderSettingsStore.record(uid, REMINDER_SETTINGS_ID)
        const sent = await saveReminderSettings(uid, settings, held ? settingsFields(held) : null)
        if (sent.length > 0) {
          const time = now()
          reminderSettingsStore.put(uid, { id: REMINDER_SETTINGS_ID, ...settings, createdAt: held?.createdAt ?? time, updatedAt: time })
        }
        return sent
      }),
  }
}

type Source = { load: RecordsLoad<unknown> | { state: 'loading' } | { state: 'error'; message: string } | { state: 'loaded' }; reload: () => void }

/**
 * The reminders for this account, worked out in `zone` (see reminderZone; null while the zone is not known yet:
 * nothing is worked out or recorded until it is).
 */
export function useReminders(uid: string, zone: string | null): { load: RemindersLoad; reload: () => void; actions: ReminderActions } {
  const settings = useStoreRecords(reminderSettingsStore, uid)
  const records = useStoreRecords(reminderRecordStore, uid)
  const roadmap = useRoadmapRecords(uid)
  const documents = useDocumentRecords(uid)
  const deadlines = useDeadlineRecords(uid)
  const now = useNow()

  // "Try again" reads again only what failed; the rest is kept.
  const sources: Source[] = [settings, records, roadmap, documents, deadlines]
  const reload = () => {
    for (const source of sources) if (source.load.state === 'error') source.reload()
  }

  const load = useMemo((): RemindersLoad => {
    const error = [settings.load, records.load, roadmap.load, documents.load, deadlines.load].find((l) => l.state === 'error')
    if (error && error.state === 'error') return { state: 'error', message: error.message }
    if (zone === null || settings.load.state !== 'loaded' || records.load.state !== 'loaded' || roadmap.load.state !== 'loaded' || documents.load.state !== 'loaded' || deadlines.load.state !== 'loaded')
      return { state: 'loading' }
    const held = settings.load.records[0]
    const stored = held ? settingsFields(held) : null
    const chosen = stored ?? DEFAULT_REMINDER_SETTINGS
    const at = now.getTime()
    const today = todayIn(zone, at)
    const tasks = roadmap.load.tasks
    const due = currentReminders({ tasks, deadlines: deadlines.load.records, documents: documents.load.records, settings: chosen, today, now: at, zone })
    const titles = new Map<string, string>([
      ...tasks.map((t) => [`task/${t.id}`, t.title] as const),
      ...deadlines.load.records.map((d) => [`deadline/${d.id}`, d.title] as const),
      ...documents.load.records.map((d) => [`document/${d.id}`, d.name] as const),
    ])
    const titleOf: TitleOf = (entityType, entityId) => titles.get(`${entityType}/${entityId}`) ?? null
    const { past } = reminderHistory(records.load.records, due, titleOf)
    const dismissedIds = new Set(records.load.records.filter((r) => r.dismissedAt !== null).map((r) => r.id))
    return {
      state: 'loaded',
      current: due.filter((r) => !dismissedIds.has(r.id)),
      dismissed: due.filter((r) => dismissedIds.has(r.id)),
      history: past,
      settings: chosen,
      stored,
      zone,
      today,
    }
  }, [zone, now, settings.load, records.load, roadmap.load, documents.load, deadlines.load])

  // The reminders shown now that have no record yet.
  const heldIds = useMemo(() => new Set(records.load.state === 'loaded' ? records.load.records.map((r) => r.id) : []), [records.load])
  const unrecorded = load.state === 'loaded' ? [...load.current, ...load.dismissed].filter((r) => !heldIds.has(r.id)) : []
  const unrecordedKey = unrecorded.map((r) => r.id).join(' ')
  const latest = useRef(unrecorded)
  useEffect(() => {
    latest.current = unrecorded
  })
  // Failed this time the page is open: tried again the next time it opens, not every minute.
  const failedHere = useRef(new Set<string>())

  // Runs when the reminders without a record change (not every minute).
  useEffect(() => {
    if (unrecordedKey === '' || offline()) return
    const todo = latest.current.filter(
      (r) => !recorded.has(`${uid}/${r.id}`) && !failedHere.current.has(r.id) && notificationProblems(r.id, { ...r, channel: 'in-app' }).length === 0,
    )
    if (todo.length === 0) return
    for (const r of todo) recorded.add(`${uid}/${r.id}`)
    recordShown(uid, todo).then(
      (created) => {
        // A record held already (e.g. dismissed meanwhile) is newer than the one just made.
        const fresh = created.filter((r) => reminderRecordStore.record(uid, r.id) === undefined)
        if (fresh.length > 0) reminderRecordStore.put(uid, ...fresh)
        // Some were made on another device meanwhile (maybe dismissed there): read them.
        if (created.length < todo.length) void reminderRecordStore.refresh(uid)
      },
      () => {
        for (const r of todo) {
          recorded.delete(`${uid}/${r.id}`)
          failedHere.current.add(r.id)
        }
      },
    )
  }, [uid, unrecordedKey])

  const actions = useMemo(() => reminderActions(uid), [uid])
  return { load, reload, actions }
}
