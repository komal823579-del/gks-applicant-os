import { describe, expect, it } from 'vitest'
import { getUniversity, UNIVERSITIES } from '../universities'
import { OVERVIEW_CONTACTS, OVERVIEW_CONTACTS_CHECKED, overviewContactsFor } from './overview-contacts'
import { contactsFor } from './university-contacts'

// Staff names printed in the contact sections. The app shows the office, not the person.
const STAFF_NAMES = [
  'Lee Minhee', 'Wonil Ki', 'Cui Kang', 'Kim Bowon', 'Hyeon Ji Seong', 'Min Jeong Kim', 'Mingu Kang', 'Soogyoung Chun', 'Brian Kay',
  'Woonjoo Chang', 'Do Kyoon Kim', 'HWANG SAENA', 'Seongbeom Kwon', 'Clem Park', 'Eunseon PARK', 'Bomi Lee', 'Choi, Yujin', 'Ahn, Chaihong',
  'DAHO JEONG', 'Song Hye-young', 'Taehoo Kim', 'Hyeonna', 'Chaeeun Lee', 'Larry Yim', 'Sunhyun Park', 'Woohyun Gwak', 'Hyang Lim', 'Ji Hyeon',
]

describe('overview contacts (S6)', () => {
  it('belong to a programme the institution takes part in, and cite one of its overview files', () => {
    expect(OVERVIEW_CONTACTS_CHECKED).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const c of OVERVIEW_CONTACTS) {
      const u = getUniversity(c.universityId)
      expect(u, c.universityId).toBeDefined()
      const takesPart = c.programme === 'embassy' ? !!u!.embassyType : c.programme === 'uic' ? !!u!.uic : !!u!.associate
      expect(takesPart, `${c.universityId} ${c.programme}`).toBe(true)
      expect(u!.sourceFiles, c.universityId).toContainEqual(c.source)
      expect(c.source.file).toMatch(/\.pdf$/)
    }
  })

  it('cover every overview file', () => {
    const files = UNIVERSITIES.flatMap((u) => u.sourceFiles.filter((f) => f.file.endsWith('.pdf')))
    expect(files.length).toBe(92)
    for (const f of files) expect(OVERVIEW_CONTACTS.some((c) => c.source.file === f.file), f.file).toBe(true)
  })

  it('give a way to get in touch, or say the file has none', () => {
    for (const c of OVERVIEW_CONTACTS) {
      if (c.noContactSection) {
        expect(c.note, c.universityId).toBeTruthy()
        expect(contactsFor(c.universityId).length, c.universityId).toBeGreaterThan(0)
        continue
      }
      expect(c.phones.length + c.emails.length + (c.mailing?.length ?? 0), c.universityId).toBeGreaterThan(0)
      for (const e of c.emails) expect(e, c.universityId).toMatch(/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/)
      for (const w of c.websites ?? []) expect(w.url, c.universityId).toMatch(/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/)
      expect((c.phoneLabels ?? []).length, c.universityId).toBeLessThanOrEqual(c.phones.length)
    }
    expect(overviewContactsFor('kangwon').map((c) => c.noContactSection)).toEqual([true])
  })

  it('name offices, not staff, and leave out the private address printed in one file', () => {
    const text = JSON.stringify(OVERVIEW_CONTACTS.map(({ emails: _emails, ...rest }) => rest))
    for (const name of STAFF_NAMES) expect(text, name).not.toContain(name)
    expect(JSON.stringify(OVERVIEW_CONTACTS)).not.toContain('gmail.com')
  })
})
