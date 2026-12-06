import type { Requirement } from '../model'

/**
 * 2026 GKS-G rules (S8, file "0220"). The 2027 GKS-G guideline was not published
 * on 6 December 2026, so these are shown only as last year's rules.
 */

type Draft = Pick<Requirement, 'id' | 'type' | 'title' | 'description'> & Partial<Requirement>

const g = (r: Draft): Requirement => ({
  program: 'gks-g',
  year: 2026,
  levels: ['master', 'doctoral'],
  tracks: 'all',
  country: 'all',
  setBy: 'NIIED',
  scope: 'universal',
  sourceIds: ['S8'],
  verification: 'historical',
  ...r,
})

export const GKSG_2026_REQUIREMENTS: Requirement[] = [
  g({
    id: 'G-01',
    type: 'eligibility',
    title: 'Age (2026 rules)',
    description:
      'Under 40: born on or after 1 September 1986. Current academic professors from ODA-recipient countries: under 45, born on or after 1 September 1981.',
    reference: '2026 GKS-G guideline §4',
    note: 'The English guideline says "born after"; the Korean guideline, which prevails, says 1986.9.1. 이후 (on or after).',
  }),
  g({
    id: 'G-02',
    type: 'eligibility',
    title: 'Grades (2026 rules)',
    description:
      'CGPA of the entire previous degree programme: 80 or more on a 100-point scale, or top 20% of the class, or at least 2.64/4.0, 2.80/4.3, 2.91/4.5 or 3.23/5.0.',
    reference: '2026 GKS-G guideline §4',
  }),
  g({
    id: 'G-03',
    type: 'country',
    title: 'India places (2026)',
    description: 'Embassy Track 26; University Track General 5 and R-GKS 42.',
    country: 'IN',
    reference: '2026 GKS-G guideline §3',
  }),
  g({
    id: 'G-04',
    type: 'eligibility',
    title: 'Degree held (2026 rules)',
    description:
      'A bachelor’s degree for master’s applicants and a master’s degree for doctoral applicants, held or expected by 31 July 2026. Expected graduates had to send the final certificate and transcript to NIIED by 31 July 2026.',
    reference: '2026 GKS-G guideline §4',
  }),
  g({
    id: 'G-05',
    type: 'eligibility',
    title: 'Citizenship (2026 rules)',
    description:
      'Citizens of invited countries; the applicant and both parents must not hold Korean citizenship, and dual citizens are not eligible. The International Organization programme was open to all countries.',
    reference: '2026 GKS-G guideline §4',
  }),
  g({
    id: 'G-06',
    type: 'restriction',
    title: 'No Korean high school or university (2026 rules)',
    description:
      'Graduates (or expected graduates) of a high school in Korea, including international schools, or of a Korean university (undergraduate or graduate) could not apply, nor graduates of their online programmes or students in their final year at a Korean university.',
    scope: 'conditional',
    reference: '2026 GKS-G guideline §4',
  }),
  g({
    id: 'G-07',
    type: 'restriction',
    title: 'Earlier Korean government scholarships (2026 rules)',
    description:
      'Anyone who previously received a Korean government scholarship could not apply: those who enrolled in a degree on another Korean government scholarship, GKS scholars whose scholarship was cancelled after starting a degree (including the Korean language year) or the IRTS Korean programme, and former GKS degree or research scholars. Former exchange-student and IRTS Korean-language scholars could apply.',
    scope: 'conditional',
    reference: '2026 GKS-G guideline §4',
  }),
  g({
    id: 'G-08',
    type: 'restriction',
    title: 'Withdrawal in the past three years (2026 rules)',
    description: 'Final successful candidates of a GKS degree programme in the past three years who withdrew or were disqualified before enrolment could not apply.',
    scope: 'conditional',
    reference: '2026 GKS-G guideline §4',
  }),
]
