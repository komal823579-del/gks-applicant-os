/**
 * Content model for GKS Applicant OS (PRD §9).
 *
 * Every statement a user reads is either Official (backed by a source in the
 * registry), Platform Guidance (our own advice, always labelled), Applicant
 * Experience or Unverified (PRD §11.1). Official statements carry source IDs,
 * the year they apply to and a verification status taken from the research
 * deliverables in docs/research.
 */

export type ProgramId = 'gks-u' | 'gks-g'
export type TrackId = 'embassy' | 'university'
/** Embassy Track: General, R-GKS, Overseas Koreans & Adoptees. University Track: UIC, Associate. */
export type SubProgramId = 'general' | 'r-gks' | 'oa' | 'uic' | 'associate'
export type LevelId = 'associate' | 'bachelor' | 'master' | 'doctoral'
/** ISO 3166-1 alpha-2 code, or 'all' for rules that apply to every country. */
export type CountryScope = 'all' | 'IN'

/** Source IDs match docs/research/B-information-inventory.md (S1–S32). */
export type SourceId = `S${number}`

/** PRD §11.1 source classifications. */
export type TrustClass = 'official' | 'applicant-experience' | 'platform-guidance' | 'unverified'

/**
 * How well an official statement is supported (docs/research/C):
 * confirmed      the English and Korean guidelines agree (or a single official text is unambiguous)
 * confirmed-ko   the editions differ; the Korean original is followed (the English is its translation)
 * single-source  stated in one official document only
 * varies         set by each embassy or university; no single answer
 * not-verified   the primary source could not be read or does not say
 * historical     an earlier year's rule, shown for reference only
 */
export type Verification = 'confirmed' | 'confirmed-ko' | 'single-source' | 'varies' | 'not-verified' | 'historical'

/** PRD §6.16 source library categories. */
export type SourceCategory =
  | 'niied'
  | 'study-in-korea'
  | 'embassy'
  | 'education-centre'
  | 'universities'
  | 'departments'
  | 'immigration'
  | 'pre-departure'
  | 'india'
  | 'applicant-experiences'

export interface Source {
  id: SourceId
  title: string
  organization: string
  category: SourceCategory
  /** Other library categories the source also belongs to, e.g. university files that also list departments. */
  alsoIn?: SourceCategory[]
  trust: TrustClass
  /** Official link. Omitted only for groups of sources without one address (e.g. applicant discussions). */
  url?: string
  /** YYYY-MM-DD, when the source itself was published. */
  publicationDate?: string
  /** The scholarship year or edition the source applies to, e.g. "2027 GKS-U". */
  applicableYear?: string
  /** YYYY-MM-DD, when it was last opened and checked. */
  lastVerified: string
  /** Whether the source could be opened on lastVerified. */
  reachable: 'yes' | 'no' | 'not-checked'
  /** What the app uses it for. */
  usedFor: string
  note?: string
}

/** A single statement shown to users. */
export interface Fact {
  text: string
  trust: TrustClass
  /** Required for official facts. */
  verification?: Verification
  sourceIds: SourceId[]
  /** Label of the year or edition the fact applies to, e.g. "2027 GKS-U", "2024 edition". */
  year?: string
  /** Extra context that is not a Korean/English difference (those go in languageDifference). */
  note?: string
  /** Id of an entry in LANGUAGE_DIFFERENCES (src/content/language-differences.ts): the Korean and English texts differ here; the app states the Korean, and a flag links to both versions. */
  languageDifference?: string
}

export interface ScholarshipProgram {
  id: ProgramId
  name: string
  shortName: string
  /** Country offering the scholarship (ISO code). */
  country: 'KR'
  administeringOrganization: string
  degreeLevels: LevelId[]
  description: string
  sourceIds: SourceId[]
}

/**
 * current        guideline published and this is the cycle in progress
 * previous       an earlier cycle, shown as history or as the latest published rules
 * not-published  no guideline yet; nothing about it may be presented as a requirement
 */
export type YearStatus = 'current' | 'previous' | 'not-published'

export interface ScholarshipYear {
  programId: ProgramId
  /** Year of entry to Korea, as used in the guideline title ("2027 GKS-U"). */
  year: number
  label: string
  status: YearStatus
  officialGuidelineSourceId?: SourceId
  publicationDate?: string
  lastVerified: string
  /** One-line state of the cycle on lastVerified. */
  summary: string
  /** Sources for the summary. */
  sourceIds: SourceId[]
}

export type RequirementType =
  | 'eligibility'
  | 'restriction'
  | 'application'
  | 'document'
  | 'evaluation'
  | 'after-selection'
  | 'benefit'
  | 'language'
  | 'country'
  | 'life'

