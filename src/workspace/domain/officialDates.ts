import { GKSU_2027_TIMELINE } from '../../content/gksu-2027/timeline'
import type { TimelineEvent, Verification } from '../../content/model'
import { forTrack, upcomingEvents } from '../../domain/timeline'
import type { ProfileFields, Programme } from './profile'

/**
 * The official dates the dashboard may show (docs/phase-2/stage-2-plan.md §6.3, decision D19). They come only from
 * the app's own timelines, and only when they are in the current year's layer, verified, and for the profile's
 * programme, GKS year and track (PRD §7). Nothing is guessed: when nothing matches, the result says why.
 */

/** Every official timeline in the app. A new year's timeline is one more line here. */
export const OFFICIAL_TIMELINES: TimelineEvent[] = [
  ...GKSU_2027_TIMELINE,
]

/**
 * Verified well enough to show as an official date: confirmed in the official text, or in its Korean original.
 * Dates that vary by embassy or university, come from one source only, are not verified or belong to an earlier
 * year are left out.
 */
export const VERIFIED_FOR_DASHBOARD: readonly Verification[] = ['confirmed', 'confirmed-ko']

/** Programme names as NIIED writes them next to the year, e.g. "2027 GKS-U". */
export const PROGRAMME_SHORT: Record<Programme, string> = { 'gks-u': 'GKS-U', 'gks-g': 'GKS-G' }

export type OfficialDates =
  /** No programme or no GKS year in the profile: nothing can be matched. */
  | { kind: 'needs-profile' }
  /** The app has no verified dates for this programme and year (often: the guideline is not out yet). */
  | { kind: 'none-published'; programme: Programme; year: number }
  /** There are verified dates, but every one has passed. */
  | { kind: 'all-past'; programme: Programme; year: number }
  /** Upcoming or ongoing dates, soonest first. */
  | { kind: 'dates'; programme: Programme; year: number; events: TimelineEvent[] }

/**
 * Up to `limit` upcoming or ongoing official dates for the profile, soonest first. Events for one track are left
 * out when the profile has chosen the other one; with no track chosen, both tracks' dates are shown.
 */
export function selectOfficialDates(
  fields: Pick<ProfileFields, 'programme' | 'intendedYear' | 'track'>,
  now: Date,
  limit = 3,
  timelines: readonly TimelineEvent[] = OFFICIAL_TIMELINES,
): OfficialDates {
  const { programme, intendedYear: year, track } = fields
  if (programme === null || year === null) return { kind: 'needs-profile' }
  const verified = timelines.filter(
    (e) => e.program === programme && e.year === year && e.layer === 'current' && VERIFIED_FOR_DASHBOARD.includes(e.verification),
  )
  const forYou = forTrack(verified, track ?? 'all')
  if (forYou.length === 0) return { kind: 'none-published', programme, year }
  const events = upcomingEvents(forYou, now, { limit })
  if (events.length === 0) return { kind: 'all-past', programme, year }
  return { kind: 'dates', programme, year, events }
}
