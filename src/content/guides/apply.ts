import { PAST_CYCLES, type PastCycle } from '../history'
import type { SourceId } from '../model'
import type { AdvicePoint, NotPublished, OfficialPoint, PageLink } from './guide-types'

/**
 * Application guide (PRD §6.12): how applying to GKS-U works, step by step,
 * from the 2027 guideline §III–IV (S1) and the Korean original (S5), which
 * prevails where they differ. Each step keeps the official requirement apart
 * from our advice. Requirement IDs refer to src/content/gksu-2027/requirements.ts
 * (docs/research/C); the records are shown as they are rather than restated.
 *
 * The 2027 application periods have closed, so the guide explains how the
 * process works; dates live on the Timeline.
 */

/** When the official texts behind this guide were last compared with it. */
export const APPLY_CHECKED = '2026-12-13'
export const APPLY_YEAR = '2027 GKS-U'

const G: SourceId[] = ['S1', 'S5']

/** The FAQ is Appendix E of the English guideline file (S1); the Korean file (S5) has no FAQ. */
const FAQ_NOTE = 'From the FAQ in the English guideline file (Appendix E), which gives each answer in English and in Korean.'

const off = (text: string, sourceIds: SourceId[] = G, extra: Partial<OfficialPoint> = {}): OfficialPoint => ({
  text,
  trust: 'official',
  verification: 'confirmed',
  sourceIds,
  year: APPLY_YEAR,
  ...extra,
})

const tip = (text: string, to?: string): AdvicePoint => (to ? { text, trust: 'platform-guidance', to } : { text, trust: 'platform-guidance' })

/** PRD §6.12 topics, plus certificates (apostille and translation), which the guideline treats on its own. */
export type ApplyTopic =
  | 'preparation'
  | 'university-choices'
  | 'forms'
  | 'personal-statement'
  | 'study-plan'
  | 'recommendation'
  | 'academic-records'
  | 'certificates'
  | 'supporting-achievements'
  | 'document-review'
  | 'submission'
  | 'confirmation'
  | 'follow-up'

/** The topics PRD §6.12 lists; each must have a step. */
export const PRD_APPLY_TOPICS: ApplyTopic[] = [
  'preparation',
  'forms',
  'personal-statement',
  'study-plan',
  'recommendation',
  'academic-records',
  'supporting-achievements',
  'university-choices',
  'document-review',
  'submission',
  'confirmation',
  'follow-up',
]

export interface ApplyStep {
  /** Anchor on the page. */
  id: string
  topic: ApplyTopic
  title: string
  /** What the step is about, in one plain sentence. */
  summary: string
  official: {
    /** Verified requirement records, shown as they are. */
    requirementIds: string[]
    /** Further official statements not covered by a record. */
    points: OfficialPoint[]
  }
  notPublished?: NotPublished[]
  advice: AdvicePoint[]
  links: PageLink[]
}

const ASK_INDIA: PageLink[] = [
  { label: 'KEC India', to: '/contacts#kec-india' },
  { label: 'Embassy of Korea in India', to: '/contacts#embassy-india' },
]

/** How selection works on each track (guideline §I.2, §III.2, §V, §VI). */
export const APPLY_OVERVIEW: OfficialPoint[] = [
  off(
    'GKS-U has two ways to apply. The Embassy Track has three programmes, all for bachelor’s degrees: General, R-GKS and Overseas Koreans & Adoptees. The University Track has two: UIC (University–Industry Cooperation), for bachelor’s or associate degrees, and Associate Degree.',
  ),
  off(
    'Embassy Track: the Korean embassy runs the first round, NIIED the second, and the universities the applicant chose the third. NIIED then announces the final scholars.',
    G,
    { track: 'embassy' },
  ),
  off(
    'University Track: the university runs the first round and NIIED the second. There is no third round: the final scholars are confirmed from NIIED’s second-round result.',
    G,
    { track: 'university' },
  ),
  off('All dates and times in the guideline are Korea Standard Time.'),
]

