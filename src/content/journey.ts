import type { JourneyStage } from './types'

/**
 * The whole GKS process, first step to last. Stages 1–6 have full tooling in Phase 1;
 * stages 7–10 carry verified key facts now and get dedicated tools in later phases.
 */
export const JOURNEY: JourneyStage[] = [
  {
    id: 'understand',
    order: 1,
    title: 'Understand GKS',
    phase: 'Prepare',
    summary:
      'The Global Korea Scholarship is the Korean government’s scholarship for international students to complete a full degree in Korea, run by NIIED. Undergraduate (GKS-U) and graduate (GKS-G) programs each have an Embassy Track and a University Track.',
    facts: [
      {
        text: '2027 GKS-U: 286 scholars (156 Embassy Track, 130 University Track).',
        sourceIds: ['gksu27-en', 'gksu27-ko'],
        verification: 'confirmed',
      },
      {
        text: '2026 GKS-G: 2,000 scholars (800 Embassy Track, 1,200 University Track).',
        sourceIds: ['gksg26-en', 'gksg26-inu'],
        verification: 'confirmed',
      },
      {
        text: 'Degree scholars normally start with a 1-year Korean language program and must reach TOPIK Level 3 to begin the degree.',
        sourceIds: ['gksu27-en', 'gksg26-en'],
        verification: 'confirmed',
      },
    ],
    tasks: [
      { id: 'understand-program', label: 'Choose your program: undergraduate or graduate', to: '/settings' },
      {
        id: 'understand-notice-board',
        label: 'Bookmark the GKS notice board on Study in Korea',
        detail: 'Guidelines, forms and every round of results are posted there.',
        href: 'https://www.studyinkorea.go.kr/en_US/plan/scholarship.do',
      },
      {
        id: 'understand-embassy',
        label: 'Find the GKS notice from the Korean embassy in your country',
        detail: 'Embassies sometimes add their own steps or earlier internal deadlines.',
      },
      {
        id: 'understand-read-guideline',
        label: 'Read the latest official guideline for your program from start to finish',
        to: '/programs',
      },
    ],
    depth: 'full',
  },
  {
    id: 'eligibility',
    order: 2,
    title: 'Check your eligibility',
    phase: 'Prepare',
    summary:
      'Citizenship, age, graduation date, grades and previous scholarships all decide whether you can apply. Check each one against the guideline before you invest time in documents.',
    facts: [
      {
        text: 'You and both parents must not hold Korean citizenship (dual citizenship including Korea also disqualifies).',
        sourceIds: ['gksu27-en', 'gksg26-en'],
        verification: 'confirmed',
      },
      {
        text: 'Grades: CGPA of at least 2.64/4.0, 2.80/4.3, 2.91/4.5, 3.23/5.0, or 80%+ — or a top-20% class rank.',
        sourceIds: ['gksu27-en', 'gksg26-en', 'gksg26-faq'],
        verification: 'confirmed',
      },
    ],
    tasks: [
      { id: 'eligibility-check', label: 'Run the eligibility self-check', to: '/eligibility' },
      { id: 'eligibility-gpa', label: 'Confirm your GPA against the minimum for your grading scale', to: '/eligibility' },
      {
        id: 'eligibility-citizenship-docs',
        label: 'Confirm you can get official proof of citizenship and family relationship for you and both parents',
      },
      {
        id: 'eligibility-graduation',
        label: 'Confirm your graduation date falls before the guideline deadline',
      },
    ],
    depth: 'full',
  },
  {
    id: 'plan',
    order: 3,
    title: 'Choose track and universities',
    phase: 'Prepare',
    summary:
      'Decide between the Embassy Track and the University Track, then shortlist universities and departments from the official University Information file, following the Type A / Type B rules.',
    facts: [
      {
        text: 'Embassy Track (General): up to three universities, at least one of them Type B. One department per university.',
        sourceIds: ['gksu27-en', 'gksg26-en'],
        verification: 'confirmed',
      },
      {
        text: 'University Track: one university (and one department).',
        sourceIds: ['gksu27-en', 'gksg26-en'],
        verification: 'confirmed',
      },
      {
        text: 'You cannot apply to both tracks at once. Failing the Embassy Track 1st round still lets you apply through the University Track.',
        sourceIds: ['gksu27-en', 'gksg26-en'],
        verification: 'confirmed',
      },
    ],
    tasks: [
      { id: 'plan-compare', label: 'Compare the Embassy Track and the University Track', to: '/programs' },
      { id: 'plan-track', label: 'Decide your track and save it in your profile', to: '/settings' },
      {
        id: 'plan-university-file',
        label: 'Download the University Information file and shortlist universities',
        detail: 'Check whether each one is Type A or Type B.',
      },
      {
        id: 'plan-department-names',
        label: 'Copy department names exactly as written in the University Information file',
      },
      {
        id: 'plan-language-test',
        label: 'Optional: take TOPIK or an English test to strengthen your application',
      },
    ],
    depth: 'full',
  },
  {
    id: 'documents',
    order: 4,
    title: 'Prepare documents',
    phase: 'Apply',
    summary:
      'Gather certificates early: apostilles and certified translations take weeks in many countries. Write your personal statement and study plan, and give your referee plenty of time.',
    facts: [
      {
        text: 'Certificates need an apostille or consular confirmation. Documents in other languages need a certified translation.',
        sourceIds: ['gksu27-en', 'gksg26-pnu'],
        verification: 'confirmed',
      },
    ],
    tasks: [
      { id: 'documents-checklist', label: 'Open your document checklist', to: '/documents' },
      { id: 'documents-request', label: 'Request transcripts and graduation certificates' },
      { id: 'documents-apostille', label: 'Get apostilles or consular confirmation' },
      { id: 'documents-translation', label: 'Arrange certified translations where needed' },
      { id: 'documents-referee', label: 'Ask your referee for the recommendation letter' },
      { id: 'documents-essays', label: 'Draft, revise and finalise your personal statement and study plan' },
      { id: 'documents-medical', label: 'Complete the Personal Medical Assessment' },
    ],
    depth: 'full',
  },
  {
    id: 'apply',
    order: 5,
    title: 'Submit your application',
    phase: 'Apply',
    summary:
      'Embassy Track applicants submit online on the Study in Korea website within the official window. University Track applicants follow the process of the university they chose.',
    facts: [
      {
        text: '2027 GKS-U Embassy Track window: 15 Sep 2026, 11:00 – 30 Sep 2026, 18:00 KST.',
        sourceIds: ['gksu27-en', 'notice-bd-u27'],
        verification: 'confirmed',
      },
      {
        text: '2026 GKS-G Embassy Track window: 12 Feb 2026, 11:00 – 25 Feb 2026, 18:00 KST.',
        sourceIds: ['gksg26-en', 'notice-bd-g26'],
        verification: 'confirmed',
      },
    ],
    tasks: [
      { id: 'apply-deadline', label: 'Note your deadline in your own time zone', to: '/timeline' },
      { id: 'apply-account', label: 'Create your account on the Study in Korea website' },
      { id: 'apply-submit', label: 'Fill in the online application and upload every scanned document' },
      { id: 'apply-review', label: 'Check every field and file before the deadline (department names, university types)' },
      { id: 'apply-copies', label: 'Keep copies of everything you submitted' },
    ],
    depth: 'full',
  },
  {
    id: 'selection',
    order: 6,
    title: 'Selection rounds',
    phase: 'Selection',
    summary:
      'Embassy Track: embassy (1st), NIIED (2nd), universities (3rd). University Track: university (1st), NIIED (2nd). Results are posted on the Study in Korea GKS notice board.',
    facts: [
      {
        text: 'Embassy Track candidates who pass the 3rd round at more than one university must tell NIIED their final choice by the deadline.',
        sourceIds: ['gksu27-en', 'gksg26-en'],
        verification: 'confirmed',
      },
    ],
    tasks: [
      { id: 'selection-dates', label: 'Track result dates on the timeline', to: '/timeline' },
      { id: 'selection-interview', label: 'Prepare for an interview if your embassy or university invites you' },
      { id: 'selection-r1', label: 'Check 1st round results' },
      { id: 'selection-r2', label: 'Check 2nd round (NIIED) results' },
      { id: 'selection-r3', label: 'Embassy Track: check 3rd round results and confirm your final university' },
    ],
    depth: 'full',
  },
  {
    id: 'before-korea',
    order: 7,
    title: 'Final results and getting ready',
    phase: 'Before Korea',
    summary:
      'After the final announcement, NIIED emails invitation letters and entry guidelines. Follow them for your visa, travel and the documents to carry.',
    facts: [
      {
        text: '2027 GKS-U: final results expected 7 January 2027; invitation letters and entry guidelines by email in January 2027.',
        sourceIds: ['gksu27-en'],
        verification: 'confirmed',
      },
      {
        text: 'Entry airfare is paid at actual cost (economy), except for scholars already residing in Korea at the final announcement.',
        sourceIds: ['gksu27-ko'],
        verification: 'confirmed',
      },
      {
        text: 'Accommodation is paid by the scholar from the monthly allowance — budget for a deposit and the first month.',
        sourceIds: ['gksu27-en', 'gksg26-faq'],
        verification: 'confirmed',
      },
    ],
    tasks: [
      { id: 'before-final', label: 'Check the final results on Study in Korea' },
      { id: 'before-guidelines', label: 'Read the entry guidelines from NIIED in full' },
      { id: 'before-visa', label: 'Apply for your student visa exactly as the entry guidelines and your embassy instruct' },
      { id: 'before-originals', label: 'Pack the original apostilled documents you submitted' },
      { id: 'before-budget', label: 'Plan your first-month budget, including accommodation' },
    ],
    depth: 'overview',
  },
  {
    id: 'language-year',
    order: 8,
    title: 'Arrival and Korean language year',
    phase: 'In Korea',
    summary:
      'Register as a foreign resident, settle in, and focus on Korean: reaching TOPIK Level 3 (or your department’s higher level) decides whether you start your degree.',
    facts: [
      {
        text: 'Foreigners staying more than 90 days must apply for alien registration (residence card) within 90 days of entry.',
        sourceIds: ['sik-arc', 'hikorea'],
        verification: 'confirmed',
      },
      {
        text: 'International students are enrolled in National Health Insurance automatically from the date of alien registration (since March 2021). There is no NHIS coverage before that.',
        sourceIds: ['nhis-snu'],
        verification: 'confirmed',
      },
      {
        text: 'Reach at least TOPIK Level 3 within the 1-year language program, or the scholarship can be cancelled.',
        sourceIds: ['gksu27-en', 'gksg26-en'],
        verification: 'confirmed',
      },
      {
        text: 'Language-program scholars may work part-time only after completing at least 6 months, and only during vacations.',
        sourceIds: ['gks-regs'],
        verification: 'verify',
      },
      {
        text: 'Leave of absence is not allowed during the language program except in unavoidable circumstances.',
        sourceIds: ['gks-regs'],
        verification: 'verify',
      },
    ],
    tasks: [
      { id: 'language-arc', label: 'Apply for your residence card within 90 days of arrival' },
      { id: 'language-insurance', label: 'Cover the gap before National Health Insurance starts' },
      { id: 'language-regulations', label: 'Get the current GKS regulations from your university GKS office' },
      { id: 'language-topik', label: 'Register for TOPIK and reach your required level' },
    ],
    depth: 'overview',
  },
  {
    id: 'degree',
    order: 9,
    title: 'Degree program',
    phase: 'In Korea',
    summary:
      'Keep your grades up and follow the GKS regulations on leave, travel and work. Your university GKS office is your first point of contact.',
    facts: [
      {
        text: 'Falling below the required grades (70/100 for associate and undergraduate, 80/100 for master’s and doctoral) is listed as a ground for termination.',
        sourceIds: ['gks-regs'],
        verification: 'verify',
      },
      {
        text: 'A leave of absence needs approval, is generally limited to 1 year (extendable by 1 more in special cases), pays no allowance and is not added to the scholarship period.',
        sourceIds: ['gks-regs'],
        verification: 'verify',
      },
      {
        text: 'Trips abroad during the semester are limited (up to 2 weeks) and must be approved in advance.',
        sourceIds: ['gks-regs'],
        verification: 'verify',
      },
    ],
    tasks: [
      { id: 'degree-grades', label: 'Know the minimum grade you must keep each semester' },
      { id: 'degree-travel', label: 'Get approval before any trip abroad' },
      { id: 'degree-office', label: 'Save the contact of your university GKS coordinator' },
    ],
    depth: 'overview',
  },
  {
    id: 'completion',
    order: 10,
    title: 'Graduation and next steps',
    phase: 'In Korea',
    summary: 'Complete your degree within the scholarship period, submit the required reports, and plan your return or next step.',
    facts: [
      {
        text: 'Return airfare is not provided if you do not obtain your degree, do not submit the study completion report, or stay in Korea after the scholarship ends.',
        sourceIds: ['gks-regs'],
        verification: 'verify',
      },
    ],
    tasks: [
      { id: 'completion-report', label: 'Submit the study completion report' },
      { id: 'completion-return', label: 'Check the return airfare conditions with your GKS office' },
    ],
    depth: 'overview',
  },
]

export const ALL_TASK_IDS: string[] = JOURNEY.flatMap((s) => s.tasks.map((t) => t.id))
