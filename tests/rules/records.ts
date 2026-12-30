/**
 * Sample Stage 3 and Stage 4 records as the app writes them (docs/phase-2/stage-3-plan.md §4 and §5,
 * docs/phase-2/stage-4-plan.md §4 to §6), and helpers to store them with the rules switched off. Every key list,
 * value list, limit and pattern comes from src/workspace/domain/saved.ts, tasks.ts, documents.ts, deadlines.ts and
 * reminders.ts; only the sample values are written here.
 */
import { type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, FieldValue, serverTimestamp, setDoc, Timestamp, type DocumentData, type Firestore } from 'firebase/firestore'
import {
  NEW_SAVED_CHOICES,
  SAVED_DEPARTMENT_KEYS,
  SAVED_NOTE_MAX,
  SAVED_SCHEMA_VERSION,
  SAVED_UNIVERSITY_KEYS,
  type SavedChoices,
} from '../../src/workspace/domain/saved'
import {
  DEADLINE_KEYS,
  DEADLINE_LIMITS,
  DEADLINE_SCHEMA_VERSION,
  officialDeadlineId,
  type DeadlineFields,
} from '../../src/workspace/domain/deadlines'
import {
  DOCUMENT_KEYS,
  DOCUMENT_LIMITS,
  DOCUMENT_SCHEMA_VERSION,
  guideDocumentId,
  type DocumentFields,
} from '../../src/workspace/domain/documents'
import {
  DEFAULT_REMINDER_SETTINGS,
  NOTIFICATION_KEYS,
  NOTIFICATION_SCHEMA_VERSION,
  REMINDER_ENTITY,
  REMINDER_SETTINGS_ID,
  REMINDER_SETTINGS_KEYS,
  REMINDER_SETTINGS_SCHEMA_VERSION,
  reminderId,
  type NotificationFields,
  type ReminderSettings,
  type ReminderType,
} from '../../src/workspace/domain/reminders'
import {
  ROADMAP_KEYS,
  ROADMAP_SCHEMA_VERSION,
  TASK_KEYS,
  TASK_LIMITS,
  TASK_SCHEMA_VERSION,
  templateTaskId,
  type RoadmapFields,
  type TaskFields,
} from '../../src/workspace/domain/tasks'
import { emulatorIdToken, firestoreEmulator, firestoreOf, PROJECT_ID, STORED_CREATED_AT, STORED_UPDATED_AT, type RestValue } from './helpers'

/** The GKS year of the University Information and of the template the samples come from. */
export const APPLICATION_YEAR = 2027

export const UNIVERSITY_ID = 'ajou'
export const DEPARTMENT_ID = 'ajou-e1-3'
export const TEMPLATE_ID = 'gksu-2027'
export const ITEM_ID = 'elig-citizenship'
export const TEMPLATE_TASK_ID = templateTaskId(TEMPLATE_ID, ITEM_ID)
/** An own task's ID of the form newCustomTaskId() makes (tests check that it matches CUSTOM_TASK_ID_PATTERN). */
export const CUSTOM_TASK_ID = 'custom-a1b2c3d4e5f6'

/** Fixed times for stored tasks; like STORED_CREATED_AT, never equal to a request's server time. */
export const STORED_COMPLETED_AT = Timestamp.fromDate(new Date('2026-12-03T09:00:00Z'))
export const STORED_ARCHIVED_AT = Timestamp.fromDate(new Date('2026-12-04T09:00:00Z'))

/** The four Stage 3 and four Stage 4 collections under users/{uid}. */
export type Collection = 'savedUniversities' | 'savedDepartments' | 'roadmaps' | 'tasks' | 'documents' | 'deadlines' | 'notifications' | 'settings'

/** users/{uid}/{collection}/{id} for a client. */
export function recordRef(db: Firestore, uid: string, collection: Collection, id: string) {
  return doc(db, 'users', uid, collection, id)
}

/** Stores `data` at users/{uid}/{collection}/{id} directly, with the rules switched off. */
export async function seedRecord(env: RulesTestEnvironment, uid: string, collection: Collection, id: string, data: DocumentData): Promise<void> {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(recordRef(firestoreOf(context), uid, collection, id), data)
  })
}

