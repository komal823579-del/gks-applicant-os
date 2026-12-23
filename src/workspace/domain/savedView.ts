import type { DepartmentRecord } from '../../content/departments'
import { FIELD_LABELS, getUniversity, type UniversityRecord } from '../../content/universities'
import {
  campusList,
  departmentCountText,
  departmentProgrammeLabel,
  ENGLISH_FILTER_LABELS,
  ENGLISH_FILTERS,
  formatYears,
  PROGRAMME_FILTER_LABELS,
  regionsText,
  universityInProgramme,
  UNIVERSITY_PROGRAMMES,
  type EnglishFilter,
  type UniversityProgramme,
} from '../../domain/explorer'
import type { ProfileFields, Track } from './profile'
import { LEVEL_LABELS, PROGRAMME_LABELS, TRACK_LABELS } from './profileView'
import { PRIORITY_LABELS, SAVED_STATUS_LABELS, SAVED_STATUSES, type Priority, type SavedChoices, type SavedStatus } from './saved'

/**
 * How My universities shows saved entries (docs/phase-2/stage-3-plan.md §4; PRD §8.1–§8.3): the filters, the labels
 * that say where an entry doesn't match the person's profile, and the rows of the compare view. Everything shown comes
 * from the app's University Information files (read each time, so always current) or from the person's own record.
 */

export type SavedKind = 'university' | 'department'

/** What to save: a public entry and the GKS year of the University Information it comes from. */
export type SavedTarget =
  | { kind: 'university'; universityId: string; applicationYear: number }
  | { kind: 'department'; departmentId: string; universityId: string; applicationYear: number }

/** The ID a saved record is filed under: the university's, or the department's. */
export function targetId(target: SavedTarget): string {
  return target.kind === 'university' ? target.universityId : target.departmentId
}

/** A saved entry, as far as these helpers need it (SavedEntry in data/savedStore.ts has these and more). */
export interface SavedItem {
  kind: SavedKind
  id: string
  universityId: string
  status: SavedStatus
  priority: Priority | null
}

export const UNAVAILABLE_UNIVERSITY = 'No longer in the app’s university information'
export const UNAVAILABLE_DEPARTMENT = 'No longer in the app’s department information'

export const DEGREE_LABELS: Record<DepartmentRecord['degree'], string> = { bachelor: 'Bachelor’s degree', associate: 'Associate degree' }

// ------------------------------------------------------------------ filters

export const STATUS_FILTERS = ['all', ...SAVED_STATUSES] as const
export type StatusFilter = (typeof STATUS_FILTERS)[number]
export const STATUS_FILTER_LABELS: Record<StatusFilter, string> = { all: 'All statuses', ...SAVED_STATUS_LABELS }

/** The explorer's programme filter: Embassy Track Type A or B, UIC, Associate Degree. */
export const SAVED_UNIVERSITY_PROGRAMMES = UNIVERSITY_PROGRAMMES
export const SAVED_PROGRAMME_LABELS: Record<UniversityProgramme, string> = {
  all: PROGRAMME_FILTER_LABELS.all,
  'type-a': PROGRAMME_FILTER_LABELS['type-a'],
  'type-b': PROGRAMME_FILTER_LABELS['type-b'],
  uic: PROGRAMME_FILTER_LABELS.uic,
  associate: PROGRAMME_FILTER_LABELS.associate,
}

export const SAVED_ENGLISH_FILTERS = ENGLISH_FILTERS
export const SAVED_ENGLISH_LABELS = ENGLISH_FILTER_LABELS

export const DEGREE_FILTERS = ['all', 'bachelor', 'associate'] as const
export type DegreeFilter = (typeof DEGREE_FILTERS)[number]
export const DEGREE_FILTER_LABELS: Record<DegreeFilter, string> = { all: 'All degrees', ...DEGREE_LABELS }

export interface UniversityFilters {
  status: StatusFilter
  programme: UniversityProgramme
}

export interface DepartmentFilters {
  status: StatusFilter
  english: EnglishFilter
  degree: DegreeFilter
}

export const NO_UNIVERSITY_FILTERS: UniversityFilters = { status: 'all', programme: 'all' }
export const NO_DEPARTMENT_FILTERS: DepartmentFilters = { status: 'all', english: 'any', degree: 'all' }

export function universityFilterCount(f: UniversityFilters): number {
  return Number(f.status !== 'all') + Number(f.programme !== 'all')
}

export function departmentFilterCount(f: DepartmentFilters): number {
  return Number(f.status !== 'all') + Number(f.english !== 'any') + Number(f.degree !== 'all')
}

/**
 * True when a saved university passes the filters. An entry no longer in the app's files can only pass a status
 * filter: what it offers is not known.
 */
