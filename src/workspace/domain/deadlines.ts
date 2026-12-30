import { COUNTRY_CODE_PATTERN, DATE_PATTERN, PROGRAMMES, textProblem, TIMEZONE_PATTERN, TRACKS, YEAR_RANGE, type Programme, type Track } from './profile'
import { PUBLIC_ID_PATTERN } from './saved'
import { newCustomTaskId } from './tasks'
import { KOREA_TIME_ZONE, TIME_PATTERN } from './zonedTime'

/**
 * Deadlines and milestones (PRD §11, §17.2 `personal_deadlines`; docs/phase-2/stage-4-plan.md §5), under the
 * person's own record:
 *
 *   users/{uid}/deadlines/{deadlineId}   "official--<timeline event id>" for an official date from the app's
 *                                        verified timeline; "custom-<12>" for the person's own deadlines and milestones
 *
 * An official deadline is only ever added from the app’s own verified timeline (D45): it carries the event, its
 * source and whom it applies to, and its date and time are Korea time. The person can't type an official date.
 * firestore.rules checks the same keys and limits; the rules tests read this file.
 */

export const DEADLINE_SCHEMA_VERSION = 1

/**
 * PRD §11.1. "Suggested target date" is not offered: the app has no official basis to suggest dates (D46).
 * Official: from the app's verified timeline. Personal: the person's own deadline. Milestone: a personal checkpoint.
 */
export const DEADLINE_KINDS = ['official', 'personal', 'milestone'] as const
export const DEADLINE_STATUSES = ['active', 'completed', 'dismissed'] as const

export type DeadlineKind = (typeof DEADLINE_KINDS)[number]
export type DeadlineStatus = (typeof DEADLINE_STATUSES)[number]

export const DEADLINE_KIND_LABELS: Record<DeadlineKind, string> = {
  official: 'Official deadline',
  personal: 'Personal deadline',
  milestone: 'Milestone',
}
export const DEADLINE_STATUS_LABELS: Record<DeadlineStatus, string> = {
  active: 'Active',
  completed: 'Done',
  dismissed: 'Dismissed',
}

export const DEADLINE_LIMITS = { title: 200, description: 2000 } as const
/** Most own deadlines and milestones one person can keep (checked in the app only). */
export const CUSTOM_DEADLINE_MAX = 200

/** Own deadlines and milestones: "custom-" and 12 lower-case letters or digits. */
export const CUSTOM_DEADLINE_ID_PATTERN = /^custom-[a-z0-9]{12}$/
/** An official deadline's ID starts with this, followed by the timeline event's ID. */
export const OFFICIAL_DEADLINE_PREFIX = 'official--'
/** A source of the app's source list (src/content/sources.ts), e.g. S1. */
export const SOURCE_ID_PATTERN = /^S[0-9]{1,3}$/
/** The ID of a task or a document a deadline is linked to (tasks.ts and documents.ts IDs). */
export const RECORD_ID_PATTERN = /^[a-z0-9-]{1,120}$/

export function officialDeadlineId(eventId: string): string {
  return `${OFFICIAL_DEADLINE_PREFIX}${eventId}`
}

/** A new ID for an own deadline or milestone. */
export function newCustomDeadlineId(random: () => number = Math.random): string {
  return newCustomTaskId(random)
}

/** Keys of users/{uid}/deadlines/{deadlineId}, all always present (null when not given). */
export const DEADLINE_KEYS = [
  'schemaVersion',
  'kind',
  'title',
  'description',
  'dueDate',
  'dueTime',
  'timezone',
  'eventId',
  'sourceId',
  'programme',
  'applicationYear',
  'track',
  'countryCode',
  'institutionId',
  'relatedTaskId',
  'relatedDocumentId',
  'status',
  'reminderEnabled',
  'version',
  'createdAt',
  'updatedAt',
] as const

/** What a person can change on their own deadline (official ones: only status and reminder; see officialEditable). */
export interface DeadlineEdits {
  title: string
  description: string | null
  dueDate: string
  /** HH:MM in `timezone`, or null for the whole day. */
  dueTime: string | null
  /** The zone the date and time are in, e.g. Asia/Kolkata; Asia/Seoul for official dates. */
  timezone: string
  /** A university the deadline concerns (public ID). */
  institutionId: string | null
  relatedTaskId: string | null
  relatedDocumentId: string | null
  status: DeadlineStatus
  reminderEnabled: boolean
}

