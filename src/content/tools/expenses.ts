import type { Coverage, ExpenseCategory, Fact, SourceId, Verification } from '../model'

/**
 * Expense planner (PRD §6.9; content plan rows R7 and 6.9).
 *
 * The categories are the PRD's. Coverage follows the benefit rules
 * U-B01–U-B07 of the 2027 GKS-U guideline, using the Korean wording where the
 * editions differ (S5 §VII, S1 §VII). Official figures are shown only where an
 * official page states them, each with its source. The app never suggests an
 * amount for a category: every amount in a budget is the user's own estimate.
 *
 * Evidence (file:line) is in the comments: S1 = the English guideline,
 * S5 = the Korean guideline, S10 = the 2024 orientation book, S12/S15/S16 =
 * the pages saved on 13 December 2026.
 */

/** When the live pages (S12, S15, S16) and the guideline files were last compared with this content. */
export const EXPENSES_CHECKED = '2026-12-13'

export const YEAR_LABEL = '2027 GKS-U'

export type ExpensePhase = ExpenseCategory['phase']
export type ExpenseType = ExpenseCategory['expenseType']

export interface PlannerCategory extends ExpenseCategory {
  /** Benefit records (U-B…, docs/research/C) the coverage note rests on. */
  coverageBasis: string[]
  /** How well the coverage note is supported. */
  coverageVerification: Verification
  /** Official amounts that hold for India only (MEA). Shown under an "India only" label. */
  indiaFigures?: Fact[]
  /** Our advice for estimating the cost (platform guidance). */
  advice?: string
  /** App pages with more detail. */
  links?: { label: string; to: string }[]
}

export const PHASES: { id: ExpensePhase; title: string; intro: string }[] = [
  {
    id: 'before-application',
    title: 'Before you apply',
    intro: 'Getting your documents ready and taking part in selection. These costs come before any scholarship is awarded.',
  },
  {
    id: 'after-selection',
    title: 'After selection',
    intro: 'Moving to Korea and your first weeks there.',
  },
]

export const COVERAGE_LABELS: Record<Coverage, string> = {
  covered: 'Covered by GKS',
  'potentially-covered': 'From your monthly allowance',
  'not-covered': 'Not covered',
  unknown: 'Not stated',
}

/** What each coverage tag means (our explanation of the official rules). */
export const COVERAGE_HINTS: Record<Coverage, string> = {
  covered: 'The guideline lists it as a scholarship benefit, with the exceptions in the note.',
  'potentially-covered': 'Not paid separately. The monthly allowance is all-inclusive, so this cost comes out of it.',
  'not-covered': 'Not a scholarship benefit, or excluded by the guideline: you pay it yourself.',
  unknown: 'The guideline does not say. Ask the embassy or your university before you count on it.',
}

export const COVERAGE_ORDER: Coverage[] = ['covered', 'potentially-covered', 'not-covered', 'unknown']

export const TYPE_LABELS: Record<ExpenseType, string> = {
  required: 'Required',
  optional: 'Optional',
}

/** Our grouping for planning (platform guidance), not an official classification. */
export const TYPE_HINTS: Record<ExpenseType, string> = {
  required: 'Most applicants or scholars will have this cost.',
  optional: 'Only in some situations, or your own choice.',
}

/** The scholarship benefits: tuition, language programme fee, airfare, monthly allowance. */
const BENEFITS = ['U-B02', 'U-B03', 'U-B04', 'U-B05']
const G: SourceId[] = ['S5', 'S1']

/** S5 1033–1041; S1 1187–1202 (recipients: GKS scholars). */
const NOT_A_BENEFIT =
  'Not a scholarship benefit. The benefits (tuition, the Korean language programme fee, airfare and the monthly allowance) are for selected GKS scholars; the guideline lists none for preparing an application.'

/** S5 1043–1044; S1 1203–1204 (U-B05). No payment date in either edition. */
const FROM_ALLOWANCE =
  'Not paid separately. The monthly allowance is all-inclusive: living costs are part of it (U-B05). The guideline gives no date for the first payment.'

