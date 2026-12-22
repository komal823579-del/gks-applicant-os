import { STAGES as STAGE_GUIDES } from '../../content/stages'
import type { Profile as DeviceProfile } from '../../storage/schema'
import {
  LEVELS_BY_PROGRAMME,
  type CurrentEducation,
  type GraduationStatus,
  type Level,
  type Programme,
  type ProfileFields,
  type Stage,
  type StudyLanguage,
  type Track,
} from './profile'
import { countryName } from './countries'

/**
 * How profile values are named on screen, which details count as filled in, and which answers saved on this device
 * (Phase 1's Start Here) can be copied into the profile (docs/phase-2/stage-2-plan.md §4, §6). Shared by the
 * dashboard and the My profile page.
 */

export const PROGRAMME_LABELS: Record<Programme, string> = { 'gks-u': 'Undergraduate (GKS-U)', 'gks-g': 'Graduate (GKS-G)' }
export const LEVEL_LABELS: Record<Level, string> = {
  associate: 'Associate degree',
  bachelor: 'Bachelor’s degree',
  master: 'Master’s degree',
  doctoral: 'Doctoral degree',
}
export const TRACK_LABELS: Record<Track, string> = { embassy: 'Embassy Track', university: 'University Track' }
export const CURRENT_EDUCATION_LABELS: Record<CurrentEducation, string> = {
  secondary: 'Secondary (high) school',
  associate: 'Associate degree',
  bachelor: 'Bachelor’s degree',
  master: 'Master’s degree',
  doctoral: 'Doctoral degree',
  other: 'Something else',
}
export const GRADUATION_LABELS: Record<GraduationStatus, string> = { studying: 'Still studying', graduated: 'Graduated' }
export const STUDY_LANGUAGE_LABELS: Record<StudyLanguage, string> = { korean: 'Korean', english: 'English', either: 'Either' }
/** The Start Here stage titles of Phase 1. */
export const STAGE_LABELS = Object.fromEntries(STAGE_GUIDES.map((s) => [s.id, s.title])) as Record<Stage, string>

/** Field names as the pages show them. */
export const FIELD_LABELS: Record<keyof ProfileFields, string> = {
  displayName: 'Name to show',
  citizenshipCountry: 'Citizenship',
  residenceCountry: 'Country you live in',
  preferredLanguage: 'App language',
  timezone: 'Time zone',
  programme: 'Programme',
  intendedYear: 'GKS year',
  intendedLevel: 'Degree level',
  currentEducation: 'Current or latest education',
  graduationStatus: 'Studying or graduated',
  intendedMajor: 'Field of study',
  preferredStudyLanguage: 'Language to study in',
  stage: 'Your stage',
  track: 'Track',
  preparationStartDate: 'Preparation start date',
}

/**
 * The details a person can fill in on the My profile page. The app language is not among them: English is the only
 * one for now, so there is nothing to choose (it stays empty).
 */
export const EDITABLE_FIELDS = [
  'programme',
  'intendedYear',
  'intendedLevel',
  'track',
  'stage',
  'intendedMajor',
  'preferredStudyLanguage',
  'preparationStartDate',
  'currentEducation',
  'graduationStatus',
  'displayName',
  'citizenshipCountry',
  'residenceCountry',
  'timezone',
] as const satisfies readonly (keyof ProfileFields)[]

export type EditableField = (typeof EDITABLE_FIELDS)[number]

/**
 * Which details are filled in (PRD §6.4): a count to show, never a score. An empty profile is normal.
 */
export function filledDetails(fields: ProfileFields): { filled: EditableField[]; missing: EditableField[] } {
  const filled = EDITABLE_FIELDS.filter((key) => fields[key] !== null)
  const missing = EDITABLE_FIELDS.filter((key) => fields[key] === null)
  return { filled, missing }
}

/** A stored value in words, e.g. "Bachelor’s degree"; null when the field is empty. */
export function valueLabel(field: keyof ProfileFields, fields: ProfileFields): string | null {
  switch (field) {
    case 'programme':
      return fields.programme && PROGRAMME_LABELS[fields.programme]
    case 'intendedLevel':
      return fields.intendedLevel && LEVEL_LABELS[fields.intendedLevel]
    case 'track':
      return fields.track && TRACK_LABELS[fields.track]
    case 'stage':
      return fields.stage && STAGE_LABELS[fields.stage]
    case 'currentEducation':
      return fields.currentEducation && CURRENT_EDUCATION_LABELS[fields.currentEducation]
    case 'graduationStatus':
      return fields.graduationStatus && GRADUATION_LABELS[fields.graduationStatus]
    case 'preferredStudyLanguage':
      return fields.preferredStudyLanguage && STUDY_LANGUAGE_LABELS[fields.preferredStudyLanguage]
    case 'citizenshipCountry':
    case 'residenceCountry': {
      const code = fields[field]
      return code && countryName(code)
    }
    case 'intendedYear':
      return fields.intendedYear === null ? null : `${fields.intendedYear} GKS`
    case 'preferredLanguage':
      return fields.preferredLanguage === 'en' ? 'English' : null
    default:
      return fields[field]
  }
}

/** One answer saved on this device that can go into the profile. */
export interface DeviceAnswer {
  field: 'stage' | 'programme' | 'intendedLevel' | 'track' | 'citizenshipCountry'
  value: string
  /** The value in words. */
  label: string
}

/**
 * Answers from Start Here (saved on this device, Phase 1) that can fill EMPTY profile details. Nothing already in the
 * profile is ever replaced, and nothing is copied that would not fit what is there (a GKS-G degree level when the
 * profile says GKS-U, or the other way round).
 *
 * Start Here asks "Which country are you a citizen of?" with the answers India or Another country: India becomes the
 * citizenship IN; "Another country" names no country and is not copied. "Not decided" for the track is not copied.
 */
export function deviceAnswersToCopy(device: DeviceProfile, saved: ProfileFields): DeviceAnswer[] {
  const out: DeviceAnswer[] = []
  if (saved.stage === null && device.stage !== null) out.push({ field: 'stage', value: device.stage, label: STAGE_LABELS[device.stage] })
  if (saved.programme === null && device.program !== null) {
    const levelFits = saved.intendedLevel === null || LEVELS_BY_PROGRAMME[device.program].includes(saved.intendedLevel)
    if (levelFits) out.push({ field: 'programme', value: device.program, label: PROGRAMME_LABELS[device.program] })
  }
  if (saved.intendedLevel === null && device.level !== null) {
    // The programme the profile will have once these answers are in.
    const programme = saved.programme ?? (out.some((a) => a.field === 'programme') ? device.program : null)
    if (programme === null || LEVELS_BY_PROGRAMME[programme].includes(device.level))
      out.push({ field: 'intendedLevel', value: device.level, label: LEVEL_LABELS[device.level] })
  }
  if (saved.track === null && device.track !== 'undecided') out.push({ field: 'track', value: device.track, label: TRACK_LABELS[device.track] })
  if (saved.citizenshipCountry === null && device.country === 'IN') out.push({ field: 'citizenshipCountry', value: 'IN', label: countryName('IN') })
  return out
}

/** The profile with the device answers filled in. */
export function withDeviceAnswers(saved: ProfileFields, answers: DeviceAnswer[]): ProfileFields {
  const next: ProfileFields = { ...saved }
  for (const a of answers) (next as unknown as Record<string, unknown>)[a.field] = a.value
  return next
}