export const APPLY_STEPS: ApplyStep[] = [
  {
    id: 'prepare',
    topic: 'preparation',
    title: 'Prepare: understand the rules and pick one programme',
    summary: 'Know the two tracks, the programmes and who can apply before you gather any document.',
    official: {
      requirementIds: ['U-R05'],
      points: [
        off('Each embassy and university announces its own first-round schedule and detailed application method.', G, {
          verification: 'confirmed-ko',
          note: 'The English guideline mentions the schedule; the Korean original adds the detailed application method. Our translation.',
        }),
        off(
          'University Track: check the university’s own announcement for the application period, how to submit and the documents it requires. Periods and methods differ from university to university.',
          G,
          { track: 'university' },
        ),
        off('Applicants who do not pass the Embassy Track first round may then apply through the University Track.'),
      ],
    },
    advice: [
      tip('Read the whole guideline once, then the University Information file for the departments you are considering. Both are in the Source library.', '/sources#S1'),
      tip('Compare your situation with the published eligibility rules before you spend money on documents.', '/eligibility'),
      tip('The Tracks page sets the two tracks side by side. Which one fits depends on your own situation.', '/tracks'),
      tip('List what you need and when each item can be ready: the Master Checklist does this with you.', '/checklist'),
    ],
    links: [
      { label: 'Embassy vs University Track', to: '/tracks' },
      { label: 'Eligibility Guide', to: '/eligibility' },
      { label: 'Timeline', to: '/timeline' },
      { label: 'Roadmap', to: '/roadmap' },
    ],
  },
  {
    id: 'universities',
    topic: 'university-choices',
    title: 'Choose universities and a department',
    summary: 'Which universities and departments you may choose, and how many, depends on your track and programme.',
    official: {
      requirementIds: ['U-A03', 'U-A04', 'U-A07', 'U-A08'],
      points: [
        off('University Track: choose one university and one department.', G, { track: 'university' }),
        off(
          'Choose your department and field carefully, with your study plan and your fit for the major in mind. After final selection, moving to a different field of study is strictly restricted.',
          G,
          {
            verification: 'confirmed-ko',
            note: 'The English guideline says such a transfer is “NOT PERMITTED”; the Korean original, which the app follows, says it is strictly restricted (엄격히 제한). Our translation.',
          },
        ),
        off('Changing the final university, or transferring to another university, is not permitted during the Korean language programme or the degree.', ['S1'], {
          note: FAQ_NOTE,
        }),
      ],
    },
    advice: [
      tip('Shortlist departments in the Department Explorer, then open each university’s overview file for its own requirements.', '/departments'),
      tip('Note the official English names of each university and department exactly as listed, so you can copy them into Form 1.'),
      tip('Check each department’s language requirement (TOPIK or English) before you fix your list.', '/departments'),
    ],
    links: [
      { label: 'University Explorer', to: '/universities' },
      { label: 'Department Explorer', to: '/departments' },
      { label: 'Application Form (Form 1)', to: '/documents/form-1' },
    ],
  },
  {
    id: 'forms',
    topic: 'forms',
    title: 'Complete the application forms',
    summary: 'NIIED’s seven forms: the Application Form, Personal Statement, Study Plan, Recommendation Letter, Agreement, Medical Assessment and Consent.',
    official: {
      requirementIds: ['U-D01', 'U-D04', 'U-D05', 'U-A05'],
      points: [
        off(
          'Embassy Track: Forms 1, 2, 3, 5, 6 and 7 are completed directly on the Study in Korea system; the recommendation letter (Form 4) is uploaded as a scan.',
          G,
          { track: 'embassy' },
        ),
        off(
          'University Track: complete NIIED’s forms and submit them with the required documents by the university’s own method.',
          G,
          { track: 'university' },
        ),
        off(
          'If you pass the first round, submit one original of each form, with a handwritten signature in every signature field. The forms do not need an apostille or consular confirmation.',
          G,
          {
            verification: 'confirmed-ko',
            note: 'The English guideline’s text puts printing and signing the forms under “Embassy Track only”, while its University Track table also says to print and sign them; the Korean original asks every first-round passer for one original signed by hand in every signature field. Our translation.',
          },
        ),
      ],
    },
    advice: [
      tip('Fill in Form 1 with your passport beside you, and copy university and department names from the University Information file.'),
      tip('Read each form through once more before you sign it, and keep a copy of everything you submit.'),
    ],
    links: [
      { label: 'Form 1: Application Form', to: '/documents/form-1' },
      { label: 'Form 5: Agreement', to: '/documents/form-5' },
      { label: 'Form 6: Medical Assessment', to: '/documents/form-6' },
      { label: 'Form 7: Consent', to: '/documents/form-7' },
    ],
  },
  {
    id: 'personal-statement',
    topic: 'personal-statement',
    title: 'Write your Personal Statement (Form 2)',
    summary: 'Who you are and why you apply, in your own words.',
    official: {
      requirementIds: ['U-D02'],
      points: [
        off(
          'Form 2 suggests, among other things: your motivation for applying, your educational background, significant experiences and achievements, awards, publications or skills (if any), and other activities such as extracurricular activities, community service or work experience.',
          ['S7'],
        ),
      ],
    },
    advice: [
      tip('Draft it in the Writing workspace, under the form’s own headings. Nothing there is written for you.', '/writing'),
      tip('Write about what you actually did. You should be able to explain every sentence in an interview and, where possible, show a document for it.'),
      tip('Keep names, dates and facts the same as in Form 1 and your Study Plan.'),
      tip('Check the page count in the format you will submit, so that you stay within the official limit above.'),
    ],
    links: [
      { label: 'Writing workspace', to: '/writing' },
      { label: 'Personal Statement (Form 2)', to: '/documents/form-2' },
      { label: 'Checklist: personal statement', to: '/checklist#personal-statement' },
    ],
  },
  {
    id: 'study-plan',
    topic: 'study-plan',
    title: 'Write your Study Plan (Form 3)',
    summary: 'What you will study in Korea, how you will learn the language, and what comes after.',
    official: {
      requirementIds: ['U-D02', 'U-L01', 'U-L02'],
      points: [
        off(
          'Form 3 suggests, among other things: a language study plan (how you will improve your Korean and/or English for the degree, before and after arriving in Korea), your study goals and a detailed plan for the degree, and your plans after completing the GKS programme.',
          ['S7'],
        ),
      ],
    },
    advice: [
      tip('Make the plan specific to the department you chose: the subjects and skills you want to study there.'),
      tip('Include the Korean language year: the level you aim for and how you will get there.'),
      tip('Draft it in the Writing workspace, next to your Personal Statement, so the two stay consistent.', '/writing'),
    ],
    links: [
      { label: 'Writing workspace', to: '/writing' },
      { label: 'Study Plan (Form 3)', to: '/documents/form-3' },
      { label: 'Checklist: study plan', to: '/checklist#study-plan' },
    ],
  },
  {
    id: 'recommendation',
    topic: 'recommendation',
    title: 'Get a recommendation letter (Form 4)',
    summary: 'A letter from someone who can judge your academic ability, on NIIED’s form.',
    official: {
      requirementIds: ['U-D03'],
      points: [
        off(
          'Form 4 can be downloaded from the Study in Korea application system or taken from the forms posted with the guideline. Fill in Section 1, then give the form to your recommender.',
          ['S1', 'S7'],
        ),
        off('Electronic recommendation letters are not accepted.', ['S7']),
      ],
    },
    advice: [
      tip('Ask early. Tell your recommender which programme and major you are applying for, and when you need the letter.'),
      tip('Embassy Track: keep the original letter safe. If you pass the first round you will need it; ask the embassy how it wants the original.'),
    ],
    links: [
      { label: 'Recommendation Letter (Form 4)', to: '/documents/form-4' },
      { label: 'Checklist: recommendation', to: '/checklist#recommendation' },
    ],
  },
  {
    id: 'academic-records',
    topic: 'academic-records',
    title: 'Gather your academic records',
    summary: 'Graduation certificates and transcripts, and how your grades are read.',
    official: {
      requirementIds: ['U-D07', 'U-D08', 'U-E06', 'U-E07', 'U-E08'],
      points: [
        off('A certificate of expected graduation is accepted only if it shows the expected graduation date or month. A certificate of enrolment on its own does not count as proof of expected graduation.'),
        off(
          'If your transcript’s CGPA is not on an accepted scale and you do not add a converted transcript, it may be difficult to judge whether you meet the requirements and your academic ability.',
          G,
          {
            verification: 'confirmed-ko',
            note: 'The English guideline says eligibility and academic ability “cannot be evaluated” without a converted transcript; the Korean original, which the app follows, says they may be difficult to judge. Our translation.',
          },
        ),
      ],
    },
    notPublished: [{ text: 'India: how Class 10 and Class 12 board marks become the “entire curriculum” CGPA is not published (I-05).', ask: ASK_INDIA }],
    advice: [
      tip('Ask your school early for certificates and transcripts, and check that each shows your name exactly as in your passport and the dates the guideline asks for.'),
      tip('If your school uses another grading scale, ask it about a converted transcript in good time.', '/documents/converted-transcript'),
    ],
    links: [
      { label: 'High-school graduation certificate', to: '/documents/hs-graduation' },
      { label: 'High-school transcript', to: '/documents/hs-transcript' },
      { label: 'Converted transcript', to: '/documents/converted-transcript' },
      { label: 'Class-rank letter', to: '/documents/class-rank-letter' },
      { label: 'Eligibility Guide', to: '/eligibility' },
    ],
  },
  {
    id: 'certificates',
    topic: 'certificates',
    title: 'Certificates: apostille and translation',
    summary: 'Proof of citizenship and the other certificates, and which of them need an apostille or consular confirmation, and when.',
    official: {
      requirementIds: ['U-D06', 'U-D09', 'U-D12', 'U-D13', 'U-D14', 'U-D15', 'U-D18', 'U-D19'],
      points: [
        off(
          'Embassy Track: with the application, upload scans of the certificates. If you pass the first round, submit the original documents, with the required apostille or consular confirmation, by the deadline the embassy sets.',
          G,
          { track: 'embassy' },
        ),
      ],
    },
    advice: [
      tip('No official processing times are published for apostilles: start as early as you can.'),
      tip('Using the official requirement above, list which of your documents need authentication and which do not, so that nothing is authenticated twice or missed.', '/checklist#authentication'),
    ],
    links: [
      { label: 'Proof of citizenship and family relationship', to: '/documents/citizenship-family' },
      { label: 'Passport copy', to: '/documents/passport-copy' },
      { label: 'How authentication works', to: '/documents#authentication' },
      { label: 'Checklist: authentication', to: '/checklist#authentication' },
      { label: 'Checklist: translation', to: '/checklist#translation' },
    ],
  },
  {
    id: 'achievements',
    topic: 'supporting-achievements',
    title: 'Supporting achievements and language results',
    summary: 'Optional documents that back up what you wrote.',
    official: {
      requirementIds: ['U-D11', 'U-D10', 'U-V02', 'U-V03'],
      points: [
        off('Supporting documents, such as awards, should prove activities you describe in your Personal Statement and Study Plan.'),
        off('Number each supporting document and submit them under “Other Documents”. Simple photocopies are accepted.', ['S7']),
        off(
          'Language test results are optional: you can apply without them. Some universities or departments may ask for a certain level of language ability, and documents that prove your abilities, including language skills, can help.',
          ['S1'],
          { note: FAQ_NOTE },
        ),
        off('The competency review considers, among other things, how complete and genuine the submitted documents are.'),
      ],
    },
    advice: [
      tip('Choose up to five documents that back the most important things you wrote, rather than the most impressive-looking ones.'),
      tip('Include only genuine documents that you can explain in an interview.'),
    ],
    links: [
      { label: 'Awards and certificates', to: '/documents/awards' },
      { label: 'Language test results', to: '/documents/language-test' },
      { label: 'Checklist: language', to: '/checklist#language' },
    ],
  },
  {
    id: 'review',
    topic: 'document-review',
    title: 'Review everything before you submit',
    summary: 'A complete, signed and correctly ordered set.',
    official: {
      requirementIds: ['U-A06', 'U-A04', 'U-A05'],
      points: [
        off('Documents smaller than A4 (or letter size) are attached to a blank A4 sheet; larger ones are folded to A4.'),
        off(
          'Check the spelling of your name, including any middle name: after selection it is used for the invitation letter, the standard admission letter and the visa application, and a mismatch delays the visa.',
          G,
          { verification: 'confirmed-ko', note: 'The English guideline mentions only the delay in visa processing; the Korean original names the other uses. Our translation.' },
        ),
      ],
    },
    advice: [
      tip('Go through the Master Checklist item by item and mark what is ready.', '/checklist#submission'),
      tip('Compare your name and the university and department names across every form and certificate.'),
      tip('Ask someone you trust to check the set for missing pages and signatures.'),
    ],
    links: [
      { label: 'Checklist: submission', to: '/checklist#submission' },
      { label: 'Document Guide', to: '/documents' },
    ],
  },
  {
    id: 'submission',
    topic: 'submission',
    title: 'Submit the application',
    summary: 'Online for the Embassy Track; by each university’s own method for the University Track.',
    official: {
      requirementIds: ['U-A01', 'U-A02', 'U-D16'],
      points: [
        off('Embassy Track: sign up on the Study in Korea website, fill in the required sections and upload the documents.', G, { track: 'embassy' }),
        off(
          'University Track: Study in Korea does not take University Track applications. Submit NIIED’s forms and the required documents by the university’s own method; extra documents the university asks for follow its instructions.',
          G,
          { track: 'university' },
        ),
        off('NIIED does not accept applications from individual applicants: it receives them only from embassies and universities.', ['S1'], {
          note: FAQ_NOTE,
        }),
      ],
    },
    advice: [
      tip('Submit well before the deadline rather than on the last day.'),
      tip('Keep copies of everything you submit; the documents are not returned.'),
      tip('University Track: ask the university how it confirms that your documents arrived.', '/contacts#universities'),
    ],
    links: [
      { label: 'Timeline (2027 dates, now history)', to: '/timeline' },
      { label: 'Checklist: submission', to: '/checklist#submission' },
      { label: 'Contacts', to: '/contacts' },
    ],
  },
  {
    id: 'confirmation',
    topic: 'confirmation',
    title: 'Check your application and the first-round result',
    summary: 'Where results appear, and whose job it is to look.',
    official: {
      requirementIds: ['U-V05'],
      points: [
        off('Embassy Track: after you apply, you can follow every stage on My Page of the Study in Korea website.', G, {
          track: 'embassy',
          verification: 'confirmed-ko',
          note: 'The Korean original says every status after the application can be checked on My Page; the English guideline names My Page for the result of each round. Our translation.',
        }),
        off('Checking the notices on Study in Korea is each applicant’s own responsibility.', ['S1'], {
          verification: 'single-source',
          note: 'This sentence is in the English guideline; the Korean original does not include it.',
        }),
        off(
          'The detailed first-round evaluation schedule, and how its results are communicated, follow the embassy’s or university’s own announcement.',
          G,
          {
            verification: 'confirmed-ko',
            note: 'The Korean original says so in these words; the English guideline says the first-round schedule is announced by each embassy and university. Our translation.',
          },
        ),
      ],
    },
    advice: [
      tip('After submitting, open My Page and check what it shows; keep a record of what you submitted, for example a screenshot.'),
      tip('During the selection period, check your e-mail (including the spam folder) and your phone regularly.'),
      tip('Rely on official notices for results, not on social media posts.', '/updates'),
    ],
    links: [
      { label: 'Timeline', to: '/timeline' },
      { label: 'Official updates', to: '/updates' },
    ],
  },
  {
    id: 'follow-up',
    topic: 'follow-up',
    title: 'Follow up through the selection rounds',
    summary: 'Originals after the first round, interviews, results, the final choice and the invitation letter.',
    official: {
      requirementIds: ['U-V01', 'U-S08', 'U-S07', 'U-S02', 'U-S09'],
      points: [
        off('Applicants who pass the first round submit the original and authenticated documents by the deadline and method their embassy or university sets.'),
        off('Embassy Track: candidates not accepted by any of the universities they chose in the third round are not selected.', G, { track: 'embassy' }),
      ],
    },
    notPublished: [
      {
        text: 'India: the 2027 first-round interview format and dates, and how and when originals were handed in, were not published (I-04, U-D17).',
        ask: ASK_INDIA,
      },
    ],
    advice: [
      tip('Prepare for interviews while you wait for results.', '/interview'),
      tip('Read what selected scholars must do, so the final steps do not take you by surprise.', '/after-selection'),
    ],
    links: [
      { label: 'Interview preparation', to: '/interview' },
      { label: 'After selection', to: '/after-selection' },
      { label: 'Timeline', to: '/timeline' },
      { label: 'Contacts', to: '/contacts' },
    ],
  },
]

