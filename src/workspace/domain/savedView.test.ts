import { describe, expect, it } from 'vitest'
import { loadDepartments, type DepartmentRecord } from '../../content/departments'
import { getUniversity, UNIVERSITIES, type UniversityRecord } from '../../content/universities'
import {
  choicesFromDraft,
  departmentCompareRows,
  draftChanged,
  draftOf,
  departmentFit,
  departmentMatches,
  NO_DEPARTMENT_FILTERS,
  NO_UNIVERSITY_FILTERS,
  profileYearNote,
  savedName,
  sortByName,
  universityCompareRows,
  universityFit,
  universityMatches,
  universityOffers,
  type FitProfile,
  type SavedItem,
} from './savedView'

const DEPARTMENTS = (await loadDepartments()).departments
const dept = (id: string) => DEPARTMENTS.find((d) => d.id === id)!
const uni = (id: string) => getUniversity(id)!

const item = (p: Partial<SavedItem> = {}): SavedItem => ({ kind: 'university', id: 'ajou', universityId: 'ajou', status: 'interested', priority: null, ...p })
const profile = (p: Partial<FitProfile> = {}): FitProfile => ({ programme: null, intendedYear: null, intendedLevel: null, track: null, ...p })

// An Embassy Track university with UIC (bachelor's), an Associate Degree institution with UIC (associate), and one
// with UIC (associate) but no Associate Degree programme.
const AJOU = uni('ajou')
const DONG_EUI = uni('dong-eui')
const OSAN = uni('osan')
const EWHA = uni('ewha')

describe('what the files say (the assumptions behind universityOffers)', () => {
  it('every Embassy Track department leads to a bachelor’s degree, and each university’s flags match its departments', () => {
    expect(DEPARTMENTS.filter((d) => d.program === 'embassy').every((d) => d.degree === 'bachelor')).toBe(true)
    expect(DEPARTMENTS.filter((d) => d.program === 'associate').every((d) => d.degree === 'associate')).toBe(true)
    for (const u of UNIVERSITIES) {
      const offered = new Set(DEPARTMENTS.filter((d) => d.uni === u.id).map((d) => `${d.program === 'embassy' ? 'embassy' : 'university'}:${d.degree}`))
      expect(new Set(universityOffers(u).map((o) => `${o.track}:${o.degree}`)), u.id).toEqual(offered)
    }
  })
})

describe('filters (PRD §8.1)', () => {
  it('filters universities by status and programme', () => {
    expect(universityMatches(item(), AJOU, NO_UNIVERSITY_FILTERS)).toBe(true)
    expect(universityMatches(item({ status: 'shortlisted' }), AJOU, { status: 'shortlisted', programme: 'all' })).toBe(true)
    expect(universityMatches(item(), AJOU, { status: 'shortlisted', programme: 'all' })).toBe(false)
    expect(universityMatches(item(), AJOU, { status: 'all', programme: 'type-a' })).toBe(true)
    expect(universityMatches(item(), AJOU, { status: 'all', programme: 'type-b' })).toBe(false)
    expect(universityMatches(item(), AJOU, { status: 'all', programme: 'uic' })).toBe(true)
    expect(universityMatches(item(), AJOU, { status: 'all', programme: 'associate' })).toBe(false)
    expect(universityMatches(item(), DONG_EUI, { status: 'all', programme: 'associate' })).toBe(true)
  })

  it('lets an entry no longer in the files through a status filter only', () => {
    expect(universityMatches(item(), undefined, NO_UNIVERSITY_FILTERS)).toBe(true)
    expect(universityMatches(item(), undefined, { status: 'interested', programme: 'all' })).toBe(true)
    expect(universityMatches(item(), undefined, { status: 'all', programme: 'uic' })).toBe(false)
    expect(departmentMatches(item(), undefined, { ...NO_DEPARTMENT_FILTERS, degree: 'bachelor' })).toBe(false)
  })

  it('filters departments by status, language of teaching and degree', () => {
    const korean = DEPARTMENTS.find((d) => d.english === 'none' && d.degree === 'bachelor')!
    const english = DEPARTMENTS.find((d) => d.english === 'full')!
    const partial = DEPARTMENTS.find((d) => d.english === 'partial')!
    const associate = DEPARTMENTS.find((d) => d.degree === 'associate')!
    expect(departmentMatches(item(), korean, NO_DEPARTMENT_FILTERS)).toBe(true)
    expect(departmentMatches(item(), korean, { ...NO_DEPARTMENT_FILTERS, english: 'some' })).toBe(false)
    expect(departmentMatches(item(), partial, { ...NO_DEPARTMENT_FILTERS, english: 'some' })).toBe(true)
    expect(departmentMatches(item(), partial, { ...NO_DEPARTMENT_FILTERS, english: 'full' })).toBe(false)
    expect(departmentMatches(item(), english, { ...NO_DEPARTMENT_FILTERS, english: 'full' })).toBe(true)
    expect(departmentMatches(item(), associate, { ...NO_DEPARTMENT_FILTERS, degree: 'associate' })).toBe(true)
    expect(departmentMatches(item(), korean, { ...NO_DEPARTMENT_FILTERS, degree: 'associate' })).toBe(false)
    expect(departmentMatches(item({ status: 'not-pursuing' }), korean, { ...NO_DEPARTMENT_FILTERS, status: 'shortlisted' })).toBe(false)
  })
})

