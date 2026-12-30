import { DATE_PATTERN } from './profile'

/**
 * Dates and times in a named time zone (PRD §11.3 "Handle time zones explicitly"; docs/phase-2/stage-4-plan.md §6).
 * Deadlines keep their own zone (official GKS dates are Korea time); reminders count days in the person's zone.
 * Only the browser's Intl is used: no time-zone tables are shipped.
 */

/** HH:MM, 24-hour clock, e.g. 18:00. */
export const TIME_PATTERN = /^([01][0-9]|2[0-3]):[0-5][0-9]$/

/** Korea's zone: every GKS date is stated in Korea time. */
export const KOREA_TIME_ZONE = 'Asia/Seoul'

const MINUTE_MS = 60_000
export const DAY_MS = 86_400_000

/** True when the browser knows this zone name. */
export function isKnownTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone })
    return true
  } catch {
    return false
  }
}

const formatters = new Map<string, Intl.DateTimeFormat>()
function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    formatters.set(timeZone, f)
  }
  return f
}

/** The wall-clock date and time in `timeZone` at the instant `at` (milliseconds since 1970). */
export function wallClock(at: number, timeZone: string): { date: string; time: string; seconds: number } {
  const parts = Object.fromEntries(
    partsFormatter(timeZone)
      .formatToParts(new Date(at))
      .map((p) => [p.type, p.value]),
  )
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}`, seconds: Number(parts.second) }
}

/** Today's date (YYYY-MM-DD) in `timeZone`. */
export function todayIn(timeZone: string, at: number): string {
  return wallClock(at, timeZone).date
}

/** How far `timeZone` is ahead of UTC at the instant `at`, in minutes (Korea: 540; India: 330). */
export function offsetMinutes(timeZone: string, at: number): number {
  const { date, time, seconds } = wallClock(at, timeZone)
  const [y, m, d] = date.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  const asUtc = Date.UTC(y, m - 1, d, h, mi, seconds)
  return Math.round((asUtc - Math.floor(at / 1000) * 1000) / MINUTE_MS)
}

/**
 * The instant of a wall-clock date and time in `timeZone`. With no time, the end of that day (23:59:59.999): a
 * deadline "on 15 January" lasts the whole day. Times skipped by a clock change are moved forward, as clocks do.
 */
export function instantOf(date: string, time: string | null, timeZone: string): number {
  if (!DATE_PATTERN.test(date)) throw new Error(`Invalid date ${date}`)
  if (time !== null && !TIME_PATTERN.test(time)) throw new Error(`Invalid time ${time}`)
  const [y, m, d] = date.split('-').map(Number)
  const [h, mi] = time === null ? [23, 59] : time.split(':').map(Number)
  const extra = time === null ? 59_999 : 0
  const wall = Date.UTC(y, m - 1, d, h, mi) + extra
  // Two passes settle the offset around a clock change.
  let at = wall - offsetMinutes(timeZone, wall) * MINUTE_MS
  at = wall - offsetMinutes(timeZone, at) * MINUTE_MS
  return at
}

/** Whole days from `fromDate` to `toDate`, both YYYY-MM-DD (negative when `toDate` is earlier). */
export function daysBetween(fromDate: string, toDate: string): number {
  const [y1, m1, d1] = fromDate.split('-').map(Number)
  const [y2, m2, d2] = toDate.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY_MS)
}

/** A YYYY-MM-DD date `days` later (or earlier, when negative). */
export function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** "15 January 2027", in English, for a YYYY-MM-DD date. */
export function longDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)))
}

/** The short name of a zone at an instant, e.g. "GMT+9" or "IST", as the browser gives it. */
export function zoneShortName(timeZone: string, at: number): string {
  const part = new Intl.DateTimeFormat('en-GB', { timeZone, timeZoneName: 'short' }).formatToParts(new Date(at)).find((p) => p.type === 'timeZoneName')
  return part?.value ?? timeZone
}
