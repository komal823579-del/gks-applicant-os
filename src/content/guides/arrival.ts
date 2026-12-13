import type { Fact, SourceId } from '../model'
import { BOOK_2024, BOOK_2024_INFO, CURRENT, type LifeGuidePage, type Phrase } from './life-guide'

/**
 * Korea Arrival Guide (PRD §6.18; E-content-plan rows R14 and 6.18).
 * Official steps come from Study in Korea (S13 airport, S14 residence, S32
 * living in Korea), HiKorea (S24) and the 2024 GKS Orientation Book (S10,
 * always labelled with its edition). Rules kept as records (P-01–P-11,
 * U-L01, U-L02, U-B05, U-S09) are shown from those records. Practical tips and
 * the basic-Korean list are our own advice, kept in separate blocks. No prices.
 */

export const ARRIVAL_CHECKED = '2026-12-13'

/** Study in Korea and HiKorea: current immigration and living information, one official page each. */
const cur = (text: string, sourceIds: SourceId[], extra: Partial<Fact> = {}): Fact => ({
  text,
  trust: 'official',
  verification: 'single-source',
  sourceIds,
  year: CURRENT,
  ...extra,
})

/** The 2024 GKS Orientation Book (S10): rules for scholars. */
const book = (text: string, extra: Partial<Fact> = {}): Fact => ({
  text,
  trust: 'official',
  verification: 'single-source',
  sourceIds: ['S10'],
  year: BOOK_2024,
  ...extra,
})

/** The 2024 GKS Orientation Book (S10): numbers and services it lists. */
const bookInfo = (text: string, extra: Partial<Fact> = {}): Fact => book(text, { year: BOOK_2024_INFO, ...extra })

/**
 * A few common phrases, written in Hangul with a simple romanisation (Revised
 * Romanization of the pronunciation). Our own selection; listed in the
 * research notes for a check by a Korean speaker.
 */
export const BASIC_KOREAN: Phrase[] = [
  { korean: '안녕하세요', romanisation: 'annyeonghaseyo', english: 'Hello' },
  { korean: '감사합니다', romanisation: 'gamsahamnida', english: 'Thank you' },
  { korean: '죄송합니다', romanisation: 'joesonghamnida', english: 'I am sorry' },
  { korean: '저기요', romanisation: 'jeogiyo', english: 'Excuse me (to get someone’s attention)' },
  { korean: '네 / 아니요', romanisation: 'ne / aniyo', english: 'Yes / No' },
  { korean: '이거 얼마예요?', romanisation: 'igeo eolmayeyo?', english: 'How much is this?' },
  { korean: '화장실이 어디예요?', romanisation: 'hwajangsiri eodiyeyo?', english: 'Where is the toilet?' },
  { korean: '한국어를 잘 못해요', romanisation: 'hangugeoreul jal motaeyo', english: 'I do not speak Korean well' },
  { korean: '영어 할 수 있어요?', romanisation: 'yeongeo hal su isseoyo?', english: 'Can you speak English?' },
  { korean: '천천히 말해 주세요', romanisation: 'cheoncheonhi malhae juseyo', english: 'Please speak slowly' },
  { korean: '여기로 가 주세요', romanisation: 'yeogiro ga juseyo', english: 'Please take me here (showing an address to a taxi driver)' },
  { korean: '도와주세요', romanisation: 'dowajuseyo', english: 'Please help me' },
]