/** One row of the requirement matrix (docs/research/C-requirement-matrix.md). */
export interface Requirement {
  id: string
  program: ProgramId | 'all'
  /** Year of entry, or 'current' for rules not tied to a scholarship year (e.g. immigration). */
  year: number | 'current'
  /** Edition label when the rule comes from a dated publication, e.g. "2024 edition". */
  edition?: string
  type: RequirementType
  title: string
  description: string
  levels: LevelId[] | 'all'
  tracks: TrackId[] | 'all'
  country: CountryScope
  setBy: string
  scope: 'universal' | 'conditional' | 'optional'
  sourceIds: SourceId[]
  /** Where in the source, e.g. "Guideline §II.1". */
  reference?: string
  verification: Verification
  note?: string
  /** Id of an entry in LANGUAGE_DIFFERENCES (src/content/language-differences.ts): the Korean and English texts differ here; the app states the Korean, and a flag links to both versions. */
  languageDifference?: string
}

/**
 * Dates are ISO strings with an explicit +09:00 offset, because the guidelines
 * state every deadline in Korea Standard Time.
 */
export interface EventDate {
  start: string
  end: string
  /** Wording shown to users, close to the official text. */
  display: string
  /** exact: has a time of day; day: whole day; month: only the month is known; approx: "early/late". */
  precision: 'exact' | 'day' | 'month' | 'approx'
  /** For exact periods: which ends have an official time of day (the others are whole days). */
  timed?: 'start' | 'end' | 'both'
}

/** PRD §6.5 timeline layers. */
export type TimelineLayer = 'current' | 'history' | 'country' | 'university' | 'after-arrival'

/** PRD §6.5 stages of a scholarship year. */
export type TimelinePhase =
  | 'announcement'
  | 'application'
  | 'first-round'
  | 'later-rounds'
  | 'final-results'
  | 'post-selection'
  | 'pre-departure'
  | 'arrival'

export interface TimelineEvent {
  id: string
  program: ProgramId
  year: number
  layer: TimelineLayer
  phase: TimelinePhase
  title: string
  date: EventDate
  track: TrackId | 'all'
  /** Who the step concerns when it is not every applicant. */
  who?: string
  detail?: string
  /** Id of an entry in LANGUAGE_DIFFERENCES (src/content/language-differences.ts): the Korean and English texts differ here; the app states the Korean, and a flag links to both versions. */
  languageDifference?: string
  /** Set when a later notice changed the date the guideline gave. */
  updatedByNotice?: string
  tentative?: boolean
  /** Direct link to the official notice, when there is one. */
  noticeUrl?: string
  sourceIds: SourceId[]
  verification: Verification
}

export type ChecklistCategory =
  | 'eligibility'
  | 'identity'
  | 'academic'
  | 'certificates'
  | 'language'
  | 'universities'
  | 'personal-statement'
  | 'study-plan'
  | 'recommendation'
  | 'translation'
  | 'authentication'
  | 'forms'
  | 'submission'
  | 'interview'
  | 'follow-up'
  | 'pre-departure'
  | 'arrival'

/**
 * PRD §6.7 statuses, plus "optional" for documents the guideline itself calls
 * optional (calling them "recommended" would put words in NIIED's mouth).
 * "not-applicable" is never stored on an item: it is worked out from the
 * user's choices.
 */
export type ChecklistRequirement = 'required' | 'conditional' | 'optional' | 'recommended' | 'not-applicable' | 'needs-verification'

/** Who an item applies to; omitted keys mean everyone. */
export interface Applicability {
  programs?: ProgramId[]
  levels?: LevelId[]
  tracks?: TrackId[]
  countries?: Exclude<CountryScope, 'all'>[]
}

/** Roadmap stages (PRD §6.6), in order. */
export type RoadmapStageId =
  | 'understand'
  | 'eligibility'
  | 'choose'
  | 'documents'
  | 'writing'
  | 'apply'
  | 'selection'
  | 'after-selection'
  | 'pre-departure'
  | 'arrival'

export interface ChecklistItem {
  id: string
  title: string
  description: string
  category: ChecklistCategory
  /** Roadmap stage the item belongs to. */
  stage: RoadmapStageId
  /** Status for applicants it applies to. */
  requirement: Exclude<ChecklistRequirement, 'not-applicable'>
  /** Plain-language condition for 'conditional' items. */
  condition?: string
  appliesTo?: Applicability
  /** Items that should be done first. */
  dependencies?: string[]
  /** Document Guide entry with details, if any. */
  documentId?: string
  /** Timeline event that sets the official date, if any. */
  eventId?: string
  requirementIds?: string[]
  sourceIds: SourceId[]
  /** official: the item restates an official rule; platform-guidance: our advice. */
  trust: TrustClass
}

