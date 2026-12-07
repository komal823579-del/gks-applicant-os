import data from './data/gksu-2027-universities.json'

/**
 * The 80 institutions of the 2027 GKS-U University Information files (S6),
 * extracted in docs/research. Department lists are in a separate, larger file
 * that the explorers load on demand.
 */

export type EmbassyType = 'A' | 'B'
export type ProgrammeKey = 'embassy' | 'uic' | 'associate'

export interface UniversityRecord {
  id: string
  nameEn: string
  nameKo: string
  /** Spelling used in the guideline, when it differs from nameEn. */
  nameInGuideline?: string
  /** Embassy Track university type, or null when the institution is not on the Embassy Track. */
  embassyType: EmbassyType | null
  /** UIC participation and the degree it leads to. */
  uic: 'bachelor' | 'associate' | null
  /** Takes part in the Associate Degree programme. */
  associate: boolean
  campuses: string[]
  regions: string[]
  links: string[]
  linkNote?: string
  notes?: string[]
  departmentCounts: Partial<Record<ProgrammeKey, number>>
  sourceFiles: { zip: string; file: string }[]
  /** UIC places per department; only for UIC institutions. */
  uicQuotas?: { department: string; quota: number }[]
}

export interface UniversityDataset {
  programYear: number
  program: string
  sourceNotice: string
  sourceAttachments: string[]
  lastVerified: string
  regions: Record<string, string>
  fields: Record<string, string>
  universities: UniversityRecord[]
}

export const UNIVERSITY_DATA = data as UniversityDataset
export const UNIVERSITIES: UniversityRecord[] = UNIVERSITY_DATA.universities

const BY_ID = new Map(UNIVERSITIES.map((u) => [u.id, u]))

export function getUniversity(id: string): UniversityRecord | undefined {
  return BY_ID.get(id)
}

export function universityName(id: string): string {
  return BY_ID.get(id)?.nameEn ?? id
}

export const REGION_LABELS: Record<string, string> = UNIVERSITY_DATA.regions
export const FIELD_LABELS: Record<string, string> = UNIVERSITY_DATA.fields

export interface LinkCheck {
  /** What happened when the link was opened. */
  result: string
  /** What it means for an applicant, when more than "try it in your browser". */
  note?: string
  /** The site answered that it refuses visitors from outside Korea. */
  overseasBlocked?: boolean
}

/**
 * Official web addresses that did not open in our checks, with what happened.
 * University website links (from the overview PDFs) were tried on 6 December
 * 2026 (docs/research/F §4) and twice on 7 December 2026, the second time
 * through a web reader outside our network (docs/research/data/
 * gksu-2027-link-checks.md). The addresses from the overview contact sections
 * were tried once, on 7 December 2026. They stay in the app as published,
 * flagged; most probably open in a normal browser. Keys are written without
 * the scheme or a final slash (see unconfirmedLink).
 */
export const UNCONFIRMED_LINKS: Readonly<Record<string, LinkCheck>> = {
  'www.hanyang.ac.kr': { result: 'blocked by a bot check (error 403), also through a web reader' },
  'www.sogang.ac.kr': { result: 'its security certificate could not be verified; through a web reader, a server error (503)' },
  'www.dju.ac.kr': { result: 'a server error (503), also through a web reader' },
  'www.ajou.ac.kr/oia': { result: 'a server error (503), also through a web reader' },
  'www.hoseo.ac.kr/home/main.mbz': { result: 'bad request (error 400), also through a web reader' },
  'www.kmu.ac.kr': { result: 'its security certificate could not be verified; through a web reader, a server error (503)' },
  'intl.jejunu.ac.kr/intl/admission/noticeforeigner.htm': {
    result: 'its security certificate could not be verified; through a web reader, a server error (503)',
  },
  'www.ut.ac.kr': { result: 'the server sent an empty reply; through a web reader, a server error (503)' },
  'www.mokwon.ac.kr': {
    result: 'the site answered that access from overseas is restricted (error 403)',
    note: 'It may not open from India or other countries outside Korea.',
    overseasBlocked: true,
  },
  'www.kit.ac.kr': { result: 'its security certificate could not be verified; through a web reader, a server error (503)' },
  // In the overview contact sections; tried once, on 7 December 2026.
  'www.ajou.ac.kr': { result: 'a server error (503)' },
  'www.ajou.ac.kr/iadmissions': { result: 'a server error (503)' },
  'sgee.sch.ac.kr': { result: 'a server error (503)' },
  'www.dju.ac.kr/global/main.do': { result: 'it did not answer in time' },
}

/** An address as UNCONFIRMED_LINKS writes it: no scheme, no final slash, in lower case. */
export function linkKey(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '')
    .toLowerCase()
}

/** What happened when we tried an official address, if it did not open. */
export function unconfirmedLink(url: string): LinkCheck | undefined {
  return UNCONFIRMED_LINKS[linkKey(url)]
}

/** Dates of the link checks behind UNCONFIRMED_LINKS. */
export const LINKS_CHECKED = ['2026-12-06', '2026-12-07']

/** The programmes an institution takes part in, as short labels. */
export function programmeLabels(u: UniversityRecord): string[] {
  const labels: string[] = []
  if (u.embassyType) labels.push(`Embassy Track · Type ${u.embassyType}`)
  if (u.uic) labels.push(u.uic === 'bachelor' ? 'UIC · bachelor’s' : 'UIC · associate degree')
  if (u.associate) labels.push('Associate Degree programme')
  return labels
}
