import type { Fact, LevelId, ProgramId, SourceId } from './model'

/**
 * Published eligibility rules, per programme and year, used by the Eligibility
 * Guide (PRD §6.3). Only years with a published guideline appear here; for
 * later years the guide compares answers with the latest published rules and
 * says so (PRD §11.3).
 */

export type GpaScale = '100' | '4.0' | '4.3' | '4.5' | '5.0'
export type EducationLevel = 'high-school' | 'associate' | 'bachelor' | 'master'

export const GPA_SCALES: { id: GpaScale; label: string; max: number }[] = [
  { id: '100', label: 'Percentage (out of 100)', max: 100 },
  { id: '4.0', label: 'Out of 4.0', max: 4.0 },
  { id: '4.3', label: 'Out of 4.3', max: 4.3 },
  { id: '4.5', label: 'Out of 4.5', max: 4.5 },
  { id: '5.0', label: 'Out of 5.0', max: 5.0 },
]

export interface RuleRef {
  requirementIds: string[]
  sourceIds: SourceId[]
}

export interface YesNoRule extends RuleRef {
  /** Question shown to the user; "yes" means the restriction applies. */
  question: string
  /** Rule text shown when the answer is "yes". */
  text: string
}

export interface LevelRule {
  id: LevelId
  label: string
  /** Education levels that qualify for this programme level. */
  accepts: EducationLevel[]
  /** Plain description of what must be held or expected. */
  requiredText: string
}

export interface EligibilityRuleSet {
  program: ProgramId
  year: number
  label: string
  levels: LevelRule[]
  education: RuleRef & { text: string }
  age: RuleRef & {
    /** YYYY-MM-DD; born on this date or later meets the rule. */
    bornOnOrAfter: string
    text: string
    exception?: { bornOnOrAfter: string; who: string; question: string; text: string }
  }
  graduation: RuleRef & { deadline: string; text: string }
  grades: RuleRef & { minimums: Record<GpaScale, number>; topPercent: number; text: string }
  citizenship: RuleRef & { text: string; otherCountryText: string }
  koreanSchooling: YesNoRule
  finalYearInKorea: YesNoRule
  previousScholarship: YesNoRule
  cancelledScholarship: YesNoRule
  recentWithdrawal: YesNoRule
  /** Requirements the guide cannot check but every applicant must meet. */
  alsoRequired: Fact[]
  /** Notes shown with every result for this rule set. */
  notes: Fact[]
}

const GPA_MINIMUMS: Record<GpaScale, number> = { '100': 80, '4.0': 2.64, '4.3': 2.8, '4.5': 2.91, '5.0': 3.23 }

const U27: RuleRef = { requirementIds: [], sourceIds: ['S1', 'S5'] }
const official = (text: string, sourceIds: SourceId[], year: string): Fact => ({
  text,
  trust: 'official',
  verification: 'confirmed',
  sourceIds,
  year,
})

