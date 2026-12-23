import type { StageId } from '../../content/stages'

/**
 * The private profile record, `users/{uid}` in Firestore (docs/phase-2/stage-1-plan.md §5).
 *
 * This file is the single definition of the profile's fields and their allowed values. firestore.rules checks
 * the same limits on the server, and the rules tests (tests/rules) read these lists so the two cannot drift
 * apart. Every planning field is optional: a new profile has them all set to null. The profile never holds a
 * date of birth, passport or ID numbers, an address, grades or documents (PRD §5.3, §21.1).
 */

export const PROFILE_SCHEMA_VERSION = 1

/** Version of the privacy notice in force; recorded on the profile when it is created. */
export const PRIVACY_NOTICE_VERSION = '2026-12-23'

export const PROGRAMMES = ['gks-u', 'gks-g'] as const
export const LEVELS = ['associate', 'bachelor', 'master', 'doctoral'] as const
export const LEVELS_BY_PROGRAMME: Record<Programme, readonly Level[]> = {
  'gks-u': ['associate', 'bachelor'],
  'gks-g': ['master', 'doctoral'],
}
export const CURRENT_EDUCATION = ['secondary', 'associate', 'bachelor', 'master', 'doctoral', 'other'] as const
export const GRADUATION_STATUSES = ['studying', 'graduated'] as const
export const STUDY_LANGUAGES = ['korean', 'english', 'either'] as const
export const TRACKS = ['embassy', 'university'] as const
export const LANGUAGES = ['en'] as const
/** The Start Here stages of Phase 1 (src/content/stages.ts). */
export const STAGES = ['exploring', 'eligibility', 'preparing', 'documents', 'waiting', 'selected', 'pre-departure', 'in-korea'] as const satisfies readonly StageId[]

export type Programme = (typeof PROGRAMMES)[number]
export type Level = (typeof LEVELS)[number]
export type CurrentEducation = (typeof CURRENT_EDUCATION)[number]
export type GraduationStatus = (typeof GRADUATION_STATUSES)[number]
export type StudyLanguage = (typeof STUDY_LANGUAGES)[number]
export type Track = (typeof TRACKS)[number]
export type Language = (typeof LANGUAGES)[number]
export type Stage = (typeof STAGES)[number]

/** The GKS year as NIIED names it (the year of entry, e.g. 2027 for "2027 GKS-U"). */
export const YEAR_RANGE = { min: 2026, max: 2040 } as const

export const TEXT_LIMITS = {
  displayName: 60,
  intendedMajor: 100,
  timezone: 64,
} as const

/** Two capital letters (ISO 3166-1 alpha-2), e.g. IN. */
export const COUNTRY_CODE_PATTERN = /^[A-Z]{2}$/
/** A time-zone name such as Asia/Kolkata or UTC. */
export const TIMEZONE_PATTERN = /^[A-Za-z]+(\/[A-Za-z0-9_+-]+){0,2}$/
/** A date written YYYY-MM-DD. */
export const DATE_PATTERN = /^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/
/** Privacy notice versions are dates (YYYY-MM-DD). */
export const NOTICE_VERSION_PATTERN = DATE_PATTERN

/** The fields a person can fill in. null means "not given". */
export interface ProfileFields {
  displayName: string | null
  citizenshipCountry: string | null
  residenceCountry: string | null
  preferredLanguage: Language | null
  timezone: string | null
  programme: Programme | null
  intendedYear: number | null
  intendedLevel: Level | null
  currentEducation: CurrentEducation | null
  graduationStatus: GraduationStatus | null
  intendedMajor: string | null
  preferredStudyLanguage: StudyLanguage | null
  stage: Stage | null
  track: Track | null
  preparationStartDate: string | null
}

export const PROFILE_FIELDS = [
  'displayName',
  'citizenshipCountry',
  'residenceCountry',
  'preferredLanguage',
  'timezone',
  'programme',
  'intendedYear',
  'intendedLevel',
  'currentEducation',
  'graduationStatus',
  'intendedMajor',
  'preferredStudyLanguage',
  'stage',
  'track',
  'preparationStartDate',
] as const satisfies readonly (keyof ProfileFields)[]

/** Fields the app sets, not the person. `createdAt` and `updatedAt` are the server's time. */
export const SYSTEM_FIELDS = ['schemaVersion', 'noticeVersion', 'createdAt', 'updatedAt'] as const

/** Every key a stored profile has: all of them, always (null when not given). */
export const ALL_PROFILE_KEYS = [...SYSTEM_FIELDS, ...PROFILE_FIELDS] as const

