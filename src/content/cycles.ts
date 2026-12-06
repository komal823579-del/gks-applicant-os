import type { Cycle, ProgramId } from './types'

/**
 * GKS cycles shown in the app.
 *
 * - 2027 GKS-U is the undergraduate cycle in progress (applications closed 30 Sep 2026,
 *   final results expected 7 Jan 2027).
 * - 2026 GKS-G is the latest *published* graduate guideline. The 2027 graduate guideline
 *   was not yet published when this content was verified (6 Dec 2026), so the app shows
 *   the 2026 rules as a reference and says so everywhere they are used.
 *
 * When NIIED publishes a new guideline, add a new Cycle object here and point
 * CURRENT_CYCLE_BY_PROGRAM at it. Do not edit old cycles in place.
 */

const U = ['gksu27-en', 'gksu27-ko']
const G = ['gksg26-en', 'gksg26-inu']

export const GKSU_2027: Cycle = {
  id: 'gks-u-2027',
  program: 'gks-u',
  name: '2027 Global Korea Scholarship for Undergraduate Degrees',
  shortName: '2027 GKS-U',
  role: 'current',
  statusSummary:
    'Applications closed on 30 September 2026. Selection is under way and final results are expected on 7 January 2027.',
  guidelineSourceIds: ['gksu27-en', 'gksu27-ko', 'gksu27-ewha'],
  levels: [
    {
      id: 'bachelor',
      label: "Bachelor's degree",
      duration: {
        text: '5–7 years in total: 1 year of Korean language program + 4–6 years of degree program.',
        sourceIds: ['gksu27-en'],
        verification: 'confirmed',
      },
    },
    {
      id: 'associate',
      label: 'Associate degree',
      duration: {
        text: '3–4 years in total: 1 year of Korean language program + 2–3 years of degree program.',
        sourceIds: ['gksu27-en'],
        verification: 'confirmed',
      },
    },
  ],
  totalScholars: 286,
  quotas: [
    {
      track: 'embassy',
      label: 'Embassy Track',
      total: 156,
      rows: [
        { label: 'General', count: 88, detail: '74 countries' },
        { label: 'R-GKS (regional universities)', count: 61, detail: '52 countries' },
        { label: 'Overseas Koreans & Adoptees', count: 7, detail: '7 countries' },
      ],
    },
    {
      track: 'university',
      label: 'University Track',
      total: 130,
      rows: [
        { label: 'UIC (University–Industry Cooperation) program', count: 100, detail: '13 institutions' },
        { label: 'Associate degree program', count: 30, detail: '9 institutions' },
      ],
    },
  ],
  quotaSourceIds: U,
  quotaNote: 'Per-country Embassy Track quotas are listed in the guideline appendix.',
  trackFacts: {
    embassy: [
      {
        text: 'Apply through the Korean embassy of your country. The online application and scanned documents are submitted on the Study in Korea website.',
        sourceIds: ['gksu27-en', 'notice-bd-u27'],
        verification: 'confirmed',
      },
      {
        text: 'Three selection rounds: 1st round by the embassy, 2nd round by NIIED, 3rd round by the universities.',
        sourceIds: U,
        verification: 'confirmed',
      },
      {
        text: 'Categories: General, R-GKS (regional universities only) and Overseas Koreans & Adoptees.',
        sourceIds: U,
        verification: 'confirmed',
      },
      {
        text: 'If you fail the Embassy Track 1st round, you may still apply through the University Track.',
        sourceIds: ['gksu27-en'],
        verification: 'confirmed',
      },
      {
        text: 'Some embassies add their own steps (for example offline document submission). Always read the notice from the embassy in your country as well as the NIIED guideline.',
        sourceIds: ['notice-kh-u26'],
        verification: 'confirmed',
      },
    ],
    university: [
      {
        text: 'Apply directly to one participating university. Each university sets its own application period (between September and November 2026), submission method and document list.',
        sourceIds: ['gksu27-en'],
        verification: 'confirmed',
      },
      {
        text: 'Two selection rounds: 1st round by the university, 2nd round by NIIED. There is no 3rd round.',
        sourceIds: ['gksu27-en'],
        verification: 'confirmed',
      },
      {
        text: 'Programs: UIC (University–Industry Cooperation), open to all countries, and associate degree programs.',
        sourceIds: U,
        verification: 'confirmed',
      },
    ],
  },
  universityChoice: [
    {
      text: 'General and Overseas Koreans & Adoptees: choose up to THREE universities from Type A and Type B. At least ONE must be a Type B university.',
      sourceIds: ['gksu27-en', 'notice-ca-u27'],
      verification: 'confirmed',
    },
    {
      text: 'R-GKS: choose up to TWO universities, and only from Type B. Writing a Type A university in a Type B field gets the application excluded from evaluation.',
      sourceIds: ['gksu27-en', 'notice-ca-u27'],
      verification: 'confirmed',
    },
    {
      text: 'You may not apply to more than one department at the same university.',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      text: 'University Track: choose ONE university.',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      text: 'Choose only universities and departments listed in the official University Information file, and copy department names exactly. A department name that does not match can disqualify the application.',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
  ],
  language: [
    {
      text: 'Every scholar must reach at least TOPIK Level 3 during the 1-year Korean language program to start the degree program. Some universities or departments require Level 4 or higher.',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      text: 'If you do not meet the language requirement and cannot enrol in the degree program, the scholarship is cancelled.',
      sourceIds: ['gksu27-en', 'gks-regs'],
      verification: 'confirmed',
    },
    {
      text: 'Holders of a valid TOPIK Level 5 or 6 skip the language program and start the degree program in March 2027.',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      text: 'Reaching TOPIK Level 5 or 6 within the first 6 months of the language program exempts you from the remaining 6 months; you then start the degree program in September 2027.',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      text: 'TOPIK and English scores are optional when applying. TOPIK Level 3 or above earns additional points; so do applying to science/engineering departments and being a direct descendant of a Korean War veteran. Check the guideline for the exact weighting.',
      sourceIds: ['gksu27-en', 'gksu27-ewha'],
      verification: 'verify',
      note: 'Point weights (for example 3–5% by TOPIK level) were read from one guideline copy only.',
    },
  ],
  benefits: [
    {
      id: 'allowance',
      title: 'Monthly allowance (all-inclusive)',
      amount: 'KRW 13,560,000 / year during the language program (≈ KRW 1,130,000 a month) · KRW 14,400,000 / year during the degree program (≈ KRW 1,200,000 a month)',
      facts: [
        {
          text: 'Annual amounts: KRW 13,560,000 for the Korean language program year and KRW 14,400,000 for each degree program year. Monthly figures shown here are the annual amount divided by 12.',
          sourceIds: ['gksu27-ko', 'gksu27-en'],
          verification: 'confirmed',
        },
        {
          text: 'The allowance is an all-inclusive subsidy. It covers living expenses, accommodation, health insurance, Korean proficiency grants, the TOPIK application fee, the settlement allowance and degree completion grants, so these are no longer paid separately.',
          sourceIds: ['gksu27-en'],
          verification: 'confirmed',
          note: 'Many websites still list older separate payments (settlement allowance, insurance, TOPIK grant). For 2027 they are included in this allowance.',
        },
        {
          text: 'You pay for your own accommodation out of the allowance. Costs are generally higher at universities in the Seoul metropolitan area.',
          sourceIds: ['gksu27-en'],
          verification: 'confirmed',
        },
      ],
    },
    {
      id: 'tuition',
      title: 'Tuition',
      facts: [
        {
          text: 'NIIED pays tuition up to KRW 5,000,000; the host university pays any amount above that and the admission fee.',
          sourceIds: ['gksu27-en', 'gksu27-ko'],
          verification: 'confirmed',
          note: 'Secondary summaries disagree on whether the cap is per semester or per year. The benefits table in the official guideline is authoritative.',
        },
      ],
    },
    {
      id: 'language-fee',
      title: 'Korean language program fee',
      facts: [
        {
          text: 'The fee for the 1-year Korean language program is covered.',
          sourceIds: ['gksu27-en'],
          verification: 'confirmed',
        },
      ],
    },
    {
      id: 'airfare',
      title: 'Airfare',
      facts: [
        {
          text: 'Economy-class airfare is paid at actual cost for entering Korea, and for returning home after completing the program.',
          sourceIds: ['gksu27-ko', 'gks-regs'],
          verification: 'confirmed',
        },
        {
          text: 'Entry airfare is NOT provided to new scholars who are already residing in Korea when final results are announced.',
          sourceIds: ['gksu27-ko'],
          verification: 'confirmed',
        },
      ],
    },
  ],
  benefitCaveats: [
    {
      text: 'The guideline states that scholarship amounts may change.',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      text: 'If you give up the scholarship within the first 3 months, you must repay all benefits you received.',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
  ],
  timeline: [
    {
      id: 'u27-apply-embassy',
      title: 'Embassy Track online application',
      detail: 'Online application and scanned documents on the Study in Korea website.',
      date: {
        start: '2026-09-15T11:00:00+09:00',
        end: '2026-09-30T18:00:00+09:00',
        display: '15 Sep 2026, 11:00 – 30 Sep 2026, 18:00 KST',
        precision: 'exact',
      },
      track: 'embassy',
      sourceIds: ['gksu27-en', 'notice-bd-u27'],
      verification: 'confirmed',
    },
    {
      id: 'u27-apply-university',
      title: 'University Track applications',
      detail: 'Each university sets its own period, submission method and documents.',
      date: {
        start: '2026-09-01T00:00:00+09:00',
        end: '2026-11-30T23:59:59+09:00',
        display: 'September – November 2026 (varies by university)',
        precision: 'month',
      },
      track: 'university',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      id: 'u27-r1-embassy',
      title: '1st round results (embassies)',
      date: {
        start: '2026-10-16T00:00:00+09:00',
        end: '2026-10-16T23:59:59+09:00',
        display: 'By 16 Oct 2026',
        precision: 'day',
      },
      track: 'embassy',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      id: 'u27-r1-university',
      title: '1st round results (universities)',
      date: {
        start: '2026-11-01T00:00:00+09:00',
        end: '2026-11-30T23:59:59+09:00',
        display: 'November 2026',
        precision: 'month',
      },
      track: 'university',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      id: 'u27-r2-embassy',
      title: '2nd round results (NIIED)',
      date: {
        start: '2026-11-01T00:00:00+09:00',
        end: '2026-11-30T23:59:59+09:00',
        display: 'Within November 2026',
        precision: 'month',
      },
      track: 'embassy',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      id: 'u27-r2-university',
      title: '2nd round results (NIIED)',
      date: {
        start: '2026-12-01T00:00:00+09:00',
        end: '2026-12-31T23:59:59+09:00',
        display: 'Within December 2026',
        precision: 'month',
      },
      track: 'university',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      id: 'u27-r3',
      title: '3rd round results (universities)',
      detail: 'Universities announce admission decisions for Embassy Track candidates.',
      date: {
        start: '2026-12-23T18:00:00+09:00',
        end: '2026-12-23T18:00:00+09:00',
        display: 'By 23 Dec 2026, 18:00 KST',
        precision: 'exact',
      },
      track: 'embassy',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      id: 'u27-topik-cert',
      title: 'TOPIK 5–6 certificate for direct degree entry',
      detail: 'Candidates who want to skip the language program send their TOPIK Level 5–6 certificate to NIIED.',
      date: {
        start: '2026-12-24T00:00:00+09:00',
        end: '2026-12-24T23:59:59+09:00',
        display: 'By 24 Dec 2026',
        precision: 'day',
      },
      track: 'all',
      sourceIds: ['gksu27-en'],
      verification: 'verify',
    },
    {
      id: 'u27-final-choice',
      title: 'Tell NIIED your final university',
      detail: 'Embassy Track candidates who passed the 3rd round at more than one university pick one.',
      date: {
        start: '2026-12-29T18:00:00+09:00',
        end: '2026-12-29T18:00:00+09:00',
        display: 'By 29 Dec 2026, 18:00 KST',
        precision: 'exact',
      },
      track: 'embassy',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      id: 'u27-final',
      title: 'Final results announced',
      detail: 'Posted on the GKS notice board of the Study in Korea website.',
      date: {
        start: '2027-01-07T00:00:00+09:00',
        end: '2027-01-07T23:59:59+09:00',
        display: 'Expected 7 Jan 2027',
        precision: 'day',
      },
      track: 'all',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
      note: 'The guideline marks this as an expected date that may change.',
    },
    {
      id: 'u27-invitation',
      title: 'Invitation letter and entry guidelines by email',
      date: {
        start: '2027-01-01T00:00:00+09:00',
        end: '2027-01-31T23:59:59+09:00',
        display: 'January 2027',
        precision: 'month',
      },
      track: 'all',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      id: 'u27-start',
      title: 'Program year begins',
      detail:
        'TOPIK 5–6 holders start the degree program directly. Everyone else starts the 1-year Korean language program; exact arrival dates come with the entry guidelines.',
      date: {
        start: '2027-03-01T00:00:00+09:00',
        end: '2027-03-31T23:59:59+09:00',
        display: 'March 2027',
        precision: 'month',
      },
      track: 'all',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      id: 'u27-early-degree',
      title: 'Early degree start (TOPIK 5–6 within 6 months)',
      date: {
        start: '2027-09-01T00:00:00+09:00',
        end: '2027-09-30T23:59:59+09:00',
        display: 'September 2027',
        precision: 'month',
      },
      track: 'all',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      id: 'u27-degree',
      title: 'Degree program starts after the language year',
      detail: 'Requires TOPIK Level 3 or the higher level your university sets.',
      date: {
        start: '2028-03-01T00:00:00+09:00',
        end: '2028-03-31T23:59:59+09:00',
        display: 'March 2028',
        precision: 'month',
      },
      track: 'all',
      sourceIds: ['gksu27-en'],
      verification: 'verify',
      note: 'Worked out from the 1-year language program starting in spring 2027; confirm with your university.',
    },
  ],
  timelineNotes: [
    {
      text: 'All guideline times are Korea Standard Time (KST, UTC+9). The app also shows them in your own time zone.',
      sourceIds: ['gksu27-en'],
      verification: 'confirmed',
    },
    {
      text: 'Results for every round are posted on the GKS notice board of the Study in Korea website.',
      sourceIds: ['gksu27-en', 'sik'],
      verification: 'confirmed',
    },
  ],
  nextCycle: [
    {
      text: 'The next undergraduate cycle (2028) has not been announced. The 2027 cycle opened in September 2026; watch the Study in Korea GKS notice board and your embassy’s website.',
      sourceIds: ['sik', 'notice-bd-u27'],
      verification: 'confirmed',
    },
  ],
}

export const GKSG_2026: Cycle = {
  id: 'gks-g-2026',
  program: 'gks-g',
  name: '2026 Global Korea Scholarship for Graduate Degrees',
  shortName: '2026 GKS-G',
  role: 'reference',
  statusSummary:
    'This is the latest published graduate guideline. The 2027 guideline had not been published when this content was verified (6 Dec 2026). Use these rules to prepare; dates and numbers will change.',
  guidelineSourceIds: ['gksg26-en', 'gksg26-inu', 'gksg26-faq'],
  levels: [
    {
      id: 'masters',
      label: "Master's degree",
      duration: {
        text: '3 years: 1 year of Korean language program + 2 years of degree program.',
        sourceIds: ['gksg26-en', 'notice-bd-g26'],
        verification: 'confirmed',
      },
    },
    {
      id: 'doctoral',
      label: 'Doctoral degree',
      duration: {
        text: '4 years: 1 year of Korean language program + 3 years of degree program.',
        sourceIds: ['gksg26-en', 'notice-bd-g26'],
        verification: 'confirmed',
      },
    },
    {
      id: 'research',
      label: 'Research program (non-degree)',
      duration: {
        text: '6 months or 1 year, University Track only.',
        sourceIds: ['gksg26-en'],
        verification: 'confirmed',
      },
    },
  ],
  totalScholars: 2000,
  quotas: [
    {
      track: 'embassy',
      label: 'Embassy Track',
      total: 800,
      rows: [
        { label: 'General', count: 776 },
        { label: 'Overseas Koreans & Adoptees', count: 24 },
      ],
    },
    {
      track: 'university',
      label: 'University Track',
      total: 1200,
      rows: [
        { label: 'R-GKS (regional universities)', count: 480 },
        { label: 'R&D', count: 403 },
        { label: 'General', count: 160 },
        { label: 'Global Network', count: 80 },
        { label: 'International Organization', count: 72 },
        { label: 'Research (non-degree)', count: 5 },
      ],
    },
  ],
  quotaSourceIds: ['gksg26-en', 'gksg26-inu', 'gksg26-pnu'],
  quotaNote:
    'The University Track sub-totals add up exactly to 1,200. Per-country Embassy Track quotas are in the guideline appendix. 2027 numbers will differ.',
  trackFacts: {
    embassy: [
      {
        text: 'Apply through the Korean embassy in your country. Since 2026, Embassy Track applicants submit the online application and all scanned documents on the Study in Korea website.',
        sourceIds: ['gksg26-en', 'notice-bd-g26'],
        verification: 'confirmed',
      },
      {
        text: 'Three selection rounds: embassy (1st), NIIED (2nd), then admission by up to three universities (3rd).',
        sourceIds: G,
        verification: 'confirmed',
      },
      {
        text: 'You cannot apply to both tracks at the same time. If you fail the Embassy Track 1st round you may apply through the University Track, but not the other way round.',
        sourceIds: ['gksg26-en'],
        verification: 'confirmed',
      },
    ],
    university: [
      {
        text: 'Apply directly to one university and one department. Each university sets its own deadline and process.',
        sourceIds: ['gksg26-en', 'gksg26-pnu'],
        verification: 'confirmed',
      },
      {
        text: 'Two selection rounds: university (1st) and NIIED (2nd).',
        sourceIds: G,
        verification: 'confirmed',
      },
      {
        text: 'Programs: General, R-GKS (regional universities), R&D, Global Network, International Organization and Research. You may apply to only one of them.',
        sourceIds: ['gksg26-pnu', 'gksg26-en'],
        verification: 'confirmed',
      },
      {
        text: 'R&D and Global Network scholars are selected by each university under its own criteria, and these programs are open regardless of nationality.',
        sourceIds: ['gksg26-pnu'],
        verification: 'verify',
      },
    ],
  },
  universityChoice: [
    {
      text: 'Embassy Track: choose up to THREE universities from Type A and Type B. At least ONE must be a Type B university.',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
    {
      text: 'You may pick the same department at all three universities, but not several departments within one university.',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
    {
      text: 'Writing a Type A university in a Type B field may get your application excluded from evaluation.',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
    {
      text: 'University Track: one university and one department.',
      sourceIds: ['gksg26-en', 'gksg26-pnu'],
      verification: 'confirmed',
    },
    {
      text: 'Only universities and departments listed in the official University Information file can be chosen.',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
  ],
  language: [
    {
      text: 'Every scholar must reach at least TOPIK Level 3 within the 1-year Korean language program to start the degree program. Some departments require Level 4 or higher.',
      sourceIds: ['gksg26-en', 'gksg26-faq'],
      verification: 'confirmed',
    },
    {
      text: 'The FAQ lists a few exceptions to the Level 3 rule, including Research program and Global Network program scholars.',
      sourceIds: ['gksg26-faq'],
      verification: 'confirmed',
    },
    {
      text: 'Holders of TOPIK Level 5 or 6 skip the language program and start the degree program directly (September 2026 in this cycle).',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
    {
      text: 'Reaching TOPIK Level 5 or 6 within the first 6 months of the language program exempts you from the remaining 6 months; you then start the degree program the following semester (March 2027 in this cycle).',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
    {
      text: 'You take the Korean language program at the same university where you will do your degree.',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
  ],
  benefits: [
    {
      id: 'allowance',
      title: 'Monthly allowance',
      amount: '2026 table: ≈ KRW 1,200,000 a month in the language year and ≈ KRW 1,380,000 a month in the degree program',
      amountVerification: 'verify',
      facts: [
        {
          text: 'The 2026 benefits table lists KRW 14,400,000 a year for the Korean language program (≈ KRW 1,200,000 a month), KRW 16,560,000 a year for the degree program (≈ KRW 1,380,000 a month) and KRW 20,880,000 a year for the Research program (≈ KRW 1,740,000 a month).',
          sourceIds: ['gksg26-en'],
          verification: 'verify',
          note: 'The table layout in the available copies is hard to read, so the program-to-amount mapping should be confirmed. One host university summarised the 2026 allowance as “around KRW 1,300,000 per month”.',
        },
        {
          text: 'You pay for your own accommodation out of the monthly allowance.',
          sourceIds: ['gksg26-faq'],
          verification: 'confirmed',
        },
      ],
    },
    {
      id: 'tuition',
      title: 'Tuition',
      facts: [
        {
          text: 'Tuition is covered: NIIED pays up to a set cap and the host university covers the rest.',
          sourceIds: ['gksg26-en'],
          verification: 'verify',
          note: 'Check the exact cap in the guideline’s benefits table.',
        },
      ],
    },
    {
      id: 'language-fee',
      title: 'Korean language program fee',
      facts: [
        {
          text: 'The 1-year Korean language program fee is covered.',
          sourceIds: ['gksg26-en', 'notice-bd-g26'],
          verification: 'confirmed',
        },
      ],
    },
    {
      id: 'airfare',
      title: 'Airfare',
      facts: [
        {
          text: 'Round-trip economy-class airfare at actual cost.',
          sourceIds: ['gksg26-en'],
          verification: 'confirmed',
        },
      ],
    },
  ],
  benefitCaveats: [
    {
      text: 'The guideline states the monthly allowance is subject to budget availability.',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
    {
      text: 'If you withdraw within the first 3 months after enrolling at your university, you must return the full scholarship amount.',
      sourceIds: ['gksg26-inu'],
      verification: 'confirmed',
    },
  ],
  timeline: [
    {
      id: 'g26-apply-embassy',
      title: 'Embassy Track online application',
      detail: 'Online application and all scanned documents on the Study in Korea website.',
      date: {
        start: '2026-02-12T11:00:00+09:00',
        end: '2026-02-25T18:00:00+09:00',
        display: '12 Feb 2026, 11:00 – 25 Feb 2026, 18:00 KST',
        precision: 'exact',
      },
      track: 'embassy',
      sourceIds: ['gksg26-en', 'notice-bd-g26'],
      verification: 'confirmed',
    },
    {
      id: 'g26-r1',
      title: '1st round results (embassies)',
      date: {
        start: '2026-03-16T00:00:00+09:00',
        end: '2026-03-17T23:59:59+09:00',
        display: '16–17 Mar 2026',
        precision: 'day',
      },
      track: 'embassy',
      sourceIds: ['gksg26-en'],
      verification: 'verify',
      note: 'The guideline gives 16 March in one section and 17 March in another.',
    },
    {
      id: 'g26-docs',
      title: 'Documents of 1st-round passers reach NIIED',
      date: {
        start: '2026-04-01T00:00:00+09:00',
        end: '2026-04-01T23:59:59+09:00',
        display: 'By 1 Apr 2026',
        precision: 'day',
      },
      track: 'embassy',
      sourceIds: ['gksg26-en'],
      verification: 'verify',
    },
    {
      id: 'g26-r2',
      title: '2nd round results (NIIED)',
      date: {
        start: '2026-05-01T00:00:00+09:00',
        end: '2026-05-10T23:59:59+09:00',
        display: 'Early May 2026',
        precision: 'approx',
      },
      track: 'embassy',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
    {
      id: 'g26-r3',
      title: '3rd round results (universities)',
      date: {
        start: '2026-06-06T00:00:00+09:00',
        end: '2026-06-06T23:59:59+09:00',
        display: 'By 6 Jun 2026 (KST)',
        precision: 'day',
      },
      track: 'embassy',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
    {
      id: 'g26-final-choice',
      title: 'Tell NIIED your final university',
      date: {
        start: '2026-06-12T18:00:00+09:00',
        end: '2026-06-12T18:00:00+09:00',
        display: 'By 12 Jun 2026, 18:00 KST',
        precision: 'exact',
      },
      track: 'embassy',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
    {
      id: 'g26-final',
      title: 'Final results announced',
      date: {
        start: '2026-06-20T00:00:00+09:00',
        end: '2026-06-30T23:59:59+09:00',
        display: 'Late June 2026',
        precision: 'approx',
      },
      track: 'all',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
    {
      id: 'g26-graduation',
      title: 'Degree deadline for expected graduates',
      detail:
        'You must hold the required degree by this date, and expected graduates submit the official graduation certificate and final transcript to NIIED.',
      date: {
        start: '2026-07-31T00:00:00+09:00',
        end: '2026-07-31T23:59:59+09:00',
        display: 'By 31 Jul 2026',
        precision: 'day',
      },
      track: 'all',
      sourceIds: ['gksg26-en', 'gksg26-faq'],
      verification: 'confirmed',
    },
    {
      id: 'g26-start',
      title: 'Program year begins',
      detail: 'TOPIK 5–6 holders start the degree program directly; everyone else starts the Korean language program.',
      date: {
        start: '2026-09-01T00:00:00+09:00',
        end: '2026-09-30T23:59:59+09:00',
        display: 'September 2026',
        precision: 'month',
      },
      track: 'all',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
    {
      id: 'g26-early-degree',
      title: 'Early degree start (TOPIK 5–6 within 6 months)',
      date: {
        start: '2027-03-01T00:00:00+09:00',
        end: '2027-03-31T23:59:59+09:00',
        display: 'March 2027',
        precision: 'month',
      },
      track: 'all',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
    {
      id: 'g26-degree',
      title: 'Degree program starts after the language year',
      detail: 'Requires TOPIK Level 3 or the higher level your department sets.',
      date: {
        start: '2027-09-01T00:00:00+09:00',
        end: '2027-09-30T23:59:59+09:00',
        display: 'September 2027',
        precision: 'month',
      },
      track: 'all',
      sourceIds: ['gksg26-en'],
      verification: 'verify',
      note: 'Worked out from the 1-year language program starting in September 2026; confirm with your university.',
    },
  ],
  timelineNotes: [
    {
      text: 'University Track deadlines are set by each university. Check the GKS notice of the university you are applying to.',
      sourceIds: ['gksg26-en', 'gksg26-pnu'],
      verification: 'confirmed',
    },
    {
      text: 'All guideline times are Korea Standard Time (KST, UTC+9). The app also shows them in your own time zone.',
      sourceIds: ['gksg26-en'],
      verification: 'confirmed',
    },
  ],
  nextCycle: [
    {
      text: 'The 2027 graduate guideline had not been published when this content was last verified (6 Dec 2026). Watch the Study in Korea GKS notice board and your embassy’s website.',
      sourceIds: ['sik'],
      verification: 'confirmed',
    },
    {
      text: 'For reference, the 2026 Embassy Track online application ran 12–25 February 2026. 2027 dates are not official until NIIED publishes them.',
      sourceIds: ['gksg26-en', 'notice-bd-g26'],
      verification: 'confirmed',
    },
  ],
}

export const CYCLES: Cycle[] = [GKSU_2027, GKSG_2026]

export const CURRENT_CYCLE_BY_PROGRAM: Record<ProgramId, Cycle> = {
  'gks-u': GKSU_2027,
  'gks-g': GKSG_2026,
}

export const PROGRAM_LABELS: Record<ProgramId, { short: string; long: string }> = {
  'gks-u': { short: 'Undergraduate', long: 'GKS for Undergraduate Degrees (GKS-U)' },
  'gks-g': { short: 'Graduate', long: 'GKS for Graduate Degrees (GKS-G)' },
}
