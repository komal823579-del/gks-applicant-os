import { LAST_VERIFIED } from '../../content/config'
import { GKSU_2027_CHECKLIST } from '../../content/gksu-2027/checklist'
import type { Applicability, ChecklistItem } from '../../content/model'
import { ROADMAP, ROADMAP_ENTRY } from '../../content/roadmap'
import { applies, audienceLabels, type Audience } from '../../domain/checklist'
import type { ProfileFields, Programme } from './profile'
import type { Priority } from './saved'
import { TASK_STAGES, templateTaskId, type RoadmapFields, type TaskFields, type TaskStage, type TaskStatus } from './tasks'

/**
 * The personal roadmap's template and planning (PRD §9.2, §9.6; docs/phase-2/stage-3-plan.md D25–D30). Pure: no
 * Firebase, no clock unless one is passed in. The roadmap is only ever made from a checklist the app has (the 2027
 * GKS-U Master Checklist): no task, date or status is made up.
 */

/** A template set: a Master Checklist the app has, for one programme and GKS year. */
export interface RoadmapTemplate {
  id: string
  title: string
  programme: Programme
  applicationYear: number
  /** The content date of the checklist (YYYY-MM-DD), kept on the roadmap as `templateVersion`. */
  version: string
  items: readonly ChecklistItem[]
}

export const GKSU_2027_TEMPLATE: RoadmapTemplate = {
  id: 'gksu-2027',
  title: '2027 GKS-U roadmap',
  programme: 'gks-u',
  applicationYear: 2027,
  version: LAST_VERIFIED,
  items: GKSU_2027_CHECKLIST,
}

/** Every template the app has. A new year's checklist is one more line here; none may be invented (D25). */
export const ROADMAP_TEMPLATES: readonly RoadmapTemplate[] = [GKSU_2027_TEMPLATE]

export function getTemplate(id: string): RoadmapTemplate | undefined {
  return ROADMAP_TEMPLATES.find((t) => t.id === id)
}

/** The profile details planning reads. */
export type PlanningProfile = Pick<ProfileFields, 'programme' | 'intendedYear' | 'intendedLevel' | 'track' | 'citizenshipCountry' | 'stage'>

/** The planning details a roadmap keeps (PRD §9.2). */
export type RoadmapDetails = Pick<RoadmapFields, 'degreeLevel' | 'track' | 'countryCode'>

export type TemplateChoice =
  | { kind: 'template'; template: RoadmapTemplate }
  /** The profile has no programme or no GKS year yet. */
  | { kind: 'needs-profile'; missing: ('programme' | 'intendedYear')[] }
  /** The app has no checklist for this programme and year (D25): said honestly, never invented. */
  | { kind: 'no-template'; programme: Programme; year: number }

/** Which template fits the profile (D25). */
export function chooseTemplate(profile: Pick<ProfileFields, 'programme' | 'intendedYear'>, templates: readonly RoadmapTemplate[] = ROADMAP_TEMPLATES): TemplateChoice {
  const missing: ('programme' | 'intendedYear')[] = []
  if (profile.programme === null) missing.push('programme')
  if (profile.intendedYear === null) missing.push('intendedYear')
  if (profile.programme === null || profile.intendedYear === null) return { kind: 'needs-profile', missing }
  const template = templates.find((t) => t.programme === profile.programme && t.applicationYear === profile.intendedYear)
  return template ? { kind: 'template', template } : { kind: 'no-template', programme: profile.programme, year: profile.intendedYear }
}

/** The details a roadmap made now would keep. Only the GKS-U levels decide anything in a GKS-U checklist. */
export function roadmapDetails(profile: Pick<ProfileFields, 'intendedLevel' | 'track' | 'citizenshipCountry'>): RoadmapDetails {
  const level = profile.intendedLevel
  return {
    degreeLevel: level === 'associate' || level === 'bachelor' ? level : null,
    track: profile.track,
    countryCode: profile.citizenshipCountry,
  }
}

/**
 * The audience for Phase 1's `applies()` (src/domain/checklist.ts) from a roadmap's details: an unknown track is
 * "undecided"; only associate and bachelor levels count; India is "IN", any other citizenship "other".
 */