export const GKSU_2027_RULES: EligibilityRuleSet = {
  program: 'gks-u',
  year: 2027,
  label: '2027 GKS-U',
  levels: [
    {
      id: 'bachelor',
      label: 'Bachelor’s degree',
      accepts: ['high-school', 'associate'],
      requiredText: 'a high-school diploma or an associate degree',
    },
    {
      id: 'associate',
      label: 'Associate degree',
      accepts: ['high-school'],
      requiredText: 'a high-school diploma',
    },
  ],
  education: {
    ...U27,
    requirementIds: ['U-E05'],
    text: 'Bachelor’s applicants need a high-school diploma or an associate degree; associate applicants need a high-school diploma. Holders of a bachelor’s degree cannot apply, and associate-degree holders can apply only to a bachelor’s programme.',
  },
  age: {
    ...U27,
    requirementIds: ['U-E04'],
    bornOnOrAfter: '2002-03-01',
    text: 'Under 25: born on or after 1 March 2002.',
  },
  graduation: {
    ...U27,
    requirementIds: ['U-E06'],
    deadline: '2026-12-31',
    text: 'Expected graduates must graduate by 31 December 2026 and send the graduation certificate and transcript by that date.',
  },
  grades: {
    ...U27,
    requirementIds: ['U-E07', 'U-E08'],
    minimums: GPA_MINIMUMS,
    topPercent: 20,
    text: 'CGPA of the whole previous programme: 80 or more out of 100, or top 20% of the class, or at least 2.64/4.0, 2.80/4.3, 2.91/4.5 or 3.23/5.0.',
  },
  citizenship: {
    ...U27,
    requirementIds: ['U-E01', 'U-E02'],
    text: 'You and both parents must not hold Korean citizenship, including dual citizenship.',
    otherCountryText:
      'Check that your country is one of the 74 invited countries in the guideline’s quota table (section I.3). The UIC programme is open to every nationality except Korean.',
  },
  koreanSchooling: {
    ...U27,
    requirementIds: ['U-R01'],
    question:
      'Did you graduate (or will you graduate) from a high school in Korea, including international schools in Korea, from a Korean associate-degree programme, or from an online programme of a Korean school or university?',
    text: 'Graduates of a high school in Korea (including international schools), of a Korean associate programme, or of online programmes of Korean schools or universities cannot apply.',
  },
  finalYearInKorea: {
    ...U27,
    requirementIds: ['U-R01'],
    question: 'Are you currently in your final year at a high school or university in Korea?',
    text: 'Students in their final year at a high school or university in Korea cannot apply.',
  },
  previousScholarship: {
    ...U27,
    requirementIds: ['U-R02', 'U-R03'],
    question:
      'Have you ever received a Korean government scholarship for a degree programme, from NIIED (GKS) or another Korean government agency? Exchange-student and IRTS Korean-language scholarships do not count.',
    text: 'Anyone who has received a Korean government scholarship for a degree programme cannot apply. Former GKS exchange-student and IRTS Korean-language scholars can apply.',
  },
  cancelledScholarship: {
    ...U27,
    requirementIds: ['U-R03'],
    question: 'Was a GKS scholarship of yours cancelled, or did you withdraw from it, after you started the IRTS Korean language programme?',
    text: 'GKS scholars whose scholarship was cancelled (including withdrawal) after they began a degree or the IRTS Korean language programme cannot apply.',
  },
  recentWithdrawal: {
    ...U27,
    requirementIds: ['U-R04'],
    question:
      'In the last three years, were you finally selected as a GKS degree scholar and then gave it up before admission, or had the selection cancelled?',
    text: 'Anyone finally selected as a GKS degree scholar in the last three years who gave it up before admission, or whose selection was cancelled, cannot apply.',
  },
  alsoRequired: [
    official('Good mental and physical health for the whole programme (Form 6 is a self-assessment).', ['S1', 'S5'], '2027 GKS-U'),
    official('No grounds that prevent overseas travel, such as a criminal history.', ['S1', 'S5'], '2027 GKS-U'),
    official('Your citizenship must not change during selection (except UIC applicants).', ['S1', 'S5'], '2027 GKS-U'),
    official('One application only: one programme, and on the University Track one university and one department.', ['S1', 'S5'], '2027 GKS-U'),
    {
      text: 'Universities may set extra requirements, such as a TOPIK level for a department. Check each department in the explorer.',
      trust: 'official',
      verification: 'varies',
      sourceIds: ['S1', 'S6'],
      year: '2027 GKS-U',
    },
  ],
  notes: [
    official(
      'Applications for 2027 have closed: the Embassy Track on 30 September 2026 and the University Track between September and November 2026.',
      ['S1', 'S3'],
      '2027 GKS-U',
    ),
  ],
}

const G26: RuleRef = { requirementIds: [], sourceIds: ['S8'] }
const historical = (text: string): Fact => ({ text, trust: 'official', verification: 'historical', sourceIds: ['S8'], year: '2026 GKS-G' })

