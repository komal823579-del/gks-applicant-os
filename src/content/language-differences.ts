import type { PageLink } from './guides/guide-types'
import type { SourceId } from './model'

/**
 * Where NIIED's Korean and English texts say different things (owner's request, 16 Dec 2026).
 *
 * The pages state the Korean original, the version that prevails, and carry a small flag that
 * links here. This page shows both versions side by side and says why the app follows the Korean,
 * so the main pages do not have to explain each difference in a note.
 *
 * Quotes are copied from the files (checked 13 and 16 Dec 2026):
 * - 2027 GKS-U guidelines, revised files "0914": S5 (Korean), S1 (English; its FAQ has Korean and English answers)
 * - 2026 GKS-G guideline (S8), Korean and English files
 * - 2024 GKS Orientation Book (S10), Korean and English pages of the same book
 * Line numbers are in docs/research/F-validation-report.md (C-numbers) and docs/research/translation-check.md.
 */

export type DifferenceGroup = 'applying' | 'documents' | 'benefits' | 'after-selection' | 'life-in-korea' | 'graduate-2026' | 'notices'

/** different: the two versions say different things. korean-only / english-only: a sentence is in one version only. */
export type DifferenceKind = 'different' | 'korean-only' | 'english-only'

export interface LanguageDifference {
  /** Anchor on the page (/differences#id) and the value content items use to point here. */
  id: string
  /** Number in the validation report (docs/research/F-validation-report.md §1), where there is one. */
  ref?: string
  group: DifferenceGroup
  kind: DifferenceKind
  topic: string
  /** What the app's pages say: the Korean original, in our English. */
  app: string
  korean?: {
    /** As printed. */
    text: string
    /** Our translation, listed for a check by a Korean speaker (docs/research/translation-check.md). */
    meaning: string
    where: string
  }
  english?: {
    /** As printed by NIIED. */
    text: string
    where: string
  }
  /** One line: anything else worth knowing, e.g. another official text that agrees with the Korean. */
  also?: string
  /** Pages where the Korean version is shown. */
  usedIn: PageLink[]
  sourceIds: SourceId[]
}

export const DIFFERENCES_CHECKED = '2026-12-16'

export const DIFFERENCE_GROUPS: { id: DifferenceGroup; title: string }[] = [
  { id: 'applying', title: 'Applying and selection' },
  { id: 'documents', title: 'Documents' },
  { id: 'benefits', title: 'What the scholarship pays' },
  { id: 'after-selection', title: 'After selection' },
  { id: 'life-in-korea', title: 'Life in Korea (2024 Orientation Book)' },
  { id: 'graduate-2026', title: 'Graduate programme (2026 GKS-G)' },
  { id: 'notices', title: 'Earlier notices (history)' },
]

export const DIFFERENCE_KIND_LABELS: Record<DifferenceKind, string> = {
  different: 'Says something different',
  'korean-only': 'Only in the Korean version',
  'english-only': 'Only in the English version',
}

const KO = 'Korean guideline (2027 GKS-U)'
const EN = 'English guideline (2027 GKS-U)'
const BOTH: SourceId[] = ['S5', 'S1']

