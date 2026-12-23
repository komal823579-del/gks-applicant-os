import { useCallback, useMemo } from 'react'
import type { DepartmentRecord } from '../../content/departments'
import type { SavedStatus } from '../domain/saved'
import { savedName, UNAVAILABLE_DEPARTMENT, UNAVAILABLE_UNIVERSITY } from '../domain/savedView'
import { useSavedList, type SavedEntry, type SavedLists } from './savedStore'
import { useDepartmentData } from './useDepartmentData'

/**
 * Counts of the person's saved universities and departments, for the dashboard (docs/phase-2/stage-3-plan.md §7).
 * Worked out from the saved records each time; never stored (PRD §17.4).
 */
export interface SavedSummary {
  universities: number
  departments: number
  /** Saved universities and departments marked Shortlisted. */
  shortlisted: number
  /** The most recently changed saved entries, newest first, at most 3, with the current public name. */
  recent: { kind: 'university' | 'department'; id: string; name: string; status: SavedStatus }[]
}

export type SavedSummaryLoad = { state: 'loading' } | { state: 'error'; message: string } | { state: 'loaded'; summary: SavedSummary }

export const EMPTY_SAVED_SUMMARY: SavedSummary = { universities: 0, departments: 0, shortlisted: 0, recent: [] }

const RECENT = 3

export const SUMMARY_MESSAGES = {
  departmentsFailed: 'We couldn’t load the department information. Check your connection and try again.',
} as const

/** The entries changed most recently, newest first. */
function mostRecent(lists: SavedLists): SavedEntry[] {
  return [...lists.universities, ...lists.departments].sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id)).slice(0, RECENT)
}

/**
 * The summary of both lists. Names are the current ones from the app's files; an entry no longer in them is named as
 * such, never by a guess. `departments` is needed only when a recent entry is a department.
 */
export function summariseSaved(lists: SavedLists, departments?: ReadonlyMap<string, DepartmentRecord>): SavedSummary {
  return {
    universities: lists.universities.length,
    departments: lists.departments.length,
    shortlisted: [...lists.universities, ...lists.departments].filter((e) => e.status === 'shortlisted').length,
    recent: mostRecent(lists).map((e) => ({
      kind: e.kind,
      id: e.id,
      name: savedName(e, departments) ?? (e.kind === 'university' ? UNAVAILABLE_UNIVERSITY : UNAVAILABLE_DEPARTMENT),
      status: e.status,
    })),
  }
}

export function useSavedSummary(uid: string): { load: SavedSummaryLoad; reload: () => void } {
  const { load: lists, reload: reloadLists } = useSavedList(uid)
  // The department file is large: loaded only when a recent entry is a department, for its current name.
  const needsDepartments = lists.state === 'loaded' && mostRecent(lists).some((e) => e.kind === 'department')
  const { departments, retry } = useDepartmentData(needsDepartments)

  const load = useMemo((): SavedSummaryLoad => {
    if (lists.state !== 'loaded') return lists
    if (!needsDepartments) return { state: 'loaded', summary: summariseSaved(lists) }
    if (departments.state === 'ready') return { state: 'loaded', summary: summariseSaved(lists, departments.byId) }
    if (departments.state === 'error') return { state: 'error', message: SUMMARY_MESSAGES.departmentsFailed }
    return { state: 'loading' }
  }, [lists, needsDepartments, departments])

  const failedDepartments = departments.state === 'error'
  const reload = useCallback(() => {
    if (failedDepartments) retry()
    else reloadLists()
  }, [failedDepartments, retry, reloadLists])

  return { load, reload }
}