/** Applying from India (Embassy Track): verified records, KEC India's own notices and what is not published. */
export const APPLY_INDIA: { requirementIds: string[]; points: OfficialPoint[]; notPublished: NotPublished[]; advice: AdvicePoint[] } = {
  requirementIds: ['I-01', 'I-02', 'I-03', 'I-04', 'U-D17', 'I-05'],
  points: [
    off(
      'KEC India announced the 2027 GKS-U on 11 September 2026: applicants had to create an account on Study in Korea and apply online by 30 September 2026. Offline submission was not accepted, and selected candidates would be contacted individually.',
      ['S27'],
      { verification: 'single-source', track: 'embassy' },
    ),
    off(
      'On 15 October 2026 KEC India posted the first-round results: the candidates who passed the first round and interview stage, and reserve candidates, who are on a waiting list and will be offered a place should another candidate withdraw.',
      ['S27'],
      { verification: 'single-source', track: 'embassy' },
    ),
    off(
      'KEC India said future announcements would appear on both the embassy’s and the centre’s websites, and asked applicants to check their e-mail regularly, including spam and junk folders.',
      ['S27'],
      { verification: 'single-source', track: 'embassy' },
    ),
  ],
  notPublished: [
    {
      text: 'The 2027 first-round interview format and dates, and how and when first-round passers handed in their originals, were not published by KEC India or on the embassy pages that could be read.',
      ask: ASK_INDIA,
    },
  ],
  advice: [
    tip('Find out early whether your documents can be apostilled through e-Sanad, and allow time: no official processing time is published.'),
    tip('Keep both KEC India e-mail addresses from the Contacts page until the centre confirms which one it uses for GKS.', '/contacts#kec-india'),
  ],
}

/** The last two GKS-U guidelines, as history (never a forecast of the next one). */
export function lastGksuGuidelines(count = 2): PastCycle[] {
  return PAST_CYCLES.filter((c) => c.program === 'gks-u')
    .slice()
    .sort((a, b) => a.guideline.date.localeCompare(b.guideline.date))
    .slice(-count)
}
