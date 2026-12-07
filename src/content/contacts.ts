import type { Fact, SourceId, Verification } from './model'

/**
 * Official offices an applicant from India may need to contact, with every
 * channel as the source prints it. University GKS offices are in
 * gksu-2027/university-contacts.ts.
 *
 * Checked on 7 December 2026:
 * - Korean Education Centre in India (S27): its website opened; the footer
 *   gives phone, e-mail and address. Its 2027 GKS-U announcement (11 Sep 2026)
 *   and poster give the GKS contact.
 * - Embassy (S20): the site does not open from our research environment; a
 *   web reader opened two of its notice pages, whose footer gives the address,
 *   phone and hours.
 * - NIIED (S1, S5, S2): guideline section VIII and the notice of 2 Dec 2026.
 */

export const CONTACTS_CHECKED = '2026-12-07'

export type ContactKind = 'phone' | 'fax' | 'email' | 'address' | 'website' | 'hours' | 'social'

export interface ContactItem {
  kind: ContactKind
  label: string
  /** As printed by the source (phone numbers with the country code). */
  value: string
  /** A second line, e.g. the address in Korean. */
  valueAlt?: string
  href?: string
  sourceIds: SourceId[]
  verification: Verification
  note?: string
}

export interface OfficialOffice {
  id: 'kec-india' | 'embassy-india' | 'niied'
  name: string
  nameKo?: string
  /** What the office does for applicants. */
  role: string
  items: ContactItem[]
  facts: Fact[]
}

export const KEC_INDIA: OfficialOffice = {
  id: 'kec-india',
  name: 'Korean Education Centre in India (KEC India)',
  nameKo: '인도한국교육원',
  role: 'Handles the Embassy Track first round for India: it announced the 2027 GKS-U in India and posted the first-round results, which included an interview stage. It also runs TOPIK in India. Korea’s Ministry of Education set it up in New Delhi in March 2025, and it works with the Embassy of the Republic of Korea in India.',
  items: [
    {
      kind: 'phone',
      label: 'Phone',
      value: '+91-11-4501-9360',
      href: 'tel:+911145019360',
      sourceIds: ['S5', 'S27'],
      verification: 'confirmed',
      note: 'The Korean guideline (Appendix B) and the centre’s website give the same number (011-4501-9360 within India).',
    },
    {
      kind: 'email',
      label: 'GKS e-mail, as printed in the Korean guideline',
      value: 'ikecgks@kecindia.org',
      href: 'mailto:ikecgks@kecindia.org',
      sourceIds: ['S5'],
      verification: 'single-source',
      note: 'The centre’s own 2027 GKS-U poster prints kecgks@kecindia.org instead (without the first "i"). One of the two may be a misprint; if a message bounces, try the other or the general address.',
    },
    {
      kind: 'email',
      label: 'GKS e-mail, as printed on the centre’s 2027 GKS-U poster',
      value: 'kecgks@kecindia.org',
      href: 'mailto:kecgks@kecindia.org',
      sourceIds: ['S27'],
      verification: 'single-source',
    },
    {
      kind: 'email',
      label: 'General e-mail',
      value: 'kecofficial@kecindia.org',
      href: 'mailto:kecofficial@kecindia.org',
      sourceIds: ['S27'],
      verification: 'single-source',
    },
    {
      kind: 'address',
      label: 'Address',
      value: 'B-3/61, Safdarjung Enclave, New Delhi 110029',
      sourceIds: ['S27', 'S20'],
      verification: 'confirmed',
      note: 'The centre’s website gives this address; in October 2025 the embassy named it as the address for GKS-U applications sent by post (see below).',
    },
    {
      kind: 'website',
      label: 'Website and announcements',
      value: 'kecindia.org',
      href: 'https://kecindia.org/en/newsroom/announcements',
      sourceIds: ['S27'],
      verification: 'confirmed',
    },
    {
      kind: 'social',
      label: 'Instagram',
      value: '@kecindia',
      href: 'https://www.instagram.com/kecindia',
      sourceIds: ['S27'],
      verification: 'single-source',
      note: 'Linked from the centre’s website.',
    },
  ],
  facts: [
    {
      text: 'The Korean guideline’s list of offices (Appendix B, revised file) names the Korean Education Centre in India as India’s office for the 2027 GKS-U. The English guideline’s list still names the Embassy of the Republic of Korea in India.',
      trust: 'official',
      verification: 'confirmed-ko',
      sourceIds: ['S5', 'S1'],
      year: '2027 GKS-U',
      note: 'The first edition of both guidelines (8 September 2026) named the Embassy; NIIED changed the Korean file, not the English one.',
    },
    {
      text: 'On 11 September 2026 the centre announced the 2027 GKS-U in India: apply online on Study in Korea by 30 September 2026; offline applications were not accepted; selected candidates would be contacted individually; later announcements would appear on both the embassy’s and the centre’s websites.',
      trust: 'official',
      verification: 'single-source',
      sourceIds: ['S27'],
      year: '2027 GKS-U',
    },
    {
      text: 'On 15 October 2026 the centre posted the candidates who passed India’s first round and interview stage, with reserve candidates who are offered a place if another candidate withdraws. It asked all applicants to check their e-mail, including spam folders.',
      trust: 'official',
      verification: 'single-source',
      sourceIds: ['S27'],
      year: '2027 GKS-U',
    },
    {
      text: 'In the 2026 GKS-U cycle the online system was suspended after a fire at Korea’s National Information Resources Service, and applications moved to paper. The embassy then asked applicants in India to send GKS-U applications to the centre at B-3/61, Safdarjung Enclave, New Delhi 110029 (notice of 6 October 2025).',
      trust: 'official',
      verification: 'historical',
      sourceIds: ['S20'],
      year: '2026 GKS-U',
    },
  ],
}

