import type { DepartmentRecord } from '../content/departments'
import { FIELD_LABELS, REGION_LABELS, getUniversity, type ProgrammeKey, type UniversityRecord } from '../content/universities'

/**
 * Search and filters for the University and Department explorers (PRD §6.10,
 * §6.11). Everything here works on the published data as it is: nothing is
 * added to it, and a search that finds nothing says so.
 */

// ------------------------------------------------------------------ text

const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/

/** Lower case, Unicode-normalised text with punctuation turned into spaces. */
export function normalize(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/['‘’`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** The words of a search. */
export function searchTokens(query: string): string[] {
  const n = normalize(query)
  return n ? n.split(' ') : []
}

/** Searchable text built from several fields (with a leading space, see `matchesAll`). */
export function haystackOf(...parts: (string | undefined)[]): string {
  return ` ${normalize(parts.filter(Boolean).join(' '))}`
}

/**
 * True when every word of the search is found. Latin letters and numbers must
 * start a word, so "art" finds "Arts" but not "Department"; Korean words may
 * appear anywhere, because Korean compounds are written without spaces.
 */
export function matchesAll(haystack: string, tokens: string[]): boolean {
  return tokens.every((t) => (HANGUL.test(t) ? haystack.includes(t) : haystack.includes(` ${t}`)))
}

// ------------------------------------------------------------ parameters

function pick<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback
}

export const REGION_IDS = Object.keys(REGION_LABELS)
export const FIELD_IDS = Object.keys(FIELD_LABELS)

export const UNIVERSITY_PROGRAMMES = ['all', 'type-a', 'type-b', 'uic', 'associate'] as const
export type UniversityProgramme = (typeof UNIVERSITY_PROGRAMMES)[number]

export const DEPARTMENT_PROGRAMMES = ['all', 'embassy', 'type-a', 'type-b', 'uic', 'associate'] as const
export type DepartmentProgramme = (typeof DEPARTMENT_PROGRAMMES)[number]

export const PROGRAMME_FILTER_LABELS: Record<DepartmentProgramme, string> = {
  all: 'All programmes',
  embassy: 'Embassy Track (Type A or B)',
  'type-a': 'Embassy Track: Type A',
  'type-b': 'Embassy Track: Type B',
  uic: 'University Track: UIC',
  associate: 'University Track: Associate Degree',
}

export const ENGLISH_FILTERS = ['any', 'some', 'full'] as const
export type EnglishFilter = (typeof ENGLISH_FILTERS)[number]
export const ENGLISH_FILTER_LABELS: Record<EnglishFilter, string> = {
  any: 'Any language of teaching',
  some: 'Some or all in English',
  full: 'All in English, or an all-English option',
}

export const TOPIK_FILTERS = ['any', '3', '4', '5'] as const
export type TopikFilter = (typeof TOPIK_FILTERS)[number]
export const TOPIK_FILTER_LABELS: Record<TopikFilter, string> = {
  any: 'Any TOPIK level',
  '3': 'Up to TOPIK 3',
  '4': 'Up to TOPIK 4',
  '5': 'Up to TOPIK 5',
}

export interface UniversityQuery {
  q: string
  programme: UniversityProgramme
  /** Region id, or '' for every region. */
  region: string
}

export interface DepartmentQuery {
  q: string
  programme: DepartmentProgramme
  /** Field id, or '' for every field. */
  field: string
  region: string
  english: EnglishFilter
  topik: TopikFilter
  /** University id, or '' for every university. */
  uni: string
}

export function parseUniversityQuery(params: URLSearchParams): UniversityQuery {
  return {
    q: params.get('q') ?? '',
    programme: pick(params.get('programme'), UNIVERSITY_PROGRAMMES, 'all'),
    region: pick(params.get('region'), REGION_IDS, ''),
  }
}

export function parseDepartmentQuery(params: URLSearchParams): DepartmentQuery {
  const uni = params.get('uni') ?? ''
  return {
    q: params.get('q') ?? '',
    programme: pick(params.get('programme'), DEPARTMENT_PROGRAMMES, 'all'),
    field: pick(params.get('field'), FIELD_IDS, ''),
    region: pick(params.get('region'), REGION_IDS, ''),
    english: pick(params.get('english'), ENGLISH_FILTERS, 'any'),
    topik: pick(params.get('topik'), TOPIK_FILTERS, 'any'),
    uni: getUniversity(uni) ? uni : '',
  }
}

const DEFAULTS: Record<string, string> = { q: '', programme: 'all', field: '', region: '', english: 'any', topik: 'any', uni: '' }

/** URL parameters for a query, leaving out the defaults so links stay short. */
export function queryParams(query: UniversityQuery | DepartmentQuery): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(query)) if (value !== DEFAULTS[key]) out[key] = value
  return out
}

