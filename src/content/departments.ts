import type { ProgrammeKey } from './universities'
import departmentsUrl from './data/gksu-2027-departments.json?url'
import { fetchJson } from './fetchJson'

/**
 * Department entries of the 2027 University Information files (S6), as
 * published (scripts/research/build_university_data.py). The file is large,
 * so it is loaded only when an explorer needs it, and kept in memory
 * afterwards.
 */

export type EnglishShare = 'none' | 'partial' | 'full'
export type StartKey = 'march-or-september' | 'march' | 'september'

export interface DepartmentRecord {
  id: string
  /** University id in the universities dataset. */
  uni: string
  program: ProgrammeKey
  nameEn: string
  nameKo?: string
  college?: string
  field: string
  degree: 'bachelor' | 'associate'
  /** Length of the degree, as published, e.g. "4". */
  years: string
  /** Language of instruction, as published, e.g. "Korean 100%". */
  medium: string
  /** Normalised from `medium`, for filtering. */
  english: EnglishShare
  /** Language requirement, as published. */
  topik: string
  /** Lowest TOPIK level the requirement names; null when it names none. */
  topikMin: number | null
  /** The requirement also asks for an English test. */
  alsoEnglish: boolean
  /** Entry months, as published. */
  starts: string
  startKey: StartKey
  campus: string
  region: string
  urls?: string[]
  /** Remarks, as published (they may hold a contact e-mail address). */
  remarks?: string
  /** Office phone given for a University Track department, as published. */
  phone?: string
  /** Office e-mail given for a University Track department, as published. */
  email?: string
  /** Departments that can be chosen from the second year; reference only. */
  secondYearOptions?: string[]
  secondYearNote?: string
  applyUrls?: string[]
}

export interface DepartmentDataset {
  programYear: number
  program: string
  sourceNotice: string
  sourceAttachments: string[]
  lastVerified: string
  departments: DepartmentRecord[]
}

let loaded: DepartmentDataset | null = null
let pending: Promise<DepartmentDataset> | null = null

/** The departments, if they have been loaded already. */
export function loadedDepartments(): DepartmentDataset | null {
  return loaded
}

/** Loads the department file once; a failed load can be retried. */
export function loadDepartments(): Promise<DepartmentDataset> {
  if (loaded) return Promise.resolve(loaded)
  pending ??= fetchJson<DepartmentDataset>(departmentsUrl).then(
    (data) => {
      loaded = data
      return loaded
    },
    (error: unknown) => {
      pending = null
      throw error
    },
  )
  return pending
}
