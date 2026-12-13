import type { Fact, TrackId, Verification } from '../model'

/**
 * Building blocks shared by the Application guide and Interview preparation
 * (PRD §6.12, §6.14). Official statements and our advice are different types,
 * so a page cannot show one as the other and tests can check each kind.
 */

/** A statement taken from an official text (PRD §11.1 Official). Cites at least one official source. */
export interface OfficialPoint extends Fact {
  trust: 'official'
  verification: Verification
  /** Set when the statement holds for one track only. */
  track?: TrackId
}

/** Our advice (PRD §11.1 Platform Guidance). Never a requirement, never a claim about what an office asks. */
export interface AdvicePoint {
  text: string
  trust: 'platform-guidance'
  /** App page that helps with it. */
  to?: string
}

/** A link to another page of the app, or to a section of this page ("#id"). */
export interface PageLink {
  label: string
  to: string
}

/** Something the official sources do not publish, and who can answer it (PRD §11.3, §11.5). */
export interface NotPublished {
  text: string
  ask: PageLink[]
}
