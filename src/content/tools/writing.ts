import type { Fact, SourceId } from '../model'

/**
 * Writing workspace (PRD §6.13; content plan rows R5 and 6.13).
 *
 * The form texts below are copied unchanged from the 2027 GKS-U application
 * forms (S7). The Embassy Track and University Track versions of Forms 2 and 3
 * are identical; `src/test/fixtures/s7-forms-2-3.txt` holds the extracted lines
 * with their line numbers in both versions, and the tests compare against it.
 *
 * The prompts are our own (platform guidance), built on the PRD's list of
 * reflection topics. They are grouped under the printed topic they help with.
 */

/** When the form texts and the rules below were last compared with the sources (S7 file hash, S1 and S5 files). */
export const WRITING_CHECKED = '2026-12-13'

/** PRD §6.13 reflection topics, plus one of ours for the language plan the form asks for. */
export type PromptTopic =
  | 'Academic background'
  | 'Motivation'
  | 'Why the intended field'
  | 'Why Korea'
  | 'Why the chosen university'
  | 'Relevant experiences'
  | 'Projects and achievements'
  | 'Research interests'
  | 'Academic objectives'
  | 'Future goals'
  | 'Contribution'
  | 'Language preparation'

export const PRD_TOPICS: PromptTopic[] = [
  'Academic background',
  'Motivation',
  'Why the intended field',
  'Why Korea',
  'Why the chosen university',
  'Relevant experiences',
  'Projects and achievements',
  'Research interests',
  'Academic objectives',
  'Future goals',
  'Contribution',
]

/** One of our reflection prompts (platform guidance, not an official question). */
export interface WritingPrompt {
  topic: PromptTopic
  question: string
}

/** A topic printed on the form, with a text box for the user's draft. */
export interface FormTopic {
  /** Storage id of the draft: "ps-…" (Form 2) or "sp-…" (Form 3). Never change it: drafts are saved under it. */
  id: string
  /** The line exactly as printed on the form (S7). */
  printed: string
  /** The start of the printed line, used as the heading of the text box. */
  title: string
  /** A misprint in the printed line, shown with a flag and not corrected. */
  flag?: string
  prompts: WritingPrompt[]
}

export interface WritingForm {
  id: 'ps' | 'sp'
  number: 2 | 3
  name: string
  /** Document Guide entry for the same form. */
  documentId: 'form-2' | 'form-3'
  /** Lines as printed on the form (S7). */
  printedTitle: string
  instructions: string
  lead: string
  topics: FormTopic[]
  /** The "Supporting Documents (Optional)" note printed under the topics. */
  supportingNote: string[]
}

const SUPPORTING_NOTE = [
  '※ Supporting Documents (Optional)',
  '- Supporting documents should relate to activities or achievements from high school onward.',
  '- You may submit up to FIVE (5) supporting documents.',
  '- Please number each document.',
  '- Submit them under “Other Documents.”',
  '- Simple photocopies are acceptable; consular authentication or Apostille is not required.',
]

