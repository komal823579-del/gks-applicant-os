import type { ProgramId, SourceId, Verification } from './types'

export type GpaScale = '4.0' | '4.3' | '4.5' | '5.0' | '100'

export interface EligibilityLevel {
  id: string
  label: string
  /** The qualification that must be held by the graduation deadline. */
  qualification: string
}

export interface EligibilityConfig {
  program: ProgramId
  cycleId: string
  rulesLabel: string
  /** Shown above the checker so nobody mistakes reference rules for an open call. */
  notice: string
  levels: EligibilityLevel[]
  age: {
    /** Applicant must be born strictly after this date (YYYY-MM-DD). */
    bornAfter: string
    /** The date the age limit is measured on (YYYY-MM-DD). */
    asOf: string
    maxAgeExclusive: number
    text: string
    sourceIds: SourceId[]
    exceptionNote?: string
  }
  graduation: {
    deadline: string
    text: string
    sourceIds: SourceId[]
  }
  gpa: {
    minimums: Record<GpaScale, number>
    classRankTopPercent: number
    text: string
    sourceIds: SourceId[]
  }
  citizenship: { text: string; sourceIds: SourceId[] }
  previousScholarship: { text: string; sourceIds: SourceId[]; verification: Verification }
  withdrawnRecently: { text: string; sourceIds: SourceId[]; verification: Verification }
  koreanEducation: { text: string; sourceIds: SourceId[]; verification: Verification }
  /** GKS-U only: holders of a bachelor's degree cannot apply. */
  higherDegreeBar?: { text: string; sourceIds: SourceId[] }
  /** Things the checker cannot evaluate but applicants must know. */
  alsoCheck: { text: string; sourceIds: SourceId[] }[]
}

export const GPA_SCALE_LABELS: Record<GpaScale, string> = {
  '4.0': '4.0 scale',
  '4.3': '4.3 scale',
  '4.5': '4.5 scale',
  '5.0': '5.0 scale',
  '100': 'Percentage (100-point scale)',
}

export const GPA_SCALE_MAX: Record<GpaScale, number> = {
  '4.0': 4.0,
  '4.3': 4.3,
  '4.5': 4.5,
  '5.0': 5.0,
  '100': 100,
}

const SHARED_GPA_MINIMUMS: Record<GpaScale, number> = {
  '4.0': 2.64,
  '4.3': 2.8,
  '4.5': 2.91,
  '5.0': 3.23,
  '100': 80,
}

