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
