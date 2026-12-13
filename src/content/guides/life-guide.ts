import { GKSU_2027_DOCUMENTS } from '../gksu-2027/documents'
import { GKSU_2027_REQUIREMENTS } from '../gksu-2027/requirements'
import { GKSU_2027_TIMELINE } from '../gksu-2027/timeline'
import { LIFE_REQUIREMENTS } from '../life-requirements'
import type { DocumentGuideEntry, GuideBlock, GuidePage, Requirement, TimelineEvent, TrustClass } from '../model'

/**
 * Content model of the After selection (PRD §6.17) and Korea arrival (PRD §6.18)
 * guides. Besides the ordinary guide blocks, a section can show verified
 * records kept elsewhere in the app (requirements, timeline events, Document
 * Guide entries) so that a rule is stated once and cited, not restated.
 */

/** A short phrase for the basic-Korean list (our own selection, Platform Guidance). */
export interface Phrase {
  korean: string
  /** Simple romanisation, close to Revised Romanization. */
  romanisation: string
  english: string
}

/** A link to a page of this app. */
export interface AppLink {
  label: string
  to: string
}

export type LifeGuideBlock =
  | GuideBlock
  /** Verified requirement records (requirements.ts, life-requirements.ts), by id. */
  | { kind: 'requirements'; title?: string; ids: string[] }
  /** Official timeline events (timeline.ts), by id; their status (past, ongoing, upcoming) is worked out on the page. */
  | { kind: 'events'; title?: string; ids: string[] }
  /** Document Guide entries, by id; each links to /documents/<id>. */
  | { kind: 'documents'; title?: string; ids: string[] }
  | { kind: 'app-links'; title?: string; links: AppLink[] }
  /**
   * Something users need that no official source publishes (E-content-plan §3).
   * Shown with the "Not verified" notice and the people to ask.
   */
  | { kind: 'not-verified'; id: string; title: string; text: string; ask: AppLink[] }
  /** Our practical advice, always shown apart from the official steps. */
  | { kind: 'advice'; trust: Extract<TrustClass, 'platform-guidance'>; title?: string; items: string[] }
  | { kind: 'phrases'; trust: Extract<TrustClass, 'platform-guidance'>; title?: string; phrases: Phrase[] }

export interface LifeGuideSection {
  id: string
  title: string
  blocks: LifeGuideBlock[]
}

export interface LifeGuidePage extends Omit<GuidePage, 'sections'> {
  sections: LifeGuideSection[]
}

/** Year label for facts from the 2024 GKS Orientation Book (S10), the latest edition published. */
export const BOOK_2024 = '2024 edition; rules may have changed'
/** Year label for numbers and services listed in the 2024 GKS Orientation Book (S10). */
export const BOOK_2024_INFO = '2024 edition; may have changed'
/** Year label for immigration and living information not tied to a scholarship year. */
export const CURRENT = 'Current'
export const U27 = '2027 GKS-U'

const REQUIREMENTS = new Map<string, Requirement>([...GKSU_2027_REQUIREMENTS, ...LIFE_REQUIREMENTS].map((r) => [r.id, r]))
const EVENTS = new Map<string, TimelineEvent>(GKSU_2027_TIMELINE.map((e) => [e.id, e]))
const DOCUMENTS = new Map<string, DocumentGuideEntry>(GKSU_2027_DOCUMENTS.map((d) => [d.id, d]))

export function findRequirement(id: string): Requirement | undefined {
  return REQUIREMENTS.get(id)
}

export function findEvent(id: string): TimelineEvent | undefined {
  return EVENTS.get(id)
}

export function findDocument(id: string): DocumentGuideEntry | undefined {
  return DOCUMENTS.get(id)
}

/**
 * The year badge for a requirement record: the scholarship year for guideline
 * rules, nothing for rules from a dated edition (their edition badge says it),
 * and "Current" for immigration and living rules.
 */
export function requirementYearLabel(r: Requirement): string | undefined {
  if (typeof r.year === 'number') return `${r.year} ${r.program === 'gks-g' ? 'GKS-G' : 'GKS-U'}`
  if (r.edition) return undefined
  return CURRENT
}

/** Editions of dated publications among these requirements, e.g. ["2024 edition"]. */
export function editionsOf(requirements: Requirement[]): string[] {
  return [...new Set(requirements.map((r) => r.edition).filter((e): e is string => Boolean(e)))]
}
