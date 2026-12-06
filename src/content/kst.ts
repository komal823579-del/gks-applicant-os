import type { EventDate } from './model'

/**
 * Helpers for writing dates in Korea Standard Time (UTC+9), the time zone every
 * GKS deadline is stated in. `display` is always written by hand, close to the
 * official wording, so nothing is reformatted by accident.
 */

const KST = '+09:00'

function assertYmd(ymd: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd) || Number.isNaN(Date.parse(`${ymd}T00:00:00${KST}`))) {
    throw new Error(`Invalid date ${ymd}`)
  }
}

/** A whole day in Korea. */
export function kstDay(ymd: string, display: string): EventDate {
  assertYmd(ymd)
  return { start: `${ymd}T00:00:00${KST}`, end: `${ymd}T23:59:59${KST}`, display, precision: 'day' }
}

/** A moment with a time of day in Korea, e.g. a deadline at 18:00. */
export function kstAt(ymd: string, hhmm: string, display: string): EventDate {
  assertYmd(ymd)
  const iso = `${ymd}T${hhmm}:00${KST}`
  return { start: iso, end: iso, display, precision: 'exact', timed: 'both' }
}

/** A period between two moments in Korea. Days without a time run from 00:00 to 23:59:59. */
export function kstPeriod(
  from: { ymd: string; hhmm?: string },
  to: { ymd: string; hhmm?: string },
  display: string,
  precision: EventDate['precision'] = from.hhmm || to.hhmm ? 'exact' : 'day',
): EventDate {
  assertYmd(from.ymd)
  assertYmd(to.ymd)
  const timed = from.hhmm && to.hhmm ? 'both' : to.hhmm ? 'end' : from.hhmm ? 'start' : undefined
  return {
    start: `${from.ymd}T${from.hhmm ?? '00:00'}:00${KST}`,
    end: to.hhmm ? `${to.ymd}T${to.hhmm}:00${KST}` : `${to.ymd}T23:59:59${KST}`,
    display,
    precision,
    ...(timed && { timed }),
  }
}

/** Only the month is known ("within December 2026"). */
export function kstMonth(ym: string, display: string): EventDate {
  const [y, m] = ym.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const mm = String(m).padStart(2, '0')
  return {
    start: `${y}-${mm}-01T00:00:00${KST}`,
    end: `${y}-${mm}-${String(last).padStart(2, '0')}T23:59:59${KST}`,
    display,
    precision: 'month',
  }
}