export const GKSG_2026_RULES: EligibilityRuleSet = {
  program: 'gks-g',
  year: 2026,
  label: '2026 GKS-G',
  levels: [
    { id: 'master', label: 'Master’s degree', accepts: ['bachelor', 'master'], requiredText: 'a bachelor’s degree' },
    { id: 'doctoral', label: 'Doctoral degree', accepts: ['master'], requiredText: 'a master’s degree' },
  ],
  education: {
    ...G26,
    requirementIds: ['G-04'],
    text: 'Master’s applicants needed a bachelor’s degree and doctoral applicants a master’s degree, held or expected by 31 July 2026.',
  },
  age: {
    ...G26,
    requirementIds: ['G-01'],
    bornOnOrAfter: '1986-09-01',
    text: 'Under 40: born on or after 1 September 1986.',
    exception: {
      bornOnOrAfter: '1981-09-01',
      who: 'current academic professors from ODA-recipient countries',
      question:
        'Are you a current academic professor from a country on the OECD DAC list of ODA recipients? (The 2026 guideline’s list, Appendix B, includes India.)',
      text: 'Current academic professors from ODA-recipient countries could apply if under 45: born on or after 1 September 1981.',
    },
  },
  graduation: {
    ...G26,
    requirementIds: ['G-04'],
    deadline: '2026-07-31',
    text: 'Expected graduates had to graduate by 31 July 2026.',
  },
  grades: {
    ...G26,
    requirementIds: ['G-02'],
    minimums: GPA_MINIMUMS,
    topPercent: 20,
    text: 'CGPA of the whole previous degree: 80 or more out of 100, or top 20% of the class, or at least 2.64/4.0, 2.80/4.3, 2.91/4.5 or 3.23/5.0.',
  },
  citizenship: {
    ...G26,
    requirementIds: ['G-05'],
    text: 'You and both parents must not hold Korean citizenship, including dual citizenship.',
    otherCountryText: 'Check that your country was invited in the guideline’s quota tables (section 3).',
  },
  koreanSchooling: {
    ...G26,
    requirementIds: ['G-06'],
    question:
      'Did you graduate (or will you graduate) from a high school in Korea, including international schools in Korea, or from a Korean university (undergraduate or graduate), including their online programmes?',
    text: 'Graduates of a high school or university in Korea, including international schools and online programmes, could not apply.',
  },
  finalYearInKorea: {
    ...G26,
    requirementIds: ['G-06'],
    question: 'Are you currently in your final year at a Korean university?',
    text: 'Students in their final year at a Korean university could not apply.',
  },
  previousScholarship: {
    ...G26,
    requirementIds: ['G-07'],
    question:
      'Have you ever enrolled in a degree programme on a Korean government scholarship, or been a GKS degree or research scholar? Exchange-student and IRTS Korean-language scholarships do not count.',
    text: 'Anyone who previously received a Korean government scholarship for a degree, or was a GKS degree or research scholar, could not apply.',
  },
  cancelledScholarship: {
    ...G26,
    requirementIds: ['G-07'],
    question:
      'Was a GKS scholarship of yours cancelled, or did you withdraw from it, after you started a degree (including the Korean language year) or the IRTS Korean language programme?',
    text: 'GKS scholars whose scholarship was cancelled after they began a degree, the Korean language year or the IRTS Korean programme could not apply.',
  },
  recentWithdrawal: {
    ...G26,
    requirementIds: ['G-08'],
    question:
      'In the past three years, were you a final successful candidate for a GKS degree programme who withdrew or was disqualified before enrolment?',
    text: 'Final successful GKS degree candidates of the past three years who withdrew or were disqualified before enrolment could not apply.',
  },
  alsoRequired: [
    historical('Good mental and physical health for the whole programme.'),
    historical('One application only: one track and programme, and on the University Track one university and one department.'),
  ],
  notes: [],
}

/** Published rule sets by programme, newest first. */
export const RULE_SETS: Record<ProgramId, EligibilityRuleSet[]> = {
  'gks-u': [GKSU_2027_RULES],
  'gks-g': [GKSG_2026_RULES],
}

/** Years a user can choose as their intended application year (year of entry to Korea). */
export const INTENDED_YEARS: Record<ProgramId, number[]> = {
  'gks-u': [2027, 2028],
  'gks-g': [2027],
}
