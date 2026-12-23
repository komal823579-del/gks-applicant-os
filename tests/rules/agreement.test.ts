/**
 * The app's own checks and firestore.rules must agree: profileProblems (profile.ts) for the profile, and for the
 * Stage 3 records savedChoicesProblems and savedContextProblems (saved.ts), taskProblems and roadmapProblems
 * (tasks.ts). Above all, whatever the app accepts the rules must accept too, or a person would see a save error
 * for input the form allowed. Each sample is run through both and the answers compared.
 *
 * One known difference: only the app checks that a date exists in the calendar (2026-02-30 has the right form
 * but no such day). The rules language has no date parsing for text, so the rules accept it; see the tests on
 * dates. That difference is safe: the rules are more lenient, so they never refuse what the app accepts.
 */
import { type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, setDoc, type DocumentData, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { emptyProfileFields, profileProblems, YEAR_RANGE, type ProfileFields } from '../../src/workspace/domain/profile'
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
  CUSTOM_TASK_FIELDS,
  CUSTOM_TASK_ID,
  DEPARTMENT_ID,
  ITEM_ID,
  newRoadmap,
  newSavedDepartment,
  newSavedUniversity,
  newTask,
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
