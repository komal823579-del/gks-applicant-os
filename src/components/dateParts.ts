import { parseYmd } from '../domain/dates'

/** The parts of a date picked from Day, Month and Year lists (src/components/DateSelect.tsx). */

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

/** Short month names for the Month list, so it fits beside Day and Year on the narrowest phones (320 px). */
export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const

export interface DateParts {
  day: string
  month: string
  year: string
}

const EMPTY: DateParts = { day: '', month: '', year: '' }

/** The three lists' choices for a stored value ('' for each list when there is none). */
export function splitDate(value: string): DateParts {
  const parsed = parseYmd(value)
  return parsed ? { day: String(parsed.d), month: String(parsed.m), year: String(parsed.y) } : EMPTY
}

export type DatePartsState = 'empty' | 'partial' | 'impossible' | 'complete'

/** What the three choices make: nothing, part of a date, a date that doesn't exist, or a date (YYYY-MM-DD). */
export function joinDate(parts: DateParts): { state: DatePartsState; value: string } {
  const filled = [parts.day, parts.month, parts.year].filter(Boolean).length
  if (filled === 0) return { state: 'empty', value: '' }
  if (filled < 3) return { state: 'partial', value: '' }
  const value = `${parts.year.padStart(4, '0')}-${parts.month.padStart(2, '0')}-${parts.day.padStart(2, '0')}`
  return parseYmd(value) ? { state: 'complete', value } : { state: 'impossible', value: '' }
}

/** Years from `from` to `to` (inclusive), in the order asked for. */
export function yearList(from: number, to: number, order: 'newest-first' | 'oldest-first'): number[] {
  const years: number[] = []
  for (let y = from; y <= to; y++) years.push(y)
  return order === 'newest-first' ? years.reverse() : years
}