export type DocumentGroup = 'forms' | 'certificates' | 'other' | 'supporting' | 'after-selection'

/**
 * Information that holds only for one country. Kept apart from the general
 * entry so that one country's procedure is never presented as universal
 * (PRD §6.8).
 */
export interface CountryNote {
  country: Exclude<CountryScope, 'all'>
  title: string
  points: string[]
  trust: TrustClass
  verification: Verification
  /** Year or edition label, e.g. "Current". */
  year: string
  sourceIds: SourceId[]
}

/** One document in the Document Guide (PRD §6.8). */
export interface DocumentGuideEntry {
  id: string
  /** Number on the Application Checklist of the guideline (1–18). */
  number?: number
  name: string
  group: DocumentGroup
  program: ProgramId
  /** Year of entry the entry describes. */
  year: number
  requirement: Exclude<ChecklistRequirement, 'not-applicable' | 'needs-verification'>
  /** When it is needed, for conditional and optional documents. */
  condition?: string
  appliesTo?: Applicability
  purpose: string
  who: string
  /** How it is handled on each track, from the guideline. Omitted when both tracks are the same. */
  byTrack?: Record<TrackId, string>
  originalOrCopy: string
  language: string
  authentication: string
  issuer: string
  /** Official preparation notes. */
  preparation: string[]
  /** Mistakes the official documents warn about. */
  mistakes: string[]
  /** Our advice, labelled as Platform Guidance. */
  tips?: string[]
  countryNotes?: CountryNote[]
  requirementIds: string[]
  sourceIds: SourceId[]
  verification: Verification
  /** A difference between sources (docs/research/F) that is not a Korean/English difference. */
  note?: string
  /** Id of an entry in LANGUAGE_DIFFERENCES: the Korean and English texts differ here. */
  languageDifference?: string
}

export interface RoadmapTask {
  text: string
  /** App page that helps with the task. */
  to?: string
}

/** One stage of the applicant roadmap (PRD §6.6). */
export interface RoadmapStage {
  id: RoadmapStageId
  title: string
  objective: string
  tasks: RoadmapTask[]
  /** Official facts that matter at this stage. */
  info: Fact[]
  dependsOn: RoadmapStageId[]
  /** Suggested preparation period: our advice, built on official dates. */
  timing: { text: string; sourceIds: SourceId[] }
  sourceIds: SourceId[]
}

export type Coverage = 'covered' | 'potentially-covered' | 'not-covered' | 'unknown'

export interface ExpenseCategory {
  id: string
  title: string
  description: string
  phase: 'before-application' | 'after-selection'
  expenseType: 'required' | 'optional'
  coverage: Coverage
  coverageNote: string
  /** Official amounts that help with estimating, each with its source. Never a universal estimate. */
  officialFigures?: Fact[]
  sourceIds: SourceId[]
}

/** Content blocks of a guide page; each block carries its own trust class. */
export type GuideBlock =
  | { kind: 'text'; text: string; trust: TrustClass; sourceIds?: SourceId[] }
  | { kind: 'facts'; title?: string; facts: Fact[] }
  | { kind: 'steps'; title?: string; trust: TrustClass; steps: { title: string; text: string; sourceIds?: SourceId[] }[] }
  | { kind: 'callout'; tone: 'info' | 'warning'; title: string; text: string; trust: TrustClass; sourceIds?: SourceId[] }
  | { kind: 'links'; title?: string; links: { label: string; href: string; sourceId?: SourceId }[] }

export interface GuideSection {
  id: string
  title: string
  blocks: GuideBlock[]
}

export interface GuidePage {
  id: string
  title: string
  category: 'basics' | 'application' | 'after-selection' | 'arrival'
  summary: string
  applicableYear: string
  sections: GuideSection[]
  sourceIds: SourceId[]
  lastVerified: string
}

export type UpdateType = 'guideline' | 'result' | 'schedule' | 'notice' | 'safety'

export interface Update {
  id: string
  title: string
  summary: string
  sourceId: SourceId
  url: string
  publicationDate: string
  /** e.g. "2027 GKS-U"; "All" for general notices. */
  applicableYear: string
  program: ProgramId | 'all'
  /** Country or institution the update concerns; 'All' when general. */
  scope: string
  type: UpdateType
  importance: 'high' | 'normal'
  verification: Verification
}

export interface GlossaryTerm {
  term: string
  definition: string
  sourceIds: SourceId[]
}
