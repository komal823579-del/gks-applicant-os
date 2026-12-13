import type { RoadmapStage, RoadmapStageId } from './model'
import type { StageId } from './stages'

/**
 * Applicant roadmap (PRD §6.6). The stages, tasks and timing are our guidance
 * (Platform Guidance); the facts under "What to know" are official, each with
 * its source and year. Timing advice is built on official past dates and never
 * presented as a rule.
 */

const Y27 = '2027 GKS-U'

export const ROADMAP: RoadmapStage[] = [
  {
    id: 'understand',
    title: 'Understand GKS',
    objective: 'Know what the scholarship covers, how selection works and which year’s guideline applies to you.',
    tasks: [
      { text: 'Read what GKS is and what it pays for.', to: '/gks-101' },
      { text: 'See how the Embassy Track and the University Track differ.', to: '/tracks' },
      { text: 'Look at when each step happens.', to: '/timeline' },
      { text: 'Bookmark the GKS notice board on Study in Korea, where NIIED posts guidelines and results.' },
    ],
    info: [
      {
        text: 'Each year has its own guideline. The 2027 GKS-U guideline was posted on 9 September 2026; the 2028 guideline is not published.',
        trust: 'official',
        verification: 'confirmed',
        sourceIds: ['S1', 'S4'],
        year: Y27,
      },
      {
        text: 'NIIED does not offer consulting, and some social media accounts using the GKS name are not official.',
        trust: 'official',
        verification: 'single-source',
        sourceIds: ['S11'],
        year: 'Current',
      },
    ],
    dependsOn: [],
    timing: {
      text: 'Any time, ideally well before your year’s guideline is posted. The last two GKS-U guidelines were posted on 5 September 2025 and 9 September 2026.',
      sourceIds: ['S23', 'S1'],
    },
    sourceIds: ['S1', 'S4', 'S11'],
  },
  {
    id: 'eligibility',
    title: 'Check your eligibility',
    objective: 'Make sure you meet every published rule before you spend time and money on documents.',
    tasks: [
      { text: 'Compare your situation with the published rules.', to: '/eligibility' },
      { text: 'Note anything marked "Needs verification" and ask the embassy or university.' },
      { text: 'Work through the eligibility part of the checklist.', to: '/checklist#eligibility' },
    ],
    info: [
      {
        text: 'Applicants must be born on or after 1 March 2002, have graduated from high school (or graduate by 31 December 2026) and hold no bachelor’s degree.',
        trust: 'official',
        verification: 'confirmed',
        sourceIds: ['S1', 'S5'],
        year: Y27,
      },
      {
        text: 'Grades: at least 80 out of 100, or the top 20% of the class, or 2.64/4.0, 2.80/4.3, 2.91/4.5 or 3.23/5.0, over the whole previous programme.',
        trust: 'official',
        verification: 'confirmed',
        sourceIds: ['S1', 'S5'],
        year: Y27,
      },
    ],
    dependsOn: ['understand'],
    timing: {
      text: 'As soon as you know which year you aim for, and again when that year’s guideline is posted, because dates such as the birth-date limit are set in each guideline.',
      sourceIds: ['S1'],
    },
    sourceIds: ['S1', 'S5'],
  },
  {
    id: 'choose',
    title: 'Choose a track, universities and departments',
    objective: 'Decide between the two tracks and shortlist departments from the official University Information files.',
    tasks: [
      { text: 'Compare the two tracks.', to: '/tracks' },
      { text: 'Shortlist universities and departments in the University Information files.', to: '/universities' },
      { text: 'Check each department’s language level and any extra requirements.', to: '/checklist#universities' },
      { text: 'Embassy Track: choose up to three universities, at least one of them Type B, which goes in Choice 1 on Form 1 (R-GKS: up to two Type B).' },
    ],
    info: [
      {
        text: 'Only universities and departments listed in the University Information files can be chosen, by their official names.',
        trust: 'official',
        verification: 'confirmed-ko',
        sourceIds: ['S1', 'S5', 'S6'],
        year: Y27,
      },
      {
        text: 'The guideline advises Embassy Track applicants not to choose only highly competitive universities: they could be refused by all three in the third round.',
        trust: 'official',
        verification: 'confirmed',
        sourceIds: ['S1', 'S5'],
        year: Y27,
      },
    ],
    dependsOn: ['eligibility'],
    timing: {
      text: 'Start with the latest published files, then confirm with your year’s files. In 2026 the University Information files were posted with the guideline on 9 September, and the Embassy Track application closed on 30 September.',
      sourceIds: ['S1', 'S6'],
    },
    sourceIds: ['S1', 'S6'],
  },
  {
    id: 'documents',
    title: 'Collect, translate and authenticate documents',
    objective: 'Have every required certificate ready, with its apostille or consular confirmation and any certified translation.',
    tasks: [
      { text: 'Work through the documents in the checklist.', to: '/checklist#academic' },
      { text: 'Read each document’s guide: who issues it, original or copy, authentication.', to: '/documents' },
      { text: 'Ask your embassy or university which documents the first round accepts without an apostille.' },
      { text: 'Keep copies of everything: documents are not returned.' },
    ],
    info: [
      {
        text: 'Required certificates need an apostille (Apostille Convention countries, such as India) or consular confirmation by the second round. Photocopies of apostilled documents are refused.',
        trust: 'official',
        verification: 'confirmed',
        sourceIds: ['S1', 'S5'],
        year: Y27,
      },
      {
        text: 'At the first round, some formalities such as the apostille may be skipped, as each embassy or university decides; passing the first round then requires fully authenticated originals.',
        trust: 'official',
        verification: 'confirmed-ko',
        sourceIds: ['S5'],
        year: Y27,
      },
      {
        text: 'In India, apostilles come from the Ministry of External Affairs, through e-Sanad or, after pre-authentication where required, via authorised agencies. MEA asks applicants to apply well in advance.',
        trust: 'official',
        verification: 'single-source',
        sourceIds: ['S16'],
        year: 'Current (MEA page)',
      },
    ],
    dependsOn: ['eligibility'],
    timing: {
      text: 'Start before your year’s guideline is posted. No official processing time is published for apostilles. In the 2027 cycle the Embassy Track application closed 21 days after the guideline was posted, and first-round passers’ originals had to reach NIIED by 30 October 2026.',
      sourceIds: ['S16', 'S1', 'S5'],
    },
    sourceIds: ['S1', 'S5', 'S16'],
  },
  {
    id: 'writing',
    title: 'Write your forms and get a recommendation',
    objective: 'Draft the Personal Statement and Study Plan, and ask a recommender early.',
    tasks: [
      { text: 'Draft the Personal Statement (Form 2): at most three pages, English or Korean.', to: '/documents/form-2' },
      { text: 'Draft the Study Plan (Form 3): at most three pages, English or Korean.', to: '/documents/form-3' },
      { text: 'Ask a teacher or your principal for the recommendation letter (Form 4).', to: '/documents/form-4' },
      { text: 'Use the writing workspace.', to: '/writing' },
    ],
    info: [
      {
        text: 'The recommendation letter must be dated within one year of the application deadline. One is required; two at most.',
        trust: 'official',
        verification: 'confirmed',
        sourceIds: ['S1', 'S5'],
        year: Y27,
      },
    ],
    dependsOn: ['choose'],
    timing: {
      text: 'Allow several weeks for drafts and for your recommender, and finish before the application period opens: in 2026 it opened six days after the guideline was posted.',
      sourceIds: ['S1'],
    },
    sourceIds: ['S1', 'S7'],
  },
  {
    id: 'apply',
    title: 'Submit your application',
    objective: 'Submit a complete, signed application, in the right order and on time.',
    tasks: [
      { text: 'Embassy Track: apply online on Study in Korea within the period.' },
      { text: 'University Track: apply by your university’s own method and dates.' },
      { text: 'Check every document and signature, and put the set in the order of the Application Checklist.', to: '/checklist#submission' },
    ],
    info: [
      {
        text: 'The 2027 Embassy Track application ran from 15 September 2026, 11:00, to 30 September 2026, 18:00 (Korea time). University Track periods ran between September and November 2026. Both have closed.',
        trust: 'official',
        verification: 'confirmed',
        sourceIds: ['S1', 'S5', 'S3'],
        year: Y27,
      },
      {
        text: 'An application missing a required document or signature is, in principle, excluded from evaluation.',
        trust: 'official',
        verification: 'confirmed',
        sourceIds: ['S1', 'S5'],
        year: Y27,
      },
    ],
    dependsOn: ['documents', 'writing'],
    timing: {
      text: 'Submit well before the deadline rather than on the last day. The 2028 dates are not published.',
      sourceIds: ['S4'],
    },
    sourceIds: ['S1', 'S3'],
  },
  {
    id: 'selection',
    title: 'Go through the selection rounds',
    objective: 'Respond quickly during the rounds: interviews, requests for documents and results.',
    tasks: [
      { text: 'Attend the interview if you are invited.' },
      { text: 'Embassy Track: if you pass the first round, hand in your authenticated originals by the embassy’s deadline.' },
      { text: 'Check results on the notice board and My Page, and keep your e-mail and phone reachable.', to: '/timeline' },
      { text: 'Prepare for interviews.', to: '/interview' },
    ],
    info: [
      {
        text: 'Selection is an eligibility review, then a competency review of the documents with an oral interview. Interview timing and format are set by each embassy or university.',
        trust: 'official',
        verification: 'confirmed',
        sourceIds: ['S1', 'S5'],
        year: Y27,
      },
      {
        text: 'NIIED posts results on the GKS notice board and My Page; it does not inform applicants individually.',
        trust: 'official',
        verification: 'confirmed',
        sourceIds: ['S1', 'S2'],
        year: Y27,
      },
    ],
    dependsOn: ['apply'],
    timing: {
      text: 'Follow the official dates on the timeline. In the 2027 cycle the rounds ran from October to December 2026, with final results expected on 7 January 2027.',
      sourceIds: ['S1', 'S2'],
    },
    sourceIds: ['S1', 'S2', 'S5'],
  },
  {
    id: 'after-selection',
    title: 'After selection',
    objective: 'Meet the post-selection deadlines and get ready for the language programme.',
    tasks: [
      { text: 'Send a new TOPIK 5 or 6 certificate, if you have one.', to: '/documents/topik-update' },
      { text: 'Embassy Track: choose your final university on My Page.' },
      { text: 'Expected graduates: send the final graduation documents.', to: '/documents/final-graduation' },
      { text: 'Prepare extra apostilled graduation certificates.', to: '/documents/extra-graduation-copies' },
      { text: 'Read the after-selection guide.', to: '/after-selection' },
    ],
    info: [
      {
        text: 'Giving up after final selection cannot be reversed, and bars you from GKS degree programmes for the next three years.',
        trust: 'official',
        verification: 'confirmed-ko',
        sourceIds: ['S5', 'S2'],
        year: Y27,
      },
      {
        text: 'Ignoring a NIIED e-mail past its deadline may be treated as withdrawal.',
        trust: 'official',
        verification: 'single-source',
        sourceIds: ['S2'],
        year: Y27,
      },
    ],
    dependsOn: ['selection'],
    timing: {
      text: 'Right away: in the 2027 cycle the deadlines fell on 24, 29 and 31 December 2026, before the final results.',
      sourceIds: ['S2', 'S1'],
    },
    sourceIds: ['S1', 'S2', 'S5'],
  },
  {
    id: 'pre-departure',
    title: 'Before departure',
    objective: 'Get your visa and travel ready, following NIIED’s entry guidelines.',
    tasks: [
      { text: 'Read the invitation letter and entry guidelines when they arrive by e-mail.' },
      { text: 'Apply for the visa as the entry guidelines and the embassy say.' },
      { text: 'Plan your first weeks’ money.', to: '/expenses' },
    ],
    info: [
      {
        text: 'Invitation letters and entry guidelines are sent within January 2027 to the personal e-mail address in the application.',
        trust: 'official',
        verification: 'confirmed',
        sourceIds: ['S1', 'S5'],
        year: Y27,
      },
      {
        text: 'NIIED pays the ticket to Korea at actual cost (the English guideline says economy class), except for scholars already in Korea or entering from a country other than their own.',
        trust: 'official',
        verification: 'confirmed-ko',
        sourceIds: ['S5', 'S1'],
        year: Y27,
      },
    ],
    dependsOn: ['after-selection'],
    timing: {
      text: 'Between the invitation letter (within January 2027) and the start of the language programme in March 2027.',
      sourceIds: ['S1'],
    },
    sourceIds: ['S1', 'S5'],
  },
  {
    id: 'arrival',
    title: 'Arrive and settle in Korea',
    objective: 'Complete the first legal steps and settle into the language programme.',
    tasks: [
      { text: 'Register as a foreigner within 90 days of entry.' },
      { text: 'Open a bank account and get a phone.' },
      { text: 'Save the emergency numbers and read the GKS rules for scholars.' },
      { text: 'Read the Korea arrival guide.', to: '/arrival' },
    ],
    info: [
      {
        text: 'Foreigner registration is due within 90 days of entry, and a change of address must be reported within 15 days.',
        trust: 'official',
        verification: 'confirmed',
        sourceIds: ['S14'],
        year: 'Current',
      },
      {
        text: 'Every scholar must reach TOPIK level 3 during the language year to start the degree.',
        trust: 'official',
        verification: 'confirmed',
        sourceIds: ['S1', 'S5'],
        year: Y27,
      },
    ],
    dependsOn: ['pre-departure'],
    timing: {
      text: 'In your first days and weeks in Korea. The 2027 language programme starts in March 2027.',
      sourceIds: ['S1', 'S14'],
    },
    sourceIds: ['S1', 'S14', 'S32'],
  },
]

/** Where a Start Here stage enters the roadmap. */
export const ROADMAP_ENTRY: Record<StageId, RoadmapStageId> = {
  exploring: 'understand',
  eligibility: 'eligibility',
  preparing: 'choose',
  documents: 'documents',
  waiting: 'selection',
  selected: 'after-selection',
  'pre-departure': 'pre-departure',
  'in-korea': 'arrival',
}

export function getRoadmapStage(id: RoadmapStageId): RoadmapStage {
  const stage = ROADMAP.find((s) => s.id === id)
  if (!stage) throw new Error(`Unknown roadmap stage ${id}`)
  return stage
}
