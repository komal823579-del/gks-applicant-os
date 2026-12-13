import { UNIVERSITY_TRACK_PLANS_2027 } from '../gksu-2027/university-track-plans'
import type { SourceId, TrackId } from '../model'
import type { AdvicePoint, NotPublished, OfficialPoint, PageLink } from './guide-types'

/**
 * Interview preparation (PRD §6.14). The official part restates what the 2027
 * guideline (S1, Korean original S5) says about the evaluation and the
 * interview in each round and track, with NIIED's notice of 2 December 2026
 * (S2), the universities' own University Track plans (S3) and KEC India (S27).
 * Those texts never describe the interview itself. The practice part is ours
 * (Platform Guidance): no question here comes from an official source or from
 * any embassy or university, and none predicts what is asked.
 */

export const INTERVIEW_CHECKED = '2026-12-13'
export const INTERVIEW_YEAR = '2027 GKS-U'

const G: SourceId[] = ['S1', 'S5']

const off = (text: string, sourceIds: SourceId[] = G, extra: Partial<OfficialPoint> = {}): OfficialPoint => ({
  text,
  trust: 'official',
  verification: 'confirmed',
  sourceIds,
  year: INTERVIEW_YEAR,
  ...extra,
})

const tip = (text: string, to?: string): AdvicePoint => (to ? { text, trust: 'platform-guidance', to } : { text, trust: 'platform-guidance' })

export interface OfficialInterviewSection {
  id: string
  title: string
  /** Set when the whole section is about one track. */
  track?: TrackId
  points: OfficialPoint[]
  /** Verified requirement records, shown as they are after the statements. */
  requirementIds: string[]
}

const ASK_OFFICE: PageLink[] = [{ label: 'Contacts: KEC India, the embassy, NIIED and university GKS offices', to: '/contacts' }]

const ASK_INDIA: PageLink[] = [
  { label: 'KEC India', to: '/contacts#kec-india' },
  { label: 'Embassy of Korea in India', to: '/contacts#embassy-india' },
]

const ROUND_ONE_NOTE =
  'The Korean original says the detailed evaluation schedule and how results are communicated follow the embassy’s or university’s own announcement; the English guideline says the first-round schedule is announced by each embassy and university. Our translation.'

/** University Track plans of the 2027 cycle (S3) whose interview date was "To be announced". */
const UT_PLANS_TBA = UNIVERSITY_TRACK_PLANS_2027.filter((p) => /to be announced/i.test(p.interview)).length

/** What the official sources say about the evaluation and the interview, by topic, round and track. */
export const INTERVIEW_OFFICIAL: OfficialInterviewSection[] = [
  {
    id: 'evaluation',
    title: 'How applicants are evaluated',
    points: [
      off(
        'Each stage of the evaluation has two separate reviews: an eligibility review, which checks that you meet the requirements, and a competency review, which assesses your academic ability, your potential and similar qualities. Only applicants who pass the eligibility review go on to the competency review.',
        G,
        {
          verification: 'confirmed-ko',
          note: 'The Korean original says both reviews take place at each stage; the English guideline lists them as the main points of the evaluation. Our translation.',
        },
      ),
      off(
        'The competency review assesses, as a whole, your competency as a GKS scholar through the documents, an interview and other means. It considers grades, language ability, academic activities, social contribution and international exchange, potential for growth, and how complete and genuine the submitted documents are.',
        G,
        {
          verification: 'confirmed-ko',
          note: 'The English guideline says “document screening and an oral interview”; the Korean original says documents, interview and the like (서류 및 면접 등). Our translation.',
        },
      ),
      off('Detailed evaluation methods may differ from one evaluating body to another.', ['S5'], {
        verification: 'confirmed-ko',
        note: 'In the Korean guideline only. Our translation.',
      }),
    ],
    requirementIds: ['U-V01', 'U-V02', 'U-V03', 'U-V04'],
  },
  {
    id: 'embassy-track',
    title: 'Embassy Track: who evaluates you',
    track: 'embassy',
    points: [
      off(
        'Round 1, the Korean embassy: the detailed evaluation schedule, and how results are communicated, follow the embassy’s own announcement.',
        G,
        { track: 'embassy', verification: 'confirmed-ko', note: ROUND_ONE_NOTE },
      ),
      off('Round 2, NIIED: NIIED evaluates all the candidates that the embassies recommend.', G, { track: 'embassy' }),
      off('Round 3, the universities you chose: they evaluate the candidates who passed the second round.', G, { track: 'embassy' }),
    ],
    requirementIds: ['U-S08'],
  },
  {
    id: 'university-track',
    title: 'University Track: who evaluates you',
    track: 'university',
    points: [
      off(
        'Round 1, the university you apply to: its own announcement gives the application period, method and documents, and the detailed evaluation schedule and how results are communicated follow that announcement.',
        G,
        { track: 'university', verification: 'confirmed-ko', note: ROUND_ONE_NOTE },
      ),
      off(
        `2027 cycle, as history: each of the ${UNIVERSITY_TRACK_PLANS_2027.length} University Track selection plans that NIIED published on 23 September 2026 has an “Interview” entry in its first-round schedule, with dates set by the university${
          UT_PLANS_TBA === 1 ? ' (one says “To be announced”)' : UT_PLANS_TBA > 1 ? ` (${UT_PLANS_TBA} say “To be announced”)` : ''
        }. Those dates have passed.`,
        ['S3'],
        { track: 'university', verification: 'single-source' },
      ),
      off('Round 2, NIIED: NIIED evaluates all the candidates that the universities recommend.', G, { track: 'university' }),
      off('There is no third round: the final scholars are confirmed from the result of NIIED’s second round.', G, { track: 'university' }),
    ],
    requirementIds: [],
  },
]