/** Number of filters other than the search words that are set. */
export function activeFilterCount(query: UniversityQuery | DepartmentQuery): number {
  return Object.entries(query).filter(([key, value]) => key !== 'q' && value !== DEFAULTS[key]).length
}

// ---------------------------------------------------------- universities

const byName = (a: UniversityRecord, b: UniversityRecord) => a.nameEn.localeCompare(b.nameEn, 'en')

export function universityInProgramme(u: UniversityRecord, programme: DepartmentProgramme): boolean {
  switch (programme) {
    case 'all':
      return true
    case 'embassy':
      return u.embassyType !== null
    case 'type-a':
      return u.embassyType === 'A'
    case 'type-b':
      return u.embassyType === 'B'
    case 'uic':
      return u.uic !== null
    case 'associate':
      return u.associate
  }
}

const UNIVERSITY_TEXT = new WeakMap<UniversityRecord, string>()

function universityText(u: UniversityRecord): string {
  let text = UNIVERSITY_TEXT.get(u)
  if (text === undefined) {
    text = haystackOf(u.nameEn, u.nameKo, u.nameInGuideline, ...u.campuses)
    UNIVERSITY_TEXT.set(u, text)
  }
  return text
}

/** Universities that match a query, in alphabetical order. */
export function filterUniversities(list: UniversityRecord[], query: UniversityQuery): UniversityRecord[] {
  const tokens = searchTokens(query.q)
  return list
    .filter(
      (u) =>
        universityInProgramme(u, query.programme) &&
        (!query.region || u.regions.includes(query.region)) &&
        (tokens.length === 0 || matchesAll(universityText(u), tokens)),
    )
    .sort(byName)
}

// ----------------------------------------------------------- departments

export const PROGRAMME_ORDER: ProgrammeKey[] = ['embassy', 'uic', 'associate']

/** How a department matched a search; lower is closer. */
export type MatchRank = 0 | 1 | 2

export interface DepartmentMatch {
  department: DepartmentRecord
  /** 0: the department's own name; 1: together with its university, college or campus; 2: only through a second-year option. */
  rank: MatchRank
  /** Second-year options (reference only) that matched the search. */
  viaOptions?: string[]
}

interface DepartmentText {
  own: string
  all: string
  options?: string[]
}

const DEPARTMENT_TEXT = new WeakMap<DepartmentRecord, DepartmentText>()

function departmentText(d: DepartmentRecord): DepartmentText {
  let text = DEPARTMENT_TEXT.get(d)
  if (!text) {
    const u = getUniversity(d.uni)
    const own = haystackOf(d.nameEn, d.nameKo)
    text = {
      own,
      all: `${own}${haystackOf(d.college, d.campus, u?.nameEn, u?.nameKo, u?.nameInGuideline)}`,
      options: d.secondYearOptions?.map((o) => haystackOf(o)),
    }
    DEPARTMENT_TEXT.set(d, text)
  }
  return text
}

function topikWithin(d: DepartmentRecord, filter: TopikFilter): boolean {
  if (filter === 'any' || d.topikMin === null) return true
  return d.topikMin <= Number(filter)
}

function englishWithin(d: DepartmentRecord, filter: EnglishFilter): boolean {
  if (filter === 'any') return true
  if (filter === 'full') return d.english === 'full'
  return d.english !== 'none'
}

function departmentInProgramme(d: DepartmentRecord, programme: DepartmentProgramme): boolean {
  switch (programme) {
    case 'all':
      return true
    case 'embassy':
      return d.program === 'embassy'
    case 'type-a':
    case 'type-b':
      return d.program === 'embassy' && getUniversity(d.uni)?.embassyType === (programme === 'type-a' ? 'A' : 'B')
    case 'uic':
      return d.program === 'uic'
    case 'associate':
      return d.program === 'associate'
  }
}

function rankOf(d: DepartmentRecord, tokens: string[]): Omit<DepartmentMatch, 'department'> | null {
  if (tokens.length === 0) return { rank: 0 }
  const text = departmentText(d)
  if (matchesAll(text.own, tokens)) return { rank: 0 }
  if (matchesAll(text.all, tokens)) return { rank: 1 }
  const viaOptions = (d.secondYearOptions ?? []).filter((_, i) => matchesAll(`${text.all}${text.options![i]}`, tokens))
  return viaOptions.length > 0 ? { rank: 2, viaOptions } : null
}