/** A deadline's fields (without the server times and the version). */
export interface DeadlineFields extends DeadlineEdits {
  kind: DeadlineKind
  /** The timeline event, for official deadlines only. */
  eventId: string | null
  /** The event's first official source, for official deadlines only. */
  sourceId: string | null
  /** Whom it applies to (PRD §11.2): required for official deadlines, optional otherwise. */
  programme: Programme | null
  applicationYear: number | null
  /** One track, or null for both. */
  track: Track | null
  /** One country, or null for every country. */
  countryCode: string | null
}

/** The fields an official deadline keeps from the timeline (the person may change only status and reminder). */
export const OFFICIAL_FIXED_FIELDS = ['title', 'description', 'dueDate', 'dueTime', 'timezone', 'eventId', 'sourceId', 'programme', 'applicationYear', 'track', 'countryCode'] as const

export type DeadlineProblem = { field: keyof DeadlineFields | 'id'; message: string }

function isRealDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

/** Checks what a person can change, the way firestore.rules does (plus a real calendar date). */
export function deadlineEditProblems(e: DeadlineEdits): DeadlineProblem[] {
  const problems: DeadlineProblem[] = []
  const bad = (field: keyof DeadlineEdits, message: string | null) => {
    if (message) problems.push({ field, message })
  }
  bad('title', textProblem(e.title, DEADLINE_LIMITS.title))
  bad('description', e.description === null ? null : textProblem(e.description, DEADLINE_LIMITS.description))
  if (!isRealDate(e.dueDate)) bad('dueDate', 'Enter a real date.')
  if (e.dueTime !== null && !TIME_PATTERN.test(e.dueTime)) bad('dueTime', 'Enter a time such as 18:00.')
  if (!(TIMEZONE_PATTERN.test(e.timezone) && e.timezone.length <= 64)) bad('timezone', 'Choose a time zone from the list.')
  if (e.institutionId !== null && !PUBLIC_ID_PATTERN.test(e.institutionId)) bad('institutionId', 'Choose a university from the list.')
  if (e.relatedTaskId !== null && !RECORD_ID_PATTERN.test(e.relatedTaskId)) bad('relatedTaskId', 'Choose a task from the list.')
  if (e.relatedDocumentId !== null && !RECORD_ID_PATTERN.test(e.relatedDocumentId)) bad('relatedDocumentId', 'Choose a document from the list.')
  if (!DEADLINE_STATUSES.includes(e.status)) bad('status', 'Choose a status from the list.')
  if (typeof e.reminderEnabled !== 'boolean') bad('reminderEnabled', 'Not valid.')
  return problems
}

/** Checks a whole deadline, the way firestore.rules does, including how an official one fits its event. */
export function deadlineProblems(id: string, d: DeadlineFields): DeadlineProblem[] {
  const problems: DeadlineProblem[] = deadlineEditProblems(d)
  const bad = (field: keyof DeadlineFields | 'id', message: string) => problems.push({ field, message })
  if (d.programme !== null && !PROGRAMMES.includes(d.programme)) bad('programme', 'Not a valid programme.')
  if (d.applicationYear !== null && !(Number.isInteger(d.applicationYear) && d.applicationYear >= YEAR_RANGE.min && d.applicationYear <= YEAR_RANGE.max))
    bad('applicationYear', 'Not a valid GKS year.')
  if (d.track !== null && !TRACKS.includes(d.track)) bad('track', 'Not a valid track.')
  if (d.countryCode !== null && !COUNTRY_CODE_PATTERN.test(d.countryCode)) bad('countryCode', 'Not a valid country.')
  if (d.kind === 'official') {
    // PRD §11.3: an official deadline needs its source and whom it applies to.
    const ok =
      d.eventId !== null &&
      PUBLIC_ID_PATTERN.test(d.eventId) &&
      id === officialDeadlineId(d.eventId) &&
      d.sourceId !== null &&
      SOURCE_ID_PATTERN.test(d.sourceId) &&
      d.programme !== null &&
      d.applicationYear !== null &&
      d.timezone === KOREA_TIME_ZONE &&
      d.description === null
    if (!ok) bad('id', 'Not a valid official deadline.')
  } else if (d.kind === 'personal' || d.kind === 'milestone') {
    if (!CUSTOM_DEADLINE_ID_PATTERN.test(id)) bad('id', 'Not a valid deadline.')
    if (d.eventId !== null || d.sourceId !== null) bad('kind', 'Only official deadlines come from the timeline.')
  } else bad('kind', 'Not a valid deadline.')
  return problems
}