export const LANGUAGE_DIFFERENCES: LanguageDifference[] = [
  // Applying and selection
  {
    id: 'first-round-schedule',
    group: 'applying',
    kind: 'korean-only',
    topic: 'Who announces the first-round schedule',
    app: 'Each embassy and university announces its own first-round schedule, application method and how results are given.',
    korean: {
      text: '각 공관 및 대학에서 1차 심사 일정 및 세부 지원방법 안내 … ※ 세부 심사일정 및 결과 안내방법은 해당 공관 또는 대학의 안내에 따름',
      meaning: 'Each embassy and university announces the first-round schedule and the detailed application method. The detailed evaluation schedule and how results are given follow the embassy’s or university’s announcement.',
      where: KO,
    },
    english: { text: 'Announcement of 1st Round of Selection Schedule ▶ Announced by each Korean embassy and university', where: EN },
    usedIn: [{ label: 'Application guide', to: '/apply' }],
    sourceIds: BOTH,
  },
  {
    id: 'india-office',
    ref: 'C27',
    group: 'applying',
    kind: 'different',
    topic: 'India’s GKS office',
    app: 'For the 2027 GKS-U, India’s office is the Korean Education Centre in India. The embassy’s contacts are shown as well.',
    korean: {
      text: 'Korean Education Centre in India · 91-11-4501-9360 · ikecgks@kecindia.org',
      meaning: 'The Korean guideline prints this row of Appendix B in English.',
      where: 'Korean guideline (2027 GKS-U), Appendix B',
    },
    english: { text: 'Embassy of the Republic of Korea in India · 91-11-4200-7000 · fax 91-11-2688-4840 · india@mofa.go.kr', where: 'English guideline (2027 GKS-U), Appendix B' },
    also: 'The first edition of both guidelines (8 September 2026) named the embassy; NIIED changed the Korean file only. The centre announced the 2027 GKS-U in India and posted India’s first-round results.',
    usedIn: [{ label: 'Contacts', to: '/contacts#india' }],
    sourceIds: ['S5', 'S1', 'S27'],
  },
  {
    id: 'evaluation',
    group: 'applying',
    kind: 'different',
    topic: 'How competency is evaluated',
    app: 'Competency is assessed as a whole through the documents, an interview and other means. Detailed evaluation methods may differ from one evaluating body to another.',
    korean: {
      text: '서류 및 면접 등을 통해 GKS 장학생으로서의 역량을 종합적으로 평가 … ※ 세부 심사방법은 심사기관별로 다를 수 있음',
      meaning: 'Competency as a GKS scholar is assessed as a whole through documents, an interview and the like. Detailed evaluation methods may differ by evaluating body.',
      where: KO,
    },
    english: { text: 'Selection committee will evaluate each applicant’s competency through document screening and an oral interview', where: EN },
    also: 'The sentence on differing evaluation methods is in the Korean only.',
    usedIn: [{ label: 'Interview preparation', to: '/interview#official' }],
    sourceIds: BOTH,
  },
  {
    id: 'not-in-files',
    ref: 'C22',
    group: 'applying',
    kind: 'different',
    topic: 'A university or department that is not in the files',
    app: 'Writing a university or department that is not in the University Information files can count against you in the evaluation.',
    korean: {
      text: '※ 목록에 없는 대학 또는 학과를 기재한 경우 심사 과정에서 불이익이 발생할 수 있으므로 접수 단계에서 확인',
      meaning: 'If you write a university or department that is not on the list, you may be disadvantaged in the evaluation, so check when you apply.',
      where: KO,
    },
    english: { text: 'If an incorrect department name is written on an application, such application may be disqualified in the evaluation', where: EN },
    usedIn: [
      { label: 'Application guide', to: '/apply' },
      { label: 'Document Guide', to: '/documents' },
    ],
    sourceIds: BOTH,
  },
  {
    id: 'signatures',
    ref: 'C34',
    group: 'applying',
    kind: 'different',
    topic: 'Signing the forms after the first round',
    app: 'If you pass the first round, submit one original of each form, with a handwritten signature in every signature field. This applies on both tracks.',
    korean: {
      text: '1차 심사 합격자는 … 모든 서명란에 자필 서명한 원본 1부 제출',
      meaning: 'First-round passers submit one original, with a handwritten signature in every signature field.',
      where: KO,
    },
    english: { text: '(Embassy Track only) Print the online application forms from Study in Korea website and provide original handwritten signatures in all signature fields', where: EN },
    also: 'The English guideline’s University Track table also says to print and sign the forms.',
    usedIn: [
      { label: 'Application guide', to: '/apply' },
      { label: 'Writing workspace', to: '/writing#official-rules' },
    ],
    sourceIds: BOTH,
  },
  {
    id: 'missing-signatures',
    ref: 'C38',
    group: 'applying',
    kind: 'different',
    topic: 'A missing document or signature',
    app: 'An application missing a required document or signature is, in principle, excluded from evaluation.',
    korean: {
      text: '※ 필수서류 미제출 또는 서명 누락 시 원칙적으로 심사 대상에서 제외',
      meaning: 'If a required document or a signature is missing, the application is in principle excluded from evaluation.',
      where: KO,
    },
    english: { text: 'Missing required documents or signatures may result in exclusion from evaluation.', where: EN },
    usedIn: [{ label: 'Writing workspace', to: '/writing#official-rules' }],
    sourceIds: BOTH,
  },
  {
    id: 'my-page',
    group: 'applying',
    kind: 'korean-only',
    topic: 'What My Page shows (Embassy Track)',
    app: 'Embassy Track: after you apply, you can follow every stage on My Page of the Study in Korea website.',
    korean: {
      text: '(공관전형) 접수 이후 모든 상황은 한국유학종합시스템(studyinkorea.go.kr) 내 마이페이지에서 확인 가능',
      meaning: 'Embassy Track: every status after the application can be checked on My Page of the Study in Korea system.',
      where: KO,
    },
    english: { text: 'Final acceptance status can be checked on My Page of the Study in Korea system.', where: EN },
    also: 'The English results tables say “Check My Page on Study in Korea website” for each round.',
    usedIn: [{ label: 'Application guide', to: '/apply' }],
    sourceIds: BOTH,
  },
  {
    id: 'results-notification',
    ref: 'C35',
    group: 'applying',
    kind: 'english-only',
    topic: 'Checking results yourself',
    app: 'Checking the notices on Study in Korea is your own responsibility; NIIED does not tell applicants their results one by one.',
    english: {
      text: 'It is each applicant’s responsibility to check important notices posted on ‘Study in Korea’ website. NIIED does not inform applicants individually of each round of selection results.',
      where: EN,
    },
    also: 'The app keeps this sentence, marked as one official source, because it is useful and does not contradict the Korean.',
    usedIn: [{ label: 'Application guide', to: '/apply' }],
    sourceIds: ['S1'],
  },
  {
    id: 'university-track-results',
    ref: 'C20',
    group: 'applying',
    kind: 'different',
    topic: 'University Track result dates',
    app: 'First round: by Friday 13 November 2026, tentative, and each university tells its own applicants. Second round: within December 2026.',
    korean: {
      text: '1차심사 (대학) ~ 11. 13.(금) 예정 ▸지원한 대학에서 지원자에게 개별 안내 * 대학별로 상이 / 2차심사 (NIIED) 12월 중',
      meaning: 'First round (universities): by Friday 13 November, tentative; each university tells its applicants; differs by university. Second round (NIIED): within December.',
      where: KO,
    },
    english: { text: 'Schedule table: 1st round “In November”, 2nd round “By mid-December”. Elsewhere the English guideline says the 2nd round is “within December”.', where: EN },
    usedIn: [{ label: 'Timeline', to: '/timeline' }],
    sourceIds: BOTH,
  },

  // Documents
  {
    id: 'simplified-first-round',
    ref: 'C21',
    group: 'documents',
    kind: 'korean-only',
    topic: 'Simpler documents at the first round',
    app: 'At the first round, some formalities needed later, such as the apostille, may be skipped; each embassy or university says which. First-round passers must then submit documents that meet every requirement.',
    korean: {
      text: '1차 심사 단계에서는 아포스티유 확인 또는 영사 확인 등 2차 심사에 필요한 일부 서류의 구비절차를 생략하여 제출할 수 있음 ※ 간소화가 가능한 서류의 범위와 제출방법은 지원하는 공관 또는 대학의 안내를 반드시 확인',
      meaning: 'At the first round, you may skip some formalities needed for the second round, such as the apostille or consular confirmation. Check your embassy’s or university’s instructions on which documents can be simplified and how to submit them.',
      where: KO,
    },
    english: { text: 'Not in the English guideline. It says Embassy Track applicants upload scanned copies, and first-round passers then submit originals.', where: EN },
    usedIn: [
      { label: 'Document Guide', to: '/documents' },
      { label: 'Roadmap', to: '/roadmap' },
    ],
    sourceIds: BOTH,
  },
  {
    id: 'cannot-reissue',
    ref: 'C25',
    group: 'documents',
    kind: 'different',
    topic: 'A certificate that cannot be re-issued',
    app: 'Keep the original, and get the apostille or consular confirmation on a copy or a notarised copy.',
    korean: {
      text: '② 재발급이 불가능한 증명서류는 원본을 보관하고, 복사본 또는 공증받은 복사본에 아포스티유 확인 또는 영사확인을 받아 제출',
      meaning: 'For a certificate that cannot be re-issued, keep the original and submit a copy or a notarised copy with an apostille or consular confirmation.',
      where: KO,
    },
    english: { text: 'If your document is unable to be re-issued, please keep the original and obtain an apostille (or consular confirmation) on a notarized copy', where: EN },
    usedIn: [{ label: 'Document Guide', to: '/documents' }],
    sourceIds: BOTH,
  },
  {
    id: 'converted-transcript',
    ref: 'C38',
    group: 'documents',
    kind: 'different',
    topic: 'Without a converted transcript',
    app: 'Without a converted transcript, it may be difficult to judge whether you are eligible and how strong your grades are.',
    korean: {
      text: '※ 변환성적표를 제출하지 않는 경우 지원자격 충족 여부 및 학업능력 판단이 어려울 수 있음',
      meaning: 'If you do not submit a converted transcript, it may be difficult to judge whether you meet the requirements and your academic ability.',
      where: KO,
    },
    english: { text: 'Without converted transcript, applicants’ eligibility and academic ability cannot be evaluated', where: EN },
    usedIn: [{ label: 'Application guide', to: '/apply' }],
    sourceIds: BOTH,
  },
  {
    id: 'name-spelling',
    group: 'documents',
    kind: 'korean-only',
    topic: 'Why your name must match your passport',
    app: 'After selection your name is used for the invitation letter, the standard admission letter and the visa application; a mismatch delays the visa.',
    korean: {
      text: '※ 최종 합격 후 초청장, 표준입학허가서, 사증발급 신청 등에 활용되므로 성명 철자, 중간이름 등의 일치 여부 확인(불일치시 사증발급 등 지연)',
      meaning: 'After final selection your name is used for the invitation letter, the standard admission letter and the visa application, so check the spelling and any middle name (a mismatch delays the visa and other steps).',
      where: KO,
    },
    english: { text: '(Attention!) Any discrepancy in applicant’s name (family, given, middle name) will cause a delay in visa processing', where: EN },
    usedIn: [
      { label: 'Application guide', to: '/apply' },
      { label: 'After selection', to: '/after-selection#invitation' },
    ],
    sourceIds: BOTH,
  },

  // What the scholarship pays
  {
    id: 'airfare',
    ref: 'C7',
    group: 'benefits',
    kind: 'different',
    topic: 'Airfare',
    app: 'The ticket to Korea, and home at the end of the scholarship, at actual cost.',
    korean: { text: '입ㆍ출국 항공료 … 실비 (항공권)', meaning: 'Entry and exit airfare: actual cost (air ticket).', where: KO },
    english: { text: 'Airfare: Economy class flight ticket (Actual expense)', where: EN },
    also: 'The Korean names both directions and does not say “economy”.',
    usedIn: [
      { label: 'GKS 101', to: '/gks-101#benefits' },
      { label: 'Expense planner', to: '/expenses' },
    ],
    sourceIds: BOTH,
  },
  {
    id: 'allowance-items',
    ref: 'C2',
    group: 'benefits',
    kind: 'different',
    topic: 'What the monthly allowance includes',
    app: 'The allowance is all-inclusive: living costs including housing, health insurance, the Korean proficiency scholarship, the TOPIK fee, the settlement allowance and the return-home allowance.',
    korean: {
      text: '※ 학업장려금은 생활비(숙박 비용 포함), 건강보험료, 한국어우수장학금, TOPIK 응시료, 정착지원금 및 귀국지원금 등을 통합한 금액임',
      meaning: 'The allowance combines living costs (including housing), health insurance, the Korean proficiency scholarship, the TOPIK fee, the settlement allowance and the return-home allowance (귀국지원금).',
      where: KO,
    },
    english: {
      text: 'Monthly Allowance: All-inclusive subsidy of living expenses, accommodation, health insurance, Korean proficiency grants, TOPIK application fee, settlement allowance, and degree completion grants',
      where: EN,
    },
    usedIn: [{ label: 'GKS 101', to: '/gks-101#benefits' }],
    sourceIds: BOTH,
  },
  {
    id: 'allowance-supplement',
    ref: 'C8',
    group: 'benefits',
    kind: 'different',
    topic: 'Extra allowance for TOPIK 5 or 6 holders',
    app: 'Scholars exempt from the Korean language programme are planned to receive an allowance supplement. The amount and conditions are not stated.',
    korean: {
      text: '※ 한국어연수과정 면제자에게는 학업장려금 가산금을 지급할 예정임',
      meaning: 'Scholars exempt from the Korean language programme are planned to receive an allowance supplement.',
      where: KO,
    },
    english: { text: 'GKS Scholars who will be initially exempted the Korean language program with TOPIK level 5 or 6 will be given Korean Proficiency Grants automatically.', where: EN },
    usedIn: [
      { label: 'GKS 101', to: '/gks-101#benefits' },
      { label: 'Expense planner', to: '/expenses' },
    ],
    sourceIds: BOTH,
  },

  // After selection
  {
    id: 'withdrawal',
    ref: 'C1',
    group: 'after-selection',
    kind: 'different',
    topic: 'Giving up the scholarship after final selection',
    app: 'It cannot be reversed, and you cannot apply as a GKS scholar again for three years.',
    korean: {
      text: '- 최종 합격 후 포기한 경우 3년간 GKS 장학생으로 다시 지원할 수 없으므로 관련 사항을 충분히 확인한 후 결정해야 함',
      meaning: 'If you give up after final selection, you cannot apply as a GKS scholar again for three years, so check carefully before you decide.',
      where: KO,
    },
    english: {
      text: 'Final Successful Candidates who renounce their scholarship cannot reapply for the GKS program in the future. If the case of renunciation is repeated, the relevant countries will lose their GKS quota in the future.',
      where: EN,
    },
    also: 'NIIED’s notice of 2 December 2026 also says three years. The sentence about countries losing places is in the English only.',
    usedIn: [{ label: 'After selection', to: '/after-selection#withdrawal' }],
    sourceIds: ['S5', 'S1', 'S2'],
  },
  {
    id: 'field-of-study',
    ref: 'C33',
    group: 'after-selection',
    kind: 'different',
    topic: 'Changing your field of study',
    app: 'After final selection, moving to another field of study is strictly restricted. Changing university is not permitted.',
    korean: { text: '※ 최종 합격 후 타 전공계열로의 전과는 엄격히 제한', meaning: 'After final selection, moving to a different field of study is strictly restricted.', where: KO },
    english: { text: 'After final selection, transfer to a different field of study is NOT PERMITTED.', where: EN },
    usedIn: [
      { label: 'Application guide', to: '/apply' },
      { label: 'After selection', to: '/after-selection' },
    ],
    sourceIds: BOTH,
  },
  {
    id: 'extra-certificates',
    ref: 'C23',
    group: 'after-selection',
    kind: 'different',
    topic: 'Extra apostilled graduation certificates',
    app: 'Recommended: prepare several apostilled (or consular-confirmed) graduation certificates and bring them to Korea.',
    korean: {
      text: '… 아포스티유 확인 또는 영사확인을 받은 졸업증명 서류를 여유 있게 준비하여 입국 시 지참하는 것을 권장',
      meaning: 'It is recommended to prepare enough apostilled or consular-confirmed graduation certificates and bring them when you enter Korea (for the standard admission letter, the visa and changes of residence status).',
      where: KO,
    },
    english: { text: 'Successful candidates are required to prepare multiple copies of apostilled or consular confirmed graduation certificate before their entry to Korea.', where: EN },
    usedIn: [
      { label: 'After selection', to: '/after-selection' },
      { label: 'Document Guide', to: '/documents' },
    ],
    sourceIds: BOTH,
  },
  {
    id: 'topik-level-4',
    ref: 'C38',
    group: 'after-selection',
    kind: 'different',
    topic: 'Departments that require TOPIK level 4 or higher',
    app: 'If you applied to such a department and do not reach the level during the language year, you cannot enter the degree programme.',
    korean: {
      text: '해당 학과로 지원한 학생들은 1년 간의 한국어 연수 기간을 통해서도 입학 요건을 충족하지 못하는 경우 학위과정 입학이 불가능합니다.',
      meaning: 'Students who applied to such a department cannot enter the degree programme if they do not meet the requirement after the one-year language programme.',
      where: 'Guideline FAQ, Korean answer (2027 GKS-U)',
    },
    english: {
      text: 'Scholars who applied to such department may not enter their degree program if they fail to achieve the required TOPIK certificate during a yearlong Korean language program.',
      where: 'Guideline FAQ, English answer (2027 GKS-U)',
    },
    usedIn: [{ label: 'After selection', to: '/after-selection#language' }],
    sourceIds: ['S1'],
  },

  // Life in Korea (2024 Orientation Book)
  {
    id: 'vacation-travel',
    ref: 'C36',
    group: 'life-in-korea',
    kind: 'different',
    topic: 'Travel abroad during the language programme’s vacation',
    app: 'Allowed within the vacation set by the language institution, for up to four weeks.',
    korean: {
      text: '② 방학 기간 중 일시출국은 한국어 연수기관장이 정한 방학 기간 범위 내에서 가능하며 … 최대 4주까지 일시출국 허용',
      meaning: 'Temporary departure during the vacation is possible within the vacation set by the head of the Korean language institution, for up to 4 weeks.',
      where: '2024 Orientation Book, Korean text',
    },
    english: { text: 'Temporary departures during the vacation are allowed within the range of the vacation period designated by the university for maximum of 4 weeks', where: '2024 Orientation Book, English text' },
    also: 'The English text of the GKS regulations in the same book (Article 15) also says “Korean language institution-designated vacation periods”.',
    usedIn: [{ label: 'Korea arrival', to: '/arrival#gks-rules' }],
    sourceIds: ['S10'],
  },
  {
    id: 'leave-approval',
    ref: 'C36',
    group: 'life-in-korea',
    kind: 'different',
    topic: 'Who approves travel abroad during the degree',
    app: 'During the degree, the university approves it.',
    korean: { text: '① 수학대학장이 일시출국 신청서를 제출받아 허가하는 경우 허용', meaning: 'Allowed when the head of the university receives the application and approves it.', where: '2024 Orientation Book, Korean text' },
    english: { text: '… must receive approval from the Korean language institution.', where: '2024 Orientation Book, English text of the GKS regulations (Article 15)' },
    usedIn: [{ label: 'Korea arrival', to: '/arrival#gks-rules' }],
    sourceIds: ['S10'],
  },
  {
    id: 'emergency-numbers',
    ref: 'C37',
    group: 'life-in-korea',
    kind: 'different',
    topic: 'What the phone numbers 119, 110 and 182 are for',
    app: '119: fire, rescue and emergency medical help. 110: public-service counselling. 182: missing persons and crime counselling.',
    korean: {
      text: '119(화재, 구조, 구급) · 민원상담 110 · 182(실종, 범죄상담)',
      meaning: '119: fire, rescue, emergency medical help. 110: civil complaints counselling. 182: missing persons, crime counselling.',
      where: '2024 Orientation Book, Korean text',
    },
    english: { text: '119(Fire, Rescue, and Emergency Report) · Counseling 110 · 182(General and unurgent)', where: '2024 Orientation Book, English text' },
    usedIn: [{ label: 'Korea arrival', to: '/arrival' }],
    sourceIds: ['S10'],
  },

  // Graduate programme (2026 GKS-G)
  {
    id: 'gksg-age',
    ref: 'C9',
    group: 'graduate-2026',
    kind: 'different',
    topic: 'Age limit, 2026 GKS-G',
    app: 'Under 40, born on or after 1 September 1986 (last year’s graduate rule).',
    korean: { text: '- 40세 미만(1986.9.1. 이후 출생)', meaning: 'Under 40 (born on or after 1 September 1986).', where: '2026 GKS-G guideline, Korean' },
    english: { text: 'Must be under 40 years of age (born after September 1, 1986)', where: '2026 GKS-G guideline, English' },
    usedIn: [{ label: 'Eligibility Guide', to: '/eligibility' }],
    sourceIds: ['S8'],
  },

  // Earlier notices (history)
  {
    id: 'notice-2026-deadline',
    group: 'notices',
    kind: 'different',
    topic: '2026 GKS-U: the Embassy Track deadline (notice of 30 October 2025)',
    app: 'The Embassy Track had closed; the University Track stayed open until 31 October 2025.',
    korean: {
      text: '공관전형은 접수 마감되어 지원이 불가하며, 대학 전형은 2025. 10. 31.까지 지원 서류를 지원 대학에 제출 하여야 합니다.',
      meaning: 'The Embassy Track has closed and no longer accepts applications. For the University Track, submit your documents to the university by 31 October 2025.',
      where: 'Notice of 30 October 2025, Korean text',
    },
    english: { text: 'The application deadline for the Embassy Track was October 17, while the University Track will remain open until October 31.', where: 'Notice of 30 October 2025, English text' },
    also: 'Both texts are in the same notice; the date 17 October is in the English only. Last year’s cycle, kept as history.',
    usedIn: [{ label: 'Official updates', to: '/updates' }],
    sourceIds: ['S4'],
  },
]

const BY_ID = new Map(LANGUAGE_DIFFERENCES.map((d) => [d.id, d]))

export type LanguageDifferenceId = (typeof LANGUAGE_DIFFERENCES)[number]['id']

export function languageDifference(id: string): LanguageDifference | undefined {
  return BY_ID.get(id)
}
