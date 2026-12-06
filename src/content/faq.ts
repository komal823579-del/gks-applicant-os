import type { FaqItem, GlossaryItem } from './types'

export const FAQ: FaqItem[] = [
  {
    id: 'official',
    question: 'Is this app official?',
    answer:
      'No. GKS Applicant OS is an independent guide. It is not affiliated with NIIED, the Ministry of Education or any Korean embassy. Every fact links to the official document it came from; the official guideline and your embassy’s notice always take precedence.',
    sourceIds: ['sik'],
    verification: 'confirmed',
  },
  {
    id: 'both-tracks',
    question: 'Can I apply to the Embassy Track and the University Track at the same time?',
    answer:
      'No. You may apply to only one track. If you fail the Embassy Track 1st round, you can still apply through the University Track (the graduate guideline adds that the reverse is not allowed).',
    sourceIds: ['gksu27-en', 'gksg26-en'],
    verification: 'confirmed',
  },
  {
    id: 'topik-needed',
    question: 'Do I need TOPIK or an English test to apply?',
    answer:
      'No — language scores are optional when applying. For GKS-U, TOPIK Level 3 or above earns additional points. After selection, every degree scholar must reach TOPIK Level 3 within the 1-year language program (some departments require Level 4+). TOPIK Level 5–6 holders skip the language program.',
    sourceIds: ['gksu27-en', 'gksg26-en', 'gksg26-faq'],
    verification: 'confirmed',
  },
  {
    id: 'type-ab',
    question: 'What are Type A and Type B universities?',
    answer:
      'The guideline sorts participating universities into two lists. Type B are regional universities. In the Embassy Track (General) you may pick up to three universities, and at least one must be Type B. R-GKS applicants choose from Type B only. The lists are in the official University Information file.',
    sourceIds: ['gksu27-en', 'gksg26-en', 'notice-ca-u27'],
    verification: 'confirmed',
  },
  {
    id: 'accommodation',
    question: 'Is accommodation free?',
    answer:
      'No. Scholars pay for accommodation from the monthly allowance. Costs are generally higher at universities in the Seoul metropolitan area.',
    sourceIds: ['gksu27-en', 'gksg26-faq'],
    verification: 'confirmed',
  },
  {
    id: 'settlement-allowance',
    question: 'Many websites mention a separate settlement allowance and medical insurance. Is that still paid?',
    answer:
      'For 2027 GKS-U, no: the monthly allowance is all-inclusive and covers living expenses, accommodation, health insurance, Korean proficiency grants, the TOPIK fee, the settlement allowance and degree completion grants. Older articles describe the previous system.',
    programs: ['gks-u'],
    sourceIds: ['gksu27-en'],
    verification: 'confirmed',
  },
  {
    id: 'paper-documents',
    question: 'Do I post paper documents or upload them?',
    answer:
      'For the Embassy Track (2026 GKS-G and 2027 GKS-U), the application and scanned documents are submitted online on the Study in Korea website. Some embassies add steps such as offline submission, so also follow your embassy’s notice. University Track applicants follow the university’s own process.',
    sourceIds: ['gksg26-en', 'gksu27-en', 'notice-kh-u26'],
    verification: 'confirmed',
  },
  {
    id: 'expected-graduate',
    question: 'I haven’t graduated yet. Can I still apply?',
    answer:
      'Yes, with a certificate of expected graduation, provided you graduate by the deadline: 31 December 2026 for 2027 GKS-U, and 31 July 2026 for 2026 GKS-G (graduate applicants also had to send the official certificate and final transcript to NIIED by that date).',
    sourceIds: ['gksu27-en', 'gksg26-en'],
    verification: 'confirmed',
  },
  {
    id: 'gpa-scale',
    question: 'My school uses a different grading scale. What should I do?',
    answer:
      'If your CGPA is not on a 4.0, 4.3, 4.5, 5.0 or 100-point scale, submit a transcript converted into one of these scales as a supplementary document. A top-20% class rank also meets the grade requirement.',
    sourceIds: ['gksu27-en', 'gksg26-faq'],
    verification: 'confirmed',
  },
  {
    id: 'withdraw',
    question: 'What happens if I give up the scholarship soon after starting?',
    answer: 'If you withdraw within the first 3 months, you must repay the full scholarship amount you received.',
    sourceIds: ['gksu27-en', 'gksg26-inu'],
    verification: 'confirmed',
  },
  {
    id: 'previous-gks',
    question: 'I received a Korean government scholarship before. Can I apply?',
    answer:
      'Generally no. Both guidelines bar previous Korean government scholarship recipients, with limited exceptions listed in the guideline. Check those exceptions carefully before applying.',
    sourceIds: ['gksu27-en', 'gksg26-en'],
    verification: 'confirmed',
  },
  {
    id: 'part-time',
    question: 'Can I work part-time as a GKS scholar?',
    answer:
      'Your studies come first. The GKS regulations restrict part-time work; for example, language-program scholars may work only after 6 months and only during vacations. Get the current regulations from your university GKS office.',
    sourceIds: ['gks-regs'],
    verification: 'verify',
  },
  {
    id: 'g-2027',
    question: 'When will the 2027 graduate (GKS-G) call open?',
    answer:
      'It had not been announced when this content was last verified (6 December 2026). For reference, the 2026 Embassy Track online application ran 12–25 February 2026. Only the official NIIED announcement sets the 2027 dates.',
    programs: ['gks-g'],
    sourceIds: ['sik', 'gksg26-en'],
    verification: 'confirmed',
  },
  {
    id: 'data-storage',
    question: 'Where is my progress stored?',
    answer:
      'Only in this browser on this device. There is no account and nothing is sent to a server. Eligibility answers are never saved. You can export a backup file or erase everything from Settings.',
    sourceIds: [],
    verification: 'confirmed',
  },
]

