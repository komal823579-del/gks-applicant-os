import type { TimelineEvent } from '../../content/model'
import { eventStatus } from '../../domain/dates'
import { forTrack } from '../../domain/timeline'
import { officialDeadlineId, type DeadlineFields } from './deadlines'
import { OFFICIAL_TIMELINES, VERIFIED_FOR_DASHBOARD } from './officialDates'
import type { ProfileFields } from './profile'
import { KOREA_TIME_ZONE } from './zonedTime'

/**
 * Official deadlines (docs/phase-2/stage-4-plan.md D45): which of the app's timeline events a person may follow as a
 * deadline, the deadline an event gives, and whether a followed one still matches the timeline. Pure: the clock is
 * passed in. Shared by My deadlines and the reminders.
 */

/** A deadline needs a day: events known only to the month ("within January") or roughly ("early March") can't be one. */
export function hasDay(event: TimelineEvent): boolean {
  return event.date.precision === 'day' || event.date.precision === 'exact'
}

/**
 * The date and time (Korea time) an event gives a deadline: the event's last moment. A whole day has no time; a period
 * ends on its last day, at its official time if it has one ("until 23 December, 18:00").
 */
export function eventDue(event: TimelineEvent): { dueDate: string; dueTime: string | null } {
  const end = event.date.end
  const dueDate = end.slice(0, 10)
  const time = end.slice(11, 16)
  const wholeDay = end.slice(11, 19) === '23:59:59'
  return { dueDate, dueTime: wholeDay ? null : time }
}

/**
 * The events the person may add as official deadlines (D45): in the app's verified timeline for the profile's
 * programme, GKS year and track (both tracks when none is chosen), not passed, with a day. Soonest first.
 */
export function officialChoices(
  profile: Pick<ProfileFields, 'programme' | 'intendedYear' | 'track'>,
  now: Date,
  timelines: readonly TimelineEvent[] = OFFICIAL_TIMELINES,
): TimelineEvent[] {
  if (profile.programme === null || profile.intendedYear === null) return []
  const verified = timelines.filter(
    (e) =>
      e.program === profile.programme &&
      e.year === profile.intendedYear &&
      e.layer === 'current' &&
      VERIFIED_FOR_DASHBOARD.includes(e.verification) &&
      hasDay(e),
  )
  return forTrack(verified, profile.track ?? 'all')
    .filter((e) => eventStatus(e.date, now) !== 'past')
    .sort((a, b) => Date.parse(a.date.end) - Date.parse(b.date.end) || a.id.localeCompare(b.id))
}

/** The deadline an official event gives: its title, date and time in Korea time, first source and whom it applies to. */
export function deadlineFromEvent(event: TimelineEvent): DeadlineFields {
  const { dueDate, dueTime } = eventDue(event)
  return {
    kind: 'official',
    title: event.title,
    description: null,
    dueDate,
    dueTime,
    timezone: KOREA_TIME_ZONE,
    eventId: event.id,
    sourceId: event.sourceIds[0] ?? null,
    programme: event.program,
    applicationYear: event.year,
    track: event.track === 'all' ? null : event.track,
    countryCode: null,
    institutionId: null,
    relatedTaskId: null,
    relatedDocumentId: null,
    status: 'active',
    reminderEnabled: true,
  }
}

/** The ID an official deadline for this event has. */
export function deadlineIdForEvent(event: TimelineEvent): string {
  return officialDeadlineId(event.id)
}

export type OfficialCheck =
  /** Not an official deadline. */
  | { kind: 'not-official' }
  /** The timeline still gives the date and time the deadline has. */
  | { kind: 'same'; event: TimelineEvent }
  /** The timeline now gives another date or time (PRD §11.3: mark for review). */
  | { kind: 'changed'; event: TimelineEvent; dueDate: string; dueTime: string | null }
  /** The event is no longer in the app's verified timeline, or no longer has a day. */
  | { kind: 'removed' }

/** Whether an official deadline still matches the app's timeline. */
export function checkOfficial(
  deadline: Pick<DeadlineFields, 'kind' | 'eventId' | 'dueDate' | 'dueTime'>,
  timelines: readonly TimelineEvent[] = OFFICIAL_TIMELINES,
): OfficialCheck {
  if (deadline.kind !== 'official' || deadline.eventId === null) return { kind: 'not-official' }
  const event = timelines.find((e) => e.id === deadline.eventId)
  if (!event || !VERIFIED_FOR_DASHBOARD.includes(event.verification) || !hasDay(event)) return { kind: 'removed' }
  const due = eventDue(event)
  if (due.dueDate === deadline.dueDate && due.dueTime === deadline.dueTime) return { kind: 'same', event }
  return { kind: 'changed', event, ...due }
}
