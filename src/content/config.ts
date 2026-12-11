import type { ProgramId } from './model'

/**
 * Release metadata. When content is re-checked against the sources, update
 * LAST_VERIFIED; when facts change, also bump CONTENT_VERSION so returning
 * users see that the content was updated. See docs/content-updates.md.
 */
export const APP_NAME = 'GKS Applicant OS'
export const CONTENT_VERSION = '2026.12.06'
export const LAST_VERIFIED = '2026-12-11'

/** After this many days without re-checking, pages warn that content may be out of date. */
export const STALE_AFTER_DAYS = 90

/** The scholarship year each programme's content is built around (year of entry to Korea). */
export const FOCUS_YEAR: Record<ProgramId, number> = {
  'gks-u': 2027,
  'gks-g': 2026,
}

/** PRD §11.3: shown wherever a current-year requirement is not yet verified. */
export const NOT_VERIFIED_MESSAGE =
  'Current requirement not yet verified. Please consult the latest official announcement.'

export const DISCLAIMER =
  'Independent guide. Not affiliated with NIIED, the Ministry of Education or the Government of the Republic of Korea. Always confirm with the official guideline and your embassy’s notice.'

/** Public repository of this app: code, content and research. */
export const REPO_URL = 'https://github.com/komal823579-del/gks-applicant-os'

/** Public issue tracker for reporting mistakes or outdated information. */
export const FEEDBACK_URL = `${REPO_URL}/issues`

/** Research deliverables (PRD §2.3), including the validation report with every conflict found. */
export const RESEARCH_URL = `${REPO_URL}/tree/main/docs/research`

/** Primary country focus of Phase 1. */
export const FOCUS_COUNTRY = { code: 'IN', name: 'India' } as const