/** What no official source publishes about interviews. */
export const INTERVIEW_NOT_PUBLISHED: NotPublished = {
  text: 'The guideline does not describe the interview itself: which rounds include one, whether it is held in person, online or by phone, its language and length, who takes part, or what is asked. Follow the instructions of the embassy or university running your round, and ask it if something is unclear.',
  ask: ASK_OFFICE,
}

/** Applying from India: what KEC India published, and what it did not. */
export const INTERVIEW_INDIA: { requirementIds: string[]; points: OfficialPoint[]; notPublished: NotPublished } = {
  requirementIds: ['I-04'],
  points: [
    off(
      'KEC India’s first-round results notice of 15 October 2026 congratulated the candidates who passed “the First Round and Interview Stage”: India’s 2027 first round included an interview stage.',
      ['S27'],
      { verification: 'single-source', track: 'embassy' },
    ),
    off('KEC India asked all applicants to check their e-mail inbox regularly, including spam and junk folders, for updates on the selection.', ['S27'], {
      verification: 'single-source',
      track: 'embassy',
    }),
  ],
  notPublished: {
    text: 'The format and dates of India’s 2027 first-round interview were not published by KEC India or on the embassy pages that could be read.',
    ask: ASK_INDIA,
  },
}

export interface PracticeQuestion {
  /** Saved on the device as the key of the user’s note: lower-case letters, digits and hyphens. */
  id: string
  text: string
}

export interface PracticeTheme {
  id: string
  title: string
  /** Why the theme is worth preparing. Our advice. */
  focus: string
  questions: PracticeQuestion[]
}

/** Our practice questions (Platform Guidance). Not official questions, and not a forecast of what anyone asks. */
export const PRACTICE_THEMES: PracticeTheme[] = [
  {
    id: 'motivation',
    title: 'Motivation',
    focus: 'Be ready to say plainly why you are applying. Your Personal Statement is the best place to start.',
    questions: [
      { id: 'motivation-why-gks', text: 'Why are you applying for the Global Korea Scholarship?' },
      { id: 'motivation-abroad', text: 'What first made you think about studying abroad?' },
      { id: 'motivation-now', text: 'Why is this the right time for you to start this degree?' },
    ],
  },
  {
    id: 'field',
    title: 'Your chosen field',
    focus: 'Explain why this field, with examples of what you have already done to explore it.',
    questions: [
      { id: 'field-why', text: 'Why did you choose this field of study?' },
      { id: 'field-outside-class', text: 'What have you done to learn about this field outside class?' },
      { id: 'field-hardest', text: 'Which part of this field do you expect to find hardest, and how will you prepare for it?' },
    ],
  },
  {
    id: 'korea',
    title: 'Why Korea',
    focus: 'Give your own reasons for Korea, connected to your field, not only general facts about the country.',
    questions: [
      { id: 'korea-why', text: 'Why do you want to study in Korea rather than at home or in another country?' },
      { id: 'korea-interest', text: 'How did you first become interested in Korea?' },
      { id: 'korea-field', text: 'What do you know about your field in Korea?' },
    ],
  },
  {
    id: 'university',
    title: 'Your universities and department',
    focus: 'Know the universities and departments you chose: what they teach and why they suit your plan.',
    questions: [
      { id: 'university-why', text: 'Why did you choose these universities?' },
      { id: 'university-department', text: 'What do you know about the department you applied to?' },
      { id: 'university-choose', text: 'If more than one university accepted you, how would you decide between them?' },
    ],
  },
  {
    id: 'study-plan',
    title: 'Your study plan',
    focus: 'Be able to sum up your Study Plan in a few sentences and explain each part of it.',
    questions: [
      { id: 'plan-summary', text: 'Can you sum up your study plan in a few sentences?' },
      { id: 'plan-language-year', text: 'How will you use the year of Korean language study?' },
      { id: 'plan-skills', text: 'Which subjects or skills do you most want to develop during the degree?' },
    ],
  },
  {
    id: 'background',
    title: 'Academic background',
    focus: 'Talk about how you learn, with examples. Your transcripts speak for your marks.',
    questions: [
      { id: 'background-strongest', text: 'Which subject were you strongest in at school, and why?' },
      { id: 'background-difficult', text: 'Tell me about a subject you found difficult and what you did about it.' },
      { id: 'background-prepared', text: 'How has your education so far prepared you for this degree?' },
    ],
  },
  {
    id: 'achievements',
    title: 'Achievements and activities',
    focus: 'Pick a few activities you can describe in detail: what you did, what was hard and what you learned.',
    questions: [
      { id: 'achievement-proud', text: 'Which achievement or activity are you most proud of, and what was your part in it?' },
      { id: 'achievement-team', text: 'Describe a time you worked in a team. What did you do when you disagreed?' },
      { id: 'achievement-community', text: 'What have you done outside school, such as community service, and what did you learn from it?' },
    ],
  },
  {
    id: 'korean-life',
    title: 'Korean language and life in Korea',
    focus: 'Be honest about your Korean today and concrete about how you will learn it and settle in.',
    questions: [
      { id: 'korean-level', text: 'How much Korean do you know now, and how are you learning it?' },
      { id: 'korean-adapt', text: 'Life in Korea will be different from life at home. How will you adapt?' },
      { id: 'korean-hard-times', text: 'How would you cope with homesickness or a difficult time while studying abroad?' },
    ],
  },
  {
    id: 'future',
    title: 'Future goals and contribution',
    focus: 'Link your goals to your field and say what you hope to give back, in realistic terms.',
    questions: [
      { id: 'future-after', text: 'What do you plan to do after you graduate?' },
      { id: 'future-contribution', text: 'How could you contribute to your home country, to Korea, or to ties between them?' },
      { id: 'future-ten-years', text: 'Where do you see yourself in ten years?' },
    ],
  },
]

