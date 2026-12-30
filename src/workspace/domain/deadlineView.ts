import type { TimelineEvent } from '../../content/model'
import type { DeadlineFields } from './deadlines'
import { checkOfficial } from './officialDeadlines'
import { OFFICIAL_TIMELINES } from './officialDates'
import { deviceTimeZone, timeZoneLabel } from './profileForm'
import { daysBetween, instantOf, isKnownTimeZone, KOREA_TIME_ZONE, longDate, todayIn, wallClock } from './zonedTime'

/**
 * How My deadlines and a deadline's page read a deadline (PRD §11; docs/phase-2/stage-4-plan.md D45, D56): when it is
 * due, whether it is still ahead, its date in its own zone and in the person's, the list's groups and counts, and
 * whether an official one still matches the app's timeline. Pure: the clock is passed in (milliseconds since 1970).
 */

/** What a deadline needs to say when it is due. */
export type DueParts = Pick<DeadlineFields, 'dueDate' | 'dueTime' | 'timezone'>

/** What the list needs of a deadline. */
export type DeadlineLike = DueParts & Pick<DeadlineFields, 'status' | 'kind' | 'title'> & { id: string }

/** The deadline's last moment: its time in its zone, or the end of its day there when it has no time (D56). */
export function dueInstant(d: DueParts): number {
  return instantOf(d.dueDate, d.dueTime, d.timezone)
}

/**
 * Where a deadline stands: an active one is upcoming, due today (in its own zone) or passed; one marked done or
 * dismissed is that, whatever its date.
 */
export type DeadlineState = 'upcoming' | 'today' | 'passed' | 'done' | 'dismissed'

export function deadlineState(d: DueParts & Pick<DeadlineFields, 'status'>, now: number): DeadlineState {
  if (d.status === 'completed') return 'done'
  if (d.status === 'dismissed') return 'dismissed'
  if (now > dueInstant(d)) return 'passed'
  return todayIn(d.timezone, now) === d.dueDate ? 'today' : 'upcoming'
}

/**
 * The person's time zone: the profile's when this browser knows it, else this device's, else UTC. A zone saved on
 * another device can be one this browser doesn't have, and Intl would fail on it.
 */
export function personTimeZone(profileZone: string | null, device: string | null = deviceTimeZone()): string {
  if (profileZone !== null && isKnownTimeZone(profileZone)) return profileZone
  if (device !== null && isKnownTimeZone(device)) return device
  return 'UTC'
}

/** A zone as written after a time: "Korea time (KST)" for Korea, as GKS dates are given; else its name in brackets. */
export function zoneText(timeZone: string): string {
  return timeZone === KOREA_TIME_ZONE ? 'Korea time (KST)' : `(${timeZoneLabel(timeZone)})`
}

/** A zone as a short name for details: "Korea time (Asia/Seoul)", "Asia/Kolkata". */
export function zoneName(timeZone: string): string {
  return timeZone === KOREA_TIME_ZONE ? 'Korea time (Asia/Seoul)' : timeZoneLabel(timeZone)
}

/** When it is due, in its own zone: "15 January 2027", or "29 December 2026, 18:00 Korea time (KST)". */
export function dueText(d: DueParts): string {
  if (d.dueTime === null) return longDate(d.dueDate)
  return `${longDate(d.dueDate)}, ${d.dueTime} ${zoneText(d.timezone)}`
}

/** "29 December" (with the year only when it is not `year`). */
function dayMonth(date: string, year: string): string {
  const text = longDate(date)
  return date.slice(0, 4) === year ? text.slice(0, -5) : text
}

/**
 * The same moment on the person's clock, when it reads differently there (as Phase 1's EventTime does for Korea
 * time): "Your time: 29 December, 14:30". A whole-day deadline ends at midnight in its own zone, which is earlier or
 * later elsewhere: "Your time: until 15 January, 20:29". Null when the person's clock shows the same.
 */
