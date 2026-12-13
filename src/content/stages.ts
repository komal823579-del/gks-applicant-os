import type { SourceId, TimelinePhase } from './model'

/**
 * Start Here stages (PRD §6.1). Each stage answers the four PRD §13.2
 * questions: where am I, what do I need to understand, what should I do next,
 * where can I verify it. The text is our guidance (Platform Guidance) built on
 * official rules; the linked pages show the rules with their sources.
 */

export type StageId = 'exploring' | 'eligibility' | 'preparing' | 'documents' | 'waiting' | 'selected' | 'pre-departure' | 'in-korea'

export interface StageLink {
  label: string
  /** App route. Links to pages that are not available are left out. */
  to: string
}

export interface Stage {
  id: StageId
  /** PRD wording for the entry point. */
  title: string
  where: string
  understand: string[]
  next: string[]
  links: StageLink[]
  /** Timeline phases whose upcoming dates matter at this stage. */
  phases: TimelinePhase[]
  verify: SourceId[]
}

export const STAGES: Stage[] = [
  {
    id: 'exploring',
    title: 'Just exploring GKS',
    where: 'You are finding out what GKS is and whether it suits you.',
    understand: [
      'GKS pays tuition (up to a limit), a monthly allowance, the Korean language year and airfare. Costs before selection are yours.',
      'There are two ways to apply, the Embassy Track and the University Track, with different rules.',
      'Each year has its own guideline. Rules for a year that is not published yet are unknown; last year’s rules are only a reference.',
    ],
    next: ['Read GKS 101.', 'Check your eligibility against the latest published rules.', 'Compare the two tracks.', 'Look at the timeline to see when things usually happen.'],
    links: [
      { label: 'GKS 101', to: '/gks-101' },
      { label: 'Eligibility Guide', to: '/eligibility' },
      { label: 'Embassy vs University Track', to: '/tracks' },
      { label: 'Timeline', to: '/timeline' },
    ],
    phases: ['announcement'],
    verify: ['S1', 'S4'],
  },
  {
    id: 'eligibility',
    title: 'Checking eligibility',
    where: 'You want to know whether you meet the published rules.',
    understand: [
      'The guide compares your answers with each published rule. It cannot say whether you will be selected.',
      'If your year’s guideline is not published, you see last year’s rules as a reference, never as a confirmed answer.',
      'Some questions only your school or the embassy can answer, such as which Indian marks count for the CGPA.',
    ],
    next: ['Answer the eligibility questions.', 'Note anything marked "Needs verification" and ask the right office.', 'Read the rules the guide cannot check, such as health and one application only.'],
    links: [
      { label: 'Eligibility Guide', to: '/eligibility' },
      { label: 'Who can apply (GKS 101)', to: '/gks-101#eligibility' },
    ],
    phases: ['announcement', 'application'],
    verify: ['S1', 'S5', 'S8'],
  },
  {
    id: 'preparing',
    title: 'Preparing an application',
    where: 'You are planning your application: track, universities, writing and documents.',
    understand: [
      'Allow time for apostilles: in India, educational documents are authenticated by the state and then apostilled by the Ministry of External Affairs, unless they can go through e-Sanad.',
      'The Personal Statement and Study Plan are each at most three pages, in English or Korean.',
      'You can choose only departments listed in the University Information files, by their official names.',
    ],
    next: ['Decide on a track.', 'Shortlist universities and departments.', 'Start collecting and authenticating documents early.', 'Draft your Personal Statement and Study Plan.'],
    links: [
      { label: 'Roadmap', to: '/roadmap' },
      { label: 'Master Checklist', to: '/checklist' },
      { label: 'Embassy vs University Track', to: '/tracks' },
      { label: 'University Explorer', to: '/universities' },
      { label: 'Application guide', to: '/apply' },
      { label: 'Writing workspace', to: '/writing' },
    ],
    phases: ['announcement', 'application'],
    verify: ['S1', 'S5', 'S6', 'S7', 'S16'],
  },
  {
    id: 'documents',
    title: 'Organizing documents',
    where: 'You are collecting, translating and authenticating your documents.',
    understand: [
      'Certificates need an apostille (India) or consular confirmation, and one authenticated copy is submitted. Photocopies of apostilled documents are not accepted.',
      'Documents not in English or Korean need a certified translation.',
      'Submitted documents are not returned, and selected scholars need extra apostilled graduation certificates later.',
    ],
    next: ['Work through the Master Checklist.', 'Open each document’s guide for who issues it and how to authenticate it.', 'Mark what you have finished.'],
    links: [
      { label: 'Checklist: documents', to: '/checklist?stage=documents' },
      { label: 'Document Guide', to: '/documents' },
      { label: 'Apostille in India', to: '/documents#india' },
    ],
    phases: ['application', 'first-round'],
    verify: ['S1', 'S5', 'S7', 'S16'],
  },
  {
    id: 'waiting',
    title: 'Waiting for results',
    where: 'You have applied and are between selection rounds.',
    understand: [
      'NIIED posts results on the GKS notice board and on My Page. It does not inform applicants individually.',
      'Universities and NIIED may e-mail or call you. Reply by their deadlines: ignoring NIIED e-mails can be treated as withdrawal.',
      'Expected dates can move: NIIED announces changes on the notice board.',
    ],
    next: ['Check the official dates below and on the timeline.', 'Keep your e-mail and phone reachable.', 'Prepare for a university interview if you are in a later round.'],
    links: [
      { label: 'Timeline', to: '/timeline' },
      { label: 'Checklist: selection rounds', to: '/checklist?stage=selection' },
      { label: 'Official updates', to: '/updates' },
      { label: 'Interview preparation', to: '/interview' },
    ],
    phases: ['first-round', 'later-rounds', 'final-results'],
    verify: ['S2', 'S4'],
  },
  {
    id: 'selected',
    title: 'Selected for GKS',
    where: 'You passed a later round or the final selection.',
    understand: [
      'Some steps have firm deadlines: the TOPIK certificate, the final university choice and the final graduation documents.',
      'Giving up after final selection cannot be reversed and bars you from GKS degree programmes for three years.',
      'The invitation letter and entry guidelines arrive by e-mail; they govern the visa and travel.',
    ],
    next: ['Check the deadlines below.', 'Read the after-selection guide.', 'Keep several apostilled graduation certificates.'],
    links: [
      { label: 'Checklist: after selection', to: '/checklist?stage=after-selection' },
      { label: 'After selection', to: '/after-selection' },
      { label: 'Timeline', to: '/timeline' },
      { label: 'Official updates', to: '/updates' },
    ],
    phases: ['post-selection', 'final-results'],
    verify: ['S1', 'S2', 'S5'],
  },
  {
    id: 'pre-departure',
    title: 'Preparing for Korea',
    where: 'You have your invitation and are getting ready to travel.',
    understand: [
      'The entry guidelines from NIIED decide the visa type, documents and arrival dates.',
      'NIIED pays the ticket to Korea at actual cost (the English guideline says economy class), except for scholars already in Korea or entering from a country other than their own.',
      'The monthly allowance has to cover housing and health insurance, so plan your first weeks’ money.',
    ],
    next: ['Follow the entry guidelines and the embassy.', 'Plan your first-month budget.', 'Read what happens in your first weeks in Korea.'],
    links: [
      { label: 'Checklist: before departure', to: '/checklist?stage=pre-departure' },
      { label: 'After selection', to: '/after-selection' },
      { label: 'Expense planner', to: '/expenses' },
      { label: 'Korea arrival guide', to: '/arrival' },
    ],
    phases: ['pre-departure', 'arrival'],
    verify: ['S1', 'S12', 'S13'],
  },
  {
    id: 'in-korea',
    title: 'Already in Korea',
    where: 'You have arrived and are settling in.',
    understand: [
      'Foreigner registration is due within 90 days of entry, and address changes within 15 days.',
      'GKS has its own rules on leaving Korea, part-time work and warnings (2024 orientation book; they may have changed).',
      'Every scholar must reach TOPIK 3 during the language year.',
    ],
    next: ['Register as a foreigner.', 'Open a bank account for the allowance.', 'Save the emergency numbers.'],
    links: [
      { label: 'Checklist: arrival', to: '/checklist?stage=arrival' },
      { label: 'Korea arrival guide', to: '/arrival' },
    ],
    phases: ['arrival'],
    verify: ['S10', 'S14', 'S32'],
  },
]

export function getStage(id: StageId): Stage {
  const stage = STAGES.find((s) => s.id === id)
  if (!stage) throw new Error(`Unknown stage ${id}`)
  return stage
}
