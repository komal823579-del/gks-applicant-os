import { LAST_VERIFIED } from '../config'
import type { Fact, GuidePage, SourceId } from '../model'

/**
 * GKS 101 (PRD §6.2). Year-dependent facts are labelled "2027 GKS-U" (the
 * current undergraduate guideline) or "2026 GKS-G" (last year's graduate
 * guideline). Requirement IDs in comments refer to docs/research/C.
 */

const U27 = '2027 GKS-U'
const G: SourceId[] = ['S1', 'S5']

const off = (text: string, sourceIds: SourceId[] = G, extra: Partial<Fact> = {}): Fact => ({
  text,
  trust: 'official',
  verification: 'confirmed',
  sourceIds,
  year: U27,
  ...extra,
})

export const GKS_101: GuidePage = {
  id: 'gks-101',
  title: 'GKS 101',
  category: 'basics',
  summary: 'What the Global Korea Scholarship is, who runs it, what it pays for and how selection works.',
  applicableYear: '2027 GKS-U; 2026 GKS-G as last year’s graduate rules',
  sourceIds: ['S1', 'S5', 'S8', 'S30'],
  lastVerified: LAST_VERIFIED,
  sections: [
    {
      id: 'what',
      title: 'What GKS is',
      blocks: [
        {
          kind: 'facts',
          facts: [
            off(
              'The Global Korea Scholarship (GKS) is a Korean government scholarship for international students to study for a degree at a university in Korea. Its stated aim is to promote international education exchange and friendship between Korea and the participating countries.',
            ),
            off('Korean government scholarship programmes were brought together under the GKS name in 2010 (earlier name: KGSP).'),
            off(
              'Two programmes take applications each year: GKS-U for undergraduate degrees (bachelor’s and associate) and GKS-G for graduate degrees (master’s and doctoral). Each has its own guideline.',
              ['S1', 'S8'],
              { year: '2027 GKS-U; 2026 GKS-G' },
            ),
          ],
        },
      ],
    },
    {
      id: 'who-runs-it',
      title: 'Who runs it',
      blocks: [
        {
          kind: 'facts',
          facts: [
            off(
              'NIIED, the National Institute for International Education, runs GKS. It is an executive agency directly under Korea’s Ministry of Education, and it also runs the TOPIK Korean language test.',
              ['S30'],
              { year: undefined },
            ),
            off('NIIED posts guidelines, notices and results on the GKS notice board of the Study in Korea website. It does not inform applicants of results individually: check the notice board and My Page.', ['S1', 'S4']),
            off(
              'Round 1 is run by the Korean embassy in your country (Embassy Track) or by the university you apply to (University Track). NIIED runs round 2.',
            ),
            off('NIIED does not offer consulting, and some social media accounts using the GKS name are not official.', ['S11'], { year: 'Notice of 22 July 2024' }),
          ],
        },
      ],
    },
    {
      id: 'levels',
      title: 'Degree levels and how long the scholarship lasts',
      blocks: [
        {
          kind: 'facts',
          facts: [
            off('Bachelor’s degree: 5–7 years in total, made up of 1 year of Korean language study and 4–6 years of degree study.'),
            off('Associate degree: 3–4 years in total, made up of 1 year of Korean language study and 2–3 years of degree study.'),
            off('Scholars who already have TOPIK level 5 or 6 skip the language year and start the degree directly.'),
            {
              text: 'Master’s and doctoral degrees are covered by GKS-G, which has its own rules and schedule. The 2027 GKS-G guideline had not been published on 13 December 2026.',
              trust: 'official',
              verification: 'historical',
              sourceIds: ['S8', 'S4'],
              year: '2026 GKS-G',
            },
          ],
        },
      ],
    },
    {
      id: 'benefits',
      title: 'What the scholarship pays for',
      blocks: [
        {
          kind: 'facts',
          facts: [
            off('Tuition: NIIED pays up to KRW 5,000,000 per semester. The university pays anything above that, and the admission fee.'),
            off('Korean language programme fee: the actual cost, up to KRW 1,300,000 per quarter (KRW 5,200,000 per year).', ['S5', 'S1']),
            off('Airfare: the ticket to Korea, and home at the end of the scholarship, at actual cost.', ['S5', 'S1'], {
              verification: 'confirmed-ko',
              note: 'The Korean guideline names both entry and exit airfare at actual cost; the English text says “Economy class flight ticket” and is less specific about the direction (C7).',
            }),
            off(
              'Monthly allowance: KRW 13,560,000 per year during the language programme and KRW 14,400,000 per year during the degree. It is all-inclusive: living costs including housing, health insurance, the Korean proficiency scholarship, the TOPIK fee, the settlement allowance and the return-home allowance.',
              ['S5', 'S1'],
              { verification: 'confirmed-ko', note: 'The English guideline says "degree completion grants"; the Korean guideline says return-home allowance (귀국지원금).' },
            ),
            off('Scholars exempt from the language programme are planned to receive an allowance supplement. The amount and conditions are not stated.', ['S5', 'S1'], {
              verification: 'confirmed-ko',
              note: 'The English guideline says the supplement is received "automatically"; the Korean guideline says it is planned (예정).',
            }),
            off('The amounts may change.'),
          ],
        },
      ],
    },
    {
      id: 'not-covered',
      title: 'What it does not cover',
      blocks: [
        {
          kind: 'facts',
          facts: [
            off('Travel within your home country, and travel insurance for the trip to Korea.'),
            off('Entry airfare for scholars who live in Korea when the final results are announced.'),
            off('Visa and entry costs for scholars who travel to Korea from a country other than their own.'),
            off(
              'Housing, health insurance and the TOPIK fee are not paid separately: they come out of the monthly allowance.',
              ['S5', 'S1'],
              { verification: 'confirmed-ko' },
            ),
            off('If you withdraw within three months of enrolling, you must repay the full scholarship you received, including the entry airfare.'),
          ],
        },
        {
          kind: 'callout',
          tone: 'info',
          title: 'Costs before you are selected',
          text: 'The guideline lists no support for anything before selection: apostilles, translations, language tests, postage, passport or medical costs. Visa fees are not listed as a benefit either; the entry guidelines sent in January 2027 explain the visa process. Plan to pay these yourself.',
          trust: 'platform-guidance',
          sourceIds: ['S1', 'S5'],
        },
      ],
    },
    {
      id: 'eligibility',
      title: 'Who can apply (2027 GKS-U)',
      blocks: [
        {
          kind: 'facts',
          facts: [
            off('Citizens of an invited country (India is invited). You and both parents must not hold Korean citizenship, including dual citizenship. UIC is open to every nationality except Korean.'),
            off('Born on or after 1 March 2002 (under 25).'),
            off('A high-school diploma (bachelor’s or associate applicants) or an associate degree (bachelor’s applicants only). Bachelor’s degree holders cannot apply. Expected graduates must graduate by 31 December 2026.'),
            off('Grades for the whole previous programme: 80 out of 100 or more, top 20% of the class, or at least 2.64/4.0, 2.80/4.3, 2.91/4.5 or 3.23/5.0.'),
            off('Good health for the whole programme, no grounds that prevent overseas travel, and one application only.'),
            off('Several groups cannot apply, for example graduates of a high school in Korea and earlier holders of a Korean government degree scholarship.'),
          ],
        },
        {
          kind: 'callout',
          tone: 'info',
          title: 'Check your own situation',
          text: 'The Eligibility Guide compares your answers with each published rule and shows its source. It never estimates your chance of selection.',
          trust: 'platform-guidance',
        },
      ],
    },
    {
      id: 'tracks',
      title: 'Two ways to apply',
      blocks: [
        {
          kind: 'facts',
          facts: [
            off('Embassy Track (156 places in 2027): apply online on Study in Korea and through the Korean embassy in your country. Programmes: General, R-GKS (regional universities) and Overseas Koreans & Adoptees. Bachelor’s degrees only.'),
            off('University Track (130 places in 2027): apply directly to one participating university. Programmes: UIC (science and engineering with industry cooperation, open to all nationalities except Korean) and Associate Degree.'),
            off('India’s Embassy Track places in 2027: 2 General and 2 R-GKS (none for Overseas Koreans & Adoptees).', G, { note: 'Requirement I-01.' }),
          ],
        },
      ],
    },
    {
      id: 'selection',
      title: 'How selection works',
      blocks: [
        {
          kind: 'steps',
          title: 'Embassy Track',
          trust: 'official',
          steps: [
            { title: 'Round 1: the embassy', text: 'Reviews applications. The guideline says competency is evaluated through documents and an interview, but not which round holds the interview: each embassy sets its own procedure. In India, the 2027 first round included an interview stage (KEC India, 15 October 2026).', sourceIds: [...G, 'S27'] },
            { title: 'Round 2: NIIED', text: 'Reviews the candidates the embassies recommend.', sourceIds: G },
            { title: 'Round 3: the universities you chose', text: 'Each university reviews your application. If none accepts you, you are not selected.', sourceIds: G },
            { title: 'Final results', text: 'Posted by NIIED; accepted candidates choose one university.', sourceIds: G },
          ],
        },
        {
          kind: 'steps',
          title: 'University Track',
          trust: 'official',
          steps: [
            { title: 'Round 1: the university', text: 'Reviews documents and holds an interview, by its own schedule.', sourceIds: G },
            { title: 'Round 2: NIIED', text: 'Reviews the candidates the universities recommend. There is no 3rd round.', sourceIds: G },
            { title: 'Final results', text: 'Posted by NIIED.', sourceIds: G },
          ],
        },
        {
          kind: 'facts',
          facts: [
            off('Evaluation has two parts: an eligibility review, then a competency review based on your documents and an oral interview. Language test results add points; TOPIK 3 or higher and science or engineering applications earn bonus points.'),
          ],
        },
      ],
    },
    {
      id: 'language',
      title: 'Korean language training',
      blocks: [
        {
          kind: 'facts',
          facts: [
            off('Every scholar first studies Korean for one year, from March 2027, at the university of their degree.', ['S1', 'S2']),
            off('Every scholar must reach TOPIK level 3 during that year. Some departments require TOPIK 4 or higher.', ['S1', 'S6']),
            off('Scholars who reach TOPIK 5 or 6 within the first six months may start the degree in September 2027.'),
            off('The university and field of study cannot be changed after final selection.'),
          ],
        },
      ],
    },
    {
      id: 'universities',
      title: 'Participating universities',
      blocks: [
        {
          kind: 'facts',
          facts: [
            off('80 institutions published 2027 University Information files, listing 3,089 department entries.', ['S6']),
            off('Embassy Track: 28 Type A and 42 Type B universities. Type B universities are the regional universities; R-GKS applicants can choose only Type B.'),
            off('University Track: UIC at 13 institutions (20 departments) and the Associate Degree programme at 9 institutions.'),
            off('You can apply only to universities and departments listed in the University Information files, using their official names.'),
          ],
        },
        {
          kind: 'links',
          title: 'Official files',
          links: [
            { label: 'University Information files (Study in Korea, notice 4522)', href: 'https://www.studyinkorea.go.kr/ko/notice/scholarshipsRead.do?nttId=4522&bbsId=BBSMSTR_000000000461&boardSort=3', sourceId: 'S6' },
          ],
        },
      ],
    },
  ],
}
