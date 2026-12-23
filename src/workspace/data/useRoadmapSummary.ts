import type { TaskStage, TaskStatus } from '../domain/tasks'

/**
 * Counts from the person's roadmap and tasks, for the dashboard (docs/phase-2/stage-3-plan.md §7): plain counts of
 * what the person has marked, never a score or a percentage of readiness (PRD §20.3). Worked out from the task
 * records each time; never stored (PRD §17.4).
 *
 * STUB written with the Stage 3 foundation: the roadmap work replaces the body of useRoadmapSummary and keeps these
 * types.
 */
export interface RoadmapSummary {
  /** The active roadmap, or null when the person has not created one. */
  roadmap: { templateId: string; title: string } | null
  /** Tasks that are not archived (template and own). */
  total: number
  completed: number
  /** Required tasks (not archived) and how many of them are completed. "Not applicable" is neither. */
  requiredTotal: number
  requiredCompleted: number
  /** Tasks the person should look at: made while a planning detail was missing, or changed in the checklist. */
  needsReview: number
  /** Open tasks with a due date, soonest first, at most 3. */
  dueSoon: { id: string; title: string; dueDate: string; status: TaskStatus }[]
  /** The first stage, in roadmap order, that still has an open task; null when none. */
  currentStage: TaskStage | null
}

export type RoadmapSummaryLoad = { state: 'loading' } | { state: 'error'; message: string } | { state: 'loaded'; summary: RoadmapSummary }

export const EMPTY_ROADMAP_SUMMARY: RoadmapSummary = {
  roadmap: null,
  total: 0,
  completed: 0,
  requiredTotal: 0,
  requiredCompleted: 0,
  needsReview: 0,
  dueSoon: [],
  currentStage: null,
}

export function useRoadmapSummary(uid: string): { load: RoadmapSummaryLoad; reload: () => void } {
  void uid
  return { load: { state: 'loaded', summary: EMPTY_ROADMAP_SUMMARY }, reload: () => {} }
}