export const ELIGIBILITY: Record<ProgramId, EligibilityConfig> = {
  'gks-u': {
    program: 'gks-u',
    cycleId: 'gks-u-2027',
    rulesLabel: 'Rules from the 2027 GKS-U guideline',
    notice:
      'The 2027 GKS-U application period closed on 30 September 2026. Use this check to understand the criteria; the 2028 guideline will set new dates.',
    levels: [
      { id: 'bachelor', label: "Bachelor's degree program", qualification: 'high school diploma (or associate degree)' },
      { id: 'associate', label: 'Associate degree program', qualification: 'high school diploma' },
    ],
    age: {
      bornAfter: '2002-03-01',
      asOf: '2027-03-01',
      maxAgeExclusive: 25,
      text: 'Under 25 years of age (born after 1 March 2002).',
      sourceIds: ['gksu27-en', 'gksu27-ewha'],
    },
    graduation: {
      deadline: '2026-12-31',
      text: 'Graduated, or expected to graduate, from high school (or an associate degree program) by 31 December 2026.',
      sourceIds: ['gksu27-en', 'gksu27-ewha'],
    },
    gpa: {
      minimums: SHARED_GPA_MINIMUMS,
      classRankTopPercent: 20,
      text: 'Meet at least ONE: a score of 80+ on a 100-point scale; rank within the top 20% of your class; or a CGPA of at least 2.64/4.0, 2.80/4.3, 2.91/4.5 or 3.23/5.0.',
      sourceIds: ['gksu27-en', 'gksu27-ewha'],
    },
    citizenship: {
      text: 'You and both parents must NOT hold Korean citizenship. If you or a parent hold dual citizenship that includes Korea, you are not eligible.',
      sourceIds: ['gksu27-en', 'gksu27-ewha'],
    },
    previousScholarship: {
      text: 'A person who has previously received a Korean government scholarship for a degree program may not be eligible.',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    withdrawnRecently: {
      text: 'Final GKS candidates from the past 3 years who withdrew or were disqualified are generally barred from reapplying.',
      sourceIds: ['gksu27-en'],
      verification: 'verify',
    },
    koreanEducation: {
      text: 'Graduates of a Korean high school or Korean associate degree program are listed as ineligible in one copy of the guideline.',
      sourceIds: ['gksu27-en'],
      verification: 'verify',
    },
    higherDegreeBar: {
      text: "Applicants who already hold a bachelor's degree (or higher) are not eligible for GKS-U.",
      sourceIds: ['gksu27-en', 'gksu27-ewha'],
    },
    alsoCheck: [
      {
        text: 'Your country must be on the list of invited countries for the Embassy Track (UIC programs are open to all countries). See the quota table in the guideline appendix.',
        sourceIds: ['gksu27-en', 'gksu27-ko'],
      },
      {
        text: 'You must submit a Personal Medical Assessment (Form 6).',
        sourceIds: ['gksu27-en'],
      },
    ],
  },
  'gks-g': {
    program: 'gks-g',
    cycleId: 'gks-g-2026',
    rulesLabel: 'Rules from the 2026 GKS-G guideline (latest published)',
    notice:
      'The 2027 GKS-G guideline has not been published yet. This check uses the 2026 rules: the age and graduation cut-off dates WILL change for 2027. Re-check when the new guideline is out.',
    levels: [
      { id: 'masters', label: "Master's program", qualification: "bachelor's degree" },
      { id: 'doctoral', label: 'Doctoral program', qualification: "master's degree" },
    ],
    age: {
      bornAfter: '1986-09-01',
      asOf: '2026-09-01',
      maxAgeExclusive: 40,
      text: 'Under 40 years of age as of 1 September 2026 (born after 1 September 1986).',
      sourceIds: ['gksg26-en', 'gksg26-inu'],
      exceptionNote:
        'Current academic professors from certain countries may be under 45 (born after 1 September 1981). See the guideline for the conditions.',
    },
    graduation: {
      deadline: '2026-07-31',
      text: "Hold a bachelor's degree (for master's) or master's degree (for doctoral) by 31 July 2026. Expected graduates may apply with a certificate of expected graduation and must send the official certificate and final transcript to NIIED by that date.",
      sourceIds: ['gksg26-en', 'gksg26-inu'],
    },
    gpa: {
      minimums: SHARED_GPA_MINIMUMS,
      classRankTopPercent: 20,
      text: 'A GPA of at least 2.64/4.0, 2.80/4.3, 2.91/4.5 or 3.23/5.0, or 80% or higher. If your score is below 80%, you are eligible only if you rank within the top 20% of your class.',
      sourceIds: ['gksg26-en', 'gksg26-faq'],
    },
    citizenship: {
      text: 'You and both parents must NOT hold Korean citizenship. If you or a parent hold dual citizenship that includes Korea, you are not eligible.',
      sourceIds: ['gksg26-en', 'gksg26-faq'],
    },
    previousScholarship: {
      text: 'A person who has previously received a scholarship from the Korean government is NOT eligible, except in the cases the guideline lists.',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
    withdrawnRecently: {
      text: 'Final successful candidates from the past 3 years who withdrew or were disqualified before enrolling are not eligible.',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
    koreanEducation: {
      text: 'If you graduated from a Korean high school or Korean university, or are in the final year of a degree at a Korean university, you cannot apply for a GKS degree program.',
      sourceIds: ['gksg26-faq'],
      verification: 'confirmed',
    },
    alsoCheck: [
      {
        text: 'Embassy Track: your country must be on the list of invited countries. R&D and Global Network programs (University Track) are open regardless of nationality.',
        sourceIds: ['gksg26-en', 'gksg26-pnu'],
      },
      {
        text: 'Research program, R&D and Global Network applicants have additional conditions set by the guideline and the host university.',
        sourceIds: ['gksg26-pnu'],
      },
      {
        text: 'You must submit a Personal Medical Assessment (Form 9).',
        sourceIds: ['gksg26-en'],
      },
    ],
  },
}
