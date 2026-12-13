import type { Fact, SourceId } from '../model'
import { CURRENT, U27, type AppLink, type LifeGuidePage } from './life-guide'

/**
 * Post-Selection Guide (PRD §6.17; E-content-plan rows R3, R8, R9 and 6.17).
 * Official steps come from the 2027 GKS-U guideline (S1, checked against the
 * Korean original S5) and NIIED's notice of 2 December 2026 (S2), which is
 * addressed to Embassy Track candidates. Rules already kept as records
 * (U-S01–S09, U-L01–L04, U-B04, U-B05, U-B07, U-V05, U-A05, U-E09), timeline
 * events and Document Guide entries are shown from those records, not
 * restated. Visa and medical information beyond the guideline is general (S12,
 * S13, S14) and labelled so; what no source publishes is shown as not verified
 * (E-content-plan §3). Every official statement is listed with its evidence
 * (file and line) in the research notes for this page.
 */

export const AFTER_SELECTION_CHECKED = '2026-12-13'

const G: SourceId[] = ['S1', 'S5']

const off = (text: string, sourceIds: SourceId[] = G, extra: Partial<Fact> = {}): Fact => ({
  text,
  trust: 'official',
  verification: 'confirmed',
  sourceIds,
  year: U27,
  ...extra,
})

/** Statements found only in NIIED's notice of 2 December 2026 (Embassy Track candidates). */
const notice = (text: string, extra: Partial<Fact> = {}): Fact => off(text, ['S2'], { verification: 'single-source', ...extra })

/** General information from Study in Korea pages: not specific to GKS. */
const general = (text: string, sourceIds: SourceId[], extra: Partial<Fact> = {}): Fact => ({
  text,
  trust: 'official',
  verification: 'single-source',
  sourceIds,
  year: CURRENT,
  ...extra,
})

/** Who to ask about what the entry guidelines will settle. */
const ASK_ENTRY: AppLink[] = [
  { label: 'KEC India and the Embassy of Korea in India (Embassy Track)', to: '/contacts#india' },
  { label: 'University GKS offices (University Track)', to: '/contacts#universities' },
  { label: 'NIIED', to: '/contacts#niied' },
]