/** Every practice question, in page order. */
export const PRACTICE_QUESTIONS: PracticeQuestion[] = PRACTICE_THEMES.flatMap((t) => t.questions)

export const PRACTICE_ADVICE: AdvicePoint[] = [
  tip('Answer aloud, not only in your head, and note the points you want to remember, not a script to learn by heart.'),
  tip('Keep your notes consistent with your application documents.', '/writing'),
]

/** Questions to ask yourself after each practice answer. Our advice. */
export const SELF_REVIEW_PROMPTS: string[] = [
  'Did I answer the question that was asked?',
  'Did I give at least one concrete example from my own experience?',
  'Does my answer match what I wrote in my Personal Statement and Study Plan?',
  'Did I say anything I could not explain if asked a follow-up question?',
  'Was the answer clear and not too long? Could I say it more simply?',
  'Did I speak calmly and at a steady pace?',
]

/** Preparation checklist. Our advice (Platform Guidance); the official instructions are in INTERVIEW_OFFICIAL and INTERVIEW_INDIA. */
export const PREPARATION_CHECKLIST: AdvicePoint[] = [
  tip('Read every message from the embassy or university running your round, and follow its instructions on time, place and what to bring. Ask it if anything is unclear.', '/contacts'),
  tip('Re-read your Personal Statement, Study Plan and Form 1, so that you can talk about anything in them.', '/writing'),
  tip('Know your chosen universities and departments: their names, what they teach and where they are.', '/universities'),
  tip('Write down the interview time in Korea time and in your own time zone.'),
  tip('If you are told the interview is online, test your device, connection, camera and microphone beforehand, and find a quiet place.'),
  tip('Keep the invitation message, and anything you were asked to bring or show, in one place.'),
  tip('Practise the questions on this page aloud, ideally with someone who can ask follow-up questions.'),
  tip('Prepare one or two questions of your own about the programme, in case you are invited to ask.'),
  tip('During the selection period, keep your phone reachable and check your e-mail, including the spam folder, every day.'),
]

/** An applicant’s own account (PRD §11.1 Applicant Experience). Published only if verified and used with permission. */
export interface ApplicantExperience {
  id: string
  title: string
  text: string
  trust: 'applicant-experience'
  /** Country and year of the account. */
  context: string
  /** The person agreed to publication. */
  permission: true
  sourceIds: SourceId[]
}

/** None in Phase 1: no account could be verified or used with permission (docs/research/E-content-plan.md §2, 6.14). */
export const APPLICANT_EXPERIENCES: ApplicantExperience[] = []

export const APPLICANT_EXPERIENCES_EMPTY =
  'No applicant experiences are published in Phase 1. None could be verified or used with the writer’s permission, so this space stays empty rather than repeating stories from forums or social media.'
