import type { Cycle, TimelineEvent, TrackId } from '../content/types'
import { sortEvents } from '../../domain/dates'

/** Events relevant to the applicant's track. Undecided applicants see everything. */
export function eventsForTrack(cycle: Cycle, track: TrackId | 'undecided'): TimelineEvent[] {
  const events = track === 'undecided' ? cycle.timeline : cycle.timeline.filter((e) => e.track === 'all' || e.track === track)
  return sortEvents(events)
}

export const TRACK_LABELS: Record<TrackId | 'undecided' | 'all', string> = {
  embassy: 'Embassy Track',
  university: 'University Track',
  undecided: 'Track not chosen',
  all: 'All applicants',
}
