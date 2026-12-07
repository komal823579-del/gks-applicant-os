import type { GlossaryTerm } from './model'

/** Terms used in the guidelines and in this app (PRD §6.2 "important terminology"). */
export const GLOSSARY: GlossaryTerm[] = [
  {
    term: 'GKS',
    definition: 'Global Korea Scholarship: the Korean government’s scholarship programmes for international students, under this name since 2010 (earlier: KGSP).',
    sourceIds: ['S1', 'S5'],
  },
  {
    term: 'NIIED',
    definition: 'National Institute for International Education, an executive agency directly under Korea’s Ministry of Education. It runs GKS and the TOPIK test.',
    sourceIds: ['S30'],
  },
  { term: 'GKS-U', definition: 'GKS for undergraduate degrees: bachelor’s and associate degrees.', sourceIds: ['S1'] },
  { term: 'GKS-G', definition: 'GKS for graduate degrees: master’s and doctoral degrees.', sourceIds: ['S8'] },
  {
    term: 'Embassy Track',
    definition: 'Applying through the Korean embassy in your country, with an online application on Study in Korea. Round 1 is run by the embassy.',
    sourceIds: ['S1'],
  },
  {
    term: 'University Track',
    definition: 'Applying directly to one participating university, which runs round 1 and recommends candidates to NIIED.',
    sourceIds: ['S1'],
  },
  {
    term: 'Type A and Type B universities',
    definition:
      'The guideline’s two lists of Embassy Track universities: 28 Type A and 42 Type B in 2027. The guideline calls the Type B universities regional; a few Type A universities, such as POSTECH and UNIST, are outside Seoul, Incheon and Gyeonggi too. General and Overseas Koreans & Adoptees applicants must include at least one Type B university; R-GKS applicants choose only Type B universities.',
    sourceIds: ['S1', 'S5'],
  },
  {
    term: 'R-GKS',
    definition: 'Embassy Track programme for majors at participating regional (Type B) universities. Up to two universities can be chosen.',
    sourceIds: ['S1', 'S5'],
  },
  {
    term: 'Overseas Koreans & Adoptees (O&A)',
    definition: 'Embassy Track programme for eligible overseas Koreans and adoptees, offered in 7 countries in 2027 (not India).',
    sourceIds: ['S1'],
  },
  {
    term: 'UIC',
    definition: 'University–Industry Cooperation programme on the University Track: listed science and engineering departments with industry links and settlement and employment support. Open to every nationality except Korean.',
    sourceIds: ['S1', 'S5'],
  },
  {
    term: 'Quota (places)',
    definition: 'The number of scholars to be selected for a programme or country. India’s 2027 Embassy Track places: 2 General and 2 R-GKS.',
    sourceIds: ['S1'],
  },
  {
    term: 'Apostille',
    definition: 'A certificate that makes a public document valid in other countries of the Apostille Convention. In India, the Ministry of External Affairs issues apostilles through authorised agencies, or through e-Sanad for covered documents.',
    sourceIds: ['S1', 'S16'],
  },
  {
    term: 'Consular confirmation',
    definition: 'Authentication by the Korean embassy or consulate, used for documents from countries outside the Apostille Convention.',
    sourceIds: ['S1', 'S5'],
  },
  {
    term: 'CGPA',
    definition: 'Cumulative grade point average of the whole previous programme. The guideline accepts 80 or more out of 100, a top-20% rank, or a minimum on a 4.0, 4.3, 4.5 or 5.0 scale.',
    sourceIds: ['S1', 'S5'],
  },
  {
    term: 'Certificate of expected graduation',
    definition: 'A school document confirming you are due to graduate. Expected graduates apply with it and must later send the graduation certificate by the deadline.',
    sourceIds: ['S1', 'S5'],
  },
  {
    term: 'TOPIK',
    definition: 'Test of Proficiency in Korean, levels 1 to 6, run by NIIED. GKS scholars must reach level 3 during the language year; level 5 or 6 means skipping the language year.',
    sourceIds: ['S1', 'S30'],
  },
  {
    term: 'My Page',
    definition: 'Your page on the Study in Korea application system, where your result for each round can be checked.',
    sourceIds: ['S1'],
  },
  {
    term: 'Invitation letter and entry guidelines',
    definition: 'Documents NIIED e-mails to selected scholars after the final results (within January 2027). The entry guidelines explain the visa and travel.',
    sourceIds: ['S1'],
  },
  {
    term: 'KST',
    definition: 'Korea Standard Time (UTC+9). Every GKS date and time is in KST.',
    sourceIds: ['S1'],
  },
  {
    term: 'D-2 and D-4 visas',
    definition: 'Korean visa types for degree study (D-2) and for general training such as language study (D-4). Which one GKS scholars receive is set out in the entry guidelines.',
    sourceIds: ['S12', 'S32'],
  },
  {
    term: 'Foreigner registration',
    definition: 'Registration with the immigration office within 90 days of entry, which gives you a residence (alien registration) card.',
    sourceIds: ['S14'],
  },
]
