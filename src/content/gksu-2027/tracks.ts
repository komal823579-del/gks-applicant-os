import type { SourceId, TrackId, Verification } from '../model'

/**
 * Embassy Track vs University Track for 2027 GKS-U (PRD §6.4). Rows are
 * official facts from the guideline (S1 §I, §III, §V; S5) and the University
 * Track file (S3). The considerations and the decision guide are our own
 * guidance (Platform Guidance): they describe procedural differences and never
 * say that one track is better.
 */

export interface TrackCell {
  text: string
  sourceIds: SourceId[]
  verification?: Verification
}

export interface TrackRow {
  id: string
  label: string
  embassy: TrackCell
  university: TrackCell
}

export const TRACK_NAMES: Record<TrackId, string> = {
  embassy: 'Embassy Track',
  university: 'University Track',
}

const G: SourceId[] = ['S1', 'S5']

export const TRACK_ROWS: TrackRow[] = [
  {
    id: 'route',
    label: 'Application route',
    embassy: {
      text: 'Through the Korean embassy in your country (for India, the Korean Education Centre in India, which works with the Embassy of the Republic of Korea in India), with an online application on Study in Korea. Programmes: General, R-GKS, Overseas Koreans & Adoptees.',
      sourceIds: [...G, 'S27'],
    },
    university: {
      text: 'Directly to one participating university, which recommends the applicants it selects to NIIED. Programmes: UIC and Associate Degree.',
      sourceIds: G,
    },
  },
  {
    id: 'who',
    label: 'Who can apply',
    embassy: {
      text: 'General: citizens of the 74 invited countries. R-GKS: 52 countries. Overseas Koreans & Adoptees: 7 countries. India is invited for General and R-GKS.',
      sourceIds: G,
    },
    university: {
      text: 'UIC: citizens of every country except Korea. Associate Degree: citizens of the 74 invited countries.',
      sourceIds: G,
    },
  },
  {
    id: 'degree',
    label: 'Degree',
    embassy: { text: 'Bachelor’s degree only.', sourceIds: G },
    university: { text: 'UIC: bachelor’s or associate degree. Associate Degree programme: associate degree.', sourceIds: G },
  },
  {
    id: 'places',
    label: 'Places in 2027',
    embassy: {
      text: '156: General 88, R-GKS 61, Overseas Koreans & Adoptees 7. India: 2 General and 2 R-GKS places.',
      sourceIds: G,
    },
    university: {
      text: '130: UIC 100 (13 institutions), Associate Degree 30 (9 institutions). No places per country are published.',
      sourceIds: G,
    },
  },
  {
    id: 'fields',
    label: 'Fields of study',
    embassy: {
      text: 'Any department listed by the participating universities in the University Information files. Night-school, short-term, online and distance programmes are excluded.',
      sourceIds: ['S1', 'S5', 'S6'],
    },
    university: {
      text: 'UIC: only the listed science and engineering departments. Associate Degree: the departments listed by the 9 institutions.',
      sourceIds: ['S1', 'S5', 'S6'],
    },
  },
  {
    id: 'choices',
    label: 'University choices',
    embassy: {
      text: 'General and Overseas Koreans & Adoptees: up to 3 universities, at least one of them Type B, which goes in Choice 1 on Form 1 (28 Type A and 42 Type B universities). R-GKS: up to 2 Type B universities. Not two departments at the same university.',
      sourceIds: ['S1', 'S5', 'S7'],
    },
    university: { text: 'One university and one department.', sourceIds: G },
  },
  {
    id: 'submission',
    label: 'Submission process',
    embassy: {
      text: 'Online application with scanned documents. After passing round 1, applicants send the originals (signed forms, the recommendation letter, apostilled certificates) through the embassy to NIIED.',
      sourceIds: G,
    },
    university: {
      text: 'By each university’s own method: post, in person or e-mail. Some universities required apostilled documents already for round 1.',
      sourceIds: ['S1', 'S3'],
      verification: 'varies',
    },
  },
  {
    id: 'stages',
    label: 'Selection stages',
    embassy: {
      text: '1. Embassy (documents and an interview) → 2. NIIED → 3. the universities you chose → final results. Anyone not accepted by any chosen university in round 3 is not selected.',
      sourceIds: G,
    },
    university: {
      text: '1. The university (documents and an interview) → 2. NIIED → final results. There is no 3rd round.',
      sourceIds: G,
    },
  },
  {
    id: 'university-requirements',
    label: 'University-specific requirements',
    embassy: {
      text: 'Each university and department may set its own requirements, such as a TOPIK level, an English test or a portfolio. Check them before choosing: the universities review Embassy Track candidates in round 3.',
      sourceIds: ['S1', 'S6'],
      verification: 'varies',
    },
    university: {
      text: 'Each university and department may set its own requirements and extra documents. Check them before applying: the university itself runs round 1.',
      sourceIds: ['S1', 'S3', 'S6'],
      verification: 'varies',
    },
  },
  {
    id: 'country',
    label: 'Country-specific requirements',
    embassy: {
      text: 'Each embassy sets its own round-1 procedure: interview format and dates, and how and when originals are submitted. For India this could not be verified: the embassy website could not be opened during research.',
      sourceIds: ['S1', 'S20'],
      verification: 'not-verified',
    },
    university: {
      text: 'No embassy stage. Documents still need an apostille or consular confirmation from the country that issued them (for India: the Ministry of External Affairs).',
      sourceIds: ['S1', 'S5', 'S16'],
    },
  },
  {
    id: 'dates',
    label: 'Important dates (2027 cycle)',
    embassy: {
      text: 'Applications closed on 30 September 2026. 3rd-round results 24 December 2026, 10:00 KST (tentative). Final university choice by 29 December 2026, 18:00 KST. Final results 7 January 2027 (expected).',
      sourceIds: ['S1', 'S2'],
    },
    university: {
      text: 'Applications closed (September–November 2026, by university). 2nd-round results expected within December 2026. Final results 7 January 2027 (expected).',
      sourceIds: ['S1', 'S5', 'S3'],
    },
  },
  {
    id: 'switching',
    label: 'Moving between tracks',
    embassy: {
      text: 'Applicants who failed Embassy Track round 1 could still apply through the University Track. Round-1 passers, including reserves, could not.',
      sourceIds: G,
    },
    university: {
      text: 'Only one application is allowed: applying through both tracks at the same time counts as a duplicate application and is excluded.',
      sourceIds: G,
    },
  },
]

