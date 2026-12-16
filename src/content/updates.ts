import type { ProgramId, SourceId, Update, UpdateType, Verification } from './model'
import { noticeUrl } from './sources'

/**
 * Official updates centre (PRD §6.15). Entered by hand from the GKS notice
 * board on Study in Korea (S4) and the announcements of the Korean Education
 * Centre in India (S27). There is no automatic monitoring.
 *
 * Titles and dates are exactly as the boards show them (checked on the list
 * and on the notice page itself). Summaries say only what the notice says.
 * Each entry links to the notice it summarises.
 */

/** When the boards were last opened and compared with this list. */
export const UPDATES_LAST_CHECKED = '2026-12-16'

/** Where new notices appear first. */
export const UPDATE_BOARDS: { label: string; sourceId: SourceId }[] = [
  { label: 'GKS notice board on Study in Korea (NIIED)', sourceId: 'S4' },
  { label: 'Korean Education Centre in India: announcements', sourceId: 'S27' },
]

export interface OfficialUpdate extends Update {
  /** Our English translation of a title published only in Korean. Shown labelled as ours. */
  titleTranslation?: string
  /** Our note: misprints kept as published, missing attachments, how an entry was classified. */
  note?: string
  /** Id of an entry in LANGUAGE_DIFFERENCES: the notice's Korean and English texts differ. */
  languageDifference?: string
  /** App page with the dates or rules the notice sets. */
  related?: { to: string; label: string }
}

const kec = (id: number) => `https://kecindia.org/en/notices/${id}`

