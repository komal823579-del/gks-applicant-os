import { beforeAll, describe, expect, it } from 'vitest'
import type { DepartmentRecord } from '../content/departments'
import { GKSU_2027_TOTALS } from '../content/gksu-2027/programme'
import { isMissing, type LinkCheckData } from '../content/linkChecks'
import { getSource } from '../content/sources'
import { FIELD_LABELS, getUniversity, REGION_LABELS, UNIVERSITIES, UNIVERSITY_DATA } from '../content/universities'
import {
  activeFilterCount,
  campusList,
  departmentAnchor,
  departmentCountText,
  departmentProgrammeLabel,
  departmentsOf,
  filterUniversities,
  formatYears,
  matchesAll,
  haystackOf,
  normalize,
  parseDepartmentQuery,
  parseUniversityQuery,
  PROGRAMME_ORDER,
  queryParams,
  searchDepartments,
  searchTokens,
  shortUrl,
  urlUseCounts,
  type DepartmentQuery,
} from './explorer'

let departments: DepartmentRecord[]
let checks: LinkCheckData

beforeAll(async () => {
  departments = (await import('../content/data/gksu-2027-departments.json')).default.departments as DepartmentRecord[]
  checks = (await import('../content/data/gksu-2027-link-checks.json')).default as unknown as LinkCheckData
})

const ANY: DepartmentQuery = { q: '', programme: 'all', field: '', region: '', english: 'any', topik: 'any', uni: '' }
const search = (patch: Partial<DepartmentQuery>) => searchDepartments(departments, { ...ANY, ...patch })

describe('text search', () => {
  it('normalises case, accents of width and punctuation', () => {
    expect(normalize('  Kyung Hee University’s  (Global) ')).toBe('kyung hee universitys global')
    expect(normalize('ＡＩ')).toBe('ai')
    expect(searchTokens('')).toEqual([])
  })

  it('matches Latin words from their start and Korean anywhere', () => {
    const text = haystackOf('Department of Arts', '미술학과')
    expect(matchesAll(text, searchTokens('art'))).toBe(true)
    expect(matchesAll(text, searchTokens('rts'))).toBe(false)
    expect(matchesAll(text, searchTokens('미술'))).toBe(true)
    expect(matchesAll(text, searchTokens('학과'))).toBe(true)
  })
})

describe('query parameters', () => {
  it('fall back to the defaults for unknown values', () => {
    const q = parseDepartmentQuery(new URLSearchParams('programme=x&field=y&region=z&english=w&topik=9&uni=nowhere&q=law'))
    expect(q).toEqual({ ...ANY, q: 'law' })
    expect(parseUniversityQuery(new URLSearchParams('programme=uic&region=seoul'))).toEqual({ q: '', programme: 'uic', region: 'seoul' })
  })

  it('leave out the defaults and count the filters that are set', () => {
    const q: DepartmentQuery = { ...ANY, q: 'law', topik: '4', uni: 'ajou' }
    expect(queryParams(q)).toEqual({ q: 'law', topik: '4', uni: 'ajou' })
    expect(activeFilterCount(q)).toBe(2)
    expect(parseDepartmentQuery(new URLSearchParams(queryParams(q)))).toEqual(q)
  })
})

describe('universities', () => {
  it('match the guideline’s numbers for each programme', () => {
    const count = (programme: Parameters<typeof filterUniversities>[1]['programme']) => filterUniversities(UNIVERSITIES, { q: '', programme, region: '' }).length
    expect(count('all')).toBe(GKSU_2027_TOTALS.institutions)
    expect(count('type-a')).toBe(GKSU_2027_TOTALS.typeA)
    expect(count('type-b')).toBe(GKSU_2027_TOTALS.typeB)
    expect(count('uic')).toBe(GKSU_2027_TOTALS.uicInstitutions)
    expect(count('associate')).toBe(GKSU_2027_TOTALS.associateInstitutions)
  })

  it('filter by region and find names in English, Korean and campus cities', () => {
    for (const u of filterUniversities(UNIVERSITIES, { q: '', programme: 'all', region: 'jeju' })) expect(u.regions).toContain('jeju')
    expect(filterUniversities(UNIVERSITIES, { q: 'ajou', programme: 'all', region: '' }).map((u) => u.id)).toEqual(['ajou'])
    expect(filterUniversities(UNIVERSITIES, { q: '아주대학교', programme: 'all', region: '' }).map((u) => u.id)).toEqual(['ajou'])
    expect(filterUniversities(UNIVERSITIES, { q: 'suwon', programme: 'all', region: '' }).map((u) => u.id)).toContain('ajou')
  })

  it('list every region and field id with a label', () => {
    for (const u of UNIVERSITIES) {
      expect(u.regions.length, u.id).toBeGreaterThan(0)
      for (const r of u.regions) expect(REGION_LABELS[r], `${u.id} ${r}`).toBeDefined()
      expect(campusList(u).length, u.id).toBeGreaterThan(0)
      expect(departmentCountText(u), u.id).not.toBe('')
    }
  })

  it('point each source file to the zip it came from (S6 lists the zips in the same order)', () => {
    const files = getSource('S6').files ?? []
    expect(files.length).toBe(UNIVERSITY_DATA.sourceAttachments.length)
    const keys = ['Type A', 'A–C', 'D–G', 'H–K', 'M–Y', 'University Track']
    UNIVERSITY_DATA.sourceAttachments.forEach((zip, i) => {
      expect(files[i].label, zip).toContain(keys[i])
      expect(zip.replace('-', '–'), zip).toContain(keys[i])
    })
    for (const u of UNIVERSITIES) for (const f of u.sourceFiles) expect(UNIVERSITY_DATA.sourceAttachments, `${u.id} ${f.zip}`).toContain(f.zip)
  })
})

