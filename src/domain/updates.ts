import type { TimelineEvent, Update, UpdateType } from '../content/model'
import { eventStatus, type EventStatus } from './dates'

export type ProgramFilter = 'any' | 'gks-u' | 'gks-g' | 'general'
export type TypeFilter = 'any' | UpdateType

export interface UpdateFilters {
  program: ProgramFilter
  type: TypeFilter
}

export const NO_FILTERS: UpdateFilters = { program: 'any', type: 'any' }

/** Updates matching the filters, newest first. "general" means notices for every programme. */
export function filterUpdates<T extends Update>(updates: readonly T[], filters: UpdateFilters): T[] {
  return updates
    .filter((u) => {
      if (filters.program === 'general' && u.program !== 'all') return false
      if ((filters.program === 'gks-u' || filters.program === 'gks-g') && u.program !== filters.program) return false
      return filters.type === 'any' || u.type === filters.type
    })
    .sort((a, b) => b.publicationDate.localeCompare(a.publicationDate))
}

export interface ExpectedStep {
  event: TimelineEvent
  status: EventStatus
}

/** Announced steps that have no notice yet, with whether their date has passed. Unknown ids are an error. */
export function expectedSteps(events: readonly TimelineEvent[], ids: readonly string[], now: Date): ExpectedStep[] {
  return ids.map((id) => {
    const event = events.find((e) => e.id === id)
    if (!event) throw new Error(`Unknown timeline event ${id}`)
    return { event, status: eventStatus(event.date, now) }
  })
}