export function emptyProfileFields(): ProfileFields {
  return {
    displayName: null,
    citizenshipCountry: null,
    residenceCountry: null,
    preferredLanguage: null,
    timezone: null,
    programme: null,
    intendedYear: null,
    intendedLevel: null,
    currentEducation: null,
    graduationStatus: null,
    intendedMajor: null,
    preferredStudyLanguage: null,
    stage: null,
    track: null,
    preparationStartDate: null,
  }
}

export type ProfileProblem = { field: keyof ProfileFields; message: string }

function isRealDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

/**
 * Half of a UTF-16 surrogate pair without its other half. Firestore stores text as UTF-8, which cannot hold it,
 * so such a write never reaches the rules (the Firestore emulator rejects it as invalid UTF-8).
 */
const LONE_SURROGATE = /\p{Cs}/u

/**
 * Free text: 1 to `max` UTF-16 code units (JavaScript's length), with nothing that trim() removes at either end
 * (firestore.rules counts and checks the same way, so text accepted here is accepted there), and text that can be
 * stored. Returns the problem, or null if there is none.
 */
export function textProblem(value: string, max: number): string | null {
  if (!(value.trim() === value && value.length >= 1 && value.length <= max))
    return `Use 1 to ${max} characters, without spaces at the start or end.`
  if (LONE_SURROGATE.test(value)) return 'This text has a character that can’t be saved. Please type it again.'
  return null
}

/**
 * Checks fields the way firestore.rules does, plus what the rules cannot check: a real calendar date, and text
 * that cannot be stored at all (a lone UTF-16 surrogate).
 * Returns the problems found; an empty list means the fields can be saved.
 */
export function profileProblems(p: ProfileFields): ProfileProblem[] {
  const problems: ProfileProblem[] = []
  const bad = (field: keyof ProfileFields, message: string) => problems.push({ field, message })
  const oneOf = <T extends string>(value: T | null, allowed: readonly T[]) => value === null || allowed.includes(value)

  const nameProblem = p.displayName === null ? null : textProblem(p.displayName, TEXT_LIMITS.displayName)
  if (nameProblem) bad('displayName', nameProblem)
  if (p.citizenshipCountry !== null && !COUNTRY_CODE_PATTERN.test(p.citizenshipCountry)) bad('citizenshipCountry', 'Choose a country.')
  if (p.residenceCountry !== null && !COUNTRY_CODE_PATTERN.test(p.residenceCountry)) bad('residenceCountry', 'Choose a country.')
  if (!oneOf(p.preferredLanguage, LANGUAGES)) bad('preferredLanguage', 'Choose a language from the list.')
  if (p.timezone !== null && !(p.timezone.length <= TEXT_LIMITS.timezone && TIMEZONE_PATTERN.test(p.timezone)))
    bad('timezone', 'Choose a time zone from the list.')
  if (!oneOf(p.programme, PROGRAMMES)) bad('programme', 'Choose GKS-U or GKS-G.')
  if (p.intendedYear !== null && !(Number.isInteger(p.intendedYear) && p.intendedYear >= YEAR_RANGE.min && p.intendedYear <= YEAR_RANGE.max))
    bad('intendedYear', `Choose a year from ${YEAR_RANGE.min} to ${YEAR_RANGE.max}.`)
  if (!oneOf(p.intendedLevel, LEVELS)) bad('intendedLevel', 'Choose a degree level from the list.')
  else if (p.intendedLevel !== null && p.programme !== null && !LEVELS_BY_PROGRAMME[p.programme].includes(p.intendedLevel))
    bad('intendedLevel', p.programme === 'gks-u' ? 'GKS-U is for associate and bachelor’s degrees.' : 'GKS-G is for master’s and doctoral degrees.')
  if (!oneOf(p.currentEducation, CURRENT_EDUCATION)) bad('currentEducation', 'Choose an option from the list.')
  if (!oneOf(p.graduationStatus, GRADUATION_STATUSES)) bad('graduationStatus', 'Choose an option from the list.')
  const majorProblem = p.intendedMajor === null ? null : textProblem(p.intendedMajor, TEXT_LIMITS.intendedMajor)
  if (majorProblem) bad('intendedMajor', majorProblem)
  if (!oneOf(p.preferredStudyLanguage, STUDY_LANGUAGES)) bad('preferredStudyLanguage', 'Choose an option from the list.')
  if (!oneOf(p.stage, STAGES)) bad('stage', 'Choose a stage from the list.')
  if (!oneOf(p.track, TRACKS)) bad('track', 'Choose a track from the list.')
  if (p.preparationStartDate !== null && !isRealDate(p.preparationStartDate)) bad('preparationStartDate', 'Enter a real date.')
  return problems
}