/**
 * Departments that match a query: closest matches first, then by university
 * and programme; within a university they keep the order the university
 * published.
 */
export function searchDepartments(list: DepartmentRecord[], query: DepartmentQuery): DepartmentMatch[] {
  const tokens = searchTokens(query.q)
  const matches: DepartmentMatch[] = []
  for (const d of list) {
    if (query.uni && d.uni !== query.uni) continue
    if (query.field && d.field !== query.field) continue
    if (query.region && d.region !== query.region) continue
    if (!departmentInProgramme(d, query.programme) || !topikWithin(d, query.topik) || !englishWithin(d, query.english)) continue
    const match = rankOf(d, tokens)
    if (match) matches.push({ department: d, ...match })
  }
  const name = (id: string) => getUniversity(id)?.nameEn ?? id
  return matches.sort(
    (a, b) =>
      a.rank - b.rank ||
      name(a.department.uni).localeCompare(name(b.department.uni), 'en') ||
      PROGRAMME_ORDER.indexOf(a.department.program) - PROGRAMME_ORDER.indexOf(b.department.program),
  )
}

/** A university's departments by programme, in the order the university published them. */
export function departmentsOf(list: DepartmentRecord[], universityId: string): Partial<Record<ProgrammeKey, DepartmentRecord[]>> {
  const out: Partial<Record<ProgrammeKey, DepartmentRecord[]>> = {}
  for (const d of list) if (d.uni === universityId) (out[d.program] ??= []).push(d)
  return out
}

/** Anchor id of a department on its university's page. */
export function departmentAnchor(d: Pick<DepartmentRecord, 'id'>): string {
  return `dept-${d.id}`
}

const URL_USE = new WeakMap<DepartmentRecord[], Map<string, number>>()

/** How many department entries give each web address; an address given for many is a general page. */
export function urlUseCounts(list: DepartmentRecord[]): ReadonlyMap<string, number> {
  let counts = URL_USE.get(list)
  if (!counts) {
    counts = new Map()
    for (const d of list) for (const url of new Set(d.urls ?? [])) counts.set(url, (counts.get(url) ?? 0) + 1)
    URL_USE.set(list, counts)
  }
  return counts
}

/** "26 Embassy Track departments · 1 UIC department", from the counts in the universities file. */
export function departmentCountText(u: UniversityRecord): string {
  const parts: string[] = []
  const add = (n: number | undefined, label: string) => {
    if (n) parts.push(`${n} ${label} department${n === 1 ? '' : 's'}`)
  }
  add(u.departmentCounts.embassy, 'Embassy Track')
  add(u.departmentCounts.uic, 'UIC')
  add(u.departmentCounts.associate, 'Associate Degree')
  return parts.join(' · ')
}

// ------------------------------------------------------------- display

/** A web address as text: without the scheme, shortened when very long. */
/** The address to open: scheme-less addresses as printed ("www.…") get http://, which sites redirect to https themselves. */
export function webHref(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `http://${url}`
}

export function shortUrl(url: string): string {
  const text = url.replace(/^https?:\/\//, '').replace(/\/$/, '')
  return text.length > 64 ? `${text.slice(0, 61)}…` : text
}

/** The programme a department is listed under, e.g. "Embassy Track · Type B". */
export function departmentProgrammeLabel(d: DepartmentRecord): string {
  const u = getUniversity(d.uni)
  if (d.program === 'embassy') return u?.embassyType ? `Embassy Track · Type ${u.embassyType}` : 'Embassy Track'
  if (d.program === 'uic') return d.degree === 'associate' ? 'University Track · UIC (associate degree)' : 'University Track · UIC (bachelor’s)'
  return 'University Track · Associate Degree'
}

/** "4" → "4 years"; "4 or 5(Architecture)" → "4 or 5 years (Architecture)". */
export function formatYears(years: string): string {
  const m = /^(.*?)\s*\((.+)\)$/.exec(years.trim())
  return m ? `${m[1]} years (${m[2]})` : `${years} years`
}

export function regionsText(u: UniversityRecord): string {
  return u.regions.map((r) => REGION_LABELS[r] ?? r).join(', ')
}

/** Campus names as published, without spelling variants of the same campus ("Gyeonggi/ Namyangju" and "Gyeonggi / Namyangju"). */
export function campusList(u: UniversityRecord): string[] {
  const seen = new Map<string, string>()
  for (const c of u.campuses) {
    const key = c.replace(/\s+/g, '').toLowerCase()
    if (!seen.has(key)) seen.set(key, c.replace(/\s*\/\s*/g, ' / '))
  }
  return [...seen.values()]
}