export const AFTER_SELECTION: LifeGuidePage = {
  id: 'after-selection',
  title: 'After selection',
  category: 'after-selection',
  summary:
    'What happens after the later selection rounds of the 2027 GKS-U: how results are announced, the final university choice, the documents still due, giving up the scholarship, the language year, the invitation letter and what is published about the visa and travel.',
  applicableYear: '2027 GKS-U',
  sourceIds: ['S1', 'S5', 'S2', 'S4', 'S7', 'S12', 'S13', 'S14'],
  lastVerified: AFTER_SELECTION_CHECKED,
  sections: [
    {
      id: 'results',
      title: 'Selection results',
      blocks: [
        { kind: 'requirements', ids: ['U-V05'] },
        {
          kind: 'facts',
          title: 'Points to know',
          facts: [
            off('All dates and times in the guideline are Korea time (KST).'),
            off('Embassy Track: candidates who are not accepted by any of the universities they applied to in the 3rd round are out of the selection.', ['S1', 'S5', 'S2']),
            off('University Track: there is no 3rd round. Final scholars are confirmed on the basis of NIIED’s 2nd-round result.'),
            notice('Even after the final results are announced, NIIED may cancel a scholarship if a candidate is found to be ineligible or to have submitted fraudulent or falsified documents.'),
          ],
        },
        { kind: 'events', ids: ['u27-embassy-round3', 'u27-embassy-round3-results', 'u27-university-round2', 'u27-final-results'] },
        {
          kind: 'not-verified',
          id: 'university-track-instructions',
          title: 'University Track: instructions after the 2nd round',
          text: 'NIIED’s notice of 2 December 2026 is addressed to Embassy Track candidates. The University Track 2nd-round result is due within December 2026. By 13 December 2026 it had not been posted on the GKS notice board, and no instructions for University Track candidates had been published. Follow NIIED’s notice when it appears, and your university.',
          ask: [
            { label: 'Official updates', to: '/updates' },
            { label: 'University GKS offices', to: '/contacts#universities' },
          ],
        },
      ],
    },
    {
      id: 'final-choice',
      title: 'Final university choice (Embassy Track)',
      blocks: [
        { kind: 'requirements', ids: ['U-S02'] },
        {
          kind: 'steps',
          title: 'How to choose on My Page',
          trust: 'official',
          steps: [
            { title: 'Log in', text: 'Log in to the Study in Korea website.', sourceIds: ['S2'] },
            { title: 'Open My Page', text: 'Go to My Page.', sourceIds: ['S2'] },
            { title: 'Select University', text: 'Click “Select University” under “Information on Applying for Scholarships”.', sourceIds: ['S2'] },
            { title: 'Choose one university', text: 'Select one university from the available options.', sourceIds: ['S2'] },
            { title: 'Confirm', text: 'Review your selection and click “Yes” to confirm.', sourceIds: ['S2'] },
            { title: 'Check the status', text: 'Make sure the status shows “Selection Completed”.', sourceIds: ['S2'] },
          ],
        },
        {
          kind: 'facts',
          title: 'Points from the notice of 2 December 2026',
          facts: [
            notice('Complete the final university selection even if only one university accepted you.'),
            notice('“Not Available” next to a university means it can no longer be chosen.'),
          ],
        },
        { kind: 'events', ids: ['u27-final-choice'] },
      ],
    },
    {
      id: 'documents',
      title: 'Documents still due',
      blocks: [
        { kind: 'requirements', ids: ['U-S01', 'U-S03', 'U-S04'] },
        {
          kind: 'facts',
          title: 'Why the final certificate matters',
          facts: [
            off(
              'With only a provisional graduation certificate, the university’s standard admission letter and the visa may not be issued. Candidates who applied with one must send the final certificate by 31 December 2026.',
              ['S1'],
            ),
          ],
        },
        { kind: 'events', ids: ['u27-topik-certificate', 'u27-graduation-documents'] },
        { kind: 'documents', ids: ['topik-update', 'final-graduation', 'extra-graduation-copies'] },
        {
          kind: 'advice',
          trust: 'platform-guidance',
          items: [
            'Keep a copy or scan of everything you send, and of every e-mail from NIIED, the embassy and your university.',
            'If you need more apostilled certificates, start early: no official processing time is published. The Document Guide explains apostille in India.',
          ],
        },
        { kind: 'app-links', links: [{ label: 'Apostille in India (Document Guide)', to: '/documents#india' }] },
      ],
    },
    {
      id: 'communication',
      title: 'E-mails, calls and university instructions',
      blocks: [
        { kind: 'requirements', ids: ['U-S07', 'U-S08'] },
        {
          kind: 'facts',
          title: 'Staying in touch',
          facts: [
            notice(
              'Embassy Track: NIIED contacts candidates at the e-mail address in their application. If your contact details change before you enrol at your university or language institution, tell NIIED at gksselection@korea.kr with the subject “[Candidate ID]-Contact information”.',
            ),
            notice('No confirmation e-mail is sent for documents sent to gksselection@korea.kr. If there is a problem with a submission, NIIED may e-mail you individually.'),
            off(
              'Selected scholars must get to know Korea’s immigration and residence laws, NIIED’s GKS academic rules, and the academic rules of their language institution and university. The guideline points to each university’s website, the Korea Immigration Service and HiKorea.',
            ),
          ],
        },
        {
          kind: 'links',
          title: 'Immigration and residence rules',
          links: [
            { label: 'HiKorea (immigration portal)', href: 'https://www.hikorea.go.kr', sourceId: 'S24' },
            { label: 'Korea Immigration Service', href: 'https://www.immigration.go.kr', sourceId: 'S25' },
          ],
        },
        {
          kind: 'advice',
          trust: 'platform-guidance',
          items: [
            'Check your e-mail, including the spam folder, every day until you are in Korea, and reply by the deadline given.',
            'Korea time is 3 hours 30 minutes ahead of India time: work out each deadline in your own time.',
            'Keep every instruction your university and language institution send about arrival, housing and registration together with your entry guidelines.',
          ],
        },
      ],
    },
    {
      id: 'withdrawal',
      title: 'Giving up the scholarship',
      blocks: [
        { kind: 'requirements', ids: ['U-S06', 'U-B07'] },
        {
          kind: 'facts',
          title: 'How a withdrawal is made',
          facts: [
            notice(
              'Embassy Track, at the final university choice: the notice of 2 December 2026 asks candidates who wish to withdraw to tell NIIED at gksselection@korea.kr with the subject “[Candidate ID]-Withdrawal”.',
            ),
            off(
              'After final selection: the signed, free-form statement goes to the institution that recommended you, the embassy or the university that ran the first round. It passes the withdrawal on to NIIED.',
              G,
              {
                note: 'The English guideline adds that if withdrawals are repeated, the countries concerned will lose GKS places in future. The Korean original, which the app follows, does not say this.',
              },
            ),
          ],
        },
        {
          kind: 'advice',
          trust: 'platform-guidance',
          items: ['If you are thinking of giving up, read the rules above and ask first: KEC India or the embassy on the Embassy Track, your university on the University Track.'],
        },
        { kind: 'app-links', links: [{ label: 'Contacts: KEC India and the embassy', to: '/contacts#india' }] },
      ],
    },
    {
      id: 'language',
      title: 'Korean language programme and degree start',
      blocks: [
        { kind: 'requirements', ids: ['U-L01', 'U-L02', 'U-L03', 'U-L04'] },
        {
          kind: 'facts',
          title: 'Departments that ask for more',
          facts: [
            off(
              'Some universities or departments require a TOPIK certificate of level 4 or higher. Scholars who applied to such a department cannot enter the degree programme if they do not reach that level during the language year.',
              ['S1'],
              {
                verification: 'confirmed-ko',
                note: 'The English text of the guideline’s FAQ says such scholars “may not enter” the degree programme; the Korean text of the same answer says they cannot. The app follows the Korean.',
              },
            ),
          ],
        },
        { kind: 'events', ids: ['u27-language-programme', 'u27-degree-early', 'u27-degree-september', 'u27-degree'] },
        { kind: 'app-links', links: [{ label: 'Department Explorer: TOPIK level asked by each department', to: '/departments' }] },
        {
          kind: 'advice',
          trust: 'platform-guidance',
          items: ['Start learning Korean before you travel. Hangul, the Korean alphabet, and a few everyday phrases make the first weeks easier.'],
        },
        { kind: 'app-links', links: [{ label: 'Basic Korean (Korea arrival guide)', to: '/arrival#basic-korean' }] },
      ],
    },
    {
      id: 'invitation',
      title: 'Invitation letter and entry guidelines',
      blocks: [
        { kind: 'requirements', ids: ['U-S09'] },
        {
          kind: 'facts',
          title: 'The guideline’s exact wording',
          facts: [
            off('“Send invitation letters and entry guidelines: Within January, 2027. Sent to the personal email address provided in the application.”', G, {
              note: 'Quoted from the results tables of the English guideline (§VI), one for each track, which say the same; the colon and full stops separate the table’s columns (stage, date, how). The Korean original says: “초청장 및 입국안내문 발송 (NIIED) ’27. 1월중 지원서에 기재한 개인 이메일로 발송”.',
            }),
          ],
        },
        { kind: 'events', ids: ['u27-invitation'] },
        { kind: 'requirements', title: 'Your name on official papers', ids: ['U-A05'] },
        {
          kind: 'facts',
          facts: [
            off(
              'After final selection, the English name in your application is used for the invitation letter, the standard admission letter and the visa application. Any difference from your passport, for example in spelling or a middle name, delays the visa.',
              G,
              {
                verification: 'confirmed-ko',
                note: 'The English guideline says a difference in the family, given or middle name “will cause a delay in visa processing”. The Korean original also names the invitation letter and the standard admission letter; that part is our translation of it.',
              },
            ),
          ],
        },
        {
          kind: 'not-verified',
          id: 'entry-guidelines',
          title: 'What the 2027 entry guidelines say',
          text: 'NIIED sends the entry guidelines by e-mail within January 2027, and no copy had been published by 13 December 2026, so their content is not known: for example the arrival dates, the visa type and the visa documents. Until then, ask KEC India or the embassy (Embassy Track) or your university (University Track).',
          ask: ASK_ENTRY,
        },
      ],
    },
    {
      id: 'pre-departure',
      title: 'Before departure',
      blocks: [
        { kind: 'events', ids: ['u27-pre-departure'] },
        { kind: 'requirements', title: 'Official rules: airfare, allowance and scholars already in Korea', ids: ['U-B04', 'U-B05', 'U-S05'] },
        {
          kind: 'facts',
          title: 'General information, not specific to GKS',
          facts: [
            general(
              'Study in Korea advises checking the immigration information before you travel, and preparing ahead to locate your school and your accommodation.',
              ['S13'],
            ),
          ],
        },
        { kind: 'documents', title: 'Bring to Korea', ids: ['extra-graduation-copies'] },
        {
          kind: 'not-verified',
          id: 'airfare-arrangements',
          title: 'How the entry ticket is arranged',
          text: 'The 2027 guideline says NIIED pays the entry airfare, but not how the ticket is booked or paid. Follow the entry guidelines and your university.',
          ask: ASK_ENTRY,
        },
        {
          kind: 'app-links',
          title: 'Next',
          links: [
            { label: 'Korea arrival guide: before departure', to: '/arrival#before-departure' },
            { label: 'Checklist: before departure', to: '/checklist?stage=pre-departure' },
            { label: 'Expense planner', to: '/expenses' },
          ],
        },
      ],
    },
    {
      id: 'visa',
      title: 'Visa',
      blocks: [
        {
          kind: 'not-verified',
          id: 'gks-visa',
          title: 'The visa for GKS scholars',
          text: 'The 2027 guideline does not say which visa GKS scholars receive for the language year and the degree, which documents they submit, or whether they pay a fee. No official processing time is published. Follow the entry guidelines (within January 2027) and the embassy, and start as soon as they allow.',
          ask: ASK_ENTRY,
        },
        {
          kind: 'facts',
          title: 'General information, not specific to GKS',
          facts: [
            general('Students apply for a student visa at a Korean embassy or consulate in their home country, after receiving an admission letter.', ['S12']),
            general('D-2 is the visa for international students in degree programmes. D-4 is for non-degree programmes (training); D-4-1 is Korean language training.', ['S12']),
            general(
              'The general D-2 document list: a passport copy, one photo, a copy of the institution’s business registration certificate, the standard admission letter, a tuberculosis test result “if applicable”, family-relationship documents (only if parents’ bank statements are submitted), proof of highest education and proof of financial ability.',
              ['S12'],
            ),
            general(
              'The general D-4 document list: a passport copy, one photo, a copy of the institution’s business registration certificate, the standard admission letter, a certificate of enrolment or proof of highest education, proof of financial ability and a training plan.',
              ['S12'],
            ),
            general('More documents may be required depending on the programme and the country: check with the Korean embassy or consulate before applying.', ['S12']),
            general('A visa does not guarantee entry: the final permission is given at the immigration inspection on arrival.', ['S12']),
          ],
        },
        {
          kind: 'app-links',
          links: [
            { label: 'Visa documents (Document Guide)', to: '/documents#visa' },
            { label: 'Contacts: KEC India and the embassy', to: '/contacts#india' },
          ],
        },
      ],
    },
    {
      id: 'medical',
      title: 'Health and medical papers',
      blocks: [
        { kind: 'requirements', ids: ['U-E09'] },
        {
          kind: 'facts',
          title: 'What the application asked',
          facts: [
            off(
              'Form 6, the Personal Medical Assessment, is submitted with the application. The form says applicants do not need a comprehensive medical examination at that stage.',
              ['S1', 'S7'],
            ),
          ],
        },
        { kind: 'documents', ids: ['form-6'] },
        {
          kind: 'facts',
          title: 'Tuberculosis: general information, not specific to GKS',
          facts: [
            general('The general D-2 visa document list includes a tuberculosis test result “if applicable”.', ['S12']),
            general(
              'At foreigner registration in Korea, a tuberculosis examination confirmation is needed only from applicable people: holders of visas issued before 1 July 2016 who did not have to submit one at an embassy abroad.',
              ['S14'],
            ),
          ],
        },
        {
          kind: 'not-verified',
          id: 'tb-india',
          title: 'Tuberculosis test for Indian nationals',
          text: 'Whether Indian nationals need a tuberculosis test result for the GKS visa is not stated in any source the app could check. Ask the embassy or KEC India, and follow the entry guidelines.',
          ask: ASK_ENTRY,
        },
        {
          kind: 'advice',
          trust: 'platform-guidance',
          items: ['Carry copies of your prescriptions and a short note of your medical history in English, and keep important medicines in your hand luggage.'],
        },
        { kind: 'app-links', links: [{ label: 'Health insurance in Korea (Korea arrival guide)', to: '/arrival#registration' }] },
      ],
    },
    {
      id: 'travel',
      title: 'Travel preparation',
      blocks: [
        {
          kind: 'advice',
          trust: 'platform-guidance',
          title: 'Our advice (not an official list)',
          items: [
            'Do not buy a ticket before you know how NIIED’s airfare is arranged for you.',
            'Keep your passport with the visa, the invitation letter, the admission letter and your apostilled certificates and transcripts in your hand luggage, not in checked baggage.',
            'Save scans of these papers where you can open them from your phone.',
            'Write down the address of your university or language institution and of your housing, in Korean and English, to show at the airport or to a taxi driver.',
            'Plan money for your first weeks in Korea, before the first allowance payment.',
            'Check the plug type and voltage used in Korea, and pack an adapter if your chargers need one.',
            'Check the weather in your city for the month you arrive before you pack.',
          ],
        },
        {
          kind: 'app-links',
          links: [
            { label: 'Korea arrival guide', to: '/arrival' },
            { label: 'Expense planner', to: '/expenses' },
          ],
        },
      ],
    },
  ],
}
