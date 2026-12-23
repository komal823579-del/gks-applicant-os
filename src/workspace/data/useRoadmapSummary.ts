import { useMemo } from 'react'
import { getTemplate, inRoadmapOrder, isOpen, roadmapCounts } from '../domain/roadmapTemplate'
import { TASK_STAGES, type TaskStage, type TaskStatus } from '../domain/tasks'
import type { StoredRoadmap, StoredTask } from './taskRepository'
import { useRoadmapRecords } from './useRoadmap'

/**
 * Counts from the person's roadmap and tasks, for the dashboard (docs/phase-2/stage-3-plan.md §7): plain counts of
 * what the person has marked, never a score or a percentage of readiness (PRD §20.3). Worked out from the task
 * records each time; never stored (PRD §17.4).
 * It uses the same in-memory records as My roadmap (src/workspace/data/useRoadmap.ts): one read per account.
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

/** The summary of the records as read. Archived tasks are left out of every count and list. */
export function buildRoadmapSummary(roadmap: StoredRoadmap | null, tasks: readonly StoredTask[]): RoadmapSummary {
  const template = roadmap ? getTemplate(roadmap.templateId) : undefined
  const counts = roadmapCounts(tasks, template)
  const open = inRoadmapOrder(
    tasks.filter((t) => t.archivedAt === null && isOpen(t.status)),
    template,
  )
  const dueSoon = open
    .filter((t): t is StoredTask & { dueDate: string } => t.dueDate !== null)
    // Stable sort: tasks due the same day stay in roadmap order.
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0))
    .slice(0, 3)
    .map((t) => ({ id: t.id, title: t.title, dueDate: t.dueDate, status: t.status }))
  return {
    roadmap: roadmap ? { templateId: roadmap.templateId, title: template?.title ?? roadmap.templateId } : null,
    ...counts,
    dueSoon,
    currentStage: TASK_STAGES.find((stage) => open.some((t) => t.stage === stage)) ?? null,
  }
}

export function useRoadmapSummary(uid: string): { load: RoadmapSummaryLoad; reload: () => void } {
  const { load: records, reload } = useRoadmapRecords(uid)
  const load = useMemo((): RoadmapSummaryLoad => {
    if (records.state !== 'loaded') return records
    return { state: 'loaded', summary: buildRoadmapSummary(records.roadmap, records.tasks) }
  }, [records])
  return { load, reload }
}
