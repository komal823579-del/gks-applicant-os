import type { Source, SourceId } from './types'

const ACCESSED = '2026-12-06'

/**
 * Every source used by the app. Guideline PDFs are NIIED documents; where the
 * official portal could not be reached directly, we link the copy re-published by
 * a government body or a GKS host university and say so in `note`.
 */
export const SOURCES: Source[] = [
  {
    id: 'sik',
    short: 'Study in Korea (official)',
    title: 'Study in Korea — Global Korea Scholarship',
    publisher: 'NIIED (National Institute for International Education), Ministry of Education, Republic of Korea',
    url: 'https://www.studyinkorea.go.kr/en_US/plan/scholarship.do',
    kind: 'official-site',
    note: 'The official GKS portal. Guidelines, forms, the University Information file and all result announcements are posted on its GKS notice board. Online applications are submitted here.',
    accessed: ACCESSED,
  },
  {
    id: 'gksu27-en',
    short: '2027 GKS-U guideline',
    title: '2027 Global Korea Scholarship Application Guidelines for Undergraduate Degrees (English)',
    publisher: 'NIIED — copy re-published by the Korean Education Center in Mexico',
    url: 'https://kecmx.net/wp-content/uploads/2026/09/2027-GKS-U-Application-Guidelines-English.pdf',
    kind: 'guideline',
    note: 'Unmodified NIIED guideline PDF. Cross-checked against the Korean-language edition and the copy hosted by Ewha Womans University.',
    accessed: ACCESSED,
  },
  {
    id: 'gksu27-ko',
    short: '2027 GKS-U guideline (Korean)',
    title: '2027 GKS Application Guidelines for Undergraduate Degrees (Korean edition)',
    publisher: 'NIIED — copy re-published by the Korean Education Center in Mexico',
    url: 'https://kecmx.net/wp-content/uploads/2026/09/2027-GKS-U-Application-Guidelines-Korean.pdf',
    kind: 'guideline',
    note: 'Used to confirm figures where the English table layout is hard to read (e.g. allowance amounts, quotas).',
    accessed: ACCESSED,
  },
  {
    id: 'gksu27-ewha',
    short: '2027 GKS-U guideline (Ewha copy)',
    title: '2027 Global Korea Scholarship Application Guidelines for Undergraduate Degrees (English)',
    publisher: 'NIIED — copy hosted by Ewha Womans University, Office of International Student Affairs',
    url: 'https://isa.ewha.ac.kr/sites/oisa/contents/images/2026/09/20260910_114730397_72854.pdf',
    kind: 'guideline',
    accessed: ACCESSED,
  },
  {
    id: 'notice-bd-u27',
    short: 'Embassy notice (Bangladesh)',
    title: '[New Notice] 2027 Global Korea Scholarship (GKS) for Undergraduate Degrees (15–30 Sep.)',
    publisher: 'Embassy of the Republic of Korea in Bangladesh',
    url: 'https://www.mofa.go.kr/bd-en/brd/m_2124/view.do?seq=760106',
    kind: 'notice',
    accessed: ACCESSED,
  },
  {
    id: 'gksu27-forms',
    short: '2027 GKS-U forms',
    title: '2027 Global Korea Scholarship Undergraduate Degree Program Application (Forms 1–7)',
    publisher: 'NIIED — forms re-published by the Embassy of the Republic of Korea in Laos',
    url: 'https://www.mofa.go.kr/la-en/brd/m_1889/down.do?brd_id=15973&seq=760077&data_tp=A&file_seq=1',
    kind: 'guideline',
    accessed: ACCESSED,
  },
  {
    id: 'notice-kh-u26',
    short: 'Embassy notice (Cambodia)',
    title: '[Offline Submission Required] Re-Announcement of 2026 GKS-U Embassy Track Application',
    publisher: 'Embassy of the Republic of Korea in Cambodia',
    url: 'https://www.mofa.go.kr/kh-en/brd/m_25856/view.do?seq=71',
    kind: 'notice',
    note: 'Example of an embassy adding country-specific submission steps on top of the NIIED guideline.',
    accessed: ACCESSED,
  },
  {
    id: 'notice-ca-u27',
    short: 'Embassy notice (Canada)',
    title: '2027 Global Korea Scholarship Application Guidelines for Undergraduate Degrees',
    publisher: 'Embassy of the Republic of Korea in Canada',
    url: 'https://www.mofa.go.kr/ca-en/brd/m_5231/view.do?seq=761813',
    kind: 'notice',
    accessed: ACCESSED,
  },
  {
    id: 'gksg26-en',
    short: '2026 GKS-G guideline',
    title: '2026 Global Korea Scholarship Application Guidelines for Graduate Degrees (English)',
    publisher: 'NIIED — copy re-published by the Italian Ministry of Foreign Affairs',
    url: 'https://www.esteri.it/wp-content/uploads/2026/02/2026-GKS-G-Application-Guidelines-English.pdf',
    kind: 'guideline',
    note: 'Latest published graduate guideline. The 2027 graduate guideline had not been published when this content was verified.',
    accessed: ACCESSED,
  },
  {
    id: 'gksg26-inu',
    short: '2026 GKS-G guideline (INU copy)',
    title: '2026 Global Korea Scholarship Application Guidelines for Graduate Degrees (English)',
    publisher: 'NIIED — copy hosted by Incheon National University',
    url: 'https://isc.inu.ac.kr/sites/isc/files/2026%20GKS-G%20Application%20Guidelines%20(English).pdf',
    kind: 'guideline',
    accessed: ACCESSED,
  },
  {
    id: 'gksg26-faq',
    short: '2026 GKS-G FAQ',
    title: '2026 GKS-G Application FAQs (Appendix E of the guideline)',
    publisher: 'NIIED — copy hosted by Keimyung University',
    url: 'https://che.kmu.ac.kr/sites/gs/files/GKS/2026/2026GKSFAQ.pdf',
    kind: 'guideline',
    accessed: ACCESSED,
  },
  {
    id: 'gksg26-pnu',
    short: 'PNU 2026 GKS-G guide',
    title: '2026 GKS Guidelines for Graduate — University Track (General / R-GKS / Research / R&D / Global Network)',
    publisher: 'Pusan National University',
    url: 'https://international.pusan.ac.kr/bbs/international/2089/1446495/download.do',
    kind: 'university',
    accessed: ACCESSED,
  },
  {
    id: 'notice-bd-g26',
    short: 'Embassy notice (Bangladesh)',
    title: '2026 Global Korea Scholarship (GKS) for Graduate Degrees (Online Application: 12–25 Feb.)',
    publisher: 'Embassy of the Republic of Korea in Bangladesh',
    url: 'https://www.mofa.go.kr/bd-en/brd/m_2124/view.do?seq=760090',
    kind: 'notice',
    accessed: ACCESSED,
  },
  {
    id: 'gks-regs',
    short: 'GKS regulations',
    title: 'Regulations for Global Korea Scholarship Recipients (amended February 2025)',
    publisher: 'NIIED — copy hosted by Chungbuk National University',
    url: 'https://oia.cbnu.ac.kr/static/templates/default/home/download/gks_download_file1.pdf',
    kind: 'regulation',
    note: 'Rules that apply after you arrive. NIIED amends these from time to time; your university GKS office has the current version.',
    accessed: ACCESSED,
  },
  {
    id: 'sik-arc',
    short: 'Study in Korea: registration',
    title: 'Alien (foreigner) registration',
    publisher: 'Study in Korea (NIIED)',
    url: 'https://www.studyinkorea.go.kr/ko/study/ForeignAlien.do',
    kind: 'official-site',
    accessed: ACCESSED,
  },
  {
    id: 'hikorea',
    short: 'HiKorea (Immigration)',
    title: 'HiKorea — e-Government for Foreigners',
    publisher: 'Korea Immigration Service, Ministry of Justice',
    url: 'https://www.hikorea.go.kr',
    kind: 'official-site',
    accessed: ACCESSED,
  },
  {
    id: 'nhis-snu',
    short: 'SNU: health insurance',
    title: 'National Health Insurance for international students',
    publisher: 'Seoul National University, Office of Global Affairs',
    url: 'https://oga.snu.ac.kr/isss/immigration/national-health-insurance/',
    kind: 'university',
    accessed: ACCESSED,
  },
]

const byId = new Map(SOURCES.map((s) => [s.id, s]))

export function getSource(id: SourceId): Source {
  const source = byId.get(id)
  if (!source) throw new Error(`Unknown source id: ${id}`)
  return source
}

export function hasSource(id: SourceId): boolean {
  return byId.has(id)
}
