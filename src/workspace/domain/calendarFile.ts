import { getSource } from '../../content/sources'
import type { SourceId } from '../../content/model'
import type { DeadlineFields } from './deadlines'
import { dueInstant } from './deadlineView'
import { PROGRAMME_SHORT } from './officialDates'
import { shiftDate } from './zonedTime'

/**
 * Calendar files (.ics, RFC 5545) for deadlines (docs/phase-2/stage-4-plan.md D57): made in the browser from the
 * person's own records; nothing is sent anywhere, and nothing stays in sync. A deadline with a time is written as one
 * moment in UTC, so every calendar app shows it at the right time in its own zone; a whole-day deadline is written as
 * that day.
 */

/** What a calendar entry needs of a deadline. */
export type CalendarDeadline = Pick<DeadlineFields, 'kind' | 'title' | 'description' | 'dueDate' | 'dueTime' | 'timezone' | 'sourceId' | 'programme' | 'applicationYear'> & {
  id: string
}

export const CALENDAR_MIME_TYPE = 'text/calendar;charset=utf-8'
/** The file of all active deadlines. */
export const ALL_DEADLINES_FILE = 'gks-deadlines.ics'

/** The file of one deadline. */
export function deadlineFileName(id: string): string {
  return `gks-deadline-${id}.ics`
}

/** Text as an iCalendar TEXT value: backslash, semicolon, comma and line breaks escaped. */
export function escapeText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
}

function octets(char: string): number {
  const code = char.codePointAt(0) ?? 0
  return code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4
}

/**
 * A content line folded to at most 75 octets per line (RFC 5545 §3.1): each further line starts with one space. A
 * character is never split, so multi-byte UTF-8 text stays whole.
 */
export function foldLine(line: string): string {
  const lines: string[] = []
  let current = ''
  let size = 0
  for (const char of line) {
    const n = octets(char)
    if (size + n > 75) {
      lines.push(current)
      current = ' '
      size = 1
    }
    current += char
    size += n
  }
  lines.push(current)
  return lines.join('\r\n')
}

const pad = (n: number) => String(n).padStart(2, '0')

/** A UTC date-time: 20261229T090000Z. */
export function utcStamp(at: number): string {
  const d = new Date(at)
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
}

const compactDate = (date: string) => date.replace(/-/g, '')

/** What an entry says beyond its title: where an official date comes from, or the person's own description. */
export function calendarDescription(d: CalendarDeadline): string | null {
  if (d.kind !== 'official') return d.description
  const edition = d.applicationYear !== null && d.programme !== null ? `${d.applicationYear} ${PROGRAMME_SHORT[d.programme]} ` : ''
  const lines = [`From the app’s ${edition}timeline. Check the official notice.`]
  if (d.sourceId !== null) {
    try {
      const source = getSource(d.sourceId as SourceId)
      lines.push(source.url ? `Source: ${source.short} (${source.url})` : `Source: ${source.short}`)
    } catch {
      // A source the app no longer lists: the entry still says to check the official notice.
    }
  }
  return lines.join('\n')
}

/** One VEVENT's content lines (not folded). */
function eventLines(d: CalendarDeadline, stamp: string): string[] {
  const lines = ['BEGIN:VEVENT', `UID:${d.id}@gks-applicant-os`, `DTSTAMP:${stamp}`]
  lines.push(`SUMMARY:${escapeText(d.kind === 'official' ? `Official: ${d.title}` : d.title)}`)
  const description = calendarDescription(d)
  if (description) lines.push(`DESCRIPTION:${escapeText(description)}`)
  if (d.dueTime === null) {
    lines.push(`DTSTART;VALUE=DATE:${compactDate(d.dueDate)}`, `DTEND;VALUE=DATE:${compactDate(shiftDate(d.dueDate, 1))}`)
  } else {
    const at = utcStamp(dueInstant(d))
    lines.push(`DTSTART:${at}`, `DTEND:${at}`)
  }
  lines.push('END:VEVENT')
  return lines
}

/** A calendar file with one entry per deadline, CRLF line ends, lines folded. `now` (ms) is the file's time stamp. */
export function calendarText(deadlines: readonly CalendarDeadline[], now: number): string {
  const stamp = utcStamp(now)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GKS Applicant OS//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...deadlines.flatMap((d) => eventLines(d, stamp)),
    'END:VCALENDAR',
  ]
  return `${lines.map(foldLine).join('\r\n')}\r\n`
}