export const EMBASSY_INDIA: OfficialOffice = {
  id: 'embassy-india',
  name: 'Embassy of the Republic of Korea in India',
  nameKo: '주인도 대한민국 대사관',
  role: 'The office listed for India in the English guideline. The Korean Education Centre in India works with it, and GKS announcements also appear on the embassy’s notice board.',
  items: [
    {
      kind: 'phone',
      label: 'Phone',
      value: '+91-11-4200-7000',
      href: 'tel:+911142007000',
      sourceIds: ['S1', 'S20'],
      verification: 'confirmed',
      note: 'Given in the English guideline (Appendix B) and on the embassy website.',
    },
    {
      kind: 'fax',
      label: 'Fax',
      value: '+91-11-2688-4840',
      sourceIds: ['S1'],
      verification: 'single-source',
    },
    {
      kind: 'email',
      label: 'E-mail',
      value: 'india@mofa.go.kr',
      href: 'mailto:india@mofa.go.kr',
      sourceIds: ['S1'],
      verification: 'single-source',
    },
    {
      kind: 'address',
      label: 'Address',
      value: '9 Chandragupta Marg, Chanakyapuri Extension, New Delhi 110021',
      sourceIds: ['S20'],
      verification: 'single-source',
      note: 'From the footer of the embassy’s website, read through a web reader on 7 December 2026 (the site does not open from our research environment). Confirm before visiting.',
    },
    {
      kind: 'hours',
      label: 'Hours',
      value: '9 AM – 12:30 PM and 2 – 5 PM, Monday to Friday',
      sourceIds: ['S20'],
      verification: 'single-source',
      note: 'As shown on the embassy’s website on 7 December 2026. Holidays are not listed there; check before visiting.',
    },
    {
      kind: 'website',
      label: 'Notice board (GKS announcements)',
      value: 'overseas.mofa.go.kr/in-en',
      href: 'https://overseas.mofa.go.kr/in-en/brd/m_22090/list.do',
      sourceIds: ['S20', 'S27'],
      verification: 'single-source',
      note: 'The address the centre’s 2027 GKS-U poster gives for the embassy. The site may not open from every network.',
    },
  ],
  facts: [],
}

export const NIIED_CONTACT: OfficialOffice = {
  id: 'niied',
  name: 'NIIED, Global Korea Scholarship team',
  nameKo: '국립국제교육원 국제장학센터',
  role: 'Runs GKS in Korea: second-round selection, final results, placement and the scholarship itself.',
  items: [
    {
      kind: 'email',
      label: 'Questions',
      value: 'gksniied@korea.kr',
      href: 'mailto:gksniied@korea.kr',
      sourceIds: ['S1', 'S5', 'S2'],
      verification: 'confirmed',
    },
    {
      kind: 'email',
      label: 'Documents only (2027 GKS-U candidates)',
      value: 'gksselection@korea.kr',
      href: 'mailto:gksselection@korea.kr',
      sourceIds: ['S2'],
      verification: 'single-source',
      note: 'For TOPIK certificates, withdrawals and changes of contact details, with your Candidate ID in the subject line. Questions sent here are not answered and no receipts are sent; attach files directly (no Google Drive or other links).',
    },
    {
      kind: 'address',
      label: 'Postal address',
      value: 'GKS Team, NIIED (Selection department of 2027 GKS-U), 191, Jeongjail-ro, Bundang-gu, Seongnam-si, Gyeonggi-do (13557), Republic of Korea',
      valueAlt: '(우) 13557 경기도 성남시 분당구 정자일로 191, 국립국제교육원 국제장학팀',
      sourceIds: ['S1', 'S5'],
      verification: 'confirmed',
    },
    {
      kind: 'website',
      label: 'GKS notice board (Study in Korea)',
      value: 'studyinkorea.go.kr',
      href: 'https://www.studyinkorea.go.kr/ko/notice/scholarshipsList.do?bbsId=BBSMSTR_000000000461&boardSort=3',
      sourceIds: ['S4'],
      verification: 'confirmed',
    },
  ],
  facts: [],
}

export const OFFICIAL_OFFICES: OfficialOffice[] = [KEC_INDIA, EMBASSY_INDIA, NIIED_CONTACT]