export function yourTimeText(d: DueParts, personZone: string): string | null {
  if (personZone === d.timezone || !isKnownTimeZone(personZone) || !isKnownTimeZone(d.timezone)) return null
  const at = dueInstant(d)
  const theirs = wallClock(at, d.timezone)
  const yours = wallClock(at, personZone)
  if (theirs.date === yours.date && theirs.time === yours.time) return null
  const when = `${dayMonth(yours.date, d.dueDate.slice(0, 4))}, ${yours.time}`
  return d.dueTime === null ? `Your time: until ${when}` : `Your time: ${when}`
}

/** Days from today (in the deadline's zone) to its date: 0 today, negative once the date has gone. */
export function daysLeft(d: DueParts, now: number): number {
  return daysBetween(todayIn(d.timezone, now), d.dueDate)
}

/** A short line on how close it is: "Due today", "Tomorrow", "In 5 days", "Overdue"; null when done or dismissed. */
export function closenessText(d: DueParts & Pick<DeadlineFields, 'status'>, now: number): string | null {
  const state = deadlineState(d, now)
  if (state === 'done' || state === 'dismissed') return null
  if (state === 'passed') return 'Overdue'
  if (state === 'today') return 'Due today'
  const days = daysLeft(d, now)
  return days === 1 ? 'Tomorrow' : `In ${days} days`
}

/** Soonest first; the same moment by title. */
export function sortDeadlines<T extends DeadlineLike>(deadlines: readonly T[]): T[] {
  return [...deadlines].sort((a, b) => dueInstant(a) - dueInstant(b) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id))
}

/** How many days ahead "This week" reaches (today and the next seven days). */
export const THIS_WEEK_DAYS = 7

export interface DeadlineGroups<T> {
  /** Active and passed. */
  overdue: T[]
  /** Active, due today or within THIS_WEEK_DAYS. */
  thisWeek: T[]
  /** Active, due later. */
  later: T[]
  /** Done or dismissed. */
  closed: T[]
}

/** The list's groups, each soonest first. */
export function groupDeadlines<T extends DeadlineLike>(deadlines: readonly T[], now: number): DeadlineGroups<T> {
  const groups: DeadlineGroups<T> = { overdue: [], thisWeek: [], later: [], closed: [] }
  for (const d of sortDeadlines(deadlines)) {
    const state = deadlineState(d, now)
    if (state === 'done' || state === 'dismissed') groups.closed.push(d)
    else if (state === 'passed') groups.overdue.push(d)
    else if (daysLeft(d, now) <= THIS_WEEK_DAYS) groups.thisWeek.push(d)
    else groups.later.push(d)
  }
  return groups
}

/** Plain counts for the tiles (never a score): active deadlines, active official ones, and active ones overdue. */
export function deadlineCounts(deadlines: readonly DeadlineLike[], now: number): { active: number; official: number; overdue: number } {
  const active = deadlines.filter((d) => d.status === 'active')
  return {
    active: active.length,
    official: active.filter((d) => d.kind === 'official').length,
    overdue: active.filter((d) => deadlineState(d, now) === 'passed').length,
  }
}

/** Whether an official deadline still matches the app's timeline, with the old and new dates written out (D45). */
export type OfficialView =
  | { kind: 'not-official' }
  | { kind: 'same'; event: TimelineEvent }
  | { kind: 'changed'; event: TimelineEvent; dueDate: string; dueTime: string | null; from: string; to: string }
  | { kind: 'removed' }

export function officialView(
  d: Pick<DeadlineFields, 'kind' | 'eventId' | 'dueDate' | 'dueTime' | 'timezone'>,
  timelines: readonly TimelineEvent[] = OFFICIAL_TIMELINES,
): OfficialView {
  const check = checkOfficial(d, timelines)
  if (check.kind !== 'changed') return check
  return {
    ...check,
    from: dueText(d),
    to: dueText({ dueDate: check.dueDate, dueTime: check.dueTime, timezone: KOREA_TIME_ZONE }),
  }
}
