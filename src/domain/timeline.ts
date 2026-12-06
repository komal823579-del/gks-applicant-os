import type { TimelineEvent, TimelinePhase, TrackId } from '../content/model'
import { eventStatus, sortEvents, type EventStatus } from './dates'

/**
 * Timeline logic (PRD §6.5). Status is always worked out from the current time,
 * so a date that has passed is shown as history and never as an open deadline.
 */

export type TrackFilter = TrackId | 'all'

/** Events for one track; events for every track are always included. */
export function forTrack(events: TimelineEvent[], track: TrackFilter): TimelineEvent[] {
  return track === 'all' ? events : events.filter((e) => e.track === 'all' || e.track === track)
}

export interface TimelineEntry {
  event: TimelineEvent
  status: EventStatus
}

export function withStatus(events: TimelineEvent[], now: Date): TimelineEntry[] {
  return sortEvents(events).map((event) => ({ event, status: eventStatus(event.date, now) }))
}

/** Upcoming or ongoing events, soonest first, optionally limited to some phases. */
export function upcomingEvents(events: TimelineEvent[], now: Date, options: { phases?: TimelinePhase[]; limit?: number } = {}): TimelineEvent[] {
  const { phases, limit } = options
  const list = sortEvents(events).filter((e) => eventStatus(e.date, now) !== 'past' && (!phases || phases.includes(e.phase)))
  return limit === undefined ? list : list.slice(0, limit)
}

export const PHASE_LABELS: Record<TimelinePhase, string> = {
  announcement: 'Announcement',
  application: 'Application',
  'first-round': 'First round',
  'later-rounds': 'Later rounds',
  'final-results': 'Final results',
  'post-selection': 'After selection',
  'pre-departure': 'Before departure',
  arrival: 'Arrival and study',
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/**
 * The spread of day-and-month across years, e.g. "5 and 11 September" or
 * "24 January and 10 February", for describing when past notices appeared.
 * Assumes the dates do not wrap around the new year.
 */
export function dayMonthRange(dates: string[]): string {
  if (!dates.length) throw new Error('No dates')
  const md = dates.map((d) => ({ m: Number(d.slice(5, 7)), d: Number(d.slice(8, 10)) })).sort((a, b) => a.m - b.m || a.d - b.d)
  const first = md[0]
  const last = md[md.length - 1]
  if (first.m === last.m && first.d === last.d) return `${first.d} ${MONTH_NAMES[first.m - 1]}`
  if (first.m === last.m) return `${first.d} and ${last.d} ${MONTH_NAMES[first.m - 1]}`
  return `${first.d} ${MONTH_NAMES[first.m - 1]} and ${last.d} ${MONTH_NAMES[last.m - 1]}`
}
