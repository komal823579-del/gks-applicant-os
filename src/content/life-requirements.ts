import type { Requirement } from './model'

/**
 * Rules for life in Korea that apply to GKS scholars. P-01–P-07 match
 * docs/research/C-requirement-matrix.md; P-08–P-11 come from Study in Korea (S32, S13).
 * Rules from the 2024 orientation book (S10) carry the edition label because
 * newer orientation material was not published.
 */

type Draft = Pick<Requirement, 'id' | 'title' | 'description' | 'sourceIds'> & Partial<Requirement>

const p = (r: Draft): Requirement => ({
  program: 'all',
  year: 'current',
  type: 'life',
  levels: 'all',
  tracks: 'all',
  country: 'all',
  setBy: 'Korea Immigration Service',
  scope: 'universal',
  verification: 'confirmed',
  ...r,
})

const BOOK = { year: 'current' as const, edition: '2024 edition', setBy: 'NIIED', verification: 'single-source' as const }

export const LIFE_REQUIREMENTS: Requirement[] = [
  p({
    id: 'P-01',
    title: 'Foreigner registration within 90 days',
    description:
      'Register with the local immigration office within 90 days of entry (alien registration card). Bring the application form, passport, a photo, a certificate of enrolment, proof of where you live and the fee.',
    sourceIds: ['S14', 'S10'],
    reference: 'Study in Korea: Residence; Orientation book',
  }),
  p({
    id: 'P-02',
    title: 'Report a new address within 15 days',
    description: 'Report a change of address within 15 days of moving. Failing to do so can lead to a fine of up to KRW 1,000,000.',
    sourceIds: ['S14'],
    verification: 'single-source',
    reference: 'Study in Korea: Residence',
  }),
  p({
    ...BOOK,
    id: 'P-03',
    title: 'Monthly allowance and days in Korea',
    description:
      'The allowance is paid through the university into a Korean bank account. It is paid in full for a month with 15 or more days in Korea, and otherwise in proportion to the days in Korea.',
    sourceIds: ['S10'],
    reference: 'Orientation book (2024)',
  }),
  p({
    ...BOOK,
    id: 'P-04',
    title: 'Leaving Korea during the scholarship',
    description:
      'During the language programme, only for emergencies: up to two weeks, with approval, requested at least seven days ahead. During the degree: up to two weeks per semester with approval; vacation travel only within the university’s vacation.',
    sourceIds: ['S10'],
    reference: 'Orientation book (2024)',
  }),
  p({
    ...BOOK,
    id: 'P-05',
    title: 'Part-time work',
    description:
      'Only during vacations, with the university’s approval in advance and within immigration rules. During the degree there are listed exceptions: on-campus work scholarships, university research, curriculum-linked placements and career-linked internships. This is stricter than the general immigration rules for students.',
    sourceIds: ['S10', 'S14'],
    reference: 'Orientation book (2024)',
  }),
  p({
    ...BOOK,
    id: 'P-06',
    title: 'Warnings',
    description:
      'Warnings are given for unexcused absences (3 days in a row or 5 days in a month during the language programme), a semester grade below 70 out of 100 (undergraduates), and leaving Korea without permission.',
    sourceIds: ['S10'],
    reference: 'Orientation book (2024)',
  }),
  p({
    ...BOOK,
    id: 'P-07',
    title: 'Losing the scholarship',
    description:
      'Reasons include not reaching TOPIK 3 by the end of the language programme (unless approved), three warnings, expulsion and leaving Korea beyond the permitted limits.',
    sourceIds: ['S10'],
    reference: 'Orientation book (2024)',
  }),
  p({
    id: 'P-08',
    title: 'National Health Insurance',
    description:
      'International students are enrolled in National Health Insurance automatically. D-2 (study) visa holders: from the date of foreigner registration on first entry. D-4 (general training) visa holders: six months after entry. The card and guide are sent to your address in Korea.',
    setBy: 'National Health Insurance Service',
    sourceIds: ['S32'],
    verification: 'single-source',
    reference: 'Study in Korea: Living in Korea',
    note: 'Which visa GKS scholars receive is set out in NIIED’s entry guidelines, which had not been published.',
  }),
  p({
    id: 'P-09',
    title: 'Opening a bank account',
    description:
      'Take ID (passport, alien registration card or resident registration card), a seal or signature and proof of the purpose of the account. Banks are usually open 9:00 to 16:00.',
    setBy: 'Banks',
    sourceIds: ['S32'],
    verification: 'single-source',
    reference: 'Study in Korea: Living in Korea',
  }),
  p({
    id: 'P-10',
    title: 'Getting a mobile phone',
    description:
      'Prepaid plans need a passport; postpaid plans need the alien registration card. A student ID may also be asked for. Requirements differ by provider.',
    setBy: 'Mobile providers',
    sourceIds: ['S32'],
    verification: 'single-source',
    reference: 'Study in Korea: Living in Korea',
  }),
  p({
    id: 'P-11',
    title: 'Arriving at the airport',
    description:
      'People intending to stay more than 90 days do not need to submit an arrival card. Foreigners aged 17 and over give fingerprints and a face photo at immigration. Travellers with goods to declare complete a customs declaration, which can be done online.',
    sourceIds: ['S13'],
    verification: 'single-source',
    reference: 'Study in Korea: Immigration procedures',
  }),
]
