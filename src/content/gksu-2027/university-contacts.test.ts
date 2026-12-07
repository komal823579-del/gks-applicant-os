import { describe, expect, it } from 'vitest'
import appendixText from '../../../docs/research/data/gksu-2027-guideline-appendix-cd.txt?raw'
import { UNIVERSITIES, getUniversity } from '../universities'
import { UNIVERSITY_CONTACTS_2027, contactsFor, telHref, type ContactList } from './university-contacts'

// The PDF text splits one address over two lines (POSTECH, Appendix C row 47); join it back.
const SPLIT_EMAIL = /postech-iuadmission\n([^\n]*)\n([^\n]*?)@postech\.ac\.kr/
const joined = appendixText.replace(SPLIT_EMAIL, 'postech-iuadmission@postech.ac.kr\n$1\n$2')
const lines = joined.split('\n')

const sectionStart = (marker: string) => {
  const i = lines.findIndex((l) => l.includes(marker))
  if (i < 0) throw new Error(`Section "${marker}" not found in the appendix text`)
  return i
}
const SECTIONS: Record<ContactList, [number, number]> = {
  embassy: [sectionStart('Appendix C.'), sectionStart('Appendix D.')],
  uic: [sectionStart('Appendix D.'), sectionStart('○ Associate Degree')],
  associate: [sectionStart('○ Associate Degree'), lines.length],
}

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi
const NUMBER = /\b\d{1,3}-\d{3,4}-\d{4}(?:~\d+)?/g

/** Indices of the lines of a section that contain the text. */
function linesWith(list: ContactList, text: string): number[] {
  const [from, to] = SECTIONS[list]
  const found: number[] = []
  for (let i = from; i < to; i++) if (lines[i].includes(text)) found.push(i)
  return found
}

const allLines = UNIVERSITY_CONTACTS_2027.flatMap((c) => c.lines.map((line) => ({ contact: c, line })))

// E-mail domains that differ from the university's web address in the data, checked by hand
// against the guideline: they are printed so.
const OTHER_DOMAINS: Record<string, string> = {
  chungbuk: 'cbnu.ac.kr',
  daejeon: 'dju.kr',
  'dong-a': 'dau.ac.kr',
  hansung: 'hansung.kr',
  hoseo: 'hoseo.edu',
  ulsan: 'naver.com',
}