/** S15 lines 78–81 (page of 13 December 2026, unchanged since 8 December). */
export const LIVING_COST: Fact = {
  text: 'Study in Korea’s estimate of average living expenses in Korea: “Approx. 750,000–1,000,000 KRW” a month.',
  trust: 'official',
  verification: 'single-source',
  sourceIds: ['S15'],
  year: 'Current (Study in Korea page)',
  note: 'As stated on the page, which gives no date or basis for the estimate. The same page also lists monthly estimates for housing, food, transport and other costs that add up to 850,000–1,300,000 KRW, more than this total (C39). The app shows only the total, as published.',
}

/** S16 lines 334–350 (page last updated 11 December 2026, checked 13 December 2026). */
const MEA_OFFLINE: Fact = {
  text: 'India, apostille through one of MEA’s authorised outsourced service providers (OSP): MEA fee Rs 50 per apostille sticker; OSP service charge Rs 84 per document; scanning charge Rs 3 per page.',
  trust: 'official',
  verification: 'single-source',
  sourceIds: ['S16'],
  year: 'Current (MEA page)',
  note: 'MEA asks applicants to confirm the current charges before they submit documents. The MEA page gives no fees for the first step, pre-authentication by the state authority or Regional Authentication Centre.',
}

/** S16 lines 351–364. */
const MEA_ONLINE: Fact = {
  text: 'India, apostille through e-Sanad (online, where your document is eligible): MEA fee Rs 50 per apostille sticker plus Speed Post Rs 56 per document, Rs 106 per document in total.',
  trust: 'official',
  verification: 'single-source',
  sourceIds: ['S16'],
  year: 'Current (MEA page)',
}

/** S12 lines 137–144, citing easylaw.go.kr (line 180). */
const VISA_FEES: Fact = {
  text: 'Visa application fees, in general: approximately USD 40 for a single-entry visa for stays of 90 days or less; USD 60 for 91 days or more; USD 70 for a multiple-entry visa valid for up to 2 entries; USD 90 for a multiple-entry visa with no entry restrictions.',
  trust: 'official',
  verification: 'single-source',
  sourceIds: ['S12'],
  year: 'General D-2/D-4 fees; GKS cases not verified',
  note: 'From Study in Korea’s general page on student visas, which cites Easy-to-Understand Living Legal Information (easylaw.go.kr). Whether GKS scholars pay these fees, and what is charged in India, is not verified: ask the Embassy of Korea in India.',
}

const beforeApplication = (c: Omit<PlannerCategory, 'phase' | 'coverage' | 'coverageNote' | 'coverageBasis' | 'coverageVerification'>): PlannerCategory => ({
  ...c,
  phase: 'before-application',
  coverage: 'not-covered',
  coverageNote: NOT_A_BENEFIT,
  coverageBasis: BENEFITS,
  coverageVerification: 'confirmed',
})

const fromAllowance = (
  c: Omit<PlannerCategory, 'phase' | 'coverage' | 'coverageBasis' | 'coverageNote' | 'coverageVerification'> & { coverageNote?: string; coverageVerification?: Verification },
): PlannerCategory => ({
  coverageNote: FROM_ALLOWANCE,
  coverageVerification: 'confirmed',
  ...c,
  phase: 'after-selection',
  coverage: 'potentially-covered',
  coverageBasis: ['U-B05'],
})