export function audienceOf(details: RoadmapDetails): Audience {
  const level = details.degreeLevel === 'associate' || details.degreeLevel === 'bachelor' ? details.degreeLevel : null
  const country = details.countryCode === null ? null : details.countryCode === 'IN' ? 'IN' : 'other'
  return { track: details.track ?? 'undecided', level, country }
}

/** Shown when no label of Phase 1 names why an item was left out. */
export const GENERIC_LEFT_OUT_REASON = 'Not for your planning details'

/** Which of the three details decide whether an item applies (a list naming every choice decides nothing). */
function deciding(to: Applicability | undefined) {
  return {
    track: !!to?.tracks && !(to.tracks.includes('embassy') && to.tracks.includes('university')),
    level: !!to?.levels && !(to.levels.includes('associate') && to.levels.includes('bachelor')),
    // Only India is ever listed: a citizen of any other country is never in the list.
    country: !!to?.countries && to.countries.length > 0,
  }
}

export type ItemFit =
  /** Becomes a task. `needsReview` when a detail that decides it is missing; `reasons` names whom it is for. */
  | { kind: 'task'; needsReview: boolean; reasons: string[] }
  /** Left out: the details show it doesn't apply. `reasons` are Phase 1's labels, e.g. "Embassy Track only". */
  | { kind: 'left-out'; reasons: string[] }

/** Whether a checklist item becomes a task for these details (D26). Missing details never hide an item. */
export function itemFit(item: Pick<ChecklistItem, 'appliesTo'>, audience: Audience): ItemFit {
  const to = item.appliesTo
  const d = deciding(to)
  if (!applies(to, audience)) {
    const reasons: string[] = []
    if (d.track && audience.track !== 'undecided' && !to!.tracks!.includes(audience.track)) reasons.push(...audienceLabels({ tracks: to!.tracks }))
    if (d.level && audience.level !== null && !to!.levels!.includes(audience.level)) reasons.push(...audienceLabels({ levels: to!.levels }))
    if (d.country && audience.country !== null && (audience.country === 'other' || !to!.countries!.includes(audience.country)))
      reasons.push(...audienceLabels({ countries: to!.countries }))
    return { kind: 'left-out', reasons: reasons.length > 0 ? reasons : [GENERIC_LEFT_OUT_REASON] }
  }
  const reasons: string[] = []
  if (d.track && audience.track === 'undecided') reasons.push(...audienceLabels({ tracks: to!.tracks }))
  if (d.level && audience.level === null) reasons.push(...audienceLabels({ levels: to!.levels }))
  if (d.country && audience.country === null) reasons.push(...audienceLabels({ countries: to!.countries }))
  const needsReview = (d.track && audience.track === 'undecided') || (d.level && audience.level === null) || (d.country && audience.country === null)
  return { kind: 'task', needsReview, reasons }
}

// --- Fingerprints ---------------------------------------------------------------------------------------------------