describe('fit with the profile (PRD §8.3): labels, never hidden', () => {
  it('gives no label when the profile leaves track and level empty', () => {
    expect(universityFit(AJOU, profile(), 2027)).toEqual([])
    expect(universityFit(AJOU, null, 2027)).toEqual([])
    expect(departmentFit(dept('ajou-e1-3'), profile())).toEqual([])
  })

  it('labels a university not on the profile’s track', () => {
    expect(universityFit(DONG_EUI, profile({ track: 'embassy' }), 2027)).toEqual(['Not on the Embassy Track in the 2027 files'])
    expect(universityFit(EWHA, profile({ track: 'university' }), 2027)).toEqual(['Not on the University Track in the 2027 files'])
    expect(universityFit(AJOU, profile({ track: 'university' }), 2027)).toEqual([])
  })

  it('labels a university without the profile’s degree level, counting UIC degrees', () => {
    expect(universityFit(AJOU, profile({ intendedLevel: 'associate' }), 2027)).toEqual(['No associate degree in the 2027 files'])
    expect(universityFit(DONG_EUI, profile({ intendedLevel: 'bachelor' }), 2027)).toEqual(['No bachelor’s degree in the 2027 files'])
    // Osan has no Associate Degree programme, but its UIC programme leads to an associate degree.
    expect(universityFit(OSAN, profile({ intendedLevel: 'associate' }), 2027)).toEqual([])
    // Graduate levels: the page says once that the files are for GKS-U.
    expect(universityFit(AJOU, profile({ intendedLevel: 'master' }), 2027)).toEqual([])
  })

  it('labels a track and level that the university offers only apart', () => {
    expect(universityFit(AJOU, profile({ track: 'embassy', intendedLevel: 'associate' }), 2027)).toEqual(['No associate degree in the 2027 files'])
    expect(universityFit(DONG_EUI, profile({ track: 'university', intendedLevel: 'associate' }), 2027)).toEqual([])
    // No such institution in the 2027 files; made up here to test the rule.
    const typeAWithAssociate: UniversityRecord = { ...AJOU, uic: null, associate: true }
    expect(universityFit(typeAWithAssociate, profile({ track: 'university', intendedLevel: 'bachelor' }), 2027)).toEqual([
      'No bachelor’s degree on the University Track in the 2027 files',
    ])
  })

  it('labels a department of the other track or another degree', () => {
    expect(departmentFit(dept('ajou-e1-3'), profile({ track: 'university' }))).toEqual(['Listed for the Embassy Track; your profile says University Track'])
    expect(departmentFit(dept('ajou-e1-3'), profile({ track: 'embassy', intendedLevel: 'associate' }))).toEqual(['Bachelor’s degree; your profile says associate degree'])
    const associate = DEPARTMENTS.find((d) => d.program === 'associate')!
    expect(departmentFit(associate, profile({ track: 'university', intendedLevel: 'associate' }))).toEqual([])
    expect(departmentFit(associate, profile({ track: 'embassy', intendedLevel: 'bachelor' }))).toEqual([
      'Listed for the University Track; your profile says Embassy Track',
      'Associate degree; your profile says bachelor’s degree',
    ])
  })

  it('says once when the profile’s programme or year is not the files’', () => {
    expect(profileYearNote(profile({ programme: 'gks-u', intendedYear: 2027 }), 2027)).toBeNull()
    expect(profileYearNote(profile(), 2027)).toBeNull()
    expect(profileYearNote(null, 2027)).toBeNull()
    expect(profileYearNote(profile({ programme: 'gks-g', intendedYear: 2028 }), 2027)).toBe(
      'Saved entries come from the 2027 GKS-U (undergraduate) files. Your profile says Graduate (GKS-G), 2028.',
    )
  })
})

