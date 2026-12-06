import type { TrustClass, Verification } from '../content/model'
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
  'confirmed-ko': 'Korean text followed',
  'single-source': 'One official source',
  varies: 'Varies by embassy or university',
  'not-verified': 'Not verified',
  historical: 'Earlier year',
}

export const VERIFICATION_HINTS: Record<Verification, string> = {
  confirmed: '',
  'confirmed-ko': 'The English and Korean guidelines differ here. The Korean text prevails and is followed.',
  'single-source': 'Stated in one official source only.',
  varies: 'Each embassy or university decides. Check the one you apply to.',
  'not-verified': 'The official source could not be read or does not say.',
  historical: 'From an earlier year’s guideline. Shown for reference only.',
}