export const WRITING_FORMS: WritingForm[] = [
  {
    id: 'ps',
    number: 2,
    name: 'Personal Statement',
    documentId: 'form-2',
    printedTitle: 'FORM 2. PERSONAL STATEMENT',
    instructions: 'Instructions: Please write your personal statement in English or Korean. The personal statement must not exceed THREE (3) Pages.',
    lead: 'Your personal statement may include, but is not limited to, the following:',
    topics: [
      {
        id: 'ps-motivation',
        printed: 'Motivations with which you apply for this program',
        title: 'Motivations with which you apply for this program',
        prompts: [
          { topic: 'Motivation', question: 'What made you decide to apply? Think of a real moment, person or experience, and say what it changed for you.' },
          { topic: 'Why Korea', question: 'Why study in Korea? Give reasons from your own reading, study or experience rather than general praise.' },
          {
            topic: 'Why the chosen university',
            question: 'Why this university and department? What did you find in their own information (programmes, courses, research areas) that fits your plans?',
          },
        ],
      },
      {
        id: 'ps-education',
        printed: 'Educational background',
        title: 'Educational background',
        prompts: [
          {
            topic: 'Academic background',
            question: 'What have you studied so far, and which subjects prepared you for your intended field? Use the same facts as in your application form and transcripts.',
          },
        ],
      },
      {
        id: 'ps-experiences',
        printed: 'Significant experiences and achievements',
        title: 'Significant experiences and achievements',
        prompts: [
          { topic: 'Relevant experiences', question: 'Which experiences shaped your goals? Say what you did, what you learned and how it connects to your plans.' },
          {
            topic: 'Projects and achievements',
            question: 'Which projects or results can you describe in detail: what you did, with whom, and what came of it? Mention only what really happened.',
          },
        ],
      },
      {
        id: 'ps-awards',
        printed: 'Awards received, publications, or skills acquired (if applicable)',
        title: 'Awards received, publications, or skills acquired (if applicable)',
        prompts: [
          {
            topic: 'Projects and achievements',
            question: 'Which awards, publications or skills can you name exactly: the title, the year and who gave or assessed it? If you have none, leave this out.',
          },
        ],
      },
      {
        id: 'ps-activities',
        printed: 'Other relevant activities (e.g., extracurricular activities, community service, work experience)',
        title: 'Other relevant activities',
        prompts: [
          {
            topic: 'Relevant experiences',
            question: 'Which activities outside class (clubs, volunteering, sport, work, responsibilities at home) matter to you, and what was your own role?',
          },
        ],
      },
    ],
    supportingNote: SUPPORTING_NOTE,
  },
  {
    id: 'sp',
    number: 3,
    name: 'Study Plan',
    documentId: 'form-3',
    printedTitle: 'FORM 3. STUDY PLAN',
    instructions: 'Instructions: Please write your study plan in English or Korean. The study plan must not exceed THREE (3) Pages.',
    lead: 'Your Study Plan may include, but is not limited to, the following:',
    topics: [
      {
        id: 'sp-language',
        printed:
          'Language Study Plan(Plans to improve your Korean and/or English language proficiency, as required for pursuing your degree program prior to and after arrival in Korea)',
        title: 'Language Study Plan',
        flag: 'Printed without a space before the bracket (“Plan(Plans”) in both track versions of the form. Shown as printed.',
        prompts: [
          {
            topic: 'Language preparation',
            question: 'What is your Korean and English level now? How will you study before you arrive, and during the Korean language programme?',
          },
        ],
      },
      {
        id: 'sp-study',
        printed: 'Study Goals and Detailed Study Plan (Your academic goals and specific study plans during the degree program)',
        title: 'Study Goals and Detailed Study Plan',
        prompts: [
          { topic: 'Why the intended field', question: 'Why this field? What first drew you to it, and what have you done to explore it?' },
          { topic: 'Academic objectives', question: 'What do you want to learn and achieve during the degree: subjects, skills, a specialisation?' },
          { topic: 'Research interests', question: 'Which questions or topics in your field would you like to explore further? It is fine to keep this simple and honest.' },
        ],
      },
      {
        id: 'sp-future',
        printed: 'Future Plan after Completion of the GKS Program (Your future plans in Korea or abroad after completing the GKS Program)',
        title: 'Future Plan after Completion of the GKS Program',
        prompts: [
          { topic: 'Future goals', question: 'What do you plan to do after the GKS programme, in Korea or abroad? Describe the next steps you can see now.' },
          { topic: 'Contribution', question: 'How could your studies help others: your community, your field, or the links between your home country and Korea?' },
        ],
      },
    ],
    supportingNote: SUPPORTING_NOTE,
  },
]

export const WRITING_TOPIC_IDS: string[] = WRITING_FORMS.flatMap((f) => f.topics.map((t) => t.id))

const Y27 = '2027 GKS-U'
const off = (text: string, sourceIds: SourceId[], extra: Partial<Fact> = {}): Fact => ({
  text,
  trust: 'official',
  verification: 'confirmed',
  sourceIds,
  year: Y27,
  ...extra,
})

