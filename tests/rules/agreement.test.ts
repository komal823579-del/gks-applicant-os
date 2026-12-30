/**
 * The app's own checks and firestore.rules must agree: profileProblems (profile.ts) for the profile; for the
 * Stage 3 records savedChoicesProblems and savedContextProblems (saved.ts), taskProblems and roadmapProblems
 * (tasks.ts); for the Stage 4 records documentProblems (documents.ts), deadlineProblems (deadlines.ts),
 * notificationProblems and reminderSettingsProblems (reminders.ts). Above all, whatever the app accepts the rules
 * must accept too, or a person would see a save error for input the form allowed. Each sample is run through both
 * and the answers compared.
 *
 * One known difference: only the app checks that a date exists in the calendar (2026-02-30 has the right form
 * but no such day). The rules language has no date parsing for text, so the rules accept it; see the tests on
 * dates. That difference is safe: the rules are more lenient, so they never refuse what the app accepts.
 */
import { type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, setDoc, type DocumentData, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { deadlineProblems, DEADLINE_LIMITS, DEADLINE_STATUSES, type DeadlineFields } from '../../src/workspace/domain/deadlines'
import { documentProblems, DOCUMENT_LIMITS, DOCUMENT_REQUIREMENTS, DOCUMENT_STATUSES, STEP_STATUSES, type DocumentFields } from '../../src/workspace/domain/documents'
import { emptyProfileFields, profileProblems, YEAR_RANGE, type ProfileFields } from '../../src/workspace/domain/profile'
import {
  DAYS_BEFORE_CHOICES,
  DEFAULT_REMINDER_SETTINGS,
  EXPIRY_DAYS_BEFORE_CHOICES,
  notificationProblems,
  REMINDER_ENTITY,
  REMINDER_TYPES,
  reminderId,
  reminderSettingsProblems,
  type NotificationFields,
  type ReminderSettings,
} from '../../src/workspace/domain/reminders'
import {
  NEW_SAVED_CHOICES,
  SAVED_NOTE_MAX,
  savedChoicesProblems,
  savedContextProblems,
  type SavedChoices,
} from '../../src/workspace/domain/saved'
import {
  roadmapProblems,
  TASK_LIMITS,
  TASK_REQUIREMENTS,
  taskProblems,
  templateTaskId,
  type RoadmapFields,
  type TaskFields,
} from '../../src/workspace/domain/tasks'
import { FULL_FIELDS, firestoreOf, newProfile, rulesAllow, startTestEnvironment } from './helpers'
import {
  APPLICATION_YEAR,
  CHANGED_REMINDER_SETTINGS,
  CUSTOM_DEADLINE_FIELDS,
  CUSTOM_DEADLINE_ID,
  CUSTOM_DOCUMENT_FIELDS,
  CUSTOM_DOCUMENT_ID,
  CUSTOM_TASK_FIELDS,
  CUSTOM_TASK_ID,
  deadlineIdOf,
  DEPARTMENT_ID,
  DOCUMENT_SET_ID,
  documentIdOf,
  EVENT_ID,
  fullDeadlineFields,
  fullDocumentFields,
  GUIDE_DOCUMENT_FIELDS,
  GUIDE_DOCUMENT_ID,
  ITEM_ID,
  LONGEST_RECORD_ID,
  newDeadline,
  newDocument,
  newNotification,
  newReminderSettings,
  newRoadmap,
  newSavedDepartment,
  newSavedUniversity,
  newTask,
  NOTIFICATION_FIELDS,
  notificationIdOf,
  OFFICIAL_DEADLINE_FIELDS,
  OFFICIAL_DEADLINE_ID,
  recordRef,
  ROADMAP_FIELDS,
  TEMPLATE_ID,
  TEMPLATE_TASK_FIELDS,
  TEMPLATE_TASK_ID,
  UNIVERSITY_ID,
  type Collection,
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

/** Profile fields as the form might hold them; invalid samples carry values outside the declared types. */
type Sample = Partial<Record<keyof ProfileFields, unknown>>

function appAccepts(sample: Sample): boolean {
  return profileProblems({ ...emptyProfileFields(), ...sample } as ProfileFields).length === 0
}

async function rulesAccept(sample: Sample): Promise<boolean> {
  const allowed = await rulesAllow(setDoc(doc(alice, 'users', 'alice'), newProfile(sample)))
  if (allowed) await env.clearFirestore()
  return allowed
}

const VALID: [string, Sample][] = [
  ['every field filled', FULL_FIELDS],
  ['a Hindi name', { displayName: 'राम कुमार' }],
  ['a Korean name', { displayName: '김민수' }],
  ['a name with an apostrophe and a hyphen', { displayName: 'Anne O’Neil-Kim' }],
  ['60 Devanagari characters', { displayName: 'नमस्ते'.repeat(10) }],
  ['30 emoji (60 UTF-16 code units)', { displayName: '😀'.repeat(30) }],
  ['58 letters and an emoji (60 UTF-16 code units)', { displayName: `${'a'.repeat(58)}😀` }],
  ['an emoji family sequence', { displayName: '👨‍👩‍👧 family' }],
  ['a combining accent', { displayName: 'Rene\u0301' }],
  ['a control character inside the text', { displayName: 'A\u0001B' }],
  ['line breaks inside the text', { intendedMajor: 'Physics\nChemistry\r\nBiology' }],
  ['a major of 100 characters', { intendedMajor: 'x'.repeat(100) }],
  ['a major with symbols', { intendedMajor: 'Korean Language & Literature (B.A.)' }],
  ['time zone UTC', { timezone: 'UTC' }],
  ['a three-part time zone', { timezone: 'America/Argentina/Buenos_Aires' }],
  ['the first year', { intendedYear: 2026 }],
  ['the last year', { intendedYear: 2040 }],
  ['GKS-U associate', { programme: 'gks-u', intendedLevel: 'associate' }],
  ['a level without a programme', { intendedLevel: 'doctoral' }],
  ['a leap day', { preparationStartDate: '2028-02-29' }],
  ['countries', { citizenshipCountry: 'IN', residenceCountry: 'AE' }],
]

const INVALID: [string, Sample][] = [
  ['an empty name', { displayName: '' }],
  ['a space before the name', { displayName: ' Asha' }],
  ['a no-break space before the name', { displayName: '\u00a0Asha' }],
  ['an ideographic space after the name', { displayName: 'Asha\u3000' }],
  ['a byte-order mark before the name', { displayName: '\ufeffAsha' }],
  ['61 Devanagari characters', { displayName: 'न'.repeat(61) }],
  ['31 emoji (62 UTF-16 code units)', { displayName: '😀'.repeat(31) }],
  ['59 letters and an emoji (60 characters, 61 UTF-16 code units)', { displayName: `${'a'.repeat(59)}😀` }],
  ['a major of 101 characters', { intendedMajor: 'x'.repeat(101) }],
  ['a lower-case country code', { citizenshipCountry: 'in' }],
  ['a three-letter country code', { residenceCountry: 'IND' }],
  ['a time-zone path with ..', { timezone: 'Asia/../x' }],
  ['a time zone of 65 characters', { timezone: 'a'.repeat(65) }],
  ['an unknown language', { preferredLanguage: 'hi' }],
  ['an unknown programme', { programme: 'gks-x' }],
  ['GKS-U master', { programme: 'gks-u', intendedLevel: 'master' }],
  ['GKS-G bachelor', { programme: 'gks-g', intendedLevel: 'bachelor' }],
  ['a year before the range', { intendedYear: 2025 }],
  ['a year after the range', { intendedYear: 2041 }],
  ['a fractional year', { intendedYear: 2027.5 }],
  ['a year as text', { intendedYear: '2027' }],
  ['an unknown education', { currentEducation: 'phd' }],
  ['an unknown graduation status', { graduationStatus: 'dropped' }],
  ['an unknown study language', { preferredStudyLanguage: 'hindi' }],
  ['an unknown stage', { stage: 'done' }],
  ['an unknown track', { track: 'online' }],
  ['month 13', { preparationStartDate: '2026-13-01' }],
  ['a date without leading zeros', { preparationStartDate: '2026-1-1' }],
]

describe('samples the app accepts are accepted by the rules', () => {
  it.each(VALID)('%s', async (_label, sample) => {
    expect(appAccepts(sample)).toBe(true)
    expect(await rulesAccept(sample)).toBe(true)
  })
})

describe('samples the app refuses are refused by the rules', () => {
  it.each(INVALID)('%s', async (_label, sample) => {
    expect(appAccepts(sample)).toBe(false)
    expect(await rulesAccept(sample)).toBe(false)
  })
})

/**
 * Characters at the start or end of a text. The app refuses what JavaScript's trim() removes; the rules refuse
 * the same set. Includes every character up to U+0020 (the rules language's own trim() removes all of them),
 * the other Unicode spaces, and look-alikes that are not spaces.
 */
const EDGE_CODE_POINTS = [
  ...Array.from({ length: 0x21 }, (_, i) => i),
  0x7f, 0x80, 0x85, 0x9f, 0xa0, 0xad, 0x1680, 0x180e,
  ...Array.from({ length: 0x10 }, (_, i) => 0x2000 + i),
  0x2028, 0x2029, 0x202a, 0x202e, 0x202f, 0x205f, 0x2060, 0x3000, 0x3164, 0xfeff, 0xfffd, 0x1f600, 0xe0020,
]

/** What JavaScript's trim() removes (ECMAScript WhiteSpace and LineTerminator), and so what the app refuses. */
const SPACES = [0x9, 0xa, 0xb, 0xc, 0xd, 0x20, 0xa0, 0x1680, ...Array.from({ length: 0xb }, (_, i) => 0x2000 + i), 0x2028, 0x2029, 0x202f, 0x205f, 0x3000, 0xfeff]

const hex = (codePoint: number) => `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`

describe('a character at the start or end of a name: the app and the rules agree', () => {
  it.each(EDGE_CODE_POINTS.map((cp) => [hex(cp), cp] as const))('%s', async (_label, codePoint) => {
    const char = String.fromCodePoint(codePoint)
    const isSpace = SPACES.includes(codePoint)
    for (const displayName of [`${char}Asha`, `Asha${char}`]) {
      expect(appAccepts({ displayName }), `app, ${JSON.stringify(displayName)}`).toBe(!isSpace)
      expect(await rulesAccept({ displayName }), `rules, ${JSON.stringify(displayName)}`).toBe(!isSpace)
    }
  })

  it('a major is checked the same way', async () => {
    for (const intendedMajor of ['\u2003Physics', 'Physics\u0007', 'Physics']) {
      expect(await rulesAccept({ intendedMajor }), JSON.stringify(intendedMajor)).toBe(appAccepts({ intendedMajor }))
    }
  })
})

describe('dates that do not exist in the calendar', () => {
  // Only the app checks the calendar; the rules check the YYYY-MM-DD form only. The rules are more lenient here,
  // which never blocks input the app accepts.
  it.each(['2026-02-30', '2027-02-29', '2026-04-31'])('%s: the app refuses it, the rules accept the form', async (preparationStartDate) => {
    expect(appAccepts({ preparationStartDate })).toBe(false)
    expect(await rulesAccept({ preparationStartDate })).toBe(true)
  })
})

describe('text that Firestore cannot store', () => {
  // Half of a UTF-16 surrogate pair on its own cannot be written as UTF-8, so such a write never reaches the rules.
  // Checked once by hand with this SDK in Node.js: the emulator rejected the request as invalid UTF-8, and the
  // write had still not finished after 5 seconds. The app refuses such text, so the form never sends it. It is
  // not sent to the emulator here, because the write would not finish.
  it.each([
    ['a high surrogate alone at the start', '\ud83dAsha'],
    ['a low surrogate alone at the end', 'Asha\ude00'],
    ['a pair in the wrong order', 'As\ude00\ud83dha'],
  ])('%s: the app refuses it, saying it cannot be saved', (_label, text) => {
    for (const field of ['displayName', 'intendedMajor'] as const) {
      const problems = profileProblems({ ...emptyProfileFields(), [field]: text })
      expect(problems.map((problem) => problem.field)).toEqual([field])
      expect(problems[0].message).toMatch(/can’t be saved/)
    }
  })

  it('a complete pair (an emoji) is accepted by both', async () => {
    expect(appAccepts({ displayName: 'Asha \ud83d\ude00' })).toBe(true)
    expect(await rulesAccept({ displayName: 'Asha \ud83d\ude00' })).toBe(true)
  })
})

// ---- Stage 3 records ----

/** Creates Alice's record; true if the rules allowed it. Leaves the database empty for the next try. */
async function rulesAcceptRecord(collection: Collection, id: string, data: DocumentData): Promise<boolean> {
  const allowed = await rulesAllow(setDoc(recordRef(alice, 'alice', collection, id), data))
  if (allowed) await env.clearFirestore()
  return allowed
}

/** A saved entry as the app would save it: its ID, the University Information year and the person's choices. */
type SavedSample = { id?: string; applicationYear?: number; choices?: Partial<Record<keyof SavedChoices, unknown>> }

function savedAppAccepts({ id = UNIVERSITY_ID, applicationYear = APPLICATION_YEAR, choices = {} }: SavedSample): boolean {
  const all = { ...NEW_SAVED_CHOICES, ...choices } as SavedChoices
  return savedChoicesProblems(all).length === 0 && savedContextProblems(id, applicationYear).length === 0
}

const SAVED_VALID: [string, SavedSample][] = [
  ['a new entry', {}],
  ['every choice filled', { choices: { status: 'shortlisted', priority: 'high', privateNote: 'Visit the campus' } }],
  ['not pursuing, low priority', { choices: { status: 'not-pursuing', priority: 'low' } }],
  [`a note of ${SAVED_NOTE_MAX} characters`, { choices: { privateNote: 'x'.repeat(SAVED_NOTE_MAX) } }],
  [`${SAVED_NOTE_MAX / 2} emoji (${SAVED_NOTE_MAX} UTF-16 code units)`, { choices: { privateNote: '😀'.repeat(SAVED_NOTE_MAX / 2) } }],
  ['a Hindi note', { choices: { privateNote: 'छात्रावास के बारे में पूछें' } }],
  ['a Korean note', { choices: { privateNote: '기숙사 문의' } }],
  ['line breaks inside the note', { choices: { privateNote: 'Ask about:\n- dormitory\r\n- fees' } }],
  ['a control character inside the note', { choices: { privateNote: 'A\u0001B' } }],
  ['the first year', { applicationYear: YEAR_RANGE.min }],
  ['the last year', { applicationYear: YEAR_RANGE.max }],
  ['an ID of 64 characters', { id: 'a'.repeat(64) }],
  ['an ID with digits and hyphens', { id: 'ajou-e1-3' }],
]

const SAVED_INVALID: [string, SavedSample][] = [
  ['an empty note', { choices: { privateNote: '' } }],
  ['a space before the note', { choices: { privateNote: ' Visit' } }],
  ['a line break after the note', { choices: { privateNote: 'Visit\n' } }],
  ['a no-break space before the note', { choices: { privateNote: '\u00a0Visit' } }],
  ['an ideographic space after the note', { choices: { privateNote: 'Visit\u3000' } }],
  [`a note of ${SAVED_NOTE_MAX + 1} characters`, { choices: { privateNote: 'x'.repeat(SAVED_NOTE_MAX + 1) } }],
  [`a letter and ${SAVED_NOTE_MAX / 2} emoji`, { choices: { privateNote: `x${'😀'.repeat(SAVED_NOTE_MAX / 2)}` } }],
  ['an unknown status', { choices: { status: 'applied' } }],
  ['an unknown priority', { choices: { priority: 'urgent' } }],
  ['a year before the range', { applicationYear: YEAR_RANGE.min - 1 }],
  ['a year after the range', { applicationYear: YEAR_RANGE.max + 1 }],
  ['a fractional year', { applicationYear: 2027.5 }],
  ['an upper-case ID', { id: 'Ajou' }],
  ['an ID with an underscore', { id: 'ajou_e1' }],
  ['an ID with a dot', { id: 'ajou.e1' }],
  ['an ID of 65 characters', { id: 'a'.repeat(65) }],
]

describe.each([
  ['savedUniversities', (id: string, overrides: Record<string, unknown>) => newSavedUniversity(overrides, id), UNIVERSITY_ID],
  ['savedDepartments', (id: string, overrides: Record<string, unknown>) => newSavedDepartment(overrides, id), DEPARTMENT_ID],
] as const)('%s: savedChoicesProblems and savedContextProblems agree with the rules', (collection, record, defaultId) => {
  const rulesAccept = ({ id = defaultId, applicationYear = APPLICATION_YEAR, choices = {} }: SavedSample) =>
    rulesAcceptRecord(collection, id, record(id, { applicationYear, ...choices }))

  it.each(SAVED_VALID)('accepted by both: %s', async (_label, sample) => {
    expect(savedAppAccepts({ id: defaultId, ...sample })).toBe(true)
    expect(await rulesAccept(sample)).toBe(true)
  })

  it.each(SAVED_INVALID)('refused by both: %s', async (_label, sample) => {
    expect(savedAppAccepts({ id: defaultId, ...sample })).toBe(false)
    expect(await rulesAccept(sample)).toBe(false)
  })
})

/** A task sample: its ID and fields; invalid samples may carry values outside the declared types. */
type TaskSample = { id?: string; fields: Partial<Record<keyof TaskFields, unknown>>; base?: TaskFields }

function taskOf({ base = TEMPLATE_TASK_FIELDS, fields }: TaskSample): TaskFields {
  return { ...base, ...fields } as TaskFields
}

function taskIdFor(sample: TaskSample): string {
  if (sample.id !== undefined) return sample.id
  const task = taskOf(sample)
  return task.origin === 'template' ? templateTaskId(String(task.roadmapId), String(task.templateItemId)) : CUSTOM_TASK_ID
}

const taskAppAccepts = (sample: TaskSample) => taskProblems(taskIdFor(sample), taskOf(sample)).length === 0
const taskRulesAccept = (sample: TaskSample) => rulesAcceptRecord('tasks', taskIdFor(sample), newTask(taskOf(sample)))
const own = (fields: TaskSample['fields'], id?: string): TaskSample => ({ base: CUSTOM_TASK_FIELDS, fields, id })

const TASK_VALID: [string, TaskSample][] = [
  ['a new template task', { fields: {} }],
  ['a new own task', own({})],
  [
    'a template task with every field filled',
    {
      fields: {
        title: 'x'.repeat(TASK_LIMITS.title),
        needsReview: true,
        status: 'in-progress',
        priority: 'high',
        startDate: '2027-01-01',
        dueDate: '2027-01-31',
        privateNote: 'x'.repeat(TASK_LIMITS.privateNote),
      },
    },
  ],
  [
    'an own task with every field filled',
    own({ title: 'x'.repeat(TASK_LIMITS.title), description: 'x'.repeat(TASK_LIMITS.description), priority: 'low', privateNote: 'x'.repeat(TASK_LIMITS.privateNote) }),
  ],
  ['Not applicable with the longest reason', { fields: { status: 'not-applicable', notApplicableReason: 'x'.repeat(TASK_LIMITS.notApplicableReason) } }],
  ['Not applicable without a reason', { fields: { status: 'not-applicable' } }],
  ['Completed', { fields: { status: 'completed' } }],
  ['Waiting', own({ status: 'waiting' })],
  ...TASK_REQUIREMENTS.filter((r) => r !== 'personal').map((requirement): [string, TaskSample] => [`requirement ${requirement}`, { fields: { requirement } }]),
  ['a Hindi title', own({ title: 'सिफारिश पत्र माँगें' })],
  ['a Korean title', own({ title: '추천서 요청' })],
  [`${TASK_LIMITS.title / 2} emoji as the title`, own({ title: '😀'.repeat(TASK_LIMITS.title / 2) })],
  ['line breaks inside the description', own({ description: 'Physics\nMaths\r\nChemistry' })],
  ['the due date on the start date', { fields: { startDate: '2027-01-15', dueDate: '2027-01-15' } }],
  ['a due date and no start date', { fields: { dueDate: '2027-01-15' } }],
  ['a leap day', { fields: { dueDate: '2028-02-29' } }],
  ['an item ID of 64 characters', { fields: { templateItemId: 'x'.repeat(64) } }],
  ['a long roadmap ID (tasks have no length limit for it)', { fields: { roadmapId: `gksu-${'1'.repeat(40)}` } }],
  ['another template set', { fields: { roadmapId: 'gksg-2026' } }],
]

const TASK_INVALID: [string, TaskSample][] = [
  ['an own task whose ID is not custom-<12>', own({}, 'custom-ABCDEF123456')],
  ['an own task at a template task’s ID', own({}, TEMPLATE_TASK_ID)],
  ['a template task at an own task’s ID', { id: CUSTOM_TASK_ID, fields: {} }],
  ['a template task whose ID is for another item', { id: templateTaskId(TEMPLATE_ID, 'identity-passport'), fields: {} }],
  ['a template task whose ID uses one hyphen', { id: `${TEMPLATE_ID}-${ITEM_ID}`, fields: {} }],
  ['an own task with a roadmap ID', own({ roadmapId: TEMPLATE_ID })],
  ['an own task with a template hash', own({ templateHash: '0a1b2c3d' })],
  ['an own task that is Required', own({ requirement: 'required' })],
  ['an own task that needs review', own({ needsReview: true })],
  ['a template task that is Personal', { fields: { requirement: 'personal' } }],
  ['a template task with a description', { fields: { description: 'Mine' } }],
  ['a template hash in capitals', { fields: { templateHash: '0A1B2C3D' } }],
  ['a template hash of 7 digits', { fields: { templateHash: '0a1b2c3' } }],
  ['an upper-case roadmap ID', { fields: { roadmapId: 'GKSU-2027' } }],
  ['an item ID of 65 characters', { fields: { templateItemId: 'x'.repeat(65) } }],
  ['an unknown origin', { fields: { origin: 'own' } }],
  ['an empty title', { fields: { title: '' } }],
  ['a space before the title', { fields: { title: ' Citizenship' } }],
  ['a no-break space after the title', own({ title: 'Ask\u00a0' })],
  [`a title of ${TASK_LIMITS.title + 1} characters`, { fields: { title: 'x'.repeat(TASK_LIMITS.title + 1) } }],
  [`a letter and ${TASK_LIMITS.title / 2} emoji as the title`, own({ title: `x${'😀'.repeat(TASK_LIMITS.title / 2)}` })],
  [`a description of ${TASK_LIMITS.description + 1} characters`, own({ description: 'x'.repeat(TASK_LIMITS.description + 1) })],
  [`a note of ${TASK_LIMITS.privateNote + 1} characters`, { fields: { privateNote: 'x'.repeat(TASK_LIMITS.privateNote + 1) } }],
  ['an empty note', { fields: { privateNote: '' } }],
  ['a reason with In progress', { fields: { status: 'in-progress', notApplicableReason: 'Not needed' } }],
  ['a reason with Completed', { fields: { status: 'completed', notApplicableReason: 'Not needed' } }],
  [`a reason of ${TASK_LIMITS.notApplicableReason + 1} characters`, { fields: { status: 'not-applicable', notApplicableReason: 'x'.repeat(TASK_LIMITS.notApplicableReason + 1) } }],
  ['an empty reason', { fields: { status: 'not-applicable', notApplicableReason: '' } }],
  ['the due date before the start date', { fields: { startDate: '2027-01-15', dueDate: '2027-01-14' } }],
  ['a date without leading zeros', { fields: { dueDate: '2027-1-5' } }],
  ['month 13', { fields: { startDate: '2027-13-01' } }],
  ['a day that does not exist, after the due date', { fields: { startDate: '2027-02-30', dueDate: '2027-02-28' } }],
  ['an unknown status', { fields: { status: 'done' } }],
  ['an unknown stage', { fields: { stage: 'exploring' } }],
  ['an unknown priority', { fields: { priority: 'urgent' } }],
]

describe('tasks: taskProblems agrees with the rules', () => {
  it.each(TASK_VALID)('accepted by both: %s', async (_label, sample) => {
    expect(taskProblems(taskIdFor(sample), taskOf(sample))).toEqual([])
    expect(await taskRulesAccept(sample)).toBe(true)
  })

  it.each(TASK_INVALID)('refused by both: %s', async (_label, sample) => {
    expect(taskAppAccepts(sample)).toBe(false)
    expect(await taskRulesAccept(sample)).toBe(false)
  })
})

/** A roadmap sample: its ID (the template ID unless given) and fields. */
type RoadmapSample = { id?: string; fields: Partial<Record<keyof RoadmapFields, unknown>> }

const roadmapOf = (sample: RoadmapSample) => ({ ...ROADMAP_FIELDS, ...sample.fields }) as RoadmapFields
const roadmapIdFor = (sample: RoadmapSample) => sample.id ?? String(roadmapOf(sample).templateId)
const roadmapRulesAccept = (sample: RoadmapSample) => rulesAcceptRecord('roadmaps', roadmapIdFor(sample), newRoadmap(roadmapOf(sample) as unknown as Record<string, unknown>, roadmapIdFor(sample)))

const ROADMAP_VALID: [string, RoadmapSample][] = [
  ['the 2027 GKS-U roadmap', { fields: {} }],
  ['no planning details', { fields: { degreeLevel: null, track: null, countryCode: null } }],
  ['GKS-G, doctoral, University Track', { fields: { programme: 'gks-g', degreeLevel: 'doctoral', track: 'university' } }],
  ['a level that does not fit the programme (neither checks it)', { fields: { programme: 'gks-u', degreeLevel: 'master' } }],
  ['archived', { fields: { status: 'archived' } }],
  ['the first year', { fields: { applicationYear: YEAR_RANGE.min } }],
  ['the last year', { fields: { applicationYear: YEAR_RANGE.max } }],
  ['a template ID of 40 characters', { fields: { templateId: `gksu-${'1'.repeat(35)}` } }],
  ['another country', { fields: { countryCode: 'NP' } }],
  ['a template version that is not a real day (neither checks the calendar)', { fields: { templateVersion: '2026-02-30' } }],
]

const ROADMAP_INVALID: [string, RoadmapSample][] = [
  ['a template ID that is not the document ID', { id: 'gksu-2028', fields: {} }],
  ['a template ID of 41 characters', { fields: { templateId: `gksu-${'1'.repeat(36)}` } }],
  ['an upper-case template ID', { fields: { templateId: 'GKSU-2027' } }],
  ['a template ID with a double hyphen', { fields: { templateId: 'gksu--2027' } }],
  ['a template version that is not a date', { fields: { templateVersion: 'v2' } }],
  ['month 13 in the template version', { fields: { templateVersion: '2026-13-01' } }],
  ['an unknown programme', { fields: { programme: 'gks-x' } }],
  ['a year before the range', { fields: { applicationYear: YEAR_RANGE.min - 1 } }],
  ['a fractional year', { fields: { applicationYear: 2027.5 } }],
  ['an unknown level', { fields: { degreeLevel: 'phd' } }],
  ['an unknown track', { fields: { track: 'online' } }],
  ['a lower-case country code', { fields: { countryCode: 'in' } }],
  ['a three-letter country code', { fields: { countryCode: 'IND' } }],
  ['an unknown status', { fields: { status: 'deleted' } }],
]

describe('roadmaps: roadmapProblems agrees with the rules', () => {
  it.each(ROADMAP_VALID)('accepted by both: %s', async (_label, sample) => {
    expect(roadmapProblems(roadmapIdFor(sample), roadmapOf(sample))).toEqual([])
    expect(await roadmapRulesAccept(sample)).toBe(true)
  })

  it.each(ROADMAP_INVALID)('refused by both: %s', async (_label, sample) => {
    expect(roadmapProblems(roadmapIdFor(sample), roadmapOf(sample))).not.toEqual([])
    expect(await roadmapRulesAccept(sample)).toBe(false)
  })
})

describe('task dates that do not exist in the calendar', () => {
  // As for the profile, only the app checks the calendar; the rules check the YYYY-MM-DD form and the order.
  it.each([
    ['a start date of 2027-02-30', { startDate: '2027-02-30' }],
    ['a due date of 2027-02-29', { dueDate: '2027-02-29' }],
    ['a due date of 2027-04-31 after a real start date', { startDate: '2027-04-01', dueDate: '2027-04-31' }],
  ])('%s: the app refuses it, the rules accept the form', async (_label, fields) => {
    const sample: TaskSample = { fields }
    expect(taskAppAccepts(sample)).toBe(false)
    expect(await taskRulesAccept(sample)).toBe(true)
  })
})

describe('Stage 3 text that Firestore cannot store', () => {
  // As for the profile (above): a lone surrogate never reaches the rules, and the app refuses it.
  it('the app refuses a lone surrogate in a saved note, a task title, a note, a reason and a description', () => {
    const lone = 'Visit\ud83d'
    expect(savedChoicesProblems({ ...NEW_SAVED_CHOICES, privateNote: lone }).map((p) => p.field)).toEqual(['privateNote'])
    expect(taskProblems(TEMPLATE_TASK_ID, { ...TEMPLATE_TASK_FIELDS, title: lone }).map((p) => p.field)).toEqual(['title'])
    expect(taskProblems(TEMPLATE_TASK_ID, { ...TEMPLATE_TASK_FIELDS, privateNote: lone }).map((p) => p.field)).toEqual(['privateNote'])
    expect(taskProblems(TEMPLATE_TASK_ID, { ...TEMPLATE_TASK_FIELDS, status: 'not-applicable', notApplicableReason: lone }).map((p) => p.field)).toEqual([
      'notApplicableReason',
    ])
    expect(taskProblems(CUSTOM_TASK_ID, { ...CUSTOM_TASK_FIELDS, description: lone }).map((p) => p.field)).toEqual(['description'])
  })
})

// ---- Stage 4 records ----

/** A document sample: its ID (the one its fields give, unless set) and fields; invalid samples may carry values outside the declared types. */
type DocumentSample = { id?: string; fields: Partial<Record<keyof DocumentFields, unknown>>; base?: DocumentFields }

const documentOf = ({ base = GUIDE_DOCUMENT_FIELDS, fields }: DocumentSample) => ({ ...base, ...fields }) as DocumentFields
function documentIdFor(sample: DocumentSample): string {
  if (sample.id !== undefined) return sample.id
  const d = documentOf(sample)
  return d.origin === 'guide' ? `${String(d.setId)}--${String(d.guideId)}` : CUSTOM_DOCUMENT_ID
}
const documentAppAccepts = (sample: DocumentSample) => documentProblems(documentIdFor(sample), documentOf(sample)).length === 0
const documentRulesAccept = (sample: DocumentSample) => rulesAcceptRecord('documents', documentIdFor(sample), newDocument(documentOf(sample)))
const ownDocument = (fields: DocumentSample['fields'], id?: string): DocumentSample => ({ base: CUSTOM_DOCUMENT_FIELDS, fields, id })

const DOCUMENT_VALID: [string, DocumentSample][] = [
  ['a new guide document', { fields: {} }],
  ['a new own document', ownDocument({})],
  ['a guide document with every field filled', { fields: fullDocumentFields(GUIDE_DOCUMENT_FIELDS) }],
  ['an own document with every field filled', { base: fullDocumentFields(CUSTOM_DOCUMENT_FIELDS), fields: {} }],
  ...DOCUMENT_STATUSES.map((status): [string, DocumentSample] => [`status ${status}`, { fields: { status } }]),
  ...STEP_STATUSES.map((step): [string, DocumentSample] => [`every step ${step}`, { fields: { translationStatus: step, authenticationStatus: step, copyStatus: step } }]),
  ...DOCUMENT_REQUIREMENTS.filter((r) => r !== 'personal').map((requirement): [string, DocumentSample] => [`requirement ${requirement}`, { fields: { requirement } }]),
  ['Needs review', { fields: { needsReview: true } }],
  ['Not applicable without a reason', { fields: { status: 'not-applicable' } }],
  ['a Hindi name', ownDocument({ name: 'चरित्र प्रमाण पत्र' })],
  ['a Korean label', { fields: { customLabel: '고등학교 졸업증명서' } }],
  [`${DOCUMENT_LIMITS.name / 2} emoji as the name`, ownDocument({ name: '😀'.repeat(DOCUMENT_LIMITS.name / 2) })],
  ['line breaks inside the note', { fields: { privateNote: 'Apostille:\nMEA office\r\nbring a copy' } }],
  ['the expiry date on the issue date', { fields: { issueDate: '2026-11-02', expiryDate: '2026-11-02' } }],
  ['an expiry date and no issue date', { fields: { expiryDate: '2027-05-01' } }],
  ['a leap day', { fields: { issueDate: '2028-02-29' } }],
  ['a guide ID of 64 characters', { fields: { guideId: 'x'.repeat(64) } }],
  ['a set ID of 40 characters', { fields: { setId: `gksu-${'1'.repeat(35)}` } }],
  ['an own document with a GKS year', ownDocument({ applicationYear: YEAR_RANGE.max })],
]

const DOCUMENT_INVALID: [string, DocumentSample][] = [
  ['an own document whose ID is not custom-<12>', ownDocument({}, 'custom-ABCDEF123456')],
  ['an own document at a guide document’s ID', ownDocument({}, GUIDE_DOCUMENT_ID)],
  ['a guide document at an own document’s ID', { id: CUSTOM_DOCUMENT_ID, fields: {} }],
  ['a guide document whose ID is for another entry', { id: `${DOCUMENT_SET_ID}--hs-graduation`, fields: {} }],
  ['a guide document whose ID uses one hyphen', { id: `${DOCUMENT_SET_ID}-hs-transcript`, fields: {} }],
  ['an own document with a set ID', ownDocument({ setId: DOCUMENT_SET_ID })],
  ['an own document with a guide hash', ownDocument({ guideHash: '1a2b3c4d' })],
  ['an own document that is Required', ownDocument({ requirement: 'required' })],
  ['an own document that needs review', ownDocument({ needsReview: true })],
  ['a guide document that is Personal', { fields: { requirement: 'personal' } }],
  ['a guide document without its GKS year', { fields: { applicationYear: null } }],
  ['a guide hash in capitals', { fields: { guideHash: '1A2B3C4D' } }],
  ['a set ID of 41 characters', { fields: { setId: `gksu-${'1'.repeat(36)}` } }],
  ['an upper-case set ID', { fields: { setId: 'GKSU-2027' } }],
  ['a guide ID of 65 characters', { fields: { guideId: 'x'.repeat(65) } }],
  ['an unknown origin', { fields: { origin: 'own' } }],
  ['an empty name', { fields: { name: '' } }],
  ['a space before the name', ownDocument({ name: ' Photos' })],
  ['a no-break space after the label', { fields: { customLabel: 'CBSE\u00a0' } }],
  [`a name of ${DOCUMENT_LIMITS.name + 1} characters`, { fields: { name: 'x'.repeat(DOCUMENT_LIMITS.name + 1) } }],
  [`a letter and ${DOCUMENT_LIMITS.name / 2} emoji as the name`, ownDocument({ name: `x${'😀'.repeat(DOCUMENT_LIMITS.name / 2)}` })],
  [`a label of ${DOCUMENT_LIMITS.customLabel + 1} characters`, { fields: { customLabel: 'x'.repeat(DOCUMENT_LIMITS.customLabel + 1) } }],
  [`an issuing authority of ${DOCUMENT_LIMITS.issuingAuthority + 1} characters`, { fields: { issuingAuthority: 'x'.repeat(DOCUMENT_LIMITS.issuingAuthority + 1) } }],
  [`a note of ${DOCUMENT_LIMITS.privateNote + 1} characters`, { fields: { privateNote: 'x'.repeat(DOCUMENT_LIMITS.privateNote + 1) } }],
  ['an empty label', { fields: { customLabel: '' } }],
  ['a reason with Ready', { fields: { status: 'ready', notApplicableReason: 'Not needed' } }],
  [`a reason of ${DOCUMENT_LIMITS.notApplicableReason + 1} characters`, { fields: { status: 'not-applicable', notApplicableReason: 'x'.repeat(DOCUMENT_LIMITS.notApplicableReason + 1) } }],
  ['the expiry date before the issue date', { fields: { issueDate: '2026-11-02', expiryDate: '2026-11-01' } }],
  ['a date without leading zeros', { fields: { issueDate: '2026-1-5' } }],
  ['month 13', { fields: { expiryDate: '2027-13-01' } }],
  ['an unknown status', { fields: { status: 'done' } }],
  ['an unknown step status', { fields: { copyStatus: 'completed' } }],
  ['a year before the range', { fields: { applicationYear: YEAR_RANGE.min - 1 } }],
  ['a fractional year', ownDocument({ applicationYear: 2027.5 })],
]

describe('documents: documentProblems agrees with the rules', () => {
  it.each(DOCUMENT_VALID)('accepted by both: %s', async (_label, sample) => {
    expect(documentProblems(documentIdFor(sample), documentOf(sample))).toEqual([])
    expect(await documentRulesAccept(sample)).toBe(true)
  })

  it.each(DOCUMENT_INVALID)('refused by both: %s', async (_label, sample) => {
    expect(documentAppAccepts(sample)).toBe(false)
    expect(await documentRulesAccept(sample)).toBe(false)
  })
})

/** A deadline sample: its ID (the one its fields give, unless set) and fields. */
type DeadlineSample = { id?: string; fields: Partial<Record<keyof DeadlineFields, unknown>>; base?: DeadlineFields }

const deadlineOf = ({ base = OFFICIAL_DEADLINE_FIELDS, fields }: DeadlineSample) => ({ ...base, ...fields }) as DeadlineFields
function deadlineIdFor(sample: DeadlineSample): string {
  if (sample.id !== undefined) return sample.id
  const d = deadlineOf(sample)
  return d.kind === 'official' ? `official--${String(d.eventId)}` : CUSTOM_DEADLINE_ID
}
const deadlineAppAccepts = (sample: DeadlineSample) => deadlineProblems(deadlineIdFor(sample), deadlineOf(sample)).length === 0
const deadlineRulesAccept = (sample: DeadlineSample) => rulesAcceptRecord('deadlines', deadlineIdFor(sample), newDeadline(deadlineOf(sample)))
const ownDeadline = (fields: DeadlineSample['fields'], id?: string): DeadlineSample => ({ base: CUSTOM_DEADLINE_FIELDS, fields, id })

const DEADLINE_VALID: [string, DeadlineSample][] = [
  ['a new official deadline', { fields: {} }],
  ['a new own deadline', ownDeadline({})],
  ['a milestone', ownDeadline({ kind: 'milestone' })],
  ['an official deadline with every field filled', { fields: fullDeadlineFields(OFFICIAL_DEADLINE_FIELDS) }],
  ['an own deadline with every field filled', { base: fullDeadlineFields(CUSTOM_DEADLINE_FIELDS), fields: {} }],
  ...DEADLINE_STATUSES.map((status): [string, DeadlineSample] => [`status ${status}`, { fields: { status } }]),
  ['the reminder off', { fields: { reminderEnabled: false } }],
  ['an official date for both tracks, the whole day', { fields: { track: null, dueTime: null } }],
  ['a Hindi title', ownDeadline({ title: 'प्रतिलिपि लेना' })],
  [`a description of ${DEADLINE_LIMITS.description} characters`, ownDeadline({ description: 'x'.repeat(DEADLINE_LIMITS.description) })],
  ['the first minute of the day', ownDeadline({ dueTime: '00:00' })],
  ['the last minute of the day', ownDeadline({ dueTime: '23:59' })],
  ['an own deadline in Korea time', ownDeadline({ timezone: 'Asia/Seoul' })],
  ['a time zone such as Etc/GMT+5', ownDeadline({ timezone: 'Etc/GMT+5' })],
  ['links to a university, a task and a document', ownDeadline({ institutionId: 'ajou', relatedTaskId: TEMPLATE_TASK_ID, relatedDocumentId: GUIDE_DOCUMENT_ID })],
  ['the longest linked record IDs', ownDeadline({ relatedTaskId: LONGEST_RECORD_ID, relatedDocumentId: LONGEST_RECORD_ID })],
  ['a leap day', ownDeadline({ dueDate: '2028-02-29' })],
  ['whom it applies to, for an own deadline', ownDeadline({ programme: 'gks-g', applicationYear: YEAR_RANGE.min, track: 'university', countryCode: 'NP' })],
  ['an official source S999', { fields: { sourceId: 'S999' } }],
]

const DEADLINE_INVALID: [string, DeadlineSample][] = [
  ['an official deadline without a source', { fields: { sourceId: null } }],
  ['an official source S1000', { fields: { sourceId: 'S1000' } }],
  ['an official deadline without a programme', { fields: { programme: null } }],
  ['an official deadline without a GKS year', { fields: { applicationYear: null } }],
  ['an official deadline not in Korea time', { fields: { timezone: 'Asia/Kolkata' } }],
  ['an official deadline with a description', { fields: { description: 'Mine' } }],
  ['an official deadline whose ID is for another event', { id: 'official--u27-embassy-round1', fields: {} }],
  ['an official deadline at an own deadline’s ID', { id: CUSTOM_DEADLINE_ID, fields: {} }],
  ['an own deadline at an official deadline’s ID', ownDeadline({}, OFFICIAL_DEADLINE_ID)],
  ['an own deadline with an event', ownDeadline({ eventId: EVENT_ID })],
  ['an own deadline with a source', ownDeadline({ sourceId: 'S1' })],
  ['an own deadline whose ID is not custom-<12>', ownDeadline({}, 'custom-a1b2')],
  ['an unknown kind', ownDeadline({ kind: 'suggested' })],
  ['an empty title', ownDeadline({ title: '' })],
  ['a space after the title', ownDeadline({ title: 'Transcript ' })],
  [`a title of ${DEADLINE_LIMITS.title + 1} characters`, { fields: { title: 'x'.repeat(DEADLINE_LIMITS.title + 1) } }],
  [`a description of ${DEADLINE_LIMITS.description + 1} characters`, ownDeadline({ description: 'x'.repeat(DEADLINE_LIMITS.description + 1) })],
  ['24:00', ownDeadline({ dueTime: '24:00' })],
  ['9:30 without a leading zero', ownDeadline({ dueTime: '9:30' })],
  ['a time with seconds', ownDeadline({ dueTime: '09:30:00' })],
  ['a time-zone path with ..', ownDeadline({ timezone: 'Asia/../x' })],
  ['a time zone of 65 characters', ownDeadline({ timezone: 'a'.repeat(65) })],
  ['month 13', ownDeadline({ dueDate: '2027-13-01' })],
  ['an unknown status', { fields: { status: 'overdue' } }],
  ['an unknown programme', ownDeadline({ programme: 'gks-x' })],
  ['an unknown track', ownDeadline({ track: 'online' })],
  ['a lower-case country code', ownDeadline({ countryCode: 'in' })],
  ['an upper-case university ID', ownDeadline({ institutionId: 'Ajou' })],
  ['a linked task ID of 121 characters', ownDeadline({ relatedTaskId: `${LONGEST_RECORD_ID}x` })],
  ['a linked document ID with an underscore', ownDeadline({ relatedDocumentId: 'custom_a1b2' })],
  ['a year after the range', ownDeadline({ applicationYear: YEAR_RANGE.max + 1 })],
  ['the reminder as text', { fields: { reminderEnabled: 'true' } }],
]

describe('deadlines: deadlineProblems agrees with the rules', () => {
  it.each(DEADLINE_VALID)('accepted by both: %s', async (_label, sample) => {
    expect(deadlineProblems(deadlineIdFor(sample), deadlineOf(sample))).toEqual([])
    expect(await deadlineRulesAccept(sample)).toBe(true)
  })

  it.each(DEADLINE_INVALID)('refused by both: %s', async (_label, sample) => {
    expect(deadlineAppAccepts(sample)).toBe(false)
    expect(await deadlineRulesAccept(sample)).toBe(false)
  })
})

/** A reminder sample: its fields and its ID (reminderId() of its fields, unless set). */
type NotificationSample = { id?: string; fields: Partial<Record<keyof NotificationFields, unknown>> }

const notificationOf = ({ fields }: NotificationSample) => ({ ...NOTIFICATION_FIELDS, ...fields }) as NotificationFields
const notificationIdFor = (sample: NotificationSample) => {
  const n = notificationOf(sample)
  return sample.id ?? `${String(n.type)}--${String(n.date)}--${String(n.entityId)}`
}
const notificationAppAccepts = (sample: NotificationSample) => notificationProblems(notificationIdFor(sample), notificationOf(sample)).length === 0
const notificationRulesAccept = (sample: NotificationSample) => rulesAcceptRecord('notifications', notificationIdFor(sample), newNotification(notificationOf(sample)))

const NOTIFICATION_VALID: [string, NotificationSample][] = [
  ...REMINDER_TYPES.map((type): [string, NotificationSample] => [`${type} about a ${REMINDER_ENTITY[type]}`, { fields: { type, entityType: REMINDER_ENTITY[type] } }]),
  ['about an own task', { fields: { entityId: CUSTOM_TASK_ID } }],
  ['about the longest record ID', { fields: { entityId: LONGEST_RECORD_ID } }],
  ['a leap day', { fields: { date: '2028-02-29' } }],
  ['a day that is not in the calendar (neither checks it: the date comes from a stored record)', { fields: { date: '2027-02-30' } }],
]

const NOTIFICATION_INVALID: [string, NotificationSample][] = [
  ['a task reminder about a document', { fields: { entityType: 'document' } }],
  ['an expiry reminder about a task', { fields: { type: 'document-expiring', entityType: 'task' } }],
  ['a changed official date about a document', { fields: { type: 'official-date-changed', entityType: 'document' } }],
  ['an unknown type', { fields: { type: 'task-reminder' } }],
  ['an unknown kind of record', { fields: { entityType: 'profile' } }],
  ['a record ID of 121 characters', { fields: { entityId: `${LONGEST_RECORD_ID}x` } }],
  ['an upper-case record ID', { fields: { entityId: 'Custom-a1b2' } }],
  ['month 13', { fields: { date: '2027-13-01' } }],
  ['by email', { fields: { channel: 'email' } }],
  ['an ID for another date', { id: reminderId('task-due', '2027-01-16', TEMPLATE_TASK_ID), fields: {} }],
  ['an ID for another type', { id: reminderId('task-overdue', '2027-01-15', TEMPLATE_TASK_ID), fields: {} }],
  ['an ID for another record', { id: reminderId('task-due', '2027-01-15', CUSTOM_TASK_ID), fields: {} }],
]

describe('reminder records: notificationProblems agrees with the rules', () => {
  it.each(NOTIFICATION_VALID)('accepted by both: %s', async (_label, sample) => {
    expect(notificationProblems(notificationIdFor(sample), notificationOf(sample))).toEqual([])
    expect(notificationIdFor(sample)).toBe(notificationIdOf(notificationOf(sample)))
    expect(await notificationRulesAccept(sample)).toBe(true)
  })

  it.each(NOTIFICATION_INVALID)('refused by both: %s', async (_label, sample) => {
    expect(notificationAppAccepts(sample)).toBe(false)
    expect(await notificationRulesAccept(sample)).toBe(false)
  })
})

/** Reminder settings as the form might hold them. */
type SettingsSample = Partial<Record<keyof ReminderSettings, unknown>>

const settingsOf = (sample: SettingsSample) => ({ ...DEFAULT_REMINDER_SETTINGS, ...sample }) as ReminderSettings
const settingsRulesAccept = (sample: SettingsSample) => rulesAcceptRecord('settings', 'reminders', newReminderSettings(settingsOf(sample)))

const SETTINGS_VALID: [string, SettingsSample][] = [
  ['the defaults', {}],
  ['every choice changed', CHANGED_REMINDER_SETTINGS],
  ...DAYS_BEFORE_CHOICES.map((daysBefore): [string, SettingsSample] => [`${daysBefore} days before`, { daysBefore }]),
  ...EXPIRY_DAYS_BEFORE_CHOICES.map((expiryDaysBefore): [string, SettingsSample] => [`expiry ${expiryDaysBefore} days before`, { expiryDaysBefore }]),
  ['paused until a day that is not in the calendar (neither checks it)', { pausedUntil: '2027-02-30' }],
]

const SETTINGS_INVALID: [string, SettingsSample][] = [
  ['email on', { emailEnabled: true }],
  ['phone notifications on', { pushEnabled: true }],
  ['2 days before', { daysBefore: 2 }],
  ['expiry 45 days before', { expiryDaysBefore: 45 }],
  ['paused until a date without leading zeros', { pausedUntil: '2027-1-5' }],
  ['reminders on as text', { inAppEnabled: 'true' }],
  ['task reminders as a number', { taskReminders: 1 }],
]

describe('reminder settings: reminderSettingsProblems agrees with the rules', () => {
  it.each(SETTINGS_VALID)('accepted by both: %s', async (_label, sample) => {
    expect(reminderSettingsProblems(settingsOf(sample))).toEqual([])
    expect(await settingsRulesAccept(sample)).toBe(true)
  })

  it.each(SETTINGS_INVALID)('refused by both: %s', async (_label, sample) => {
    expect(reminderSettingsProblems(settingsOf(sample))).not.toEqual([])
    expect(await settingsRulesAccept(sample)).toBe(false)
  })
})

describe('Stage 4 dates that do not exist in the calendar', () => {
  // As for the profile and tasks, only the app checks the calendar; the rules check the YYYY-MM-DD form (and order).
  it.each([
    ['an issue date of 2027-02-30', { issueDate: '2027-02-30' }],
    ['an expiry date of 2027-04-31 after a real issue date', { issueDate: '2027-04-01', expiryDate: '2027-04-31' }],
  ])('document, %s: the app refuses it, the rules accept the form', async (_label, fields) => {
    const sample: DocumentSample = { fields }
    expect(documentAppAccepts(sample)).toBe(false)
    expect(await documentRulesAccept(sample)).toBe(true)
  })

  it('deadline, a due date of 2027-02-29: the app refuses it, the rules accept the form', async () => {
    const sample = ownDeadline({ dueDate: '2027-02-29' })
    expect(deadlineAppAccepts(sample)).toBe(false)
    expect(await deadlineRulesAccept(sample)).toBe(true)
  })
})

describe('Stage 4 text that Firestore cannot store', () => {
  // As for the profile (above): a lone surrogate never reaches the rules, and the app refuses it.
  const lone = 'Visit\ud83d'
  it.each(['name', 'customLabel', 'issuingAuthority', 'privateNote'] as const)('the app refuses a lone surrogate in a document’s %s', (field) => {
    const id = documentIdOf(CUSTOM_DOCUMENT_FIELDS)
    expect(documentProblems(id, { ...CUSTOM_DOCUMENT_FIELDS, [field]: lone }).map((p) => p.field)).toEqual([field])
  })

  it('the app refuses a lone surrogate in a document’s reason and a deadline’s title and description', () => {
    expect(documentProblems(CUSTOM_DOCUMENT_ID, { ...CUSTOM_DOCUMENT_FIELDS, status: 'not-applicable', notApplicableReason: lone }).map((p) => p.field)).toEqual([
      'notApplicableReason',
    ])
    const id = deadlineIdOf(CUSTOM_DEADLINE_FIELDS)
    expect(deadlineProblems(id, { ...CUSTOM_DEADLINE_FIELDS, title: lone }).map((p) => p.field)).toEqual(['title'])
    expect(deadlineProblems(id, { ...CUSTOM_DEADLINE_FIELDS, description: lone }).map((p) => p.field)).toEqual(['description'])
  })
})
