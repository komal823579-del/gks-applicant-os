/**
 * Content model for GKS Applicant OS.
 *
 * Every user-facing fact carries the ids of the sources it was checked against
 * and a verification level, so the UI can always show where a claim comes from
 * and flag anything that still needs confirming against the official guideline.
 */

export type ProgramId = 'gks-u' | 'gks-g'
export type TrackId = 'embassy' | 'university'
export type SourceId = string

/**
 * confirmed: matches the official guideline text (or two independent official copies).
 * verify:    found in only one source, or the source text was ambiguous; the UI tells
 *            the user to confirm it in the official guideline before relying on it.
 */
export type Verification = 'confirmed' | 'verify'

export interface Source {
  id: SourceId
  /** Short label for inline citation chips. */
  short: string
  title: string
  publisher: string
  url: string
  kind: 'guideline' | 'notice' | 'official-site' | 'university' | 'regulation' | 'law'
  /** Why this copy is trustworthy / what it is. */
  note?: string
  /** ISO date the source was last checked. */
  accessed: string
}

export interface Fact {
  text: string
  sourceIds: SourceId[]
  verification: Verification
  /** Extra context shown under the fact (e.g. conflicting wording between sources). */
  note?: string
}

export interface LevelInfo {
  id: string
  label: string
  duration: Fact
}

export interface QuotaRow {
  label: string
  count: number
  detail?: string
}

export interface QuotaGroup {
  track: TrackId
  label: string
  total: number
  rows: QuotaRow[]
}

export interface Benefit {
  id: string
  title: string
  amount?: string
  /** Set to 'verify' when the headline amount rests on a fact that still needs confirming. */
  amountVerification?: Verification
  facts: Fact[]
}

/**
 * Dates are stored as ISO strings with an explicit +09:00 (KST) offset, because the
 * guidelines state all deadlines in Korea Standard Time.
 */
export interface EventDate {
  start: string
  end: string
  /** Wording shown to users, kept close to the guideline. */
  display: string
  /** exact: has a time of day; day/month: whole day or month; approx: guideline says "early/late". */
  precision: 'exact' | 'day' | 'month' | 'approx'
}

export interface TimelineEvent {
  id: string
  title: string
  date: EventDate
  track: TrackId | 'all'
  detail?: string
  sourceIds: SourceId[]
  verification: Verification
  note?: string
}

export interface Cycle {
  id: string
  program: ProgramId
  name: string
  shortName: string
  /** current: the cycle applicants are in now. reference: latest published rules, used until the next guideline appears. */
  role: 'current' | 'reference'
  statusSummary: string
  guidelineSourceIds: SourceId[]
  levels: LevelInfo[]
  totalScholars: number
  quotas: QuotaGroup[]
  quotaSourceIds: SourceId[]
  quotaNote?: string
  trackFacts: Record<TrackId, Fact[]>
  universityChoice: Fact[]
  language: Fact[]
  benefits: Benefit[]
  benefitCaveats: Fact[]
  timeline: TimelineEvent[]
  timelineNotes: Fact[]
  nextCycle: Fact[]
}

export interface DocumentItem {
  id: string
  name: string
  form?: string
  group: 'form' | 'certificate' | 'optional'
  /** Who needs it. Omitted keys mean "everyone in this program". */
  appliesTo?: {
    levels?: string[]
    tracks?: TrackId[]
  }
  requirement: 'required' | 'optional' | 'conditional'
  /** Short condition for 'conditional' items, e.g. "Doctoral applicants". */
  condition?: string
  apostille?: boolean
  notes: string[]
  sourceIds: SourceId[]
  verification: Verification
}

export interface JourneyTask {
  id: string
  label: string
  detail?: string
  /** In-app route that helps complete the task. */
  to?: string
  /** External official page that helps complete the task. */
  href?: string
  programs?: ProgramId[]
}

export interface JourneyStage {
  id: string
  order: number
  title: string
  phase: 'Prepare' | 'Apply' | 'Selection' | 'Before Korea' | 'In Korea'
  summary: string
  facts: Fact[]
  tasks: JourneyTask[]
  /** full: Phase 1 has detailed tools for this stage. overview: key facts only for now. */
  depth: 'full' | 'overview'
}

export interface FaqItem {
  id: string
  question: string
  answer: string
  programs?: ProgramId[]
  sourceIds: SourceId[]
  verification: Verification
}

export interface GlossaryItem {
  term: string
  definition: string
  sourceIds?: SourceId[]
}