/** Newest first. */
export const UPDATES: OfficialUpdate[] = [
  {
    id: 'niied-4546',
    title: '[Embassy Track-2nd Round Result] 2027 GKS Undergraduate Degree Program',
    summary:
      'NIIED published the Embassy Track 2nd-round results. Candidates check their result on My Page of the Study in Korea website. All successful candidates must read the attached “2027 GKS-U Important Notice for Successful Candidates of the 2nd Round Selection” and take the actions it asks for. It sets the 3rd round (university evaluation until 23 December 2026, 18:00 KST; results on 24 December 2026, 10:00 KST, tentative), the deadlines for a new TOPIK 5 or 6 certificate, the final choice of university and the final graduation documents, and the final results on 7 January 2027 (tentative).',
    sourceId: 'S2',
    url: noticeUrl(4546),
    publicationDate: '2026-12-02',
    applicableYear: '2027 GKS-U',
    program: 'gks-u',
    scope: 'All countries (Embassy Track)',
    type: 'result',
    importance: 'high',
    verification: 'confirmed',
    related: { to: '/timeline', label: 'Every date from this notice is on the Timeline' },
  },
  {
    id: 'kec-56',
    title: 'GKS UG 2027 – Embassy Track First Round Results',
    summary:
      'The Korean Education Centre in India congratulated the candidates who passed the first round and interview stage of the GKS 2027; they go on to the next stage, run by NIIED. Two images are attached to the notice. Its note explains that a reserve candidate is on the waiting list and will be offered a place should another candidate withdraw. All applicants are advised to check their e-mail regularly, including spam or junk folders.',
    sourceId: 'S27',
    url: kec(56),
    publicationDate: '2026-10-15',
    applicableYear: '2027 GKS-U',
    program: 'gks-u',
    scope: 'India',
    type: 'result',
    importance: 'normal',
    verification: 'single-source',
    note: 'This app does not copy names or numbers from the notice.',
  },
  {
    id: 'niied-4527',
    title: '2027 GKS Undergraduate Program - University Track / 2027년 정부초청 외국인 학부 장학생 - 대학 전형',
    summary:
      'On the 2027 University Track, each participating university sets its own selection plan and accepts applications itself. The attached Excel file gives each university’s application period and procedures, selection schedule and other details. Questions about applying go directly to the university.',
    sourceId: 'S3',
    url: noticeUrl(4527),
    publicationDate: '2026-09-23',
    applicableYear: '2027 GKS-U',
    program: 'gks-u',
    scope: 'Universities on the University Track',
    type: 'notice',
    importance: 'normal',
    verification: 'confirmed',
    note: 'University Track applications ran from September to November 2026, so the periods in the file are history now.',
    related: { to: '/timeline', label: 'Each university’s plan on the Timeline' },
  },
  {
    id: 'kec-50',
    title: '2027 GKS-U Application Announcement',
    summary:
      'The Korean Education Centre in India announced the 2027 GKS-U application guidelines. Every applicant had to create an account on the Study in Korea website and apply online by 30 September 2026; offline submission was not accepted. Selected candidates are contacted individually. Later announcements appear on both the Embassy website and the Centre’s website.',
    sourceId: 'S27',
    url: kec(50),
    publicationDate: '2026-09-11',
    applicableYear: '2027 GKS-U',
    program: 'gks-u',
    scope: 'India',
    type: 'guideline',
    importance: 'normal',
    verification: 'confirmed',
    note: 'The guideline files attached here are the first edition. NIIED revised them soon after (files “0914”, notice of 9 September 2026); this app uses NIIED’s revised files. The attachments are named “Guidlines”, as published.',
  },
  {
    id: 'niied-4522',
    title: '2027 Global Korea Scholarship for Undergraduate Degrees / 2027년 정부초청 외국인 학부 장학생 모집 요강',
    summary:
      'NIIED published the 2027 GKS-U application guidelines in English and Korean, the application forms, and the University Information files that list the universities and departments open to applicants. Deadlines, documents, schedules and procedures are in the guidelines.',
    sourceId: 'S1',
    url: noticeUrl(4522),
    publicationDate: '2026-09-09',
    applicableYear: '2027 GKS-U',
    program: 'gks-u',
    scope: 'All countries',
    type: 'guideline',
    importance: 'high',
    verification: 'confirmed',
    note: 'The guideline files now attached are the revised version “0914”. Where the English and Korean texts differ, this app follows the Korean; both versions are on the Korean vs English page.',
    related: { to: '/gks-101', label: 'What the guideline says, in GKS 101' },
  },
  {
    id: 'kec-46',
    title: 'GKS-G 2026 Orientation – Presentation & Information',
    summary:
      'The Korean Education Centre in India, with GKS Alumni, held the GKS India Orientation 2026 on 18 August 2026 for the newly selected GKS scholars from India, with guidance for their studies in Korea and experiences shared by alumni. The presentation is attached.',
    sourceId: 'S27',
    url: kec(46),
    publicationDate: '2026-08-21',
    applicableYear: '2026 GKS-G',
    program: 'gks-g',
    scope: 'India',
    type: 'notice',
    importance: 'normal',
    verification: 'historical',
  },
  {
    id: 'kec-36',
    title: 'GKS-G 2026 FINAL RESULT ANNOUNCEMENT',
    summary:
      'The Korean Education Centre in India told applicants that the GKS-G 2026 final results had been announced, and asked them to check the official list of successful candidates and the instructions on next steps, including admission and pre-departure preparations.',
    sourceId: 'S27',
    url: kec(36),
    publicationDate: '2026-07-23',
    applicableYear: '2026 GKS-G',
    program: 'gks-g',
    scope: 'India',
    type: 'result',
    importance: 'normal',
    verification: 'historical',
    note: 'NIIED itself posted the final results on 1 July 2026 (entry below).',
  },
  {
    id: 'niied-4509',
    title: '2026 GKS-G Final Result Announcement',
    summary:
      'NIIED announced the final results of the 2026 GKS-G in an attached file that lists, for each successful candidate, the candidate number, CS number, programme, Korean language institution and university; applicants from China have a separate file. Full names are not shown, for privacy. The CS number is the scholar’s GKS identification number, used with the university and NIIED. Final successful candidates were asked to read the attached “Notice for 2026 GKS-G Scholars” to prepare for arrival in Korea.',
    sourceId: 'S21',
    url: noticeUrl(4509),
    publicationDate: '2026-07-01',
    applicableYear: '2026 GKS-G',
    program: 'gks-g',
    scope: 'All countries',
    type: 'result',
    importance: 'normal',
    verification: 'historical',
  },
  {
    id: 'kec-8',
    title: 'GKS 2026 – Embassy Track First Round Results Announcement',
    summary:
      'The Korean Education Centre in India announced the candidates who passed the first round of the GKS 2026 Embassy Track, including the interview stage it conducted. They were recommended to NIIED for the next stage, and NIIED announces the final results. The notice marks one reserve candidate, who is on the waiting list and will be offered a place should another candidate withdraw. Applicants were advised to check their e-mail regularly, including spam or junk folders.',
    sourceId: 'S27',
    url: kec(8),
    publicationDate: '2026-03-12',
    applicableYear: '2026 GKS-G',
    program: 'gks-g',
    scope: 'India',
    type: 'result',
    importance: 'normal',
    verification: 'historical',
    note: 'The notice does not name the programme. We list it under 2026 GKS-G because NIIED’s 2026 GKS-G guideline set the Embassy Track first-round results “by March 16”, while the 2026 GKS-U selection had ended with the final results of 9 January 2026.',
  },
  {
    id: 'niied-4422',
    title: '[Important Notice] Changes to Available Universities for the 2026 GKS-G Program',
    summary:
      'NIIED changed the list of universities available for the 2026 GKS-G. Under “Universities Excluded from the 2025 IEQAS (International Education Quality Assurance System) Accreditation”, the list before the change named Daegu Gyeongbuk Institute of Science and Technology (DGIST) and The Graduate School of Korean Studies, The Academy of Korean Studies; after the change it names DGIST only. Applicants were asked to check the 2026 GKS-G guidelines updated on 20 February.',
    sourceId: 'S9',
    url: noticeUrl(4422),
    publicationDate: '2026-02-12',
    applicableYear: '2026 GKS-G',
    program: 'gks-g',
    scope: 'DGIST; The Graduate School of Korean Studies, The Academy of Korean Studies',
    type: 'notice',
    importance: 'normal',
    verification: 'historical',
    note: 'The board dates this notice 12 February 2026; its text refers to the guidelines “updated on February 20”.',
  },
  {
    id: 'niied-4420',
    title: '2026 Application Guidelines of Global Korea Schoarship for Graduate Degrees(GKS-G) / 2026학년도 정부초청외국인 대학원 장학생 모집 요강',
    summary:
      'NIIED announced the 2026 GKS-G: the Korean government planned to invite 2,000 international students for graduate degrees. Applicants apply through a Korean embassy in their country of citizenship (Embassy Track) or directly to a designated university (University Track); Embassy Track applications were submitted online. Questions about submission go to the embassy or university, which run the first round. The attached guidelines are the version revised on 20 February 2026.',
    sourceId: 'S8',
    url: noticeUrl(4420),
    publicationDate: '2026-02-02',
    applicableYear: '2026 GKS-G',
    program: 'gks-g',
    scope: 'All countries',
    type: 'guideline',
    importance: 'normal',
    verification: 'historical',
    note: '“Schoarship” is a misprint in the official title, kept as published. These are last year’s graduate rules: the 2027 GKS-G guideline is not published yet.',
  },
  {
    id: 'niied-4417',
    title: '2026 GKS-U Final Result Announcement / 2026 정부초청외국인 학부 프로그램 최종 합격자 명단 발표',
    summary:
      'NIIED announced the final results of the 2026 GKS-U in an attached list of final successful candidates, who were asked to read the attached “Important Notice for 2026 GKS-U Scholars” and prepare for their arrival in Korea. From then on, scholars use their CS number (GKS scholar number), not the candidate number, with NIIED and their university.',
    sourceId: 'S22',
    url: noticeUrl(4417),
    publicationDate: '2026-01-09',
    applicableYear: '2026 GKS-U',
    program: 'gks-u',
    scope: 'All countries',
    type: 'result',
    importance: 'normal',
    verification: 'historical',
    note: 'When we opened it on 8 December 2026, the notice had one attachment, the “Important Notice for 2026 GKS-U Scholars”; the list of successful candidates it mentions was no longer attached.',
  },
  {
    id: 'niied-4396',
    title: 'Notice for the 2026 Global Korea Scholarship for Undergraduate Degrees/ 2026년 정부초청 외국인 학부 장학생 선발 관련 안내',
    summary:
      'After the online application system was discontinued, NIIED announced changes to the 2026 GKS-U application process and schedule on 2 October 2025, on the NIIED website, with a revised guideline there. The Embassy Track had closed; the University Track stayed open until 31 October 2025, with documents sent directly to the universities, which also answered questions.',
    sourceId: 'S4',
    url: noticeUrl(4396),
    publicationDate: '2025-10-30',
    applicableYear: '2026 GKS-U',
    program: 'gks-u',
    scope: 'All countries',
    type: 'schedule',
    importance: 'normal',
    verification: 'historical',
    note: 'Last year’s dates on the Timeline are history, not a forecast.',
    languageDifference: 'notice-2026-deadline',
    related: { to: '/timeline', label: 'Last year’s rounds next to this year’s, on the Timeline' },
  },
  {
    id: 'niied-4385',
    title: '2026 Application Guidelines of Global Korea Scholarship for Undergraduate Degrees(GKS-U) / 2026학년도 정부초청외국인 학부 장학생 모집 요강',
    summary:
      'NIIED published the 2026 GKS-U application guidelines and the University Information files that list the universities and departments open to applicants.',
    sourceId: 'S23',
    url: noticeUrl(4385),
    publicationDate: '2025-09-05',
    applicableYear: '2026 GKS-U',
    program: 'gks-u',
    scope: 'All countries',
    type: 'guideline',
    importance: 'normal',
    verification: 'historical',
    note: 'Last year’s rules, replaced by the 2027 guideline. The 2026 schedule was later changed (notice of 30 October 2025).',
  },
  {
    id: 'niied-4236',
    title: 'Notice of GKS Official Email Address Change/ GKS 공식 이메일 주소 변경 안내',
    summary: 'NIIED changed the e-mail address for the GKS degree programmes. The address is gksniied@korea.kr.',
    sourceId: 'S19',
    url: noticeUrl(4236),
    publicationDate: '2024-09-24',
    applicableYear: 'All',
    program: 'all',
    scope: 'All countries',
    type: 'notice',
    importance: 'high',
    verification: 'confirmed',
    note: 'NIIED’s notice of 2 December 2026 gives the same address for general questions. Check: the GKS Newsletter of December 2026 (notice board, 4 December 2026) prints kgspniied@korea.kr at its foot, which differs from this notice.',
    related: { to: '/contacts#niied', label: 'NIIED contacts' },
  },
  {
    id: 'niied-4209',
    title: 'Important Notice for GKS Prospective Applicants',
    summary:
      'NIIED says that the @gksmentors accounts on Instagram, YouTube, blogs or any social media, and the website gksmentors.com, are not official accounts of NIIED or the GKS Center, and that the GKS Center does not offer any consulting services to applicants. GKS recipients who take part in gksmentors.com are not involved in running the programme; malicious comments or personal attacks against GKS recipients could lead to disciplinary action or be reported.',
    sourceId: 'S11',
    url: noticeUrl(4209),
    publicationDate: '2024-07-22',
    applicableYear: 'All',
    program: 'all',
    scope: 'All countries',
    type: 'safety',
    importance: 'high',
    verification: 'confirmed',
    note: 'This app is independent as well: it is not run by NIIED and offers no paid services.',
    related: { to: '/about', label: 'About this app' },
  },
]