export function universityMatches(entry: SavedItem, u: UniversityRecord | undefined, f: UniversityFilters): boolean {
  if (f.status !== 'all' && entry.status !== f.status) return false
  if (f.programme === 'all') return true
  return u !== undefined && universityInProgramme(u, f.programme)
}

/** True when a saved department passes the filters (language: the share of English the file gives). */
export function departmentMatches(entry: SavedItem, d: DepartmentRecord | undefined, f: DepartmentFilters): boolean {
  if (f.status !== 'all' && entry.status !== f.status) return false
  if (f.english === 'any' && f.degree === 'all') return true
  if (!d) return false
  if (f.english === 'full' && d.english !== 'full') return false
  if (f.english === 'some' && d.english === 'none') return false
  return f.degree === 'all' || d.degree === f.degree
}

// --------------------------------------------------------- applicability

/** The profile details that decide whether an entry fits (PRD §8.3). */
export type FitProfile = Pick<ProfileFields, 'programme' | 'intendedYear' | 'intendedLevel' | 'track'>

/**
 * The track and degree combinations a university offers in the files. Every Embassy Track department in the 2027
 * files leads to a bachelor's degree (checked against the department file in savedView.test.ts); UIC leads to the
 * degree the file gives; the Associate Degree programme to an associate degree.
 */
export function universityOffers(u: UniversityRecord): { track: Track; degree: 'bachelor' | 'associate' }[] {
  const offers: { track: Track; degree: 'bachelor' | 'associate' }[] = []
  if (u.embassyType) offers.push({ track: 'embassy', degree: 'bachelor' })
  if (u.uic) offers.push({ track: 'university', degree: u.uic })
  if (u.associate) offers.push({ track: 'university', degree: 'associate' })
  return offers
}

const DEGREE_WORDS = { bachelor: 'bachelor’s degree', associate: 'associate degree' } as const

/**
 * Where a saved university doesn't match the profile's track or degree level, in words. Labels only: an entry is never
 * hidden for it. Details not filled in, and graduate levels (the files are for GKS-U), give no label.
 */
export function universityFit(u: UniversityRecord, profile: FitProfile | null, year: number): string[] {
  if (!profile) return []
  const offers = universityOffers(u)
  const { track } = profile
  const level = profile.intendedLevel === 'associate' || profile.intendedLevel === 'bachelor' ? profile.intendedLevel : null
  const labels: string[] = []
  const trackOk = !track || offers.some((o) => o.track === track)
  const levelOk = !level || offers.some((o) => o.degree === level)
  if (!trackOk && track) labels.push(`Not on the ${TRACK_LABELS[track]} in the ${year} files`)
  if (!levelOk && level) labels.push(`No ${DEGREE_WORDS[level]} in the ${year} files`)
  if (trackOk && levelOk && track && level && !offers.some((o) => o.track === track && o.degree === level))
    labels.push(`No ${DEGREE_WORDS[level]} on the ${TRACK_LABELS[track]} in the ${year} files`)
  return labels
}

/** Where a saved department doesn't match the profile's track or degree level, in words. Labels only. */
export function departmentFit(d: DepartmentRecord, profile: FitProfile | null): string[] {
  if (!profile) return []
  const labels: string[] = []
  const track: Track = d.program === 'embassy' ? 'embassy' : 'university'
  if (profile.track && profile.track !== track) labels.push(`Listed for the ${TRACK_LABELS[track]}; your profile says ${TRACK_LABELS[profile.track]}`)
  if (profile.intendedLevel && profile.intendedLevel !== d.degree)
    labels.push(`${DEGREE_LABELS[d.degree]}; your profile says ${LEVEL_LABELS[profile.intendedLevel].toLowerCase()}`)
  return labels
}

/**
 * Said once for the page when the profile's programme or GKS year is not the one of the files the entries come from,
 * e.g. "Your profile says Graduate (GKS-G), 2028."; null when they match or are not filled in.
 */
export function profileYearNote(profile: FitProfile | null, year: number): string | null {
  if (!profile) return null
  const parts: string[] = []
  if (profile.programme === 'gks-g') parts.push(PROGRAMME_LABELS['gks-g'])
  if (profile.intendedYear !== null && profile.intendedYear !== year) parts.push(String(profile.intendedYear))
  if (parts.length === 0) return null
  return `Saved entries come from the ${year} GKS-U (undergraduate) files. Your profile says ${parts.join(', ')}.`
}

// ----------------------------------------------------------------- names

