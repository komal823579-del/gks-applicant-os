import type { EventDate } from '../content/model'

/** Anything with a date, such as a timeline event. */
export interface Dated {
  date: EventDate
}

export type EventStatus = 'past' | 'ongoing' | 'upcoming'

const DAY_MS = 24 * 60 * 60 * 1000

export function eventStatus(date: EventDate, now: Date): EventStatus {
  const start = Date.parse(date.start)
  const end = Date.parse(date.end)
  const t = now.getTime()
  if (t > end) return 'past'
  if (t >= start) return 'ongoing'
  return 'upcoming'
}

export function sortEvents<T extends Dated>(events: T[]): T[] {
  return [...events].sort((a, b) => {
    const byStart = Date.parse(a.date.start) - Date.parse(b.date.start)
    return byStart !== 0 ? byStart : Date.parse(a.date.end) - Date.parse(b.date.end)
  })
}

/** The first event that has not finished yet (ongoing or upcoming), in date order. */
export function nextEvent<T extends Dated>(events: T[], now: Date): T | undefined {
  return sortEvents(events).find((e) => eventStatus(e.date, now) !== 'past')
}

/** Whole days from `now` until `iso` (rounded up). Negative when in the past. */
export function daysUntil(iso: string, now: Date): number {
  return Math.ceil((Date.parse(iso) - now.getTime()) / DAY_MS)
}

export function describeCountdown(event: Dated, now: Date): string {
  const { date } = event
  const status = eventStatus(date, now)
  if (status === 'past') return 'Passed'
  if (status === 'ongoing') {
    if (date.start === date.end) return 'Due now'
    if (date.precision === 'exact') {
      const left = daysUntil(date.end, now)
      return left <= 1 ? 'Under way · ends within a day' : `Under way · ${left} days left`
    }
    return 'Expected any time now'
  }
  const hours = (Date.parse(date.start) - now.getTime()) / (60 * 60 * 1000)
  if (date.precision === 'month' || date.precision === 'approx') {
    if (hours <= 31 * 24) return 'Expected within a month'
    const months = Math.round(hours / 24 / 30)
    return `In about ${months} month${months === 1 ? '' : 's'}`
  }
  if (hours < 24) return 'Within 24 hours'
  const days = Math.round(hours / 24)
  return `In ${days} day${days === 1 ? '' : 's'}`
}

export function userTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

/** Formats an instant in the given time zone, e.g. "Wed 30 Sep 2026, 14:30 GMT+5:30". */
export function formatInstant(iso: string, timeZone: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  }).format(new Date(iso))
}

/** True when the user's zone is not Korea, so showing a converted time adds information. */
export function differsFromKst(timeZone: string, at: string): boolean {
  const fmt = (tz: string) =>
    new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', day: '2-digit' }).format(
      new Date(at),
    )
  return fmt(timeZone) !== fmt('Asia/Seoul')
}

export function formatDay(isoDate: string, locale?: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number)
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  )
}

export function isStale(lastVerified: string, now: Date, afterDays: number): boolean {
  return (now.getTime() - Date.parse(`${lastVerified}T00:00:00+09:00`)) / DAY_MS > afterDays
}

/** Parses a strict YYYY-MM-DD string. Returns null for anything else or impossible dates. */
export function parseYmd(value: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const y = Number(match[1])
  const m = Number(match[2])
  const d = Number(match[3])
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null
  return { y, m, d }
}

export function compareYmd(a: string, b: string): number {
  // Valid YYYY-MM-DD strings compare correctly as text.
  return a < b ? -1 : a > b ? 1 : 0
}

/** Age in completed years on `onDate`, both YYYY-MM-DD. */
export function ageOn(birthDate: string, onDate: string): number {
  const b = parseYmd(birthDate)
  const o = parseYmd(onDate)
  if (!b || !o) throw new Error('Invalid date')
  let age = o.y - b.y
  if (o.m < b.m || (o.m === b.m && o.d < b.d)) age -= 1
  return age
}
