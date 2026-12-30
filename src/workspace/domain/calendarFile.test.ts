import { describe, expect, it } from 'vitest'
import { kstAt } from '../../content/kst'
import { getSource } from '../../content/sources'
import { ALL_DEADLINES_FILE, calendarDescription, calendarText, deadlineFileName, escapeText, foldLine, utcStamp, type CalendarDeadline } from './calendarFile'
import { deadlineFromEvent } from './officialDeadlines'

const own = (p: Partial<CalendarDeadline> = {}): CalendarDeadline => ({
  id: 'custom-aaaaaaaaaaaa',
  kind: 'personal',
  title: 'Send the transcript',
  description: null,
  dueDate: '2027-01-15',
  dueTime: null,
  timezone: 'Asia/Kolkata',
  sourceId: null,
  programme: null,
  applicationYear: null,
  ...p,
})

const official: CalendarDeadline = {
  id: 'official--u27-final-choice',
  ...deadlineFromEvent({
    id: 'u27-final-choice',
    program: 'gks-u',
    year: 2027,
    layer: 'current',
    phase: 'post-selection',
    title: 'Choose your final university on My Page',
    date: kstAt('2026-12-29', '18:00', 'x'),
    track: 'embassy',
    sourceIds: ['S2', 'S1'],
    verification: 'confirmed',
  }),
}

/** 6 December 2026, 06:30:15 UTC. */
const NOW = Date.UTC(2026, 11, 6, 6, 30, 15)

/** The file's lines, unfolded. */
const unfold = (text: string) => text.replace(/\r\n /g, '').split('\r\n')

describe('calendar text (RFC 5545)', () => {
  it('escapes backslashes, semicolons, commas and line breaks', () => {
    expect(escapeText('a\\b;c,d\ne\r\nf')).toBe('a\\\\b\\;c\\,d\\ne\\nf')
  })

  it('folds lines at 75 octets without splitting a character', () => {
    expect(foldLine('x'.repeat(75))).toBe('x'.repeat(75))
    expect(foldLine('x'.repeat(76))).toBe(`${'x'.repeat(75)}\r\n x`)
    const korean = `SUMMARY:${'한'.repeat(40)}`
    const folded = foldLine(korean)
    for (const line of folded.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    expect(folded.replace(/\r\n /g, '')).toBe(korean)
    const emoji = foldLine(`X:${'😀'.repeat(30)}`)
    expect(emoji.replace(/\r\n /g, '')).toBe(`X:${'😀'.repeat(30)}`)
    for (const line of emoji.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
  })

  it('writes UTC times', () => {
    expect(utcStamp(NOW)).toBe('20261206T063015Z')
  })
})

describe('a calendar file (D57)', () => {
  it('has the calendar’s header and one entry per deadline, with CRLF line ends', () => {
    const text = calendarText([own(), official], NOW)
    expect(text.endsWith('\r\n')).toBe(true)
    expect(text.replace(/\r\n/g, '')).not.toMatch(/\n/)
    const lines = unfold(text)
    expect(lines.slice(0, 5)).toEqual(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GKS Applicant OS//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'])
    expect(lines.filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(2)
    expect(lines.at(-2)).toBe('END:VCALENDAR')
    expect(lines).toContain('UID:custom-aaaaaaaaaaaa@gks-applicant-os')
    expect(lines).toContain('UID:official--u27-final-choice@gks-applicant-os')
    expect(lines.filter((l) => l === 'DTSTAMP:20261206T063015Z')).toHaveLength(2)
  })

  it('writes a whole-day deadline as that day, ending the next day', () => {
    const lines = unfold(calendarText([own({ dueDate: '2026-12-31' })], NOW))
    expect(lines).toContain('DTSTART;VALUE=DATE:20261231')
    expect(lines).toContain('DTEND;VALUE=DATE:20270101')
    expect(lines).toContain('SUMMARY:Send the transcript')
    expect(lines.some((l) => l.startsWith('DESCRIPTION'))).toBe(false)
  })

  it('writes a timed deadline as one moment in UTC: from Korea and from India', () => {
    const korea = unfold(calendarText([official], NOW))
    expect(korea).toContain('DTSTART:20261229T090000Z')
    expect(korea).toContain('DTEND:20261229T090000Z')
    const india = unfold(calendarText([own({ dueDate: '2027-01-15', dueTime: '10:15' })], NOW))
    expect(india).toContain('DTSTART:20270115T044500Z')
    expect(india).toContain('DTEND:20270115T044500Z')
  })

  it('labels official dates, says where they come from, and escapes the person’s text', () => {
    const lines = unfold(calendarText([official, own({ title: 'Apostille; copies, too', description: 'Ask at the desk.\nBring ID.' })], NOW))
    expect(lines).toContain('SUMMARY:Official: Choose your final university on My Page')
    const source = getSource('S2')
    expect(calendarDescription(official)).toBe(`From the app’s 2027 GKS-U timeline. Check the official notice.\nSource: ${source.short} (${source.url})`)
    expect(lines).toContain(`DESCRIPTION:${escapeText(calendarDescription(official)!)}`)
    expect(lines).toContain('SUMMARY:Apostille\\; copies\\, too')
    expect(lines).toContain('DESCRIPTION:Ask at the desk.\\nBring ID.')
  })

  it('has file names for one deadline and for all', () => {
    expect(deadlineFileName('custom-aaaaaaaaaaaa')).toBe('gks-deadline-custom-aaaaaaaaaaaa.ics')
    expect(ALL_DEADLINES_FILE).toBe('gks-deadlines.ics')
  })
})