/** Text with object keys sorted, so the same value always gives the same text. */
function stableText(value: unknown): string {
  if (value === undefined || value === null) return 'null'
  if (Array.isArray(value)) return `[${value.map(stableText).join(',')}]`
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    const keys = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort()
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableText(record[key])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

/** FNV-1a, 32 bits, over the UTF-8 bytes: 8 lower-case hexadecimal digits. */
function fnv1a(text: string): string {
  let hash = 0x811c9dc5
  for (const byte of new TextEncoder().encode(text)) {
    hash ^= byte
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

const sorted = (list: readonly string[] | undefined) => (list && list.length > 0 ? [...list].sort() : null)

/**
 * A fingerprint of what an item says and whom it is for (D30): the same item always gives the same 8 hexadecimal
 * digits, and any change to its meaningful fields gives new ones. Lists whose order means nothing are sorted first,
 * and an empty list counts as none, so reordering sources or writing `appliesTo: {}` is not a change.
 */
export function itemHash(item: ChecklistItem): string {
  const to = item.appliesTo
  const appliesTo = to ? { programs: sorted(to.programs), levels: sorted(to.levels), tracks: sorted(to.tracks), countries: sorted(to.countries) } : null
  const hasAudience = appliesTo !== null && Object.values(appliesTo).some((v) => v !== null)
  return fnv1a(
    stableText({
      title: item.title,
      description: item.description,
      category: item.category,
      stage: item.stage,
      requirement: item.requirement,
      condition: item.condition ?? null,
      appliesTo: hasAudience ? appliesTo : null,
      dependencies: sorted(item.dependencies),
      documentId: item.documentId ?? null,
      eventId: item.eventId ?? null,
      sourceIds: sorted(item.sourceIds),
      trust: item.trust,
    }),
  )
}

// --- Planning --------------------------------------------------------------------------------------------------------

/** The task a template item becomes (D26): nothing personal is set; every task starts "Not started". */
export function taskFromItem(template: RoadmapTemplate, item: ChecklistItem, needsReview: boolean): TaskFields {
  return {
    roadmapId: template.id,
    templateItemId: item.id,
    templateHash: itemHash(item),
    origin: 'template',
    title: item.title,
    description: null,
    stage: item.stage,
    requirement: item.requirement,
    needsReview,
    status: 'not-started',
    priority: null,
    startDate: null,
    dueDate: null,
    notApplicableReason: null,
    privateNote: null,
  }
}

export interface PlannedTask {
  id: string
  item: ChecklistItem
  fields: TaskFields
  /** Whom the item is for, when a detail that decides it is missing. */
  reasons: string[]
}

export interface LeftOutItem {
  item: ChecklistItem
  reasons: string[]
}

export interface RoadmapPlan {
  template: RoadmapTemplate
  roadmap: RoadmapFields
  /** In checklist order. */
  tasks: PlannedTask[]
  leftOut: LeftOutItem[]
}

/** The roadmap and tasks a profile gives with this template (PRD §19.3). The same input always gives the same plan. */
export function planRoadmap(template: RoadmapTemplate, profile: Pick<ProfileFields, 'intendedLevel' | 'track' | 'citizenshipCountry'>): RoadmapPlan {
  const details = roadmapDetails(profile)
  const audience = audienceOf(details)
  const tasks: PlannedTask[] = []
  const leftOut: LeftOutItem[] = []
  for (const item of template.items) {
    const fit = itemFit(item, audience)
    if (fit.kind === 'left-out') leftOut.push({ item, reasons: fit.reasons })
    else tasks.push({ id: templateTaskId(template.id, item.id), item, fields: taskFromItem(template, item, fit.needsReview), reasons: fit.reasons })
  }
  return {
    template,
    roadmap: {
      templateId: template.id,
      templateVersion: template.version,
      programme: template.programme,
      applicationYear: template.applicationYear,
      ...details,
      status: 'active',
    },
    tasks,
    leftOut,
  }
}

/** How many items were left out for each reason, in the order the reasons first come up. */
export function leftOutByReason(leftOut: readonly LeftOutItem[]): { reason: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const { reasons } of leftOut) for (const reason of reasons) counts.set(reason, (counts.get(reason) ?? 0) + 1)
  return [...counts].map(([reason, count]) => ({ reason, count }))
}

// --- Stages ----------------------------------------------------------------------------------------------------------

export const STAGE_TITLES = Object.fromEntries(ROADMAP.map((s) => [s.id, s.title])) as Record<TaskStage, string>

/** "2. Check your eligibility": the stage's number in the public roadmap and its title. */
export function stageLabel(stage: TaskStage): string {
  return `${TASK_STAGES.indexOf(stage) + 1}. ${STAGE_TITLES[stage]}`
}

/** The roadmap stage of the profile's Start Here stage (D28), or null. */
export function entryStage(profileStage: PlanningProfile['stage']): TaskStage | null {
  return profileStage ? ROADMAP_ENTRY[profileStage] : null
}

export interface StageGroup<T> {
  stage: TaskStage
  tasks: T[]
}

/** Tasks grouped by stage, stages in roadmap order, empty stages left out. Keeps the order of `tasks` in each group. */
export function groupByStage<T extends { stage: TaskStage }>(tasks: readonly T[]): StageGroup<T>[] {
  return TASK_STAGES.map((stage) => ({ stage, tasks: tasks.filter((t) => t.stage === stage) })).filter((g) => g.tasks.length > 0)
}

/** The stage group to open first: the person's stage, or the next stage after it that has tasks; else the first open one. */
export function openingStage<T extends { stage: TaskStage; status: TaskStatus }>(groups: readonly StageGroup<T>[], entry: TaskStage | null): TaskStage | null {
  if (entry) {
    const from = TASK_STAGES.indexOf(entry)
    const group = groups.find((g) => TASK_STAGES.indexOf(g.stage) >= from)
    if (group) return group.stage
  }
  return groups.find((g) => g.tasks.some((t) => isOpen(t.status)))?.stage ?? groups[0]?.stage ?? null
}

// --- Stored tasks ----------------------------------------------------------------------------------------------------

/** A task as the app holds it: its fields, its ID, and when it was archived (milliseconds) or null. */
export type TaskRecord = TaskFields & { id: string; archivedAt: number | null; createdAt?: number | null }

/** Still to do: neither completed nor "Not applicable". */
export function isOpen(status: TaskStatus): boolean {
  return status !== 'completed' && status !== 'not-applicable'
}

/** The checklist item a template task was made from, if it is still in the template. */
export function itemOf(task: Pick<TaskFields, 'origin' | 'roadmapId' | 'templateItemId'>, template: RoadmapTemplate | undefined): ChecklistItem | undefined {
  if (task.origin !== 'template' || !template || task.roadmapId !== template.id) return undefined
  return template.items.find((i) => i.id === task.templateItemId)
}

export interface TaskFlags {
  /** The item is no longer in the checklist (template tasks only). */
  removed: boolean
  /** The item changed since the task was made or last reviewed. */
  changed: ChecklistItem | null
  /** The item doesn't apply to the roadmap's details any more: Phase 1's labels for why. */
  noLongerApplies: string[] | null
  /** For a task marked Needs review: whom the item is for, as far as the roadmap's details leave it open. */
  reviewReasons: string[]
  /** Marked Needs review, but the deciding details are now known and it applies. */
  nowApplies: boolean
}

/** What to tell the person about one task (D30), against the template and the roadmap's details. */
export function taskFlags(task: TaskFields, template: RoadmapTemplate | undefined, details: RoadmapDetails | null): TaskFlags {
  const flags: TaskFlags = { removed: false, changed: null, noLongerApplies: null, reviewReasons: [], nowApplies: false }
  if (task.origin !== 'template' || !template || task.roadmapId !== template.id) return flags
  const item = itemOf(task, template)
  if (!item) return { ...flags, removed: true }
  if (task.templateHash !== itemHash(item)) flags.changed = item
  if (details) {
    const fit = itemFit(item, audienceOf(details))
    if (fit.kind === 'left-out') flags.noLongerApplies = fit.reasons
    else if (task.needsReview) {
      flags.reviewReasons = fit.reasons
      flags.nowApplies = !fit.needsReview
    }
  }
  return flags
}

/** Counts that mark something to look at: Needs review, or changed in the checklist. */
export function wantsReview(task: TaskFields, template: RoadmapTemplate | undefined): boolean {
  if (task.needsReview) return true
  const item = itemOf(task, template)
  return !!item && task.templateHash !== itemHash(item)
}

export interface RoadmapCounts {
  /** Tasks not archived. */
  total: number
  completed: number
  /** Required tasks not archived and not "Not applicable", and how many are completed. */
  requiredTotal: number
  requiredCompleted: number
  /** Not archived, and Needs review or changed in the checklist. */
  needsReview: number
}

/** Plain counts of what the person has marked: never a score or a percentage (PRD §20.3). */
export function roadmapCounts(tasks: readonly TaskRecord[], template: RoadmapTemplate | undefined): RoadmapCounts {
  const counts: RoadmapCounts = { total: 0, completed: 0, requiredTotal: 0, requiredCompleted: 0, needsReview: 0 }
  for (const t of tasks) {
    if (t.archivedAt !== null) continue
    counts.total++
    if (t.status === 'completed') counts.completed++
    if (t.requirement === 'required' && t.status !== 'not-applicable') {
      counts.requiredTotal++
      if (t.status === 'completed') counts.requiredCompleted++
    }
    if (wantsReview(t, template)) counts.needsReview++
  }
  return counts
}

// --- Order, filters ------------------------------------------------------------------------------------------------

/**
 * Roadmap order: by stage, then checklist order, then tasks with no item in the checklist (own tasks, and tasks whose
 * item was removed) by when they were made, then by ID. The same tasks always come out in the same order.
 */
export function inRoadmapOrder<T extends TaskRecord>(tasks: readonly T[], template: RoadmapTemplate | undefined): T[] {
  const index = new Map(template ? template.items.map((item, i) => [item.id, i]) : [])
  const position = (t: T) => {
    const i = t.origin === 'template' && template && t.roadmapId === template.id && t.templateItemId !== null ? index.get(t.templateItemId) : undefined
    return i ?? Number.MAX_SAFE_INTEGER
  }
  return [...tasks].sort(
    (a, b) =>
      TASK_STAGES.indexOf(a.stage) - TASK_STAGES.indexOf(b.stage) ||
      position(a) - position(b) ||
      (a.createdAt ?? Number.MAX_SAFE_INTEGER) - (b.createdAt ?? Number.MAX_SAFE_INTEGER) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )
}

export type TaskSort = 'roadmap' | 'due' | 'priority'
export type DueFilter = 'all' | 'overdue' | 'next-30' | 'no-date'

export interface TaskFilters {
  stage: TaskStage | 'all'
  status: TaskStatus | 'all' | 'open'
  priority: Priority | 'none' | 'all'
  due: DueFilter
}

export const NO_FILTERS: TaskFilters = { stage: 'all', status: 'all', priority: 'all', due: 'all' }

/** Today's date on this device, YYYY-MM-DD. */
export function localToday(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** A YYYY-MM-DD date `days` later. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** Overdue: an open task whose due date is before today. */
export function isOverdue(task: Pick<TaskFields, 'status' | 'dueDate'>, today: string): boolean {
  return isOpen(task.status) && task.dueDate !== null && task.dueDate < today
}

/**
 * The tasks that pass the filters (PRD §9.5). Due: "overdue" is open tasks due before today; "next 30 days" is tasks
 * due from today to 30 days ahead; "no date" is tasks without a due date.
 */
export function filterTasks<T extends TaskRecord>(tasks: readonly T[], f: TaskFilters, today: string): T[] {
  const until = addDays(today, 30)
  return tasks.filter((t) => {
    if (f.stage !== 'all' && t.stage !== f.stage) return false
    if (f.status === 'open' ? !isOpen(t.status) : f.status !== 'all' && t.status !== f.status) return false
    if (f.priority === 'none' ? t.priority !== null : f.priority !== 'all' && t.priority !== f.priority) return false
    switch (f.due) {
      case 'overdue':
        return isOverdue(t, today)
      case 'next-30':
        return t.dueDate !== null && t.dueDate >= today && t.dueDate <= until
      case 'no-date':
        return t.dueDate === null
      default:
        return true
    }
  })
}

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

/** Sorted copy: roadmap order, due date (soonest first, no date last) or priority (high first, none last). */
export function sortTasks<T extends TaskRecord>(tasks: readonly T[], sort: TaskSort, template: RoadmapTemplate | undefined): T[] {
  const ordered = inRoadmapOrder(tasks, template)
  if (sort === 'roadmap') return ordered
  const rank = new Map(ordered.map((t, i) => [t.id, i]))
  const key = (t: T): number | string => (sort === 'due' ? (t.dueDate ?? '9999-99-99') : t.priority === null ? 3 : PRIORITY_RANK[t.priority])
  return [...ordered].sort((a, b) => {
    const ka = key(a)
    const kb = key(b)
    return ka < kb ? -1 : ka > kb ? 1 : rank.get(a.id)! - rank.get(b.id)!
  })
}

// --- Changes since the roadmap was made ------------------------------------------------------------------------------

export interface DetailChange {
  field: keyof RoadmapDetails
  from: string | null
  to: string | null
}

export interface RoadmapDiff<T extends TaskRecord> {
  /** Checklist items with no task that apply to the roadmap's details: offered to add. */
  newItems: PlannedTask[]
  /** Tasks whose item changed: "Changed in the checklist" until the person reviews it. */
  changed: { task: T; item: ChecklistItem }[]
  /** Tasks whose item is no longer in the checklist: "No longer in the checklist", may be archived. */
  removed: T[]
  /** Open tasks whose item no longer applies to the roadmap's details: flagged, Not applicable suggested. */
  noLongerApplies: { task: T; item: ChecklistItem; reasons: string[] }[]
  /** Tasks marked Needs review whose deciding details are now known, and that apply. */
  nowApplies: { task: T; item: ChecklistItem }[]
  /** The profile's details differ from the roadmap's ("Update my roadmap"); only when programme and year match. */
  detailChanges: DetailChange[]
  /** The profile now names another programme or GKS year: the roadmap stays as it is. */
  otherPlan: { programme: Programme | null; year: number | null } | null
}

/** Whether there is anything to show in the Changes card. */
export function hasChanges(diff: RoadmapDiff<TaskRecord>): boolean {
  return (
    diff.newItems.length + diff.changed.length + diff.removed.length + diff.noLongerApplies.length + diff.nowApplies.length + diff.detailChanges.length > 0 ||
    diff.otherPlan !== null
  )
}

/**
 * What changed since the roadmap was made (D30), between the stored tasks, the current template and the roadmap's
 * details; the profile only says whether the roadmap's details are behind. Nothing here changes a task: each change
 * is offered for the person to accept. Archived tasks are left alone (and their items are not offered again).
 */
export function diffRoadmap<T extends TaskRecord>(
  template: RoadmapTemplate,
  roadmap: RoadmapFields,
  tasks: readonly T[],
  profile: PlanningProfile | null,
): RoadmapDiff<T> {
  const details: RoadmapDetails = { degreeLevel: roadmap.degreeLevel, track: roadmap.track, countryCode: roadmap.countryCode }
  const audience = audienceOf(details)
  const mine = tasks.filter((t) => t.origin === 'template' && t.roadmapId === template.id)
  const have = new Set(mine.map((t) => t.templateItemId))
  const diff: RoadmapDiff<T> = { newItems: [], changed: [], removed: [], noLongerApplies: [], nowApplies: [], detailChanges: [], otherPlan: null }

  for (const item of template.items) {
    if (have.has(item.id)) continue
    const fit = itemFit(item, audience)
    if (fit.kind === 'task') diff.newItems.push({ id: templateTaskId(template.id, item.id), item, fields: taskFromItem(template, item, fit.needsReview), reasons: fit.reasons })
  }
  for (const task of inRoadmapOrder(mine, template)) {
    if (task.archivedAt !== null) continue
    const flags = taskFlags(task, template, details)
    if (flags.removed) {
      diff.removed.push(task)
      continue
    }
    const item = itemOf(task, template)!
    if (flags.changed) diff.changed.push({ task, item })
    if (flags.noLongerApplies && isOpen(task.status)) diff.noLongerApplies.push({ task, item, reasons: flags.noLongerApplies })
    if (flags.nowApplies) diff.nowApplies.push({ task, item })
  }

  if (profile) {
    const programmeDiffers = profile.programme !== null && profile.programme !== roadmap.programme
    const yearDiffers = profile.intendedYear !== null && profile.intendedYear !== roadmap.applicationYear
    if (programmeDiffers || yearDiffers) diff.otherPlan = { programme: profile.programme, year: profile.intendedYear }
    else if (profile.programme === roadmap.programme && profile.intendedYear === roadmap.applicationYear) {
      const now = roadmapDetails(profile)
      for (const field of ['degreeLevel', 'track', 'countryCode'] as const)
        if (now[field] !== details[field]) diff.detailChanges.push({ field, from: details[field], to: now[field] })
    }
  }
  return diff
}