describe('names and order', () => {
  it('reads current names from the app’s files; unknown IDs have none', () => {
    const map = new Map<string, DepartmentRecord>([['ajou-e1-3', dept('ajou-e1-3')]])
    expect(savedName({ kind: 'university', id: 'ajou' })).toBe('Ajou University')
    expect(savedName({ kind: 'university', id: 'gone' })).toBeUndefined()
    expect(savedName({ kind: 'department', id: 'ajou-e1-3' }, map)).toBe('Mechanical Engineering')
    expect(savedName({ kind: 'department', id: 'ajou-e1-3' })).toBeUndefined()
  })

  it('sorts by name, with entries no longer in the files last', () => {
    const items = [item({ id: 'zz-gone' }), item({ id: 'ewha' }), item({ id: 'aa-gone' }), item({ id: 'ajou' })]
    expect(sortByName(items, (i) => savedName(i)).map((i) => i.id)).toEqual(['ajou', 'ewha', 'aa-gone', 'zz-gone'])
  })
})

describe('compare (PRD §8.1)', () => {
  it('builds one row per field, values in the order of the entries, from the files and the person’s choices', () => {
    const rows = universityCompareRows(
      [
        { entry: item({ status: 'shortlisted', priority: 'high' }), u: AJOU },
        { entry: item({ id: 'dong-eui' }), u: DONG_EUI },
      ],
      2027,
    )
    const row = (label: string) => rows.find((r) => r.label === label)?.values
    expect(row('Korean name')).toEqual([AJOU.nameKo, DONG_EUI.nameKo])
    expect(row('Embassy Track')).toEqual(['Type A', 'Not in the 2027 files'])
    expect(row('University Track: UIC')).toEqual(['Bachelor’s degree', 'Associate degree'])
    expect(row('University Track: Associate Degree')).toEqual(['Not in the 2027 files', 'Yes'])
    expect(row('Your status')).toEqual(['Shortlisted', 'Interested'])
    expect(row('Your priority')).toEqual(['High', 'None'])
    for (const r of rows) expect(r.values).toHaveLength(2)
  })

  it('compares departments on the explorer’s fields', () => {
    const a = dept('ajou-e1-3')
    const rows = departmentCompareRows([
      { entry: item({ kind: 'department', id: a.id }), d: a },
      { entry: item({ kind: 'department', id: 'x', priority: 'low' }), d: { ...a, college: undefined } as DepartmentRecord },
    ])
    const row = (label: string) => rows.find((r) => r.label === label)?.values
    expect(row('University')).toEqual(['Ajou University', 'Ajou University'])
    expect(row('Taught in')).toEqual([a.medium, a.medium])
    expect(row('Language requirement')).toEqual(['TOPIK 3 or above', 'TOPIK 3 or above'])
    expect(row('Degree')).toEqual(['Bachelor’s degree, 4 years', 'Bachelor’s degree, 4 years'])
    expect(row('College')?.[1]).toBe('Not given in the file')
    expect(row('Your priority')).toEqual(['None', 'Low'])
  })
})

// Keep the fixture honest: the universities used above have the programmes the comments say.
it('fixture universities are as described', () => {
  const flags = (u: UniversityRecord) => [u.embassyType, u.uic, u.associate]
  expect(flags(AJOU)).toEqual(['A', 'bachelor', false])
  expect(flags(DONG_EUI)).toEqual([null, 'associate', true])
  expect(flags(OSAN)).toEqual([null, 'associate', false])
  expect(flags(EWHA)).toEqual(['A', null, false])
})

describe('edit drafts', () => {
  it('holds the choices as the form shows them and turns them back for saving', () => {
    expect(draftOf({ status: 'researching', priority: null, privateNote: null })).toEqual({ status: 'researching', priority: '', note: '' })
    expect(draftOf({ status: 'researching', priority: 'low', privateNote: 'Hi' })).toEqual({ status: 'researching', priority: 'low', note: 'Hi' })
    expect(choicesFromDraft({ status: 'shortlisted', priority: '', note: '  Visit in March \n' })).toEqual({ status: 'shortlisted', priority: null, privateNote: 'Visit in March' })
    expect(choicesFromDraft({ status: 'shortlisted', priority: 'high', note: '   ' })).toEqual({ status: 'shortlisted', priority: 'high', privateNote: null })
  })

  it('counts only changes that would be saved', () => {
    const saved = { status: 'interested' as const, priority: null, privateNote: 'Note' }
    expect(draftChanged(draftOf(saved), saved)).toBe(false)
    expect(draftChanged({ ...draftOf(saved), note: 'Note ' }, saved)).toBe(false)
    expect(draftChanged({ ...draftOf(saved), note: 'Notes' }, saved)).toBe(true)
    expect(draftChanged({ ...draftOf(saved), priority: 'medium' }, saved)).toBe(true)
    expect(draftChanged({ ...draftOf(saved), status: 'not-pursuing' }, saved)).toBe(true)
  })
})
