import { LEVELS, LEVELS_BY_PROGRAMME, PROGRAMMES, profileProblems, TEXT_LIMITS, TIMEZONE_PATTERN, type Level, type ProfileFields, type ProfileProblem } from './profile'
import { EDITABLE_FIELDS, type EditableField } from './profileView'

/**
 * The form logic of the My profile page (docs/phase-2/stage-2-plan.md §5), kept apart from the page so it can be
 * tested on its own: the three parts and their fields, what the controls hold (always text) and how that becomes
 * profile fields, and the time-zone list.
 */

export type PartId = 'plan' | 'education' | 'about'

export interface ProfilePart {
  id: PartId
  title: string
  fields: readonly EditableField[]
}

/** Three short parts, each saved on its own (PRD §20.3, §20.4). Together they hold every editable detail once. */
export const PROFILE_PARTS: readonly ProfilePart[] = [
  {
    id: 'plan',
    title: 'Your GKS plan',
    fields: ['programme', 'intendedYear', 'intendedLevel', 'track', 'stage', 'intendedMajor', 'preferredStudyLanguage', 'preparationStartDate'],
  },
  { id: 'education', title: 'Your education', fields: ['currentEducation', 'graduationStatus'] },
  { id: 'about', title: 'About you', fields: ['displayName', 'citizenshipCountry', 'residenceCountry', 'timezone'] },
]

/** Details typed rather than chosen from a list. */
const TEXT_FIELDS: readonly EditableField[] = ['displayName', 'intendedMajor']

/** What the controls hold: text, with '' for "not chosen" or nothing typed. */
export type FormValues = Record<EditableField, string>

/** A profile's details as the controls show them. */
export function toFormValues(fields: ProfileFields): FormValues {
  return Object.fromEntries(EDITABLE_FIELDS.map((key) => [key, fields[key] === null ? '' : String(fields[key])])) as FormValues
}

/**
 * One control's text as a profile value: typed text is trimmed, and an empty control means "not given" (null). The
 * GKS year becomes a number. Nothing else is checked here: profileProblems does that.
 */
export function fromFormValue(field: EditableField, text: string): ProfileFields[EditableField] {
  const value = TEXT_FIELDS.includes(field) ? text.trim() : text
  if (value === '') return null
  if (field === 'intendedYear') return Number(value)
  return value as ProfileFields[EditableField]
}

/** The whole profile as it would be with one part's controls saved; every other detail stays as `saved`. */
export function withPartValues(saved: ProfileFields, part: ProfilePart, values: FormValues): ProfileFields {
  const next = { ...saved } as Record<keyof ProfileFields, unknown>
  for (const field of part.fields) next[field] = fromFormValue(field, values[field])
  return next as unknown as ProfileFields
}

/** Whether the part's controls hold something other than what is saved (after trimming). */
export function partChanged(saved: ProfileFields, part: ProfilePart, values: FormValues): boolean {
  const next = withPartValues(saved, part, values)
  return part.fields.some((field) => next[field] !== saved[field])
}

/** The problems in one part's details, in the order the part shows them. */
export function partProblems(part: ProfilePart, fields: ProfileFields): ProfileProblem[] {
  return profileProblems(fields)
    .filter((p) => (part.fields as readonly string[]).includes(p.field))
    .sort((a, b) => part.fields.indexOf(a.field as EditableField) - part.fields.indexOf(b.field as EditableField))
}

/**
 * The degree levels to offer: those of the programme chosen (all four when none is), plus the level chosen now if it
 * doesn't fit, so it stays visible with its problem instead of being cleared without a word (PRD §6.3).
 */
export function levelChoices(programme: string, level: string): Level[] {
  const allowed: readonly Level[] = (PROGRAMMES as readonly string[]).includes(programme) ? LEVELS_BY_PROGRAMME[programme as (typeof PROGRAMMES)[number]] : LEVELS
  return LEVELS.filter((l) => allowed.includes(l) || l === level)
}

/** A time-zone name the profile can store (the same check as firestore.rules). */
export function isTimeZoneName(name: string): boolean {
  return name.length <= TEXT_LIMITS.timezone && TIMEZONE_PATTERN.test(name)
}

/** This device's time zone, such as Asia/Kolkata; null when the browser doesn't say or the name can't be stored. */
export function deviceTimeZone(): string | null {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    return typeof zone === 'string' && isTimeZoneName(zone) ? zone : null
  } catch {
    return null
  }
}

/**
 * Time zones to choose from: the browser's list of names that can be stored, with UTC (which browsers leave out of
 * that list), this device's zone and the stored one always included, so the list never hides what is saved.
 */
export function timeZoneOptions(stored: string | null, device: string | null): string[] {
  let supported: string[] = []
  try {
    if (typeof Intl.supportedValuesOf === 'function') supported = Intl.supportedValuesOf('timeZone')
  } catch {
    supported = []
  }
  const names = new Set(supported.filter(isTimeZoneName))
  names.add('UTC')
  if (device !== null && isTimeZoneName(device)) names.add(device)
  if (stored !== null && stored !== '') names.add(stored)
  return [...names].sort()
}

/** A time-zone name as shown, e.g. "America/New York". */
export function timeZoneLabel(name: string): string {
  return name.replace(/_/g, ' ')
}
