import type { ChecklistRequirement, TrustClass, Verification } from '../content/model'
import type { ProgressStatus } from '../storage/schema'
import type { Tone } from './tones'

/** PRD §11.1 labels. */
export const TRUST_LABELS: Record<TrustClass, string> = {
  official: 'Official',
  'applicant-experience': 'Applicant experience',
  'platform-guidance': 'Platform guidance',
  unverified: 'Unverified',
}

export const TRUST_DESCRIPTIONS: Record<TrustClass, string> = {
  official: 'Stated in an official source: NIIED, an embassy, a university or a government body.',
  'applicant-experience': 'One applicant’s or scholar’s own account.',
  'platform-guidance': 'Our explanation or advice, not an official rule.',
  unverified: 'Not confirmed well enough to rely on.',
}

export const TRUST_TONES: Record<TrustClass, Tone> = {
  official: 'brand',
  'applicant-experience': 'neutral',
  'platform-guidance': 'good',
  unverified: 'warn',
}

/** Verification states worth pointing out; plain "confirmed" needs no badge. */
export const VERIFICATION_LABELS: Record<Verification, string | null> = {
  confirmed: null,
  'confirmed-ko': 'Korean text followed (our translation)',
  'single-source': 'One official source',
  varies: 'Varies by embassy or university',
  'not-verified': 'Not verified',
  historical: 'Earlier year',
}

export const VERIFICATION_HINTS: Record<Verification, string> = {
  confirmed: '',
  'confirmed-ko': 'The English and Korean guidelines differ here. The app follows the Korean original; the English wording here is our translation of it, not NIIED’s, and is listed for a check by a Korean speaker.',
  'single-source': 'Stated in one official source only.',
  varies: 'Each embassy or university decides. Check the one you apply to.',
  'not-verified': 'The official source could not be read or does not say.',
  historical: 'From an earlier year’s guideline. Shown for reference only.',
}

/** PRD §6.7 statuses of checklist items and documents. */
export const REQUIREMENT_LABELS: Record<ChecklistRequirement, string> = {
  required: 'Required',
  conditional: 'Conditional',
  optional: 'Optional',
  recommended: 'Recommended',
  'not-applicable': 'Not applicable',
  'needs-verification': 'Needs verification',
}

export const REQUIREMENT_HINTS: Record<ChecklistRequirement, string> = {
  required: 'Required of everyone it applies to.',
  conditional: 'Required only in the situation described.',
  optional: 'The guideline leaves it to you.',
  recommended: 'Advised, but not required. The label next to it says whether the advice is the guideline’s or ours.',
  'not-applicable': 'Does not apply to the choices you made.',
  'needs-verification': 'Depends on something no official source could confirm. Ask the office named.',
}

export const REQUIREMENT_TONES: Record<ChecklistRequirement, Tone> = {
  required: 'brand',
  conditional: 'neutral',
  optional: 'neutral',
  recommended: 'good',
  'not-applicable': 'neutral',
  'needs-verification': 'warn',
}

/** What the user marks on a checklist item or document. */
export const PROGRESS_LABELS: Record<ProgressStatus, string> = {
  todo: 'To do',
  'in-progress': 'Started',
  done: 'Done',
  na: 'Doesn’t apply',
}
