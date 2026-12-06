import type { ProgramId, ScholarshipProgram, ScholarshipYear } from './model'

export const PROGRAMS: Record<ProgramId, ScholarshipProgram> = {
  'gks-u': {
    id: 'gks-u',
    name: 'Global Korea Scholarship for Undergraduate Degrees',
    shortName: 'GKS-U',
    country: 'KR',
    administeringOrganization: 'National Institute for International Education (NIIED), Ministry of Education',
    degreeLevels: ['associate', 'bachelor'],
    description:
      'Korean government scholarship for international students to study for an associate or bachelor’s degree at a Korean university, after one year of Korean language study.',
    sourceIds: ['S1', 'S30'],
  },
  'gks-g': {
    id: 'gks-g',
    name: 'Global Korea Scholarship for Graduate Degrees',
    shortName: 'GKS-G',
    country: 'KR',
    administeringOrganization: 'National Institute for International Education (NIIED), Ministry of Education',
    degreeLevels: ['master', 'doctoral'],
    description:
      'Korean government scholarship for international students to study for a master’s or doctoral degree at a Korean university.',
    sourceIds: ['S8', 'S30'],
  },
}

export const SCHOLARSHIP_YEARS: ScholarshipYear[] = [
  {
    programId: 'gks-u',
    year: 2027,
    label: '2027 GKS-U',
    status: 'current',
    officialGuidelineSourceId: 'S1',
    publicationDate: '2026-09-09',
    lastVerified: '2026-12-06',
    summary:
      'Selection in progress. Applications closed on 30 September 2026. Embassy Track 2nd-round results were published on 2 December 2026; final results are expected on 7 January 2027 (tentative).',
    sourceIds: ['S1', 'S2', 'S4'],
  },
  {
    programId: 'gks-u',
    year: 2028,
    label: '2028 GKS-U',
    status: 'not-published',
    lastVerified: '2026-12-06',
    summary:
      'Not published. For reference only: the 2026 and 2027 guidelines were posted on 5 September 2025 and 9 September 2026.',
    sourceIds: ['S4', 'S23', 'S1'],
  },
  {
    programId: 'gks-u',
    year: 2026,
    label: '2026 GKS-U',
    status: 'previous',
    officialGuidelineSourceId: 'S23',
    publicationDate: '2025-09-05',
    lastVerified: '2026-12-06',
    summary: 'Completed. Final results were announced on 9 January 2026.',
    sourceIds: ['S23', 'S22'],
  },
  {
    programId: 'gks-g',
    year: 2027,
    label: '2027 GKS-G',
    status: 'not-published',
    lastVerified: '2026-12-06',
    summary:
      'Not published. For reference only: past graduate guidelines were posted on 10 February 2023, 8 February 2024, 24 January 2025 and 2 February 2026.',
    sourceIds: ['S4'],
  },
  {
    programId: 'gks-g',
    year: 2026,
    label: '2026 GKS-G',
    status: 'previous',
    officialGuidelineSourceId: 'S8',
    publicationDate: '2026-02-02',
    lastVerified: '2026-12-06',
    summary: 'Completed. Final results were announced on 1 July 2026. These are the latest published graduate rules.',
    sourceIds: ['S8', 'S21'],
  },
]

export function yearsFor(program: ProgramId): ScholarshipYear[] {
  return SCHOLARSHIP_YEARS.filter((y) => y.programId === program).sort((a, b) => b.year - a.year)
}

export function getYear(program: ProgramId, year: number): ScholarshipYear | undefined {
  return SCHOLARSHIP_YEARS.find((y) => y.programId === program && y.year === year)
}

/**
 * What to show as "where GKS stands" for a programme: the cycle in progress,
 * the next cycles that are not published yet, and, when no cycle is in
 * progress, the latest completed one (whose rules the app uses as reference).
 */
export function statusYears(program: ProgramId): ScholarshipYear[] {
  const years = yearsFor(program)
  const current = years.filter((y) => y.status === 'current')
  const next = years.filter((y) => y.status === 'not-published').sort((a, b) => a.year - b.year)
  return [...current, ...next, ...(current.length ? [] : [latestPublished(program)])]
}

/** The latest year whose guideline has been published (current or previous). */
export function latestPublished(program: ProgramId): ScholarshipYear {
  const published = yearsFor(program).filter((y) => y.status !== 'not-published')
  if (!published.length) throw new Error(`No published year for ${program}`)
  return published[0]
}