describe('departments', () => {
  it('belong to a known university, field and region, with unique ids', () => {
    expect(departments.length).toBe(3089)
    expect(new Set(departments.map((d) => d.id)).size).toBe(departments.length)
    for (const d of departments) {
      expect(getUniversity(d.uni), d.id).toBeDefined()
      expect(FIELD_LABELS[d.field], d.id).toBeDefined()
      expect(REGION_LABELS[d.region], d.id).toBeDefined()
      expect(departmentAnchor(d)).toMatch(/^dept-[a-z0-9-]+$/)
      expect(departmentProgrammeLabel(d), d.id).toMatch(/^(Embassy|University) Track/)
    }
  })

  it('add up to the counts in the universities file, for every programme', () => {
    for (const u of UNIVERSITIES) {
      const groups = departmentsOf(departments, u.id)
      for (const p of PROGRAMME_ORDER) expect(groups[p]?.length ?? 0, `${u.id} ${p}`).toBe(u.departmentCounts[p] ?? 0)
    }
  })

  it('put exact name matches first and also search Korean names', () => {
    const results = search({ q: 'nursing' })
    expect(results.length).toBeGreaterThan(0)
    expect(results[0].rank).toBe(0)
    for (let i = 1; i < results.length; i++) expect(results[i].rank).toBeGreaterThanOrEqual(results[i - 1].rank)
    const korean = search({ q: '간호' })
    expect(korean.length).toBeGreaterThan(0)
    for (const m of korean.filter((x) => x.rank === 0)) expect(`${m.department.nameKo}`).toContain('간호')
  })

  it('find a department through its university’s name too', () => {
    const results = search({ q: 'ajou computer' })
    expect(results.some((m) => m.department.uni === 'ajou')).toBe(true)
    for (const m of results) expect(m.department.uni).toBe('ajou')
  })

  it('apply every filter', () => {
    for (const m of search({ uni: 'ajou' })) expect(m.department.uni).toBe('ajou')
    for (const m of search({ field: 'medicine' })) expect(m.department.field).toBe('medicine')
    for (const m of search({ region: 'jeju' })) expect(m.department.region).toBe('jeju')
    for (const m of search({ english: 'full' })) expect(m.department.english).toBe('full')
    for (const m of search({ english: 'some' })) expect(m.department.english).not.toBe('none')
    for (const m of search({ topik: '3' })) expect(m.department.topikMin === null || m.department.topikMin <= 3).toBe(true)
    for (const m of search({ programme: 'type-b' })) expect(getUniversity(m.department.uni)!.embassyType).toBe('B')
    expect(search({ programme: 'uic' }).length).toBe(departments.filter((d) => d.program === 'uic').length)
    expect(search({ programme: 'associate' }).length).toBe(departments.filter((d) => d.program === 'associate').length)
  })

  it('find nothing rather than something invented', () => {
    expect(search({ q: 'zzqx' })).toEqual([])
  })

  it('count how many departments share a web address', () => {
    const counts = urlUseCounts(departments)
    expect(counts).toBe(urlUseCounts(departments))
    const [url, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
    expect(departments.filter((d) => d.urls?.includes(url)).length).toBe(n)
  })
})

describe('link-check results', () => {
  it('cover only addresses that departments give, with known kinds', () => {
    const given = new Set(departments.flatMap((d) => [...(d.urls ?? []), ...(d.applyUrls ?? [])]))
    expect(checks.addresses).toBe(given.size)
    expect(checks.opened).toBe(checks.addresses - Object.keys(checks.problems).length)
    for (const [url, kind] of Object.entries(checks.problems)) {
      expect(given.has(url), url).toBe(true)
      expect(typeof isMissing(kind)).toBe('boolean')
    }
    expect(checks.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('display helpers', () => {
  it('format lengths, web addresses and campuses', () => {
    expect(formatYears('4')).toBe('4 years')
    expect(formatYears('4 or 5(Architecture)')).toBe('4 or 5 years (Architecture)')
    expect(shortUrl('https://www.ajou.ac.kr/')).toBe('www.ajou.ac.kr')
    expect(shortUrl(`https://example.ac.kr/${'a'.repeat(100)}`).length).toBe(62)
    expect(campusList(getUniversity('kyungbok')!)).toEqual(['Gyeonggi / Namyangju'])
  })
})
