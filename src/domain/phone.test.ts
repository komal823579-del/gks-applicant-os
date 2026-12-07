import { describe, expect, it } from 'vitest'
import { UNIVERSITY_CONTACTS_2027 } from '../content/gksu-2027/university-contacts'
import { UNIVERSITY_TRACK_PLANS_2027 } from '../content/gksu-2027/university-track-plans'
import { parseKoreanPhone } from './phone'

const numbers = (printed: string) => parseKoreanPhone(printed).numbers.map((n) => n.display)

describe('parseKoreanPhone', () => {
  it('adds the country code to a single number', () => {
    expect(parseKoreanPhone('2-910-5835')).toEqual({
      numbers: [{ display: '+82-2-910-5835', href: 'tel:+8229105835' }],
      range: undefined,
      shownAsPrinted: true,
    })
    expect(parseKoreanPhone('+82-31-219-2170').shownAsPrinted).toBe(true)
  })

  it('reads a second number that shares the first one’s prefix', () => {
    expect(numbers('31-219-2925/2170')).toEqual(['+82-31-219-2925', '+82-31-219-2170'])
    expect(numbers('2-2173-2065, 2569')).toEqual(['+82-2-2173-2065', '+82-2-2173-2569'])
    expect(numbers('64-741-7426 / 6751')).toEqual(['+82-64-741-7426', '+82-64-741-6751'])
    expect(numbers('31-570-9880, 9884')).toEqual(['+82-31-570-9880', '+82-31-570-9884'])
    expect(numbers('53-810-7883 /6')).toEqual(['+82-53-810-7883', '+82-53-810-7886'])
    expect(numbers('+82-53-650-9521/9541')).toEqual(['+82-53-650-9521', '+82-53-650-9541'])
    expect(parseKoreanPhone('31-219-2925/2170').shownAsPrinted).toBe(false)
  })

  it('keeps a range as printed and links its first number', () => {
    const entry = parseKoreanPhone('42-850-9142~44')
    expect(entry.numbers).toEqual([{ display: '+82-42-850-9142', href: 'tel:+82428509142' }])
    expect(entry.range).toBe('~44')
    expect(entry.shownAsPrinted).toBe(true)
  })

  it('drops the trunk 0 and repairs the country code as printed in some files', () => {
    expect(numbers('041-560-1701')).toEqual(['+82-41-560-1701'])
    expect(numbers('+82-064-741-6751')).toEqual(['+82-64-741-6751'])
    expect(numbers('+8251-200-6442')).toEqual(['+82-51-200-6442'])
    expect(numbers('-82-55-320-3182')).toEqual(['+82-55-320-3182'])
    expect(numbers('/ 31-570-9880, 9884')).toEqual(['+82-31-570-9880', '+82-31-570-9884'])
    expect(parseKoreanPhone('041-560-1701').shownAsPrinted).toBe(false)
  })

  it('reads spaces between the parts and bracketed prefixes', () => {
    expect(numbers('+8251 200 6442')).toEqual(['+82-51-200-6442'])
    expect(numbers('+82 43 649 1182')).toEqual(['+82-43-649-1182'])
    expect(numbers('+82 62-530-1277')).toEqual(['+82-62-530-1277'])
    expect(numbers('+82-(0)51-629-6846')).toEqual(['+82-51-629-6846'])
    expect(numbers('(+82) 2-880-6971')).toEqual(['+82-2-880-6971'])
    expect(numbers('+82-2-880-6971, 6977')).toEqual(['+82-2-880-6971', '+82-2-880-6977'])
    const range = parseKoreanPhone('+82-44-850-9141 ~ 9144')
    expect(range.numbers.map((n) => n.display)).toEqual(['+82-44-850-9141'])
    expect(range.range).toBe('~9144')
    expect(parseKoreanPhone('+82 43 649 1182').shownAsPrinted).toBe(false)
  })

  it('gives no numbers for text that is not a phone number', () => {
    expect(parseKoreanPhone('see the website').numbers).toEqual([])
    expect(parseKoreanPhone('').numbers).toEqual([])
  })

  it('reads every phone number in the guideline appendices and the University Track plans', () => {
    for (const c of UNIVERSITY_CONTACTS_2027)
      for (const line of c.lines)
        for (const p of line.phones) expect(parseKoreanPhone(p).numbers.length, `${c.universityId} ${p}`).toBeGreaterThan(0)
    for (const p of UNIVERSITY_TRACK_PLANS_2027) expect(parseKoreanPhone(p.phone).numbers.length, `${p.universityId} ${p.phone}`).toBeGreaterThan(0)
  })

  it('reads every phone and fax number in the university overviews', async () => {
    const { default: data } = await import('../content/data/gksu-2027-overview-contacts.json')
    for (const e of data.entries)
      for (const p of [...e.phones, ...(('fax' in e && e.fax) || [])]) expect(parseKoreanPhone(p).numbers.length, `${e.universityId} ${p}`).toBeGreaterThan(0)
  })

  it('reads every department phone number in the University Information files', async () => {
    const { default: data } = await import('../content/data/gksu-2027-departments.json')
    const phones = data.departments.flatMap((d) => ('phone' in d && d.phone ? [`${d.id}: ${d.phone}`] : []))
    expect(phones.length).toBe(114)
    for (const entry of phones) expect(parseKoreanPhone(entry.split(': ')[1]).numbers.length, entry).toBeGreaterThan(0)
  })
})