/** The server's time on create, as the app sends it. */
const serverTimes = () => ({ createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
/** Fixed past times, as a record stored earlier has them. */
const storedTimes = () => ({ createdAt: STORED_CREATED_AT, updatedAt: STORED_UPDATED_AT })

// ---- Saved universities and departments ----

/** A saved university as the app writes it when saving one: the new entry's choices and the server's times. */
export function newSavedUniversity(overrides: Record<string, unknown> = {}, id: string = UNIVERSITY_ID): DocumentData {
  return { schemaVersion: SAVED_SCHEMA_VERSION, universityId: id, applicationYear: APPLICATION_YEAR, ...NEW_SAVED_CHOICES, ...serverTimes(), ...overrides }
}

/** A saved department as the app writes it when saving one. */
export function newSavedDepartment(overrides: Record<string, unknown> = {}, id: string = DEPARTMENT_ID): DocumentData {
  return {
    schemaVersion: SAVED_SCHEMA_VERSION,
    departmentId: id,
    universityId: UNIVERSITY_ID,
    applicationYear: APPLICATION_YEAR,
    ...NEW_SAVED_CHOICES,
    ...serverTimes(),
    ...overrides,
  }
}

/** Every choice filled, the note at its longest. */
export const FULL_SAVED_CHOICES: SavedChoices = { status: 'shortlisted', priority: 'high', privateNote: 'n'.repeat(SAVED_NOTE_MAX) }

// ---- The roadmap and its tasks ----

/** A roadmap for the 2027 GKS-U Master Checklist, every planning detail given. */
export const ROADMAP_FIELDS: RoadmapFields = {
  templateId: TEMPLATE_ID,
  templateVersion: '2026-12-21',
  programme: 'gks-u',
  applicationYear: APPLICATION_YEAR,
  degreeLevel: 'bachelor',
  track: 'embassy',
  countryCode: 'IN',
  status: 'active',
}

/** A roadmap as the app writes it when creating one. */
export function newRoadmap(overrides: Record<string, unknown> = {}, id: string = TEMPLATE_ID): DocumentData {
  return { schemaVersion: ROADMAP_SCHEMA_VERSION, ...ROADMAP_FIELDS, templateId: id, ...serverTimes(), ...overrides }
}

/** A task made from a Master Checklist item, as the app makes it: nothing personal filled in yet. */
export const TEMPLATE_TASK_FIELDS: TaskFields = {
  roadmapId: TEMPLATE_ID,
  templateItemId: ITEM_ID,
  templateHash: '0a1b2c3d',
  origin: 'template',
  title: 'Citizenship',
  description: null,
  stage: 'eligibility',
  requirement: 'required',
  needsReview: false,
  status: 'not-started',
  priority: null,
  startDate: null,
  dueDate: null,
  notApplicableReason: null,
  privateNote: null,
}

/** The person's own task. */
export const CUSTOM_TASK_FIELDS: TaskFields = {
  roadmapId: null,
  templateItemId: null,
  templateHash: null,
  origin: 'custom',
  title: 'Ask my teacher for a recommendation letter',
  description: null,
  stage: 'documents',
  requirement: 'personal',
  needsReview: false,
  status: 'not-started',
  priority: null,
  startDate: null,
  dueDate: null,
  notApplicableReason: null,
  privateNote: null,
}

/** The fields of a template task for another template item (its ID is templateTaskId(TEMPLATE_ID, itemId)). */
export function templateTaskFor(itemId: string, fields: Partial<TaskFields> = {}): TaskFields {
  return { ...TEMPLATE_TASK_FIELDS, templateItemId: itemId, ...fields }
}

/**
 * A task as the app writes it when creating one: version 1, not archived, completedAt the server's time if it is
 * created as Completed (null otherwise), and the server's times. `overrides` may set any key.
 */
export function newTask(fields: TaskFields = TEMPLATE_TASK_FIELDS, overrides: Record<string, unknown> = {}): DocumentData {
  return {
    schemaVersion: TASK_SCHEMA_VERSION,
    ...fields,
    completedAt: fields.status === 'completed' ? serverTimestamp() : null,
    archivedAt: null,
    version: 1,
    ...serverTimes(),
    ...overrides,
  }
}

/** A task as stored earlier: fixed past times (completedAt too, if Completed), version 1 unless overridden. */
export function storedTask(fields: TaskFields = TEMPLATE_TASK_FIELDS, overrides: Record<string, unknown> = {}): DocumentData {
  return newTask(fields, {
    completedAt: fields.status === 'completed' ? STORED_COMPLETED_AT : null,
    ...storedTimes(),
    ...overrides,
  })
}

/** The ID a task with these fields must have: templateTaskId() for a template task, CUSTOM_TASK_ID otherwise. */
export function taskIdOf(fields: TaskFields): string {
  return fields.origin === 'template' && fields.roadmapId !== null && fields.templateItemId !== null
    ? templateTaskId(fields.roadmapId, fields.templateItemId)
    : CUSTOM_TASK_ID
}

// ---- Documents (Stage 4) ----

/** The Document Guide of 2027 GKS-U (the set has the template set's ID) and one of its entries. */
export const DOCUMENT_SET_ID = TEMPLATE_ID
export const GUIDE_ID = 'hs-transcript'
export const GUIDE_DOCUMENT_ID = guideDocumentId(DOCUMENT_SET_ID, GUIDE_ID)
/** An own document's ID of the form newCustomDocumentId() makes. */
export const CUSTOM_DOCUMENT_ID = 'custom-b2c3d4e5f6a7'

/** A document added from the Document Guide, as the app adds it: Not started, nothing personal filled in yet. */
export const GUIDE_DOCUMENT_FIELDS: DocumentFields = {
  setId: DOCUMENT_SET_ID,
  guideId: GUIDE_ID,
  guideHash: '1a2b3c4d',
  origin: 'guide',
  applicationYear: APPLICATION_YEAR,
  name: 'High school transcript',
  customLabel: null,
  requirement: 'required',
  needsReview: false,
  status: 'not-started',
  issuingAuthority: null,
  issueDate: null,
  expiryDate: null,
  translationStatus: null,
  authenticationStatus: null,
  copyStatus: null,
  notApplicableReason: null,
  privateNote: null,
}

/** The person's own document. */
export const CUSTOM_DOCUMENT_FIELDS: DocumentFields = {
  ...GUIDE_DOCUMENT_FIELDS,
  setId: null,
  guideId: null,
  guideHash: null,
  origin: 'custom',
  applicationYear: null,
  name: 'Passport photos',
  requirement: 'personal',
}

/** `base` with every field filled, the texts at their longest, Not applicable with the longest reason. */
export function fullDocumentFields(base: DocumentFields): DocumentFields {
  return {
    ...base,
    applicationYear: APPLICATION_YEAR,
    name: 'n'.repeat(DOCUMENT_LIMITS.name),
    customLabel: 'l'.repeat(DOCUMENT_LIMITS.customLabel),
    needsReview: base.origin === 'guide',
    status: 'not-applicable',
    issuingAuthority: 'i'.repeat(DOCUMENT_LIMITS.issuingAuthority),
    issueDate: '2026-11-02',
    expiryDate: '2027-05-01',
    translationStatus: 'done',
    authenticationStatus: 'in-progress',
    copyStatus: 'to-do',
    notApplicableReason: 'r'.repeat(DOCUMENT_LIMITS.notApplicableReason),
    privateNote: 'p'.repeat(DOCUMENT_LIMITS.privateNote),
  }
}

/** A guide document's fields for another entry of the set (its ID is guideDocumentId(DOCUMENT_SET_ID, guideId)). */
export function guideDocumentFor(guideId: string, fields: Partial<DocumentFields> = {}): DocumentFields {
  return { ...GUIDE_DOCUMENT_FIELDS, guideId, ...fields }
}

/** A document as the app writes it when adding one: version 1, not archived, the server's times. */
export function newDocument(fields: DocumentFields = GUIDE_DOCUMENT_FIELDS, overrides: Record<string, unknown> = {}): DocumentData {
  return { schemaVersion: DOCUMENT_SCHEMA_VERSION, ...fields, archivedAt: null, version: 1, ...serverTimes(), ...overrides }
}

/** A document as stored earlier: fixed past times, version 1 unless overridden. */
export function storedDocument(fields: DocumentFields = GUIDE_DOCUMENT_FIELDS, overrides: Record<string, unknown> = {}): DocumentData {
  return newDocument(fields, { ...storedTimes(), ...overrides })
}

/** The ID a document with these fields must have: guideDocumentId() for a guide document, CUSTOM_DOCUMENT_ID otherwise. */
export function documentIdOf(fields: DocumentFields): string {
  return fields.origin === 'guide' && fields.setId !== null && fields.guideId !== null ? guideDocumentId(fields.setId, fields.guideId) : CUSTOM_DOCUMENT_ID
}

// ---- Deadlines (Stage 4) ----

/** A real event of the app's 2027 GKS-U timeline (src/content/gksu-2027/timeline.ts), as deadlineFromEvent() makes it. */
export const EVENT_ID = 'u27-embassy-application'
export const OFFICIAL_DEADLINE_ID = officialDeadlineId(EVENT_ID)
/** An own deadline's ID of the form newCustomDeadlineId() makes. */
export const CUSTOM_DEADLINE_ID = 'custom-c3d4e5f6a7b8'

export const OFFICIAL_DEADLINE_FIELDS: DeadlineFields = {
  kind: 'official',
  title: 'Embassy Track online application',
  description: null,
  dueDate: '2026-09-30',
  dueTime: '18:00',
  timezone: 'Asia/Seoul',
  eventId: EVENT_ID,
  sourceId: 'S1',
  programme: 'gks-u',
  applicationYear: APPLICATION_YEAR,
  track: 'embassy',
  countryCode: null,
  institutionId: null,
  relatedTaskId: null,
  relatedDocumentId: null,
  status: 'active',
  reminderEnabled: true,
}

/** The person's own deadline: the whole day in their time zone, for every programme, year, track and country. */
export const CUSTOM_DEADLINE_FIELDS: DeadlineFields = {
  kind: 'personal',
  title: 'Ask the school for my transcript',
  description: null,
  dueDate: '2027-01-15',
  dueTime: null,
  timezone: 'Asia/Kolkata',
  eventId: null,
  sourceId: null,
  programme: null,
  applicationYear: null,
  track: null,
  countryCode: null,
  institutionId: null,
  relatedTaskId: null,
  relatedDocumentId: null,
  status: 'active',
  reminderEnabled: true,
}

/** The longest ID a deadline may link to (RECORD_ID_PATTERN). */
export const LONGEST_RECORD_ID = 'x'.repeat(120)

/** `base` with every field filled, the texts and IDs at their longest (an official deadline has no description). */
export function fullDeadlineFields(base: DeadlineFields): DeadlineFields {
  return {
    ...base,
    title: 't'.repeat(DEADLINE_LIMITS.title),
    description: base.kind === 'official' ? null : 'd'.repeat(DEADLINE_LIMITS.description),
    dueTime: '23:59',
    timezone: base.kind === 'official' ? base.timezone : 'America/Argentina/Buenos_Aires',
    programme: 'gks-u',
    applicationYear: APPLICATION_YEAR,
    track: 'university',
    countryCode: 'IN',
    institutionId: 'x'.repeat(64),
    relatedTaskId: LONGEST_RECORD_ID,
    relatedDocumentId: LONGEST_RECORD_ID,
    status: 'completed',
    reminderEnabled: false,
  }
}

/** A deadline as the app writes it when adding one: version 1 and the server's times. */
export function newDeadline(fields: DeadlineFields = OFFICIAL_DEADLINE_FIELDS, overrides: Record<string, unknown> = {}): DocumentData {
  return { schemaVersion: DEADLINE_SCHEMA_VERSION, ...fields, version: 1, ...serverTimes(), ...overrides }
}

/** A deadline as stored earlier: fixed past times, version 1 unless overridden. */
export function storedDeadline(fields: DeadlineFields = OFFICIAL_DEADLINE_FIELDS, overrides: Record<string, unknown> = {}): DocumentData {
  return newDeadline(fields, { ...storedTimes(), ...overrides })
}

/** The ID a deadline with these fields must have: officialDeadlineId() for an official one, CUSTOM_DEADLINE_ID otherwise. */
export function deadlineIdOf(fields: DeadlineFields): string {
  return fields.kind === 'official' && fields.eventId !== null ? officialDeadlineId(fields.eventId) : CUSTOM_DEADLINE_ID
}

// ---- Reminders (Stage 4) ----

/** A reminder that a template task is due. */
export const NOTIFICATION_FIELDS: NotificationFields = {
  type: 'task-due',
  entityType: 'task',
  entityId: TEMPLATE_TASK_ID,
  date: '2027-01-15',
  channel: 'in-app',
}
export const NOTIFICATION_ID = reminderId(NOTIFICATION_FIELDS.type, NOTIFICATION_FIELDS.date, NOTIFICATION_FIELDS.entityId)

/** Fixed time a stored reminder was first shown; like STORED_CREATED_AT, never equal to a request's server time. */
export const STORED_DELIVERED_AT = STORED_CREATED_AT
export const STORED_READ_AT = Timestamp.fromDate(new Date('2026-12-05T09:00:00Z'))
export const STORED_DISMISSED_AT = Timestamp.fromDate(new Date('2026-12-06T09:00:00Z'))

/** The reminder's ID: reminderId(type, date, entityId). */
export function notificationIdOf(fields: NotificationFields): string {
  return reminderId(fields.type, fields.date, fields.entityId)
}

/** A reminder's fields for its ID "<type>--<date>--<entityId>", the record type fixed by the reminder type. */
export function notificationFieldsForId(id: string): NotificationFields {
  const at = id.indexOf('--')
  const type = id.slice(0, at) as ReminderType
  return { type, entityType: REMINDER_ENTITY[type], date: id.slice(at + 2, at + 12), entityId: id.slice(at + 14), channel: 'in-app' }
}

/** A reminder record as the app writes it the first time the reminder is shown: not read, not dismissed. */
export function newNotification(fields: NotificationFields = NOTIFICATION_FIELDS, overrides: Record<string, unknown> = {}): DocumentData {
  return {
    schemaVersion: NOTIFICATION_SCHEMA_VERSION,
    ...fields,
    deliveredAt: serverTimestamp(),
    readAt: null,
    dismissedAt: null,
    ...serverTimes(),
    ...overrides,
  }
}

/** A reminder record as stored earlier: shown at a fixed past time, not read, not dismissed unless overridden. */
export function storedNotification(fields: NotificationFields = NOTIFICATION_FIELDS, overrides: Record<string, unknown> = {}): DocumentData {
  return newNotification(fields, { deliveredAt: STORED_DELIVERED_AT, ...storedTimes(), ...overrides })
}

/** Settings with every choice away from the defaults, paused until a date. */
export const CHANGED_REMINDER_SETTINGS: ReminderSettings = {
  inAppEnabled: false,
  emailEnabled: false,
  pushEnabled: false,
  taskReminders: false,
  deadlineReminders: false,
  documentExpiryReminders: false,
  daysBefore: 14,
  expiryDaysBefore: 90,
  pausedUntil: '2027-01-31',
}

/** The reminder settings as the app writes them the first time they are saved. */
export function newReminderSettings(settings: ReminderSettings = DEFAULT_REMINDER_SETTINGS, overrides: Record<string, unknown> = {}): DocumentData {
  return { schemaVersion: REMINDER_SETTINGS_SCHEMA_VERSION, ...settings, ...serverTimes(), ...overrides }
}

/** The reminder settings as stored earlier. */
export function storedReminderSettings(settings: ReminderSettings = DEFAULT_REMINDER_SETTINGS, overrides: Record<string, unknown> = {}): DocumentData {
  return newReminderSettings(settings, { ...storedTimes(), ...overrides })
}

// ---- Every kind of record, for tests that apply to all of them ----

export interface RecordKind {
  label: string
  collection: Collection
  keys: readonly string[]
  /** Valid document IDs: two, unless the collection holds one document only (settings/reminders). */
  ids: readonly [string, ...string[]]
  /** The field a query filters on in the tests, or null when the collection cannot be listed (settings). */
  listBy: string | null
  /** A valid record for `id` as the app creates it (the server's times); `overrides` may set any key. */
  fresh: (id?: string, overrides?: Record<string, unknown>) => DocumentData
  /** The same record as stored earlier (fixed past times). */
  stored: (id?: string, overrides?: Record<string, unknown>) => DocumentData
  /** The record with every field filled, as the app creates it (the longest texts where there are texts). */
  full: (id?: string) => DocumentData
  /** A valid change to stored(), for updateDoc. */
  change: () => DocumentData
}

/** A template task's fields for one of the IDs below: "<roadmapId>--<itemId>". */
function templateFieldsForId(id: string): TaskFields {
  const at = id.indexOf('--')
  return { ...TEMPLATE_TASK_FIELDS, roadmapId: id.slice(0, at), templateItemId: id.slice(at + 2) }
}

/** A guide document's fields for one of the IDs below: "<setId>--<guideId>". */
function guideDocumentFieldsForId(id: string): DocumentFields {
  const at = id.indexOf('--')
  return { ...GUIDE_DOCUMENT_FIELDS, setId: id.slice(0, at), guideId: id.slice(at + 2) }
}

/** An official deadline's fields for one of the IDs below: "official--<eventId>". */
function officialFieldsForId(id: string): DeadlineFields {
  return { ...OFFICIAL_DEADLINE_FIELDS, eventId: id.slice('official--'.length) }
}

/** A change the app makes to a document or deadline: one field and the version raised by one. */
const versioned = (change: Record<string, unknown>) => () => ({ ...change, version: 2, updatedAt: serverTimestamp() })

export const KINDS: readonly RecordKind[] = [
  {
    label: 'savedUniversities',
    collection: 'savedUniversities',
    keys: SAVED_UNIVERSITY_KEYS,
    ids: [UNIVERSITY_ID, 'chung-ang'],
    listBy: 'status',
    fresh: (id = UNIVERSITY_ID, overrides = {}) => newSavedUniversity(overrides, id),
    stored: (id = UNIVERSITY_ID, overrides = {}) => newSavedUniversity({ ...storedTimes(), ...overrides }, id),
    full: (id = UNIVERSITY_ID) => newSavedUniversity({ ...FULL_SAVED_CHOICES }, id),
    change: () => ({ status: 'researching', priority: 'medium', updatedAt: serverTimestamp() }),
  },
  {
    label: 'savedDepartments',
    collection: 'savedDepartments',
    keys: SAVED_DEPARTMENT_KEYS,
    ids: [DEPARTMENT_ID, 'chung-ang-e2-7'],
    listBy: 'status',
    fresh: (id = DEPARTMENT_ID, overrides = {}) => newSavedDepartment(overrides, id),
    stored: (id = DEPARTMENT_ID, overrides = {}) => newSavedDepartment({ ...storedTimes(), ...overrides }, id),
    full: (id = DEPARTMENT_ID) => newSavedDepartment({ ...FULL_SAVED_CHOICES }, id),
    change: () => ({ status: 'researching', priority: 'medium', updatedAt: serverTimestamp() }),
  },
  {
    label: 'roadmaps',
    collection: 'roadmaps',
    keys: ROADMAP_KEYS,
    ids: [TEMPLATE_ID, 'gksu-2028'],
    listBy: 'status',
    fresh: (id = TEMPLATE_ID, overrides = {}) => newRoadmap(overrides, id),
    stored: (id = TEMPLATE_ID, overrides = {}) => newRoadmap({ ...storedTimes(), ...overrides }, id),
    full: (id = TEMPLATE_ID) => newRoadmap({}, id),
    change: () => ({ templateVersion: '2027-01-15', track: 'university', updatedAt: serverTimestamp() }),
  },
  {
    label: 'tasks (template)',
    collection: 'tasks',
    keys: TASK_KEYS,
    ids: [TEMPLATE_TASK_ID, templateTaskId(TEMPLATE_ID, 'identity-passport')],
    listBy: 'status',
    fresh: (id = TEMPLATE_TASK_ID, overrides = {}) => newTask(templateFieldsForId(id), overrides),
    stored: (id = TEMPLATE_TASK_ID, overrides = {}) => storedTask(templateFieldsForId(id), overrides),
    full: (id = TEMPLATE_TASK_ID) =>
      newTask({
        ...templateFieldsForId(id),
        title: 't'.repeat(TASK_LIMITS.title),
        needsReview: true,
        status: 'not-applicable',
        priority: 'high',
        startDate: '2027-01-01',
        dueDate: '2027-02-01',
        notApplicableReason: 'r'.repeat(TASK_LIMITS.notApplicableReason),
        privateNote: 'p'.repeat(TASK_LIMITS.privateNote),
      }),
    change: () => ({ status: 'in-progress', priority: 'high', version: 2, updatedAt: serverTimestamp() }),
  },
  {
    label: 'tasks (own)',
    collection: 'tasks',
    keys: TASK_KEYS,
    ids: [CUSTOM_TASK_ID, 'custom-0z9y8x7w6v5u'],
    listBy: 'status',
    fresh: (_id, overrides = {}) => newTask(CUSTOM_TASK_FIELDS, overrides),
    stored: (_id, overrides = {}) => storedTask(CUSTOM_TASK_FIELDS, overrides),
    full: () =>
      newTask({
        ...CUSTOM_TASK_FIELDS,
        title: 't'.repeat(TASK_LIMITS.title),
        description: 'd'.repeat(TASK_LIMITS.description),
        status: 'not-applicable',
        priority: 'high',
        startDate: '2027-01-01',
        dueDate: '2027-02-01',
        notApplicableReason: 'r'.repeat(TASK_LIMITS.notApplicableReason),
        privateNote: 'p'.repeat(TASK_LIMITS.privateNote),
      }),
    change: () => ({ status: 'in-progress', priority: 'high', version: 2, updatedAt: serverTimestamp() }),
  },
  {
    label: 'documents (guide)',
    collection: 'documents',
    keys: DOCUMENT_KEYS,
    ids: [GUIDE_DOCUMENT_ID, guideDocumentId(DOCUMENT_SET_ID, 'hs-graduation')],
    listBy: 'status',
    fresh: (id = GUIDE_DOCUMENT_ID, overrides = {}) => newDocument(guideDocumentFieldsForId(id), overrides),
    stored: (id = GUIDE_DOCUMENT_ID, overrides = {}) => storedDocument(guideDocumentFieldsForId(id), overrides),
    full: (id = GUIDE_DOCUMENT_ID) => newDocument(fullDocumentFields(guideDocumentFieldsForId(id))),
    change: versioned({ status: 'requested', issuingAuthority: 'Board of Secondary Education' }),
  },
  {
    label: 'documents (own)',
    collection: 'documents',
    keys: DOCUMENT_KEYS,
    ids: [CUSTOM_DOCUMENT_ID, 'custom-9z8y7x6w5v4u'],
    listBy: 'status',
    fresh: (_id, overrides = {}) => newDocument(CUSTOM_DOCUMENT_FIELDS, overrides),
    stored: (_id, overrides = {}) => storedDocument(CUSTOM_DOCUMENT_FIELDS, overrides),
    full: () => newDocument(fullDocumentFields(CUSTOM_DOCUMENT_FIELDS)),
    change: versioned({ status: 'received', copyStatus: 'done' }),
  },
  {
    label: 'deadlines (official)',
    collection: 'deadlines',
    keys: DEADLINE_KEYS,
    ids: [OFFICIAL_DEADLINE_ID, officialDeadlineId('u27-embassy-round1')],
    listBy: 'status',
    fresh: (id = OFFICIAL_DEADLINE_ID, overrides = {}) => newDeadline(officialFieldsForId(id), overrides),
    stored: (id = OFFICIAL_DEADLINE_ID, overrides = {}) => storedDeadline(officialFieldsForId(id), overrides),
    full: (id = OFFICIAL_DEADLINE_ID) => newDeadline(fullDeadlineFields(officialFieldsForId(id))),
    change: versioned({ status: 'completed', reminderEnabled: false }),
  },
  {
    label: 'deadlines (own)',
    collection: 'deadlines',
    keys: DEADLINE_KEYS,
    ids: [CUSTOM_DEADLINE_ID, 'custom-4d5e6f7a8b9c'],
    listBy: 'status',
    fresh: (_id, overrides = {}) => newDeadline(CUSTOM_DEADLINE_FIELDS, overrides),
    stored: (_id, overrides = {}) => storedDeadline(CUSTOM_DEADLINE_FIELDS, overrides),
    full: () => newDeadline(fullDeadlineFields(CUSTOM_DEADLINE_FIELDS)),
    change: versioned({ dueDate: '2027-01-20', dueTime: '17:00' }),
  },
  {
    label: 'notifications',
    collection: 'notifications',
    keys: NOTIFICATION_KEYS,
    ids: [NOTIFICATION_ID, reminderId('document-expiring', '2027-05-01', GUIDE_DOCUMENT_ID)],
    listBy: 'channel',
    fresh: (id = NOTIFICATION_ID, overrides = {}) => newNotification(notificationFieldsForId(id), overrides),
    stored: (id = NOTIFICATION_ID, overrides = {}) => storedNotification(notificationFieldsForId(id), overrides),
    full: (id = NOTIFICATION_ID) => newNotification(notificationFieldsForId(id), { readAt: serverTimestamp() }),
    change: () => ({ readAt: serverTimestamp(), updatedAt: serverTimestamp() }),
  },
  {
    label: 'settings',
    collection: 'settings',
    keys: REMINDER_SETTINGS_KEYS,
    ids: [REMINDER_SETTINGS_ID],
    listBy: null,
    fresh: (_id, overrides = {}) => newReminderSettings(DEFAULT_REMINDER_SETTINGS, overrides),
    stored: (_id, overrides = {}) => storedReminderSettings(DEFAULT_REMINDER_SETTINGS, overrides),
    full: () => newReminderSettings(CHANGED_REMINDER_SETTINGS),
    change: () => ({ daysBefore: 7, pausedUntil: '2027-02-01', updatedAt: serverTimestamp() }),
  },
]

// ---- Writing through Firestore's REST interface ----

/**
 * A record as Firestore's REST interface writes it: text, whole numbers (as integers unless named in `doubles`),
 * true/false and null as themselves, fixed times as times. Keys holding serverTimestamp() are returned separately,
 * to be set to the request time by the server.
 */
export function restFields(data: DocumentData, doubles: readonly string[] = []): { fields: Record<string, RestValue>; serverTimeKeys: string[] } {
  const fields: Record<string, RestValue> = {}
  const serverTimeKeys: string[] = []
  for (const [key, value] of Object.entries(data)) {
    if (value === null) fields[key] = { nullValue: null }
    else if (typeof value === 'string') fields[key] = { stringValue: value }
    else if (typeof value === 'boolean') fields[key] = { booleanValue: value }
    else if (typeof value === 'number') fields[key] = doubles.includes(key) ? { doubleValue: value } : { integerValue: String(value) }
    else if (value instanceof Timestamp) fields[key] = { timestampValue: value.toDate().toISOString() }
    else if (value instanceof FieldValue) serverTimeKeys.push(key)
    else throw new Error(`restFields: no REST form for ${key}`)
  }
  return { fields, serverTimeKeys }
}

/**
 * Creates the document at `path` (e.g. users/alice/tasks/x) through Firestore's REST interface, signed in as `uid`
 * with a verified email, so that values the JavaScript SDK never sends (such as 2027.0 as a floating-point number)
 * reach the rules. Resolves to true if the request succeeded and false if the rules refused it; any other answer
 * fails the test.
 */
export async function createThroughRestAt(uid: string, path: string, data: DocumentData, doubles: readonly string[] = []): Promise<boolean> {
  const { fields, serverTimeKeys } = restFields(data, doubles)
  const database = `projects/${PROJECT_ID}/databases/(default)`
  const { host, port } = firestoreEmulator()
  const response = await fetch(`http://${host}:${port}/v1/${database}/documents:commit`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${emulatorIdToken(uid, { email_verified: true })}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      writes: [
        {
          update: { name: `${database}/documents/${path}`, fields },
          updateTransforms: serverTimeKeys.map((fieldPath) => ({ fieldPath, setToServerValue: 'REQUEST_TIME' })),
          currentDocument: { exists: false },
        },
      ],
    }),
  })
  if (response.ok) return true
  const body = await response.text()
  if (response.status === 403 && body.includes('PERMISSION_DENIED')) return false
  throw new Error(`Unexpected answer from the emulator: ${response.status} ${body}`)
}

