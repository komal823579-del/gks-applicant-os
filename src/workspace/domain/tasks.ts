import type { RoadmapStageId } from '../../content/model'
import { DATE_PATTERN, LEVELS, PROGRAMMES, textProblem, TRACKS, YEAR_RANGE, type Level, type Programme, type Track } from './profile'
import { PRIORITIES, PUBLIC_ID_PATTERN, type Priority } from './saved'

/**
 * The personal roadmap and its tasks (PRD §9, §17; docs/phase-2/stage-3-plan.md §5), under the person's own record:
 *
 *   users/{uid}/roadmaps/{templateId}   one per template set, e.g. "gksu-2027" (the 2027 GKS-U Master Checklist)
 *   users/{uid}/tasks/{taskId}          "<templateId>--<checklist item id>" for template tasks, "custom-<12>" for own
 *
 * Template task IDs are worked out from the template, so creating the roadmap twice can never create a task twice
 * (PRD §19.3). firestore.rules checks the same keys and limits; the rules tests read this file.
 */

export const ROADMAP_SCHEMA_VERSION = 1
export const TASK_SCHEMA_VERSION = 1

/** Roadmap stages of Phase 1 (src/content/roadmap.ts), in order. */
export const TASK_STAGES = [
  'understand',
  'eligibility',
  'choose',
  'documents',
  'writing',
  'apply',
  'selection',
  'after-selection',
  'pre-departure',
  'arrival',
] as const satisfies readonly RoadmapStageId[]

/** PRD §9.4. "Not applicable" may have a reason and never counts as completed. */
export const TASK_STATUSES = ['not-started', 'in-progress', 'waiting', 'completed', 'not-applicable'] as const
/**
 * PRD §9.3 Required / Conditional / Recommended / Personal, plus the two the Master Checklist also uses: "optional"
 * (the guideline's own word) and "needs-verification" (no official source could confirm it). Own tasks are personal.
 */
export const TASK_REQUIREMENTS = ['required', 'conditional', 'optional', 'recommended', 'needs-verification', 'personal'] as const
export const TASK_ORIGINS = ['template', 'custom'] as const
export const ROADMAP_STATUSES = ['active', 'archived'] as const

export type TaskStage = (typeof TASK_STAGES)[number]
export type TaskStatus = (typeof TASK_STATUSES)[number]
export type TaskRequirement = (typeof TASK_REQUIREMENTS)[number]
export type TaskOrigin = (typeof TASK_ORIGINS)[number]
export type RoadmapStatus = (typeof ROADMAP_STATUSES)[number]

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  waiting: 'Waiting',
  completed: 'Completed',
  'not-applicable': 'Not applicable',
}
export const TASK_REQUIREMENT_LABELS: Record<TaskRequirement, string> = {
  required: 'Required',
  conditional: 'Conditional',
  optional: 'Optional',
  recommended: 'Recommended',
  'needs-verification': 'Needs verification',
  personal: 'Personal',
}

export const TASK_LIMITS = { title: 200, description: 2000, privateNote: 2000, notApplicableReason: 300 } as const
/** Most own (custom) tasks the app lets one person keep (checked in the app only). */
export const CUSTOM_TASK_MAX = 300

/** A template set's ID, e.g. "gksu-2027". */
export const TEMPLATE_ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/
/** Own tasks: "custom-" and 12 lower-case letters or digits. */
export const CUSTOM_TASK_ID_PATTERN = /^custom-[a-z0-9]{12}$/
/** A fingerprint of a template item's text and rules when the task was made from it: 8 hexadecimal digits. */
export const TEMPLATE_HASH_PATTERN = /^[0-9a-f]{8}$/
/** Template versions are dates (YYYY-MM-DD), the content date of the template set. */
export const TEMPLATE_VERSION_PATTERN = DATE_PATTERN

/** The ID of a template task. */
export function templateTaskId(templateId: string, itemId: string): string {
  return `${templateId}--${itemId}`
}

/** A new ID for an own task. */
export function newCustomTaskId(random: () => number = Math.random): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  let id = ''
  for (let i = 0; i < 12; i++) id += chars[Math.floor(random() * chars.length)]
  return `custom-${id}`
}

/** Keys of users/{uid}/roadmaps/{templateId}, all always present. */
export const ROADMAP_KEYS = [
  'schemaVersion',
  'templateId',
  'templateVersion',
  'programme',
  'applicationYear',
  'degreeLevel',
  'track',
  'countryCode',
  'status',
  'createdAt',
  'updatedAt',
] as const

/** Keys of users/{uid}/tasks/{taskId}, all always present (null when not given). */
export const TASK_KEYS = [
  'schemaVersion',
  'roadmapId',
  'templateItemId',
  'templateHash',
  'origin',
  'title',
  'description',
  'stage',
  'requirement',
  'needsReview',
  'status',
  'priority',
  'startDate',
  'dueDate',
  'completedAt',
  'notApplicableReason',
  'privateNote',
  'archivedAt',
  'version',
  'createdAt',
  'updatedAt',
] as const

/** The roadmap's own fields (without the two times). */
export interface RoadmapFields {
  templateId: string
  /** Content date of the template set when the roadmap was made or last brought up to date. */
  templateVersion: string
  programme: Programme
  applicationYear: number
  /** The planning details the roadmap was made for (PRD §9.2); null when not given. */
  degreeLevel: Level | null
  track: Track | null
  countryCode: string | null
  status: RoadmapStatus
}

