import type { SourceId, SubProgramId, TrackId } from '../model'

/**
 * 2027 GKS-U programmes, tracks and places, from the guideline §I.2–I.4 (S1),
 * checked against the Korean text (S5). Counts of institutions are also
 * checked against the University Information dataset by content tests.
 */

export const GKSU_2027_SOURCES: SourceId[] = ['S1', 'S5']

export interface SubProgramme {
  id: SubProgramId
  track: TrackId
  name: string
  degree: string
  places: number
  /** Countries whose citizens can apply; 'all' for every country except Korea. */
  countries: number | 'all'
  description: string
  /** Universities applicants can choose from. */
  universities: string
}

export const GKSU_2027_PROGRAMMES: SubProgramme[] = [
  {
    id: 'general',
    track: 'embassy',
    name: 'General',
    degree: 'Bachelor’s',
    places: 88,
    countries: 74,
    description: 'Majors at participating Type A and Type B universities.',
    universities: 'Up to three universities, at least one of them Type B',
  },
  {
    id: 'r-gks',
    track: 'embassy',
    name: 'R-GKS (regional)',
    degree: 'Bachelor’s',
    places: 61,
    countries: 52,
    description: 'Majors at participating regional (Type B) universities.',
    universities: 'Up to two Type B universities',
  },
  {
    id: 'oa',
    track: 'embassy',
    name: 'Overseas Koreans & Adoptees',
    degree: 'Bachelor’s',
    places: 7,
    countries: 7,
    description: 'For eligible overseas Koreans and adoptees.',
    universities: 'Up to three universities, at least one of them Type B',
  },
  {
    id: 'uic',
    track: 'university',
    name: 'UIC (University–Industry Cooperation)',
    degree: 'Bachelor’s or associate',
    places: 100,
    countries: 'all',
    description: 'Science and engineering programmes with industry cooperation and settlement and employment support, at 13 institutions.',
    universities: 'One university and one department',
  },
  {
    id: 'associate',
    track: 'university',
    name: 'Associate Degree',
    degree: 'Associate',
    places: 30,
    countries: 74,
    description: 'Associate-degree programmes at 9 participating institutions.',
    universities: 'One university and one department',
  },
]

export const GKSU_2027_TOTALS = {
  places: 286,
  embassyPlaces: 156,
  embassyCountries: 74,
  typeA: 28,
  typeB: 42,
  uicInstitutions: 13,
  uicBachelorInstitutions: 10,
  uicAssociateInstitutions: 3,
  associateInstitutions: 9,
  /** Institutions in the University Information files (S6). */
  institutions: 80,
} as const

/** India's Embassy Track places for 2027 (S1 §I.3; I-01). */
export const INDIA_2027_PLACES = { general: 2, rgks: 2, oa: 0, total: 4 } as const

/** Duration (S1 §I.2, §VII). */
export const GKSU_2027_DURATION = {
  bachelor: '5–7 years: 1 year of Korean language study + 4–6 years of degree study',
  associate: '3–4 years: 1 year of Korean language study + 2–3 years of degree study',
} as const
