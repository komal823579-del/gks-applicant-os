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
}

/**
 * University website links that did not open during research on 6 December
 * 2026 (docs/research/F §4), nor in two more checks on 7 December 2026
 * (docs/research/data/gksu-2027-link-checks.md). They are shown as
 * published, with the result next to them; most probably work in a normal
 * browser.
 */
export const UNCONFIRMED_LINKS: Readonly<Record<string, LinkCheck>> = {
  'http://www.hanyang.ac.kr': { result: 'blocked by a bot check (error 403)' },
  'http://www.sogang.ac.kr': { result: 'its security certificate could not be verified' },
  'http://www.dju.ac.kr': { result: 'server error (503)' },
  'http://www.ajou.ac.kr/oia': { result: 'server error (503)' },
  'https://www.skuniv.ac.kr/': { result: 'a secure connection could not be made' },
  'http://www.skku.edu': { result: 'a secure connection could not be made' },
  'http://admission-global.skku.edu/': { result: 'a secure connection could not be made' },
  'http://www.hoseo.ac.kr/Home/Main.mbz': { result: 'bad request (error 400)' },
  'https://www.kmu.ac.kr': { result: 'its security certificate could not be verified' },
  'https://intl.jejunu.ac.kr/intl/admission/noticeforeigner.htm': { result: 'its security certificate could not be verified' },
  'http://www.unist.ac.kr': { result: 'server error (503)' },
  'https://www.ut.ac.kr/': { result: 'the server sent an empty reply' },
  'http://www.mokwon.ac.kr': {
    result: 'the site answered that access from overseas is restricted (error 403)',
    note: 'It may not open from India or other countries outside Korea.',
  },
  'https://www.kit.ac.kr': { result: 'its security certificate could not be verified' },
  'http://www.kongju.ac.kr': { result: 'it did not answer in time' },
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
