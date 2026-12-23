import type { SavedStatus } from '../domain/saved'

/**
 * Counts of the person's saved universities and departments, for the dashboard (docs/phase-2/stage-3-plan.md §7).
 * Worked out from the saved records each time; never stored (PRD §17.4).
 *
 * STUB written with the Stage 3 foundation: the saved-universities work replaces the body of useSavedSummary and
 * keeps these types.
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

export function useSavedSummary(uid: string): { load: SavedSummaryLoad; reload: () => void } {
  void uid
  return { load: { state: 'loaded', summary: EMPTY_SAVED_SUMMARY }, reload: () => {} }
}
