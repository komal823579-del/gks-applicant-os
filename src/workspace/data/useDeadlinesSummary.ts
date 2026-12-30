import { useMemo } from 'react'
import type { TimelineEvent } from '../../content/model'
import { useNow } from '../../pwa/usePwa'
import type { DeadlineKind } from '../domain/deadlines'
import { deadlineDue, inDays } from '../domain/reminderPlan'
import { daysBetween, instantOf, KOREA_TIME_ZONE, longDate, todayIn, wallClock, zoneShortName } from '../domain/zonedTime'
import type { StoredDeadline } from './deadlineRepository'
import { useDeadlineRecords } from './useDeadlines'

/**
 * Counts from the person's deadlines and milestones, for the Overview (docs/phase-2/stage-4-plan.md §3), and the next
 * ones to come. Worked out from the deadline records each time; never stored. It uses the same in-memory records as
 * My deadlines (src/workspace/data/useDeadlines.ts).
 */
export interface UpcomingDeadline {
  id: string
  title: string
  kind: DeadlineKind
  /** "Due today", "Due in 12 days" (days in the person's zone). */
  dueText: string
  /** "23 December 2026, 18:00 Korea time": the date and time in the deadline's own zone. */
  when: string
  /** An official deadline whose date the app's timeline has changed: `when` is the timeline's new date. */
  changed: boolean
}

export interface DeadlinesSummary {
  /** Every deadline and milestone kept, whatever its status. */
  total: number
  /** Deadlines and milestones that are Active. */
  active: number
  /** Of those, official ones. */
  officialActive: number
  /** Active ones whose moment has passed. */
  overdue: number
  /** The next active ones still to come, soonest first, at most 3. */
  upcoming: UpcomingDeadline[]
}

export type DeadlinesSummaryLoad = { state: 'loading' } | { state: 'error'; message: string } | { state: 'loaded'; summary: DeadlinesSummary }

export const EMPTY_DEADLINES_SUMMARY: DeadlinesSummary = { total: 0, active: 0, officialActive: 0, overdue: 0, upcoming: [] }

function dueAt(dueDate: string, dueTime: string | null, timeZone: string): number | null {
  try {
    return instantOf(dueDate, dueTime, timeZone)
  } catch {
    return null
  }
}

/** The summary of the deadlines as read, at `now` (milliseconds), with days counted in `zone`. */
export function buildDeadlinesSummary(deadlines: readonly StoredDeadline[], now: number, zone: string, timelines?: readonly TimelineEvent[]): DeadlinesSummary {
  const today = todayIn(zone, now)
  const active = deadlines.filter((d) => d.status === 'active')
  const timed = active.flatMap((d) => {
    const due = deadlineDue(d, timelines)
    const at = dueAt(due.dueDate, due.dueTime, d.timezone)
    return at === null ? [] : [{ d, due, at }]
  })
  const upcoming = timed
    .filter((t) => t.at > now)
    .sort((a, b) => a.at - b.at || a.d.title.localeCompare(b.d.title))
    .slice(0, 3)
    .map(({ d, due, at }) => ({
      id: d.id,
      title: d.title,
      kind: d.kind,
      dueText: inDays(daysBetween(today, wallClock(at, zone).date), 'Due'),
      when: `${longDate(due.dueDate)}${due.dueTime ? `, ${due.dueTime} ${d.timezone === KOREA_TIME_ZONE ? 'Korea time' : zoneShortName(d.timezone, at)}` : ''}`,
      changed: due.changed,
    }))
  return {
    total: deadlines.length,
    active: active.length,
    officialActive: active.filter((d) => d.kind === 'official').length,
    overdue: timed.filter((t) => t.at <= now).length,
    upcoming,
  }
}

/** The summary for this account, with days counted in `zone` (the profile's, else the device's). */
export function useDeadlinesSummary(uid: string, zone: string): { load: DeadlinesSummaryLoad; reload: () => void } {
  const { load: records, reload } = useDeadlineRecords(uid)
  const now = useNow()
  const load = useMemo((): DeadlinesSummaryLoad => {
    if (records.state !== 'loaded') return records
    return { state: 'loaded', summary: buildDeadlinesSummary(records.records, now.getTime(), zone) }
  }, [records, now, zone])
  return { load, reload }
}