/** The current public name of a saved entry, or undefined when it is no longer in the app's files (or not loaded). */
export function savedName(item: Pick<SavedItem, 'kind' | 'id'>, departments?: ReadonlyMap<string, DepartmentRecord>): string | undefined {
  if (item.kind === 'university') return getUniversity(item.id)?.nameEn
  return departments?.get(item.id)?.nameEn
}

/** Entries in alphabetical order of their current names; entries no longer in the files last, by ID. */
export function sortByName<T extends Pick<SavedItem, 'id'>>(items: T[], nameOf: (item: T) => string | undefined): T[] {
  return [...items].sort((a, b) => {
    const na = nameOf(a)
    const nb = nameOf(b)
    if (na !== undefined && nb !== undefined) return na.localeCompare(nb, 'en') || a.id.localeCompare(b.id)
    if (na !== undefined) return -1
    if (nb !== undefined) return 1
    return a.id.localeCompare(b.id)
  })
}

// --------------------------------------------------------------- compare

/** One field of the compare view: its label and each compared entry's value, in the order the entries were given. */
export interface CompareRow {
  label: string
  values: string[]
}

function choiceRows(items: SavedItem[]): CompareRow[] {
  return [
    { label: 'Your status', values: items.map((i) => SAVED_STATUS_LABELS[i.status]) },
    { label: 'Your priority', values: items.map((i) => (i.priority ? PRIORITY_LABELS[i.priority] : 'None')) },
  ]
}

/** The compare view of two or three saved universities (PRD §8.1), from the public fields the explorer shows. */
export function universityCompareRows(items: { entry: SavedItem; u: UniversityRecord }[], year: number): CompareRow[] {
  const not = `Not in the ${year} files`
  const us = items.map((i) => i.u)
  return [
    { label: 'Korean name', values: us.map((u) => u.nameKo) },
    { label: 'Region', values: us.map((u) => regionsText(u)) },
    { label: 'Campus', values: us.map((u) => campusList(u).join(' · ')) },
    { label: 'Embassy Track', values: us.map((u) => (u.embassyType ? `Type ${u.embassyType}` : not)) },
    { label: 'University Track: UIC', values: us.map((u) => (u.uic ? (u.uic === 'bachelor' ? 'Bachelor’s degree' : 'Associate degree') : not)) },
    { label: 'University Track: Associate Degree', values: us.map((u) => (u.associate ? 'Yes' : not)) },
    { label: 'Departments listed', values: us.map((u) => departmentCountText(u) || 'None') },
    ...choiceRows(items.map((i) => i.entry)),
  ]
}

/** The compare view of two or three saved departments, from the fields the Department Explorer shows. */
export function departmentCompareRows(items: { entry: SavedItem; d: DepartmentRecord }[]): CompareRow[] {
  const ds = items.map((i) => i.d)
  return [
    { label: 'University', values: ds.map((d) => getUniversity(d.uni)?.nameEn ?? UNAVAILABLE_UNIVERSITY) },
    { label: 'Programme', values: ds.map((d) => departmentProgrammeLabel(d)) },
    { label: 'College', values: ds.map((d) => d.college ?? 'Not given in the file') },
    { label: 'Field (as listed)', values: ds.map((d) => FIELD_LABELS[d.field] ?? d.field) },
    { label: 'Degree', values: ds.map((d) => `${DEGREE_LABELS[d.degree]}, ${formatYears(d.years)}`) },
    { label: 'Taught in', values: ds.map((d) => d.medium) },
    { label: 'Language requirement', values: ds.map((d) => d.topik) },
    { label: 'Entry', values: ds.map((d) => d.starts) },
    { label: 'Campus', values: ds.map((d) => d.campus) },
    ...choiceRows(items.map((i) => i.entry)),
  ]
}

/** Most entries the compare view takes at once. */
export const COMPARE_MAX = 3

// ----------------------------------------------------------------- edits

/** The person's choices as the edit form holds them: no priority is "", the note is the text as typed. */
export interface SavedDraft {
  status: SavedStatus
  priority: Priority | ''
  note: string
}

export function draftOf(c: SavedChoices): SavedDraft {
  return { status: c.status, priority: c.priority ?? '', note: c.privateNote ?? '' }
}

/** The choices to save from a draft: the note without spaces at either end, and null when nothing is left. */
export function choicesFromDraft(d: SavedDraft): SavedChoices {
  const note = d.note.trim()
  return { status: d.status, priority: d.priority === '' ? null : d.priority, privateNote: note === '' ? null : note }
}

/** True when saving the draft would change the entry. */
export function draftChanged(d: SavedDraft, saved: SavedChoices): boolean {
  const c = choicesFromDraft(d)
  return c.status !== saved.status || c.priority !== saved.priority || c.privateNote !== saved.privateNote
}