/**
 * Steps NIIED has announced but not yet published (2027 GKS-U timeline
 * events). The page shows them with a link to the Timeline instead of listing
 * them as updates.
 */
export const EXPECTED_EVENT_IDS = ['u27-university-round2', 'u27-embassy-round3-results', 'u27-final-results', 'u27-invitation'] as const

export const UPDATE_TYPE_LABELS: Record<UpdateType, string> = {
  guideline: 'Guideline',
  result: 'Results',
  schedule: 'Schedule change',
  notice: 'Notice',
  safety: 'Safety notice',
}

export const UPDATE_PROGRAM_LABELS: Record<ProgramId | 'all', string> = {
  'gks-u': 'GKS-U (undergraduate)',
  'gks-g': 'GKS-G (graduate)',
  all: 'All GKS programmes',
}

/** How each entry was checked, in words (plain "confirmed" has no badge elsewhere in the app). */
export const UPDATE_VERIFICATION_LABELS: Record<Verification, string> = {
  confirmed: 'Confirmed: title, date and text checked against the official notice',
  'confirmed-ko': 'Korean text followed (our translation)',
  'single-source': 'One official source: checked against the notice; no other official copy found',
  varies: 'Varies by embassy or university',
  'not-verified': 'Not verified',
  historical: 'History: an earlier cycle, checked against the notice',
}
