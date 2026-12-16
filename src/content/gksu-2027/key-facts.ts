import type { SourceId } from '../model'

/**
 * Key numbers of the 2027 GKS-U scholarship, shown as tiles on GKS 101 and Home.
 * Each one quotes a verified requirement record (requirements.ts) word for word:
 * `quote` must appear in that record's description (see key-facts.test.ts).
 * The Korean and English benefit tables give the same amounts (checked 16 Dec 2026).
 */
export interface KeyFactEntry {
  value: string
  label: string
  requirementId: string
  quote: string
  to: string
}

export const GKSU_KEY_FACTS: KeyFactEntry[] = [
  {
    value: 'KRW 14,400,000',
    label: 'Allowance per year during the degree',
    requirementId: 'U-B05',
    quote: 'KRW 14,400,000 per year during the degree',
    to: '/gks-101#benefits',
  },
  {
    value: 'KRW 13,560,000',
    label: 'Allowance per year in the language year',
    requirementId: 'U-B05',
    quote: 'KRW 13,560,000 per year during the language programme',
    to: '/gks-101#benefits',
  },
  {
    value: 'KRW 5,000,000',
    label: 'Tuition paid per semester, at most',
    requirementId: 'U-B02',
    quote: 'NIIED pays up to KRW 5,000,000 per semester',
    to: '/gks-101#benefits',
  },
  {
    value: '1 year',
    label: 'Korean language study before the degree',
    requirementId: 'U-B01',
    quote: 'One year of Korean language study',
    to: '/gks-101#levels',
  },
]

export const KEY_FACTS_SOURCES: SourceId[] = ['S1', 'S5']
export const KEY_FACTS_YEAR = '2027 GKS-U; amounts may change'
