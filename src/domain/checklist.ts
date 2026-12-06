import type { Applicability, ChecklistItem, ChecklistRequirement, RoadmapStage, RoadmapStageId } from '../content/model'
import type { Profile, ProgressStatus } from '../storage/schema'

/** The choices that decide which items apply: track, degree level and country. */
export type Audience = Pick<Profile, 'track' | 'level' | 'country'>

/**
 * The audience for the GKS-U checklist from the user's profile. Graduate
 * levels (master's, doctoral) say nothing about GKS-U items, so they count as
 * "not chosen" rather than excluding the bachelor's items.
 */
export function audienceOf(profile: Profile): Audience {
  const level = profile.level === 'associate' || profile.level === 'bachelor' ? profile.level : null
  return { track: profile.track, level, country: profile.country }
}

/**
 * Whether something applies to the user. A choice the user has not made never
 * excludes an item: it is shown, with a label saying whom it is for.
 */
export function applies(appliesTo: Applicability | undefined, a: Audience): boolean {
  if (!appliesTo) return true
  if (appliesTo.tracks && a.track !== 'undecided' && !appliesTo.tracks.includes(a.track)) return false
  if (appliesTo.levels && a.level !== null && !appliesTo.levels.includes(a.level)) return false
  if (appliesTo.countries && a.country !== null && (a.country === 'other' || !appliesTo.countries.includes(a.country))) return false
  return true
}

/** The item's status for this user: its own status, or "not applicable". */
export function requirementFor(item: Pick<ChecklistItem, 'requirement' | 'appliesTo'>, a: Audience): ChecklistRequirement {
  return applies(item.appliesTo, a) ? item.requirement : 'not-applicable'
}

/** Short labels for whom an item is limited to, e.g. "Embassy Track only". */
export function audienceLabels(appliesTo: Applicability | undefined): string[] {
  if (!appliesTo) return []
  const labels: string[] = []
  if (appliesTo.tracks?.length === 1) labels.push(appliesTo.tracks[0] === 'embassy' ? 'Embassy Track only' : 'University Track only')
  if (appliesTo.levels?.length === 1) labels.push(appliesTo.levels[0] === 'bachelor' ? 'Bachelor’s applicants only' : 'Associate applicants only')
  if (appliesTo.countries?.includes('IN')) labels.push('India only')
  return labels
}

export interface ProgressSummary {
  /** Required items that apply and that the user has not marked "doesn't apply". */
  required: number
  requiredDone: number
  /** Items of any status that the user has marked done or started. */
  done: number
  started: number
}

/**
 * Counts for the progress line (PRD §13.3): plain counts of what the user has
 * marked, never a score or a percentage of readiness. Only Required items that
 * apply are in the "of" count, because conditional, optional and recommended
 * items depend on the user's situation.
 */
export function summarize(items: ChecklistItem[], statuses: Record<string, ProgressStatus>, a: Audience): ProgressSummary {
  const summary: ProgressSummary = { required: 0, requiredDone: 0, done: 0, started: 0 }
  for (const item of items) {
    const status = statuses[item.id] ?? 'todo'
    if (status === 'done') summary.done++
    if (status === 'in-progress') summary.started++
    if (requirementFor(item, a) === 'required' && status !== 'na') {
      summary.required++
      if (status === 'done') summary.requiredDone++
    }
  }
  return summary
}

/**
 * The roadmap stage to show as "next": the first stage not marked done,
 * counting from where the user said they are in Start Here (or from the
 * start), then any earlier stage left unmarked. Null when every stage is done.
 */
export function nextStage(stages: RoadmapStage[], done: Record<string, true>, entry: RoadmapStageId | null): RoadmapStageId | null {
  const start = Math.max(0, entry ? stages.findIndex((s) => s.id === entry) : 0)
  const order = [...stages.slice(start), ...stages.slice(0, start)]
  return order.find((s) => !done[s.id])?.id ?? null
}