export const EXPENSE_CATEGORIES: PlannerCategory[] = [
  // Before you apply
  beforeApplication({
    id: 'passport',
    title: 'Passport',
    // S1 931; S5 819; S12 118–119 (general visa page).
    description: 'If you do not have one yet. The English name on your application must match your passport, and a student visa application needs a copy of it.',
    expenseType: 'required',
    sourceIds: ['S1', 'S5', 'S12'],
  }),
  beforeApplication({
    id: 'photographs',
    title: 'Photographs',
    // S7 E125–E127, U121–U123.
    description: 'The Application Form (Form 1) needs a recent, identifiable photo, 3 cm × 4 cm.',
    expenseType: 'required',
    sourceIds: ['S7', 'S1', 'S5'],
    links: [{ label: 'Document Guide: Application Form (Form 1)', to: '/documents/form-1' }],
  }),
  beforeApplication({
    id: 'certificates',
    title: 'Certificates',
    description: 'Graduation certificate, proof of citizenship and the other certificates the guideline lists, from the offices that issue them.',
    expenseType: 'required',
    sourceIds: ['S1', 'S5'],
    links: [{ label: 'Document Guide: required certificates', to: '/documents#certificates' }],
  }),
  beforeApplication({
    id: 'transcripts',
    title: 'Transcripts',
    description: 'Your school transcript, from your school.',
    expenseType: 'required',
    sourceIds: ['S1', 'S5'],
    links: [{ label: 'Document Guide: high-school transcript', to: '/documents/hs-transcript' }],
  }),
  beforeApplication({
    id: 'translation',
    title: 'Translation',
    // S1 772–774; S5 699–701.
    description: 'Only for certificates issued in a language other than English or Korean: they are submitted with a certified translation.',
    expenseType: 'optional',
    sourceIds: ['S1', 'S5'],
    links: [{ label: 'Document Guide: how authentication works', to: '/documents#authentication' }],
  }),
  beforeApplication({
    id: 'apostille',
    title: 'Apostille or legalisation',
    // S5 685–698; S1 744–748, 768–779, 785–786.
    description:
      'Required certificates need an apostille (in Apostille Convention countries, such as India) or consular confirmation, at the latest for the second round. Count each document.',
    expenseType: 'required',
    indiaFigures: [MEA_OFFLINE, MEA_ONLINE],
    sourceIds: ['S1', 'S5', 'S16'],
    links: [
      { label: 'Document Guide: how authentication works', to: '/documents#authentication' },
      { label: 'Document Guide: India only', to: '/documents#india' },
    ],
  }),
  beforeApplication({
    id: 'travel',
    title: 'Travel',
    description: 'Trips while you prepare, for example to collect certificates or to hand in documents for an apostille.',
    expenseType: 'optional',
    sourceIds: ['S1', 'S5'],
  }),
  beforeApplication({
    id: 'interview',
    title: 'Interview-related expenses',
    description: 'Only if you have to travel for an interview, or need something for it.',
    expenseType: 'optional',
    sourceIds: ['S1', 'S5'],
    links: [{ label: 'Interview preparation', to: '/interview' }],
  }),
  beforeApplication({
    id: 'other-preparation',
    title: 'Other verified preparation costs',
    description: 'Costs you have checked with whoever charges them, for example a language test you choose to take.',
    expenseType: 'optional',
    sourceIds: ['S1', 'S5'],
  }),

  // After selection
  {
    id: 'visa',
    title: 'Visa-related expenses',
    description: 'The visa application and the documents it needs.',
    phase: 'after-selection',
    expenseType: 'required',
    coverage: 'unknown',
    // S5 1053; S1 1216–1217; S1 FAQ 2113–2115 (English) and 2119–2121 (Korean).
    coverageNote:
      'Visa costs are not among the benefits the guideline lists. It says only that visa support is not given to a scholar who gets the visa in, or enters Korea from, a country other than their own, and its FAQ says the same for those living in Korea. What is paid in other cases is not stated: ask the embassy.',
    coverageBasis: BENEFITS,
    coverageVerification: 'confirmed-ko',
    officialFigures: [VISA_FEES],
    sourceIds: ['S5', 'S1', 'S12'],
    links: [{ label: 'After selection', to: '/after-selection' }],
  },
  {
    id: 'flight',
    title: 'Flight',
    description: 'The flight to Korea.',
    phase: 'after-selection',
    expenseType: 'required',
    coverage: 'covered',
    // S5 1034–1040, 1050–1055; S1 1190–1200, 1212–1221.
    coverageNote:
      'GKS pays the airfare to Korea, and home at the end of the scholarship: the actual cost of the ticket (the English guideline says an economy-class ticket). The ticket to Korea is not paid for scholars living in Korea on the day of the final announcement, or for those who get the visa in, or enter Korea from, a country other than their own. Travel within your home country, such as to the airport, and travel insurance for the trip are not covered. If you withdraw within three months of enrolling, you repay the full scholarship, including the entry airfare.',
    coverageBasis: ['U-B04', 'U-B07'],
    coverageVerification: 'confirmed-ko',
    advice: 'The guideline does not say how the ticket is booked or paid for. Wait for NIIED’s entry guidelines (see the Timeline) before you buy a ticket.',
    sourceIds: ['S5', 'S1'],
    links: [{ label: 'Timeline', to: '/timeline' }],
  },
  {
    id: 'luggage',
    title: 'Luggage',
    description: 'Suitcases, and any extra baggage the airline charges for.',
    phase: 'after-selection',
    expenseType: 'optional',
    coverage: 'unknown',
    coverageNote: 'The airfare benefit is the ticket. The guideline does not mention luggage or charges for extra baggage.',
    coverageBasis: ['U-B04'],
    coverageVerification: 'confirmed',
    sourceIds: G,
  },
  fromAllowance({
    id: 'accommodation',
    title: 'Initial accommodation-related expenses',
    description: 'Your first housing costs in Korea, such as dormitory fees.',
    expenseType: 'required',
    // S5 1043–1044; S1 1203–1204; S1 FAQ 2300–2302 (English) and 2311–2313 (Korean).
    coverageNote:
      'Not paid separately. The monthly allowance is all-inclusive: living costs, including housing, are part of it (U-B05). The guideline’s FAQ adds that GKS scholars pay room and board, such as dormitory fees, from the monthly allowance. The guideline gives no date for the first payment.',
    coverageVerification: 'confirmed-ko',
    sourceIds: G,
  }),
  fromAllowance({
    id: 'sim',
    title: 'SIM',
    // P-10 (S32).
    description: 'A Korean mobile number. Prepaid plans need a passport; postpaid plans need the alien registration card.',
    expenseType: 'required',
    sourceIds: ['S5', 'S1', 'S32'],
    links: [{ label: 'Korea arrival', to: '/arrival' }],
  }),
  fromAllowance({
    id: 'transportation',
    title: 'Transportation',
    description: 'Getting around in Korea, for example from the airport to your university and in your first weeks.',
    expenseType: 'required',
    sourceIds: G,
  }),
  fromAllowance({
    id: 'food',
    title: 'Initial food',
    description: 'Meals in your first weeks.',
    expenseType: 'required',
    sourceIds: G,
  }),
  fromAllowance({
    id: 'clothing',
    title: 'Clothing',
    description: 'Clothes for the seasons in Korea, bought before you leave or after you arrive.',
    expenseType: 'optional',
    advice: 'Clothes you buy before you leave are paid before the first allowance.',
    sourceIds: G,
  }),
  {
    id: 'emergency',
    title: 'Emergency reserve',
    description: 'Money you keep aside for the unexpected.',
    phase: 'after-selection',
    expenseType: 'optional',
    coverage: 'not-covered',
    coverageNote: 'The benefits (tuition, the Korean language programme fee, airfare and the monthly allowance) include no emergency fund.',
    coverageBasis: BENEFITS,
    coverageVerification: 'confirmed',
    sourceIds: G,
  },
  fromAllowance({
    id: 'setup',
    title: 'Personal setup',
    description: 'Bedding, a plug adapter, household items and similar things for your room.',
    expenseType: 'optional',
    // S5 1043–1044 (정착지원금); S1 1203–1204 ("settlement allowance").
    coverageNote:
      'Not paid separately. The monthly allowance is all-inclusive: the settlement allowance is one of its parts, along with living costs (U-B05). The guideline gives no date for the first payment.',
    sourceIds: G,
  }),
]

/** Benefit records shown on the page as the official basis of the coverage tags. */
export const BENEFIT_RECORD_IDS = ['U-B02', 'U-B03', 'U-B04', 'U-B05', 'U-B06', 'U-B07']

/** S10 367–369: one more line from the 2024 orientation book, next to P-03. */
const BANK_ACCOUNT: Fact = {
  text: 'Each scholar opens a bank account at a Korean bank with the help of the language institution or university, after receiving the alien registration card.',
  trust: 'official',
  verification: 'single-source',
  sourceIds: ['S10'],
  year: '2024 edition',
}

/** When the allowance starts (after-selection phase): the life-in-Korea record P-03, the bank-account line and our advice. */
export const ALLOWANCE_START = {
  requirementId: 'P-03',
  fact: BANK_ACCOUNT,
  advice:
    'Plan to pay for your first weeks in Korea from your own money: the guideline gives no date for the first payment, and the account it is paid into is opened only after you receive your alien registration card.',
}

export function getExpenseCategory(id: string): PlannerCategory | undefined {
  return EXPENSE_CATEGORIES.find((c) => c.id === id)
}