/** What a person can change on a task. */
export interface TaskEdits {
  status: TaskStatus
  priority: Priority | null
  startDate: string | null
  dueDate: string | null
  notApplicableReason: string | null
  privateNote: string | null
}

/** A task's fields (without the server times and the version). */
export interface TaskFields extends TaskEdits {
  /** The template set (roadmap) for template tasks; null for own tasks. */
  roadmapId: string | null
  /** The Master Checklist item for template tasks; null for own tasks. */
  templateItemId: string | null
  templateHash: string | null
  origin: TaskOrigin
  /** For template tasks, the item's title when the task was made (kept so a task whose item is removed still has a name). */
  title: string
  /** Own tasks only; template tasks show the current item's description. */
  description: string | null
  stage: TaskStage
  requirement: TaskRequirement
  /** Made while a planning detail that decides whether it applies was missing: the person should check it. */
  needsReview: boolean
}

export type TaskProblem = { field: keyof TaskFields | 'id'; message: string }

function isRealDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

/** Checks what a person can change, the way firestore.rules does (plus a real calendar date). */
export function taskEditProblems(e: TaskEdits): TaskProblem[] {
  const problems: TaskProblem[] = []
  const bad = (field: keyof TaskEdits, message: string) => problems.push({ field, message })
  if (!TASK_STATUSES.includes(e.status)) bad('status', 'Choose a status from the list.')
  if (e.priority !== null && !PRIORITIES.includes(e.priority)) bad('priority', 'Choose a priority from the list.')
  if (e.startDate !== null && !isRealDate(e.startDate)) bad('startDate', 'Enter a real date.')
  if (e.dueDate !== null && !isRealDate(e.dueDate)) bad('dueDate', 'Enter a real date.')
  if (e.startDate !== null && e.dueDate !== null && isRealDate(e.startDate) && isRealDate(e.dueDate) && e.dueDate < e.startDate)
    bad('dueDate', 'The due date can’t be before the start date.')
  if (e.notApplicableReason !== null) {
    if (e.status !== 'not-applicable') bad('notApplicableReason', 'A reason is kept only for “Not applicable”.')
    else {
      const p = textProblem(e.notApplicableReason, TASK_LIMITS.notApplicableReason)
      if (p) bad('notApplicableReason', p)
    }
  }
  const note = e.privateNote === null ? null : textProblem(e.privateNote, TASK_LIMITS.privateNote)
  if (note) bad('privateNote', note)
  return problems
}

/** Checks a whole task, the way firestore.rules does, including how its ID fits its origin. */
export function taskProblems(id: string, t: TaskFields): TaskProblem[] {
  const problems: TaskProblem[] = taskEditProblems(t)
  const bad = (field: keyof TaskFields | 'id', message: string) => problems.push({ field, message })
  const title = textProblem(t.title, TASK_LIMITS.title)
  if (title) bad('title', title)
  if (!TASK_STAGES.includes(t.stage)) bad('stage', 'Choose a stage from the list.')
  if (!TASK_REQUIREMENTS.includes(t.requirement)) bad('requirement', 'Not a known kind of task.')
  if (t.origin === 'custom') {
    if (!CUSTOM_TASK_ID_PATTERN.test(id)) bad('id', 'Not a valid task.')
    if (t.roadmapId !== null || t.templateItemId !== null || t.templateHash !== null) bad('origin', 'Not a valid task.')
    if (t.requirement !== 'personal') bad('requirement', 'Your own tasks are personal.')
    if (t.needsReview) bad('needsReview', 'Not a valid task.')
    const description = t.description === null ? null : textProblem(t.description, TASK_LIMITS.description)
    if (description) bad('description', description)
  } else if (t.origin === 'template') {
    const ok =
      t.roadmapId !== null &&
      TEMPLATE_ID_PATTERN.test(t.roadmapId) &&
      t.templateItemId !== null &&
      PUBLIC_ID_PATTERN.test(t.templateItemId) &&
      t.templateHash !== null &&
      TEMPLATE_HASH_PATTERN.test(t.templateHash) &&
      id === templateTaskId(t.roadmapId, t.templateItemId)
    if (!ok) bad('id', 'Not a valid task.')
    if (t.requirement === 'personal') bad('requirement', 'Template tasks come with the checklist’s own label.')
    if (t.description !== null) bad('description', 'Template tasks show the checklist’s own description.')
  } else bad('origin', 'Not a valid task.')
  return problems
}

/** Checks a roadmap, the way firestore.rules does. */
export function roadmapProblems(id: string, r: RoadmapFields): string[] {
  const problems: string[] = []
  if (!(TEMPLATE_ID_PATTERN.test(id) && id === r.templateId && id.length <= 40)) problems.push('templateId')
  if (!TEMPLATE_VERSION_PATTERN.test(r.templateVersion)) problems.push('templateVersion')
  if (!PROGRAMMES.includes(r.programme)) problems.push('programme')
  if (!(Number.isInteger(r.applicationYear) && r.applicationYear >= YEAR_RANGE.min && r.applicationYear <= YEAR_RANGE.max)) problems.push('applicationYear')
  if (r.degreeLevel !== null && !LEVELS.includes(r.degreeLevel)) problems.push('degreeLevel')
  if (r.track !== null && !TRACKS.includes(r.track)) problems.push('track')
  if (r.countryCode !== null && !/^[A-Z]{2}$/.test(r.countryCode)) problems.push('countryCode')
  if (!ROADMAP_STATUSES.includes(r.status)) problems.push('status')
  return problems
}
