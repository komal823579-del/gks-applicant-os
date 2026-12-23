import { textProblem, YEAR_RANGE } from './profile'

/**
 * Saved universities and departments (PRD §8, §17; docs/phase-2/stage-3-plan.md §4): one private record per saved
 * public entry, under the person's own record:
 *
 *   users/{uid}/savedUniversities/{universityId}
 *   users/{uid}/savedDepartments/{departmentId}
 *
 * The document ID is the public ID, so the same entry can never be saved twice (PRD §17 uniqueness). A record holds
 * only the person's own choices and the public ID: the public data (name, region, programmes…) is read from the
 * app's University Information files each time, so it is always current (PRD §8.2). firestore.rules checks the same
 * limits; the rules tests read this file.
 */

export const SAVED_SCHEMA_VERSION = 1

/** PRD §8.1 statuses. */
export const SAVED_STATUSES = ['interested', 'researching', 'shortlisted', 'not-pursuing'] as const
/** A personal priority, shared with tasks. */
export const PRIORITIES = ['high', 'medium', 'low'] as const

export type SavedStatus = (typeof SAVED_STATUSES)[number]
export type Priority = (typeof PRIORITIES)[number]

export const SAVED_STATUS_LABELS: Record<SavedStatus, string> = {
  interested: 'Interested',
  researching: 'Researching',
  shortlisted: 'Shortlisted',
  'not-pursuing': 'Not pursuing',
}
export const PRIORITY_LABELS: Record<Priority, string> = { high: 'High', medium: 'Medium', low: 'Low' }

/** Public university and department IDs, e.g. "ajou" or "ajou-e1-3": lower-case letters, digits and hyphens. */
export const PUBLIC_ID_PATTERN = /^[a-z0-9-]{1,64}$/

export const SAVED_NOTE_MAX = 1000
/** Most saved universities, and most saved departments, the app lets one person keep (checked in the app only). */
export const SAVED_MAX = 200

/** What the person chooses for a saved entry. */
export interface SavedChoices {
  status: SavedStatus
  priority: Priority | null
  privateNote: string | null
}

/** Keys of users/{uid}/savedUniversities/{universityId}, all always present. */
export const SAVED_UNIVERSITY_KEYS = ['schemaVersion', 'universityId', 'applicationYear', 'status', 'priority', 'privateNote', 'createdAt', 'updatedAt'] as const
/** Keys of users/{uid}/savedDepartments/{departmentId}, all always present. */
export const SAVED_DEPARTMENT_KEYS = [
  'schemaVersion',
  'departmentId',
  'universityId',
  'applicationYear',
  'status',
  'priority',
  'privateNote',
  'createdAt',
  'updatedAt',
] as const

/**
 * `applicationYear` is the GKS year of the University Information the entry was saved from (2027 for the 2027 GKS-U
 * files), so a later year's files never silently re-label it. It is set when the entry is saved and never changes.
 */
export const NEW_SAVED_CHOICES: SavedChoices = { status: 'interested', priority: null, privateNote: null }

export type SavedProblem = { field: keyof SavedChoices | 'id' | 'applicationYear'; message: string }

/** Checks the choices the way firestore.rules does. An empty list means they can be saved. */
export function savedChoicesProblems(c: SavedChoices): SavedProblem[] {
  const problems: SavedProblem[] = []
  if (!SAVED_STATUSES.includes(c.status)) problems.push({ field: 'status', message: 'Choose a status from the list.' })
  if (c.priority !== null && !PRIORITIES.includes(c.priority)) problems.push({ field: 'priority', message: 'Choose a priority from the list.' })
  const note = c.privateNote === null ? null : textProblem(c.privateNote, SAVED_NOTE_MAX)
  if (note) problems.push({ field: 'privateNote', message: note })
  return problems
}

/** Checks a public ID and a University Information year the way firestore.rules does. */
export function savedContextProblems(id: string, applicationYear: number): SavedProblem[] {
  const problems: SavedProblem[] = []
  if (!PUBLIC_ID_PATTERN.test(id)) problems.push({ field: 'id', message: 'This entry can’t be saved.' })
  if (!(Number.isInteger(applicationYear) && applicationYear >= YEAR_RANGE.min && applicationYear <= YEAR_RANGE.max))
    problems.push({ field: 'applicationYear', message: 'This entry can’t be saved.' })
  return problems
}