/** Procedural differences worth weighing. Our guidance, built on the rows above. */
export const TRACK_CONSIDERATIONS: Record<TrackId, { title: string; points: string[] }> = {
  embassy: {
    title: 'What the Embassy Track involves',
    points: [
      'You can list up to three universities (two on R-GKS), so one university’s decision does not end your application. The guideline warns that if many applicants choose the same universities, you can fail at all of them in round 3, so spread your choices thoughtfully.',
      'All fields offered by the participating universities are open, but places are set per country: India has 4 (2 General, 2 R-GKS).',
      'Three rounds, run by three different bodies. Results come from the embassy, NIIED and the universities.',
      'The embassy’s own procedure matters in round 1. For India it could not be verified, so contact the embassy early.',
    ],
  },
  university: {
    title: 'What the University Track involves',
    points: [
      'You deal directly with one university, which explains its own requirements and dates.',
      'Only one university and one department: if you are not selected, there is no second choice that year.',
      'UIC covers only the listed science and engineering departments; the Associate Degree programme leads to an associate degree.',
      'UIC places are not divided by country, and UIC is open to every nationality except Korean.',
      'Two rounds instead of three, but each university sets its own dates and method, so you must follow that university’s call closely.',
    ],
  },
}

export interface DecisionQuestion {
  question: string
  answer: string
  sourceIds: SourceId[]
}

/** Decision-support guide (PRD §6.4): questions that point to the relevant procedural facts. */
export const TRACK_DECISION_GUIDE: DecisionQuestion[] = [
  {
    question: 'Do you want a bachelor’s degree outside science and engineering?',
    answer: 'Only the Embassy Track (General or R-GKS) covers every field the participating universities list. UIC covers its listed science and engineering departments only.',
    sourceIds: G,
  },
  {
    question: 'Do you want an associate degree?',
    answer: 'Only the University Track offers one: the Associate Degree programme (9 institutions) or UIC at the 3 associate institutions.',
    sourceIds: G,
  },
  {
    question: 'Are you set on one particular university and department?',
    answer: 'Check where it takes part: on the University Track it would be your only choice; on the Embassy Track (if it is a Type A or B university) you can add up to two more choices. Look it up in the University Explorer.',
    sourceIds: ['S1', 'S6'],
  },
  {
    question: 'Do you want to keep several universities open?',
    answer: 'The Embassy Track allows up to three choices (General, Overseas Koreans & Adoptees) or two (R-GKS). The University Track allows one.',
    sourceIds: G,
  },
  {
    question: 'Is your country not invited to the Embassy Track?',
    answer: 'UIC is open to citizens of every country except Korea. (India is invited.)',
    sourceIds: G,
  },
  {
    question: 'Did you fail the Embassy Track first round?',
    answer: 'You could still apply to a University Track programme in the same year, if that university’s deadline had not passed. Passers, including reserves, could not.',
    sourceIds: G,
  },
]
