import { kstAt, kstDay, kstMonth, kstPeriod } from '../kst'
import type { TimelineEvent } from '../model'
import { noticeUrl } from '../sources'

/**
 * 2027 GKS-U official timeline (PRD §6.5, current-year layer), from the
 * guideline (S1, checked against the Korean text S5) and NIIED's notice of
 * 2 December 2026 (S2). All times are Korea Standard Time. Past steps stay in
 * the list as history; the page never presents them as open deadlines.
 * Matches docs/research/A-process-map.md §2–3.
 */

type Draft = Omit<TimelineEvent, 'program' | 'year' | 'layer' | 'verification'> & Partial<TimelineEvent>

const e = (d: Draft): TimelineEvent => ({ program: 'gks-u', year: 2027, layer: 'current', verification: 'confirmed', ...d })

export const GKSU_2027_TIMELINE: TimelineEvent[] = [
  e({
    id: 'u27-guideline',
    phase: 'announcement',
    title: 'Guideline published',
    date: kstDay('2026-09-09', '9 September 2026'),
    track: 'all',
    detail:
      'NIIED posted the 2027 guideline, the application forms and the University Information files on Study in Korea. The English file was revised soon after (version "0914"); only the official file is used here.',
    noticeUrl: noticeUrl(4522),
    sourceIds: ['S1', 'S5'],
  }),
  e({
    id: 'u27-embassy-application',
    phase: 'application',
    title: 'Embassy Track online application',
    date: kstPeriod({ ymd: '2026-09-15', hhmm: '11:00' }, { ymd: '2026-09-30', hhmm: '18:00' }, '15 September 2026, 11:00 – 30 September 2026, 18:00'),
    track: 'embassy',
    detail: 'Online on Study in Korea: forms filled in on the site, certificates and the recommendation letter uploaded as scans.',
    sourceIds: ['S1', 'S5'],
  }),
  e({
    id: 'u27-university-application',
    phase: 'application',
    title: 'University Track applications',
    date: kstPeriod({ ymd: '2026-09-01' }, { ymd: '2026-11-30' }, 'September–November 2026, by each university’s own dates', 'month'),
    track: 'university',
    detail: 'Each university set its own period and method (post, in person or e-mail). The universities’ plans are listed under "Universities" below.',
    sourceIds: ['S1', 'S3'],
    verification: 'varies',
  }),
  e({
    id: 'u27-embassy-round1',
    phase: 'first-round',
    title: '1st-round results (embassies)',
    date: kstDay('2026-10-16', 'By Friday 16 October 2026'),
    track: 'embassy',
    detail: 'Each embassy ran its own first round and told applicants individually; results also appeared on My Page. Interview format and dates were set by each embassy.',
    sourceIds: ['S1', 'S5'],
  }),
  e({
    id: 'u27-embassy-originals',
    phase: 'first-round',
    title: 'Original documents reach NIIED (Embassy Track)',
    date: kstDay('2026-10-30', 'By 30 October 2026'),
    track: 'embassy',
    who: '1st-round passers',
    detail:
      'Passers sent signed forms, the original recommendation letter and apostilled certificates to their embassy, by the embassy’s own deadline, so that they reached NIIED by this date.',
    sourceIds: ['S1', 'S5'],
  }),
  e({
    id: 'u27-university-round1',
    phase: 'first-round',
    title: '1st-round results (universities)',
    date: kstDay('2026-11-13', 'By Friday 13 November 2026 (tentative; each university differs)'),
    track: 'university',
    tentative: true,
    detail:
      'The Korean guideline gives “by 13 November (Friday)”, tentative, with each university telling its own applicants; the English text says "in November". Each university told its applicants directly.',
    sourceIds: ['S5', 'S1', 'S3'],
    verification: 'confirmed-ko',
  }),
  e({
    id: 'u27-university-documents',
    phase: 'first-round',
    title: 'Recommended applications reach NIIED (University Track)',
    date: kstDay('2026-11-30', 'By 30 November 2026'),
    track: 'university',
    sourceIds: ['S1', 'S5'],
  }),
  e({
    id: 'u27-embassy-round2',
    phase: 'later-rounds',
    title: '2nd-round results (NIIED, Embassy Track)',
    date: kstDay('2026-12-02', '2 December 2026'),
    track: 'embassy',
    updatedByNotice: 'The guideline said "within November"; NIIED published the results on 2 December 2026.',
    noticeUrl: noticeUrl(4546),
    sourceIds: ['S2', 'S1'],
  }),
  e({
    id: 'u27-embassy-round3',
    phase: 'later-rounds',
    title: '3rd round: universities evaluate Embassy Track candidates',
    date: kstPeriod({ ymd: '2026-12-02' }, { ymd: '2026-12-23', hhmm: '18:00' }, 'Until 23 December 2026, 18:00'),
    track: 'embassy',
    detail:
      'Universities may e-mail or call candidates, ask for extra documents or hold an interview. Reply by their deadlines; ignoring NIIED e-mails can be treated as withdrawal.',
    sourceIds: ['S2', 'S1'],
  }),
  e({
    id: 'u27-embassy-round3-results',
    phase: 'later-rounds',
    title: '3rd-round results (universities)',
    date: kstAt('2026-12-24', '10:00', '24 December 2026, 10:00 (tentative)'),
    track: 'embassy',
    tentative: true,
    updatedByNotice: 'The guideline said "by 23 December, 18:00"; the notice of 2 December 2026 moved the announcement to 24 December, 10:00 (tentative).',
    sourceIds: ['S2', 'S1'],
  }),
  e({
    id: 'u27-topik-certificate',
    phase: 'post-selection',
    title: 'Send a new TOPIK 5 or 6 certificate',
    date: kstDay('2026-12-24', 'By Thursday 24 December 2026'),
    track: 'all',
    who: 'Candidates with TOPIK 5 or 6 not yet reported to NIIED',
    detail:
      'E-mail a scanned copy to gksselection@korea.kr as one PDF under 5 MB named "[Candidate ID]-TOPIK", with the same subject line. Valid tests: TOPIK PBT 96th–109th, IBT 4th–16th. TOPIK 5 or 6 means going straight to the degree programme in March 2027.',
    sourceIds: ['S2', 'S1'],
  }),
  e({
    id: 'u27-final-choice',
    phase: 'post-selection',
    title: 'Choose your final university on My Page',
    date: kstAt('2026-12-29', '18:00', 'By Tuesday 29 December 2026, 18:00'),
    track: 'embassy',
    who: 'Candidates accepted in the 3rd round',
    detail: 'Choose one of the universities that accepted you. The choice cannot be changed.',
    sourceIds: ['S2', 'S1'],
  }),
  e({
    id: 'u27-graduation-documents',
    phase: 'post-selection',
    title: 'Final graduation documents to NIIED',
    date: kstDay('2026-12-31', 'By Thursday 31 December 2026'),
    track: 'all',
    who: 'Candidates who applied with a certificate of expected graduation or a provisional certificate',
    detail:
      'The official graduation certificate and final transcript, apostilled or consular-confirmed. Embassy Track: by post to NIIED, with your Candidate ID on the documents (notice of 2 December 2026). University Track: through your university, as the guideline’s FAQ says. Missing the deadline may lead to disqualification or cancellation.',
    sourceIds: ['S2', 'S1', 'S5'],
  }),
  e({
    id: 'u27-university-round2',
    phase: 'later-rounds',
    title: '2nd-round results (NIIED, University Track)',
    date: kstMonth('2026-12', 'Within December 2026'),
    track: 'university',
    detail: 'Not yet published on 13 December 2026. There is no 3rd round on the University Track: this result decides selection.',
    sourceIds: ['S5', 'S1'],
  }),
  e({
    id: 'u27-final-results',
    phase: 'final-results',
    title: 'Final results',
    date: kstDay('2027-01-07', 'Thursday 7 January 2027 (expected)'),
    track: 'all',
    tentative: true,
    detail: 'Posted on the GKS notice board; check My Page. NIIED does not tell applicants individually.',
    sourceIds: ['S1', 'S2'],
  }),
  e({
    id: 'u27-invitation',
    phase: 'post-selection',
    title: 'Invitation letters and entry guidelines',
    // Official wording: "within January 2027". Letters go to selected scholars, so the period starts with the final results.
    date: kstPeriod({ ymd: '2027-01-07' }, { ymd: '2027-01-31' }, 'Within January 2027', 'month'),
    track: 'all',
    who: 'Selected scholars',
    detail: 'Sent to the personal e-mail address in the application. The entry guidelines govern the visa and travel; they were not yet published.',
    sourceIds: ['S1', 'S5'],
  }),
  e({
    id: 'u27-pre-departure',
    layer: 'after-arrival',
    phase: 'pre-departure',
    title: 'Visa and travel to Korea',
    date: kstPeriod({ ymd: '2027-01-01' }, { ymd: '2027-02-28' }, 'After the invitation letter, before the programme starts in March 2027', 'approx'),
    track: 'all',
    who: 'Selected scholars',
    detail:
      'Follow the entry guidelines and the embassy. NIIED pays the airfare to Korea at actual cost (the English guideline says economy class), except for scholars already in Korea or entering from a country other than their own. The exact arrival dates and the visa documents are in the entry guidelines.',
    sourceIds: ['S1', 'S5'],
  }),
  e({
    id: 'u27-language-programme',
    layer: 'after-arrival',
    phase: 'arrival',
    title: 'Korean language programme starts',
    date: kstMonth('2027-03', 'March 2027'),
    track: 'all',
    who: 'Scholars without TOPIK 5 or 6',
    detail: 'One year, at the university of your degree. Every scholar must reach TOPIK 3; some departments require 4 or more.',
    sourceIds: ['S1', 'S2'],
  }),
  e({
    id: 'u27-degree-early',
    layer: 'after-arrival',
    phase: 'arrival',
    title: 'Degree programme starts for scholars exempt from language study',
    date: kstMonth('2027-03', 'March 2027'),
    track: 'all',
    who: 'Scholars with TOPIK 5 or 6 at selection',
    sourceIds: ['S1', 'S2'],
  }),
  e({
    id: 'u27-degree-september',
    layer: 'after-arrival',
    phase: 'arrival',
    title: 'Early degree start',
    date: kstMonth('2027-09', 'September 2027'),
    track: 'all',
    who: 'Scholars who reach TOPIK 5 or 6 within the first six months',
    sourceIds: ['S1', 'S5'],
  }),
  e({
    id: 'u27-degree',
    layer: 'after-arrival',
    phase: 'arrival',
    title: 'Degree programme starts',
    date: kstMonth('2028-03', 'March 2028, after the one-year language programme'),
    track: 'all',
    who: 'Scholars who complete the one-year language programme',
    detail: 'The university and field of study cannot be changed after final selection.',
    sourceIds: ['S1', 'S5'],
  }),
]