/**
 * Official rules for Forms 2 and 3, consistent with the Document Guide
 * entries form-2 and form-3. Evidence (file:line) is in the comments:
 * S1 = the English guideline, S5 = the Korean guideline, S7 E/U = the
 * Embassy Track / University Track form files.
 */
export const WRITING_RULES: Fact[] = [
  // S7 E323/E339, U308/U324; S1 754–755; S5 692.
  off('Write the Personal Statement and the Study Plan in English or Korean. The Application Form (Form 1) must be in English.', ['S7', 'S1', 'S5']),
  // S7 E323/E339, U308/U324. Neither guideline gives a length.
  off('Each must not exceed three pages. Both forms say: “must not exceed THREE (3) Pages”.', ['S7'], {
    verification: 'single-source',
    note: 'The limit is given in pages only. The forms and the guideline give no word count, font or font size, so this app counts words and characters but does not convert them into pages.',
  }),
  // S1 951–953; S5 836–838.
  off('All application documents are submitted in A4 (or letter) size.', ['S1', 'S5']),
  // S1 594–598 (table), 730–732; S5 529–533 (table).
  off('Embassy Track: you complete Forms 2 and 3 directly in the online system on the Study in Korea website.', ['S1', 'S5']),
  // S1 655–661 (table), 737–739; S5 582–591 (table).
  off('University Track: you complete NIIED’s forms and submit them by your university’s own application method.', ['S1', 'S5']),
  // S5 685–691; S1 746–760; tables S1 595–597, 658–660 and S5 529–533, 582–591 ("Print the form and have a signature", "출력 후 서명").
  off(
    'If you pass the first round: submit one original of each form, with your handwritten signature in every signature field. Embassy Track applicants print their forms from the Study in Korea website first.',
    ['S5', 'S1'],
    {
      verification: 'confirmed-ko',
      note: 'The English guideline puts the handwritten-signature sentence under “(Embassy Track only)”. The Korean guideline asks every first-round passer for one original with a handwritten signature in every signature field (모든 서명란에 자필 서명한 원본 1부), and both editions’ University Track tables say to print the form and sign it. The Korean text is followed.',
    },
  ),
  // S7 E337/E351, U322/U336.
  off('Each form ends with fields for the date (YYYY-MM-DD), your full name and your signature.', ['S7']),
  // S5 823–824; S1 935–937.
  off('An application missing a required document or signature is, in principle, excluded from evaluation. Check every signature field before you submit.', ['S5', 'S1'], {
    verification: 'confirmed-ko',
    note: 'The Korean guideline says “원칙적으로 심사 대상에서 제외” (in principle excluded from evaluation); the English says it “may result in exclusion from evaluation”.',
  }),
  // S1 762; S5 693.
  off('Forms 2 and 3 need no apostille or consular confirmation.', ['S1', 'S5']),
  // S7 E330–E335/E344–E349, U315–U320/U329–U334; S1 911–917; S5 801–806.
  off(
    'Optional: up to five supporting documents, such as awards, that show activities described in the Personal Statement and Study Plan, from high school onward. Number each one; simple photocopies are accepted, without apostille or consular confirmation.',
    ['S7', 'S1', 'S5'],
    { note: 'The forms say to submit them under “Other Documents”. In the guideline they are document No. 17.' },
  ),
]

/** Our advice on using the workspace (platform guidance). */
export const WRITING_ADVICE: string[] = [
  'The topics are what each form says your text “may include, but is not limited to”. You do not have to use them as headings; they are here to help you plan and to check that you have covered what the form mentions.',
  'Write in your own words. Keep names, dates, grades and results the same as in your application form and documents.',
  'How many words fit on three pages depends on the layout. Use the counts to follow your own length, and check the final length on the real form.',
  'Words are counted as groups of letters between spaces, so Korean text is counted by spacing units. Characters include spaces and line breaks.',
  'Download or copy your text from time to time. Drafts live only in this browser: clearing the browser’s data deletes them.',
]