// ---- Reading firestore.rules as text ----

/**
 * Emulator tests show that the rules accept every value the app's lists allow. They cannot show that the rules
 * refuse a value the app's lists no longer have, so the tests also compare the lists and patterns written in
 * firestore.rules with saved.ts and tasks.ts as text. These helpers find them.
 */

/** The quoted texts in a piece of the rules, in order. */
export function quoted(text: string): string[] {
  return [...text.matchAll(/'([^']*)'/g)].map((m) => m[1])
}

/** The list returned by `function <fn>() { return [...]; }` in the rules. */
export function rulesFunctionList(rules: string, fn: string): string[] | null {
  const found = new RegExp(`function ${fn}\\(\\) \\{\\s*return \\[([^\\]]*)\\];`).exec(rules)
  return found ? quoted(found[1]) : null
}

/** The first quoted text returned by `function <fn>(...)` in the rules: a pattern. */
export function rulesFunctionPattern(rules: string, fn: string): string | null {
  const found = new RegExp(`function ${fn}\\b[^{]*\\{\\s*return [^;]*?'([^']*)'`).exec(rules)
  return found ? found[1] : null
}

/** Every list given to `<call>(<value>, [...])` in the rules, e.g. call "oneOf", value "t.status". */
export function rulesListsFor(rules: string, call: string, value: string): string[][] {
  const escaped = `${call}(${value},`.replace(/[.()]/g, '\\$&')
  return [...rules.matchAll(new RegExp(`(?<![A-Za-z])${escaped}\\s*\\[([^\\]]*)\\]\\)`, 'g'))].map((m) => quoted(m[1]))
}

/** A JavaScript pattern written for the whole text (^...$), as the rules write it (matches() is whole-string). */
export function asRulesPattern(pattern: RegExp): string {
  if (pattern.flags !== '' || !pattern.source.startsWith('^') || !pattern.source.endsWith('$'))
    throw new Error(`${pattern} must be anchored and have no flags`)
  return pattern.source.slice(1, -1).replaceAll('\\/', '/')
}