export const ARRIVAL: LifeGuidePage = {
  id: 'arrival',
  title: 'Korea arrival',
  category: 'arrival',
  summary:
    'Official steps for your first weeks in Korea, with their sources: the airport, foreigner registration, health insurance, a bank account, a phone, emergency numbers and the GKS rules for scholars. Practical tips are marked as our advice.',
  applicableYear: 'Current rules; GKS rules from the 2024 orientation book',
  sourceIds: ['S13', 'S14', 'S32', 'S24', 'S10', 'S1', 'S5'],
  lastVerified: ARRIVAL_CHECKED,
  sections: [
    {
      id: 'before-departure',
      title: 'Before departure',
      blocks: [
        { kind: 'requirements', ids: ['U-S09'] },
        { kind: 'documents', title: 'Bring to Korea', ids: ['extra-graduation-copies'] },
        {
          kind: 'app-links',
          title: 'In the After selection guide',
          links: [
            { label: 'Before departure: airfare and allowance', to: '/after-selection#pre-departure' },
            { label: 'Visa: what is and is not published', to: '/after-selection#visa' },
            { label: 'Health and medical papers', to: '/after-selection#medical' },
          ],
        },
        {
          kind: 'advice',
          trust: 'platform-guidance',
          items: [
            'Keep in your hand luggage: your passport with the visa, the invitation letter and entry guidelines (printed), the admission letter, your apostilled certificates and a few passport-size photos for foreigner registration.',
            'Have the address of your university or housing written in Korean.',
            'Give your family your flight details and tell them how to reach you in Korea.',
            'Download a map app that works in Korea and a translation app before you fly.',
          ],
        },
      ],
    },
    {
      id: 'airport',
      title: 'At the airport',
      blocks: [
        { kind: 'requirements', ids: ['P-11'] },
        {
          kind: 'facts',
          title: 'Customs declaration online',
          facts: [
            cur(
              'The online customs declaration ends with a QR code: enter your details and what you declare, generate the QR code and scan it at the automated inspection kiosk.',
              ['S13'],
            ),
          ],
        },
        {
          kind: 'advice',
          trust: 'platform-guidance',
          items: ['Keep your passport and entry papers at hand until you have passed immigration and customs.'],
        },
      ],
    },
    {
      id: 'transport',
      title: 'From the airport',
      blocks: [
        {
          kind: 'facts',
          title: 'Incheon International Airport',
          facts: [
            cur('When you book public transport from Incheon Airport, allow 1–2 hours after landing for immigration.', ['S13']),
            cur('Incheon Airport is served by airport buses, the Airport Railroad and taxis.', ['S13']),
            cur('Use the designated taxi stands: unfair charges by unauthorised taxis (for example call vans) happen often.', ['S13']),
            cur('Questions: Incheon International Airport Customer Service Center, 1577-2600. Airport Railroad Customer Service, 1599-7788.', ['S13']),
          ],
        },
        {
          kind: 'advice',
          trust: 'platform-guidance',
          items: [
            'Ask your university or language institution how to reach it from the airport and when you can move in, before you book anything.',
            'If you land at another airport, check that airport’s own transport information.',
            'Buses and the subway in Korean cities take rechargeable transport cards, sold and topped up at convenience stores and subway stations.',
            'Check before you travel that your map app gives public transport directions in Korea; map apps made in Korea are widely used there.',
          ],
        },
      ],
    },
    {
      id: 'university',
      title: 'University and GKS office',
      blocks: [
        { kind: 'requirements', ids: ['U-L01'] },
        {
          kind: 'facts',
          title: 'From the 2024 orientation book',
          facts: [
            book('Report any change of your address or contact details to your university at once, and stay reachable by the university’s GKS staff at all times.'),
            book('The GKS certificate needed for foreigner registration is issued by your language institution or university: ask your GKS programme manager there, not NIIED.'),
          ],
        },
        {
          kind: 'advice',
          trust: 'platform-guidance',
          items: [
            'Find the GKS office or international office in your first days and ask what to do first: registration, housing, timetable and documents.',
            'Save the contact details of your GKS coordinator.',
          ],
        },
      ],
    },
    {
      id: 'dormitory',
      title: 'Housing',
      blocks: [
        {
          kind: 'facts',
          title: 'Dormitories and private housing',
          facts: [
            cur('Most universities run their own dormitories. Admission conditions and costs vary by university, so ask your university’s dormitory office.', ['S32']),
            cur('Dormitories are shared living spaces: privacy is limited and strict living rules apply.', ['S32']),
            cur('For private housing, Study in Korea recommends seeing the place in person before you sign a lease, not relying only on online information.', ['S32']),
          ],
        },
        { kind: 'requirements', ids: ['U-B05'] },
        {
          kind: 'advice',
          trust: 'platform-guidance',
          items: [
            'Ask your university whether you have a dormitory place, the move-in date and what to bring, such as bedding.',
            'Keep your dormitory confirmation or housing contract: foreigner registration asks for proof of where you live.',
            'Learn the dormitory rules in your first days.',
          ],
        },
      ],
    },
    {
      id: 'registration',
      title: 'Registration and health insurance',
      blocks: [
        { kind: 'requirements', ids: ['P-01', 'P-02', 'P-08'] },
        {
          kind: 'facts',
          title: 'Registration details',
          facts: [
            cur(
              'Report a new address at the immigration office (or foreigner management office) responsible for your new address, or at the township or municipality office there.',
              ['S14'],
            ),
            book(
              'For GKS scholars the 2024 book lists: a certificate of enrolment and a GKS certificate (both from the language institution or university), the passport, a 3.5 × 4.5 cm photo and the fee.',
            ),
            book('GKS scholars must carry the registration card at all times.'),
          ],
        },
        {
          kind: 'facts',
          title: 'Health insurance for GKS scholars',
          facts: [
            book(
              'Until National Health Insurance starts, scholars are enrolled in private insurance for illness, injury and accidents, arranged with the university’s help. Premiums, national and private, are paid by the scholar out of the monthly allowance; the university explains the details.',
            ),
            book('The premium for the next month is due by the 25th of each month. Not paying on time can bring disadvantages such as restrictions on visa extension.'),
            book('A scholar enrolled in National Health Insurance who leaves Korea for more than a month loses the insurance and must obtain it again.'),
          ],
        },
        { kind: 'links', title: 'Official portal', links: [{ label: 'HiKorea (immigration portal)', href: 'https://www.hikorea.go.kr', sourceId: 'S24' }] },
        {
          kind: 'advice',
          trust: 'platform-guidance',
          items: [
            'Start soon after you arrive: you need the registration card for a postpaid phone plan and, under the 2024 rules, for the bank account that receives the allowance.',
            'Ask your university which papers it issues for the application, and how scholars there usually apply.',
          ],
        },
      ],
    },
    {
      id: 'banking',
      title: 'Bank account',
      blocks: [
        { kind: 'requirements', ids: ['P-09', 'P-03'] },
        {
          kind: 'facts',
          title: 'For GKS scholars',
          facts: [book('Scholars open an account at a Korean bank with the help of the language institution or university, after receiving the registration card.')],
        },
        {
          kind: 'advice',
          trust: 'platform-guidance',
          items: [
            'Take your passport and registration card, and ask about a debit card and internet or mobile banking.',
            'Ask your university when the first allowance payment is made, and keep enough money until then.',
          ],
        },
      ],
    },
    {
      id: 'sim',
      title: 'Mobile phone (SIM)',
      blocks: [
        { kind: 'requirements', ids: ['P-10'] },
        {
          kind: 'facts',
          title: 'Help in English',
          facts: [cur('Customer service numbers with foreign-language support: SKT 080-011-6000, KT 080-448-0100, LG U+ 1544-0010.', ['S32'])],
        },
        {
          kind: 'advice',
          trust: 'platform-guidance',
          items: [
            'Until your registration card is issued, a prepaid plan (with your passport) gives you a Korean number.',
            'A Korean number helps with banking, deliveries and university messages: many services send verification codes by text message.',
          ],
        },
      ],
    },
    {
      id: 'orientation',
      title: 'Campus orientation',
      blocks: [
        {
          kind: 'facts',
          facts: [
            bookInfo(
              'The latest GKS Orientation Book found is the 2024 edition. It covers studies, immigration and life in Korea, part-time work, warnings and loss of the scholarship, crime prevention and disaster safety.',
            ),
          ],
        },
        {
          kind: 'not-verified',
          id: 'orientation-2027',
          title: 'Orientation for 2027 scholars',
          text: 'No date or programme for an orientation of 2027 GKS-U scholars had been published by 13 December 2026. Ask your university or language institution about its own orientation.',
          ask: [
            { label: 'University GKS offices', to: '/contacts#universities' },
            { label: 'NIIED', to: '/contacts#niied' },
          ],
        },
        {
          kind: 'advice',
          trust: 'platform-guidance',
          items: [
            'Go to every orientation session you are invited to, take notes and ask about attendance, TOPIK and the allowance.',
            'Keep the orientation material: it explains rules that the guideline does not.',
          ],
        },
      ],
    },
    {
      id: 'gks-rules',
      title: 'GKS rules for scholars',
      blocks: [
        { kind: 'requirements', ids: ['U-L02', 'P-04', 'P-05', 'P-06', 'P-07'] },
        {
          kind: 'facts',
          title: 'Leaving Korea: details',
          facts: [
            book(
              'During the language programme’s vacation, travel abroad is allowed within the vacation set by the language institution, for up to four weeks, if it does not disrupt the course or the move to the degree.',
              {
                verification: 'confirmed-ko',
                note: 'One English passage of the book says the vacation designated by the university; its Korean text, and the English text of the GKS regulations (Article 15), say the language institution. The app follows the Korean.',
              },
            ),
            book(
              'Apply at least seven days before you leave: to the language institution during the language programme, to the university during the degree. In an emergency, such as a death in the family, you may apply up to the day of departure.',
              {
                verification: 'confirmed-ko',
                note: 'The English text of Article 15 names the Korean language institution as the approver for degree students too; the Korean text names the head of the university. The app follows the Korean.',
              },
            ),
            book('Vacation dates are those announced on the university (or language institution) website. Return to Korea by the day before the semester starts.'),
            book('Within seven days of your return, report it to your university (or language institution) with a certificate of entry and exit.'),
            book(
              'For the allowance, days abroad count as follows: during the degree, days beyond 30 per semester are not counted as days in Korea; during the language programme, no day abroad is counted, nor is any day of unapproved absence from class.',
            ),
          ],
        },
      ],
    },
    {
      id: 'basic-korean',
      title: 'Basic Korean',
      blocks: [
        { kind: 'phrases', trust: 'platform-guidance', title: 'Everyday phrases (our selection)', phrases: BASIC_KOREAN },
        {
          kind: 'advice',
          trust: 'platform-guidance',
          items: [
            'Learn Hangul, the Korean alphabet, first: it makes signs, menus and maps much easier.',
            'Polite forms ending in -yo or -nida, as above, are safe with people you do not know.',
          ],
        },
      ],
    },
    {
      id: 'emergency',
      title: 'Emergency numbers',
      blocks: [
        {
          kind: 'facts',
          title: 'Numbers to save',
          facts: [
            cur('112: police. Through 112, the National Police Agency also offers interpretation for foreign crime victims.', ['S32']),
            bookInfo('119: fire, rescue and emergency medical help.', {
              note: 'The book’s English says “Fire, Rescue, and Emergency Report”; its Korean says 화재, 구조, 구급 (fire, rescue, emergency medical help). The wording here is our translation of the Korean.',
            }),
            bookInfo('110: counselling line for questions and complaints about public services. The book lists it apart from the emergency numbers 112 and 119.', {
              note: 'The book’s English says “Counseling 110”; its Korean says 민원상담 (civil complaints counselling). The wording here is our translation.',
            }),
            cur('182: Police Civil Service Call Center. Study in Korea also lists it as the Foreign Resident Hotline.', ['S32'], {
              note: 'The 2024 GKS Orientation Book describes 182 as “General and unurgent” in English and as missing persons and crime counselling (실종, 범죄상담) in Korean.',
            }),
            cur('1345: Immigration Contact Center, Monday to Friday 09:00–22:00, not on public holidays; calls are charged. From abroad: +82-2-1345.', ['S24'], {
              note: 'The 2024 GKS Orientation Book says the centre answers in 20 languages, 09:00–22:00.',
            }),
            bookInfo(
              'When you call 112, describe where you are and what is happening. If you cannot explain the exact place or cannot make a call, you can report with the “112 Emergency Call” app.',
            ),
            cur('E-GEN, the Central Emergency Medical Center’s portal, lists hospitals and pharmacies open at weekends and on public holidays.', ['S32']),
          ],
        },
        {
          kind: 'advice',
          trust: 'platform-guidance',
          items: [
            'Save these numbers in your phone now.',
            'Keep your address in Korean on your phone, so that you can give it quickly.',
            'Tell your university’s GKS office about any emergency that affects your studies or travel.',
          ],
        },
      ],
    },
    {
      id: 'first-week',
      title: 'Your first week',
      blocks: [
        {
          kind: 'advice',
          trust: 'platform-guidance',
          title: 'Our advice: a first-week list',
          items: [
            'Tell your family you have arrived.',
            'Go to the GKS or international office as your university asks, and settle into your housing.',
            'Get a Korean phone number: a prepaid plan works with your passport.',
            'Learn the way between your housing, your classes, the nearest bank and a clinic or hospital.',
            'Ask which papers you need for foreigner registration and when to apply.',
            'Keep your passport safe, and carry a copy of your documents.',
          ],
        },
      ],
    },
    {
      id: 'first-month',
      title: 'Your first month',
      blocks: [
        {
          kind: 'advice',
          trust: 'platform-guidance',
          title: 'Our advice: a first-month list',
          items: [
            'Apply for foreigner registration well before the 90-day limit.',
            'Open your bank account once the registration card is issued, and give the details to your university as it asks.',
            'Check that your health insurance card arrives at your address in Korea; if it does not, ask your university.',
            'If you move, remember the 15-day limit for reporting your new address.',
            'Keep a simple budget from the first month, before the costs of housing and insurance add up.',
            'Plan your TOPIK study from the start of the language programme.',
          ],
        },
        {
          kind: 'app-links',
          links: [
            { label: 'Checklist: arrival', to: '/checklist?stage=arrival' },
            { label: 'Expense planner', to: '/expenses' },
          ],
        },
      ],
    },
  ],
}