describe('university contacts (guideline Appendix C and D)', () => {
  it('found the split POSTECH address in the text', () => {
    expect(appendixText).toMatch(SPLIT_EMAIL)
  })

  it('has every e-mail address of the appendix, and no other', () => {
    const printed = new Set(joined.match(EMAIL))
    const ours = new Set(allLines.flatMap(({ line }) => line.emails))
    expect([...ours].sort()).toEqual([...printed].sort())
  })

  it('has every phone and fax number of the appendix, and no other', () => {
    const printed = new Set(joined.match(NUMBER))
    const ours = new Set(allLines.flatMap(({ line }) => [...line.phones, line.fax ?? ''].join(' ').match(NUMBER) ?? []))
    expect([...ours].sort()).toEqual([...printed].sort())
  })

  it('keeps every number on the row of its e-mail address', () => {
    for (const { contact, line } of allLines) {
      const where = `${contact.list} row ${contact.row} ${contact.universityId}`
      const emailLines = line.emails.map((e) => linesWith(contact.list, e))
      for (const found of emailLines) expect(found, where).toHaveLength(1)
      const at = emailLines[0][0]
      for (const number of [...line.phones.flatMap((p) => p.match(NUMBER) ?? []), ...(line.fax ? [line.fax] : [])]) {
        const near = linesWith(contact.list, number).filter((i) => Math.abs(i - at) <= 2)
        expect(near.length, `${where}: ${number}`).toBeGreaterThan(0)
      }
      // A second extension printed after a comma ("2-2173-2065, 2569") may sit on the next line.
      for (const extra of line.phones.flatMap((p) => p.split(',').slice(1).map((x) => x.trim()))) {
        const near = linesWith(contact.list, extra).filter((i) => Math.abs(i - at) <= 2)
        expect(near.length, `${where}: ${extra}`).toBeGreaterThan(0)
      }
    }
  })

  it('puts every contact in its numbered row, with the right Embassy Track type', () => {
    for (const { contact, line } of allLines) {
      const at = linesWith(contact.list, line.emails[0])[0]
      const [from, to] = SECTIONS[contact.list]
      const rowLines: number[] = []
      for (let i = from; i < to; i++) {
        const m = lines[i].match(/^ ?(\d{1,2})\s+\S/)
        if (m && Number(m[1]) === contact.row) rowLines.push(i)
      }
      expect(rowLines, `${contact.list} row ${contact.row}`).toHaveLength(1)
      // A row with one contact per campus (Kangwon, row 30) is taller.
      expect(Math.abs(rowLines[0] - at), `${contact.list} row ${contact.row}`).toBeLessThanOrEqual(contact.campus ? 7 : 5)
      if (contact.list === 'embassy') {
        const type = lines[rowLines[0]].match(/^ ?\d{1,2}\s+([AB])\s/)?.[1]
        expect(type, contact.universityId).toBe(getUniversity(contact.universityId)?.embassyType)
      }
    }
  })

  it('numbers the rows as the guideline does: 70 Embassy Track, 13 UIC, 9 Associate Degree', () => {
    const rows = (list: ContactList) => [...new Set(UNIVERSITY_CONTACTS_2027.filter((c) => c.list === list).map((c) => c.row))]
    expect(rows('embassy')).toEqual(Array.from({ length: 70 }, (_, i) => i + 1))
    expect(rows('uic')).toEqual(Array.from({ length: 13 }, (_, i) => i + 1))
    expect(rows('associate')).toEqual(Array.from({ length: 9 }, (_, i) => i + 1))
  })

  it('belongs to universities of the data, in the lists of their programmes', () => {
    for (const c of UNIVERSITY_CONTACTS_2027) {
      const u = getUniversity(c.universityId)
      expect(u, c.universityId).toBeDefined()
      if (c.list === 'embassy') expect(u?.embassyType, c.universityId).toMatch(/^[AB]$/)
      if (c.list === 'uic') expect(u?.uic, c.universityId).toBe(c.row <= 10 ? 'bachelor' : 'associate')
      if (c.list === 'associate') expect(u?.associate, c.universityId).toBe(true)
    }
    for (const u of UNIVERSITIES) {
      const lists = new Set(contactsFor(u.id).map((c) => c.list))
      expect(lists.has('embassy'), u.id).toBe(Boolean(u.embassyType))
      expect(lists.has('uic'), u.id).toBe(Boolean(u.uic))
      expect(lists.has('associate'), u.id).toBe(Boolean(u.associate))
    }
  })

  it('uses the university’s own domain in its e-mail addresses, apart from the known ones', () => {
    for (const { contact, line } of allLines) {
      const u = getUniversity(contact.universityId)!
      const hosts = u.links.map((l) => new URL(l).hostname.replace(/^www\./, '').toLowerCase())
      for (const email of line.emails) {
        const domain = email.split('@')[1].toLowerCase()
        const own = hosts.some((h) => domain === h || domain.endsWith(`.${h}`) || h.endsWith(`.${domain}`))
        if (!own) expect(domain, `${contact.universityId}: ${email}`).toBe(OTHER_DOMAINS[contact.universityId])
      }
    }
  })

  it('makes dialable links from printed numbers', () => {
    expect(telHref('31-219-2170')).toBe('tel:+82312192170')
    expect(telHref('2-2173-2065, 2569')).toBe('tel:+82221732065')
    expect(telHref('42-850-9142~44')).toBe('tel:+82428509142')
  })
})
