import type { TimelineEvent } from '../../../content/model'
import { describeCountdown, eventStatus } from '../../../domain/dates'
import { PROGRAMME_SHORT, type OfficialDates } from '../../domain/officialDates'

/**
 * How the dashboard draws official dates (docs/phase-2/stage-3-plan.md §7): the calendar chip beside each date and
 * the hero's "next official date" tile. Both only restate the app's verified timeline; neither adds precision it
 * doesn't have.
 */

const KOREA = 'Asia/Seoul'

/**
 * The profile's time zone if this browser knows it, else undefined (the device's own is used then). A zone saved on
 * another device can be one this browser doesn't have, and Intl would throw on it.
 */
export function usableTimeZone(timeZone: string | null): string | undefined {
  if (timeZone === null) return undefined
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone })
    return timeZone
  } catch {
    return undefined
  }
}

/** A calendar chip: a band on top (month, or year) and the main text (day, or month). */
export interface CalendarChip {
  band: string
  main: string
  /** True when the chip shows the end day of a period that is already under way. */
  ends: boolean
}

function part(iso: string, timeZone: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone }).format(new Date(iso))
}

/**
 * The chip for an official date. It shows the start, or the end of a period that is under way (the date that matters
 * now). A date known only to the month ("Within December 2026", "early January") shows the month and year, never a
 * day. A whole day is a day in Korea, as NIIED gives it; a time of day is shown in the person's own zone, like the
 * "Your time" line beside it.
 */
export function calendarChip(event: TimelineEvent, now: Date, timeZone: string): CalendarChip {
  const { date } = event
  const ends = date.start !== date.end && eventStatus(date, now) === 'ongoing'
  const iso = ends ? date.end : date.start
  // A month is the whole span NIIED gave ("within December"): nothing to mark as an end.
  if (date.precision === 'month' || date.precision === 'approx') {
    return { band: part(iso, KOREA, { year: 'numeric' }), main: part(iso, KOREA, { month: 'short' }), ends: false }
  }
  const timed = date.timed ?? (date.precision === 'exact' ? 'both' : undefined)
  const hasTime = timed === 'both' || timed === (ends ? 'end' : 'start')
  const zone = hasTime ? timeZone : KOREA
  return { band: part(iso, zone, { month: 'short' }), main: part(iso, zone, { day: 'numeric' }), ends }
}

/** The hero's official-date tile: a short value and what it stands for. */
export interface DateTile {
  value: string
  label: string
}

/**
 * The next official date that hasn't started yet, as "In 2 days" (the same words as the date list's badges). Without
 * one, the tile says honestly why: no plan details, no verified dates yet, all passed, or only periods under way.
 */
export function nextDateTile(result: OfficialDates, now: Date): DateTile {
  switch (result.kind) {
    case 'needs-profile':
      return { value: 'Add programme and year', label: 'to see official dates' }
    case 'none-published':
      return { value: 'None yet', label: `verified dates for ${result.year} ${PROGRAMME_SHORT[result.programme]}` }
    case 'all-past':
      return { value: 'All passed', label: `official dates for ${result.year} ${PROGRAMME_SHORT[result.programme]}` }
    case 'dates': {
      const next = result.events.find((e) => eventStatus(e.date, now) === 'upcoming')
      if (!next) return { value: 'Under way', label: 'official dates now' }
      return { value: describeCountdown(next, now), label: next.tentative ? 'next official date, tentative' : 'next official date' }
    }
  }
}

/** Today's date (YYYY-MM-DD) in a time zone, to compare with the due dates a person sets. */
export function todayIn(now: Date, timeZone: string | undefined): string {
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone }).format(now)
}