export const GLOSSARY: GlossaryItem[] = [
  { term: 'GKS', definition: 'Global Korea Scholarship — the Korean government scholarship for international students, formerly known as KGSP.' },
  { term: 'NIIED', definition: 'National Institute for International Education, under the Ministry of Education. It runs GKS and the Study in Korea website.', sourceIds: ['sik'] },
  { term: 'GKS-U / GKS-G', definition: 'The undergraduate (associate and bachelor’s) and graduate (master’s, doctoral, research) programs of GKS.' },
  { term: 'Embassy Track', definition: 'Applying through the Korean embassy of your country. Three selection rounds: embassy, NIIED, universities.', sourceIds: ['gksu27-en', 'gksg26-en'] },
  { term: 'University Track', definition: 'Applying directly to one participating university. Two selection rounds: university, NIIED.', sourceIds: ['gksu27-en', 'gksg26-en'] },
  { term: 'R-GKS', definition: 'The regional-university program. In 2027 GKS-U it is an Embassy Track category limited to Type B universities; in 2026 GKS-G it is a University Track program.', sourceIds: ['gksu27-en', 'gksg26-en'] },
  { term: 'Type A / Type B', definition: 'The two lists of participating universities in the guideline. Type B are regional universities; Embassy Track General applicants must include at least one.', sourceIds: ['gksu27-en', 'gksg26-en'] },
  { term: 'UIC', definition: 'University–Industry Cooperation program — a GKS-U University Track program at designated institutions, open to all countries.', sourceIds: ['gksu27-en'] },
  { term: 'University Information file', definition: 'The official list of participating universities, departments and their Type, published with the guideline. Department names must be copied exactly.', sourceIds: ['gksu27-en', 'gksg26-en'] },
  { term: 'Apostille', definition: 'A certificate under the Hague Apostille Convention that authenticates a public document for use abroad. Countries outside the Convention use consular confirmation instead.' },
  { term: 'Consular confirmation', definition: 'Authentication of a document by the Korean embassy or consulate, used where an apostille is not available.' },
  { term: 'Certified translation', definition: 'An official translation (with a translator’s or notary’s certification) required for documents not written in English or Korean.', sourceIds: ['gksu27-en'] },
  { term: 'Certificate of expected graduation', definition: 'An official letter from your school stating that you are expected to graduate by a certain date. Accepted when you apply before graduating.', sourceIds: ['gksu27-en', 'gksg26-en'] },
  { term: 'CGPA', definition: 'Cumulative grade point average over your whole program.' },
  { term: 'TOPIK', definition: 'Test of Proficiency in Korean. GKS scholars must reach Level 3 to start the degree; Levels 5–6 skip the language program.', sourceIds: ['gksu27-en', 'gksg26-en'] },
  { term: 'KST', definition: 'Korea Standard Time, UTC+9. All GKS deadlines are in KST.' },
  { term: 'Residence card (ARC)', definition: 'The alien registration card. Foreigners staying more than 90 days must apply within 90 days of entry.', sourceIds: ['sik-arc', 'hikorea'] },
  { term: 'NHIS', definition: 'National Health Insurance Service. International students are enrolled automatically from the date of alien registration.', sourceIds: ['nhis-snu'] },
]
