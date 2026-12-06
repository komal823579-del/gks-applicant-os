/**
 * Each university's own plan for the 2027 GKS-U University Track, as NIIED
 * published it in the Excel file of notice 4527 (S3, 23 September 2026).
 * Text is kept as published; dates are in 2026 (Korea time). Every period has
 * closed: the Timeline shows these as 2027-cycle history (research E, R12).
 * Contact names, e-mail addresses and postal addresses are not copied: they
 * change often, and the file itself is linked instead.
 */

export type UniversityTrackProgramme = 'uic-bachelor' | 'uic-associate' | 'associate'

export const UNIVERSITY_TRACK_PROGRAMME_LABELS: Record<UniversityTrackProgramme, string> = {
  'uic-bachelor': 'UIC, bachelor’s degree',
  'uic-associate': 'UIC, associate degree',
  associate: 'Associate degree',
}

export interface UniversityTrackPlan {
  /** Id in the University Information dataset (src/content/data). */
  universityId: string
  programme: UniversityTrackProgramme
  /** Date the university posted (or expected to post) its call. */
  announced: string
  applicationPeriod: string
  method: string
  /** Documents the university asked for on top of the guideline's list. */
  extraDocuments?: string
  documentReview: string
  interview: string
  results: string
  resultMethod: string
  remarks?: string
}

export const UNIVERSITY_TRACK_PLANS_2027: UniversityTrackPlan[] = [
  { universityId: 'ajou', programme: 'uic-bachelor', announced: 'Sep. 28', applicationPeriod: 'Oct. 1–30', method: 'By post or in person', documentReview: 'Nov. 10–15', interview: 'One day between Nov. 16–20', results: 'Nov. 27', resultMethod: 'Email', remarks: 'Apostille/consular authentication required for the first-round evaluation. Successful applicants’ documents will be sent to NIIED immediately after the results are announced.' },
  { universityId: 'daegu', programme: 'uic-bachelor', announced: 'Sep. 15', applicationPeriod: 'Sep. 16–Oct. 23', method: 'By post or in person', documentReview: 'Oct. 30 (Expected)', interview: 'Nov. 6 (Expected)', results: 'Nov. 13 (Expected)', resultMethod: 'Website Announcement and Individual Notification' },
  { universityId: 'dong-a', programme: 'uic-bachelor', announced: 'Sep. 14', applicationPeriod: 'Sep. 14–Oct. 30', method: 'By post or in person', documentReview: 'Nov. 2–6', interview: 'Nov. 9–12', results: 'Nov. 13', resultMethod: 'Email' },
  { universityId: 'inje', programme: 'uic-bachelor', announced: 'Sep. 18', applicationPeriod: 'Sep. 18–Oct. 30 (must arrive by 17:00 on Oct. 30)', method: 'By post or in person', documentReview: 'Nov. 1–8', interview: 'Nov. 9–13', results: 'Nov. 16', resultMethod: 'Email', remarks: 'All documents, including Apostille, must be submitted for the first-round evaluation.' },
  { universityId: 'keimyung', programme: 'uic-bachelor', announced: 'Sep. 14', applicationPeriod: 'Sep. 14–Oct. 30', method: 'By post or in person', extraDocuments: 'Portfolio', documentReview: 'Nov. 4–16', interview: 'Nov. 18', results: 'By Nov. 20', resultMethod: 'Email & Website Announcement' },
  { universityId: 'konyang', programme: 'uic-bachelor', announced: 'Sep. 11', applicationPeriod: 'Sep. 14 – Oct. 8', method: 'By post or email', documentReview: 'By Oct. 16', interview: 'By Nov. 6', results: 'Nov. 13', resultMethod: 'Email & Website Announcement' },
  { universityId: 'kookmin', programme: 'uic-bachelor', announced: 'Sep. 29 (Expected)', applicationPeriod: 'Oct. 1–30', method: 'By post or in person (email scanned copies before mailing)', documentReview: 'Nov. 1–10', interview: 'Nov. 18–25', results: 'Nov. 27', resultMethod: 'Email' },
  { universityId: 'koreatech', programme: 'uic-bachelor', announced: 'Sep. 17', applicationPeriod: 'Oct. 23 18:00', method: 'By email or post', extraDocuments: 'Copy of Passport; Official English Proficiency Test Score Report', documentReview: 'To be announced', interview: 'To be announced', results: 'Around mid-November', resultMethod: 'Email & Website Announcement', remarks: 'Original documents will be requested from applicants selected for the interview' },
  { universityId: 'sungshin', programme: 'uic-bachelor', announced: 'Sep. 18', applicationPeriod: 'Sep. 9–Oct. 13', method: 'Online (documents must be submitted by post or in person)', documentReview: 'Oct. 28 (Expected)', interview: 'Nov. 4 (Expected)', results: 'Nov. 13 (Expected)', resultMethod: 'Email' },
  { universityId: 'yeungnam', programme: 'uic-bachelor', announced: 'Sep. 16', applicationPeriod: 'Sep. 16–Oct. 30', method: 'By post', documentReview: 'Nov. 2–13', interview: 'Nov. 16–20', results: 'Nov. 26', resultMethod: 'Email' },
  { universityId: 'dong-eui', programme: 'uic-associate', announced: 'Sep. 9', applicationPeriod: 'Sep. 9–Oct. 23', method: 'By post or in person', documentReview: 'Oct. 25', interview: 'Nov. 4 (Subject to Change)', results: 'Nov. 13', resultMethod: 'Email' },
  { universityId: 'kyungbok', programme: 'uic-associate', announced: 'Sep. 10', applicationPeriod: '1. Online Application(e-mail): Sep. 7 – Nov. 5; 2. Offline Application(Post): Sep. 7 – Nov. 20', method: 'By email or post', extraDocuments: 'Portfolio (optional); * See university guidelines for details', documentReview: 'Nov. 20', interview: 'Nov. 24', results: 'Nov. 25', resultMethod: 'Email', remarks: '* Awards and other documents (up to 5 documents); * Documents will be pre-checked through the online application system; * See university guidelines for details' },
  { universityId: 'osan', programme: 'uic-associate', announced: 'Sep. 21', applicationPeriod: 'Oct. 1–Nov. 20', method: 'By post', documentReview: 'Nov. 20', interview: 'Nov. 24', results: 'Nov. 25', resultMethod: 'Email', remarks: '1. Online Application: By Nov. 6; 2. Original Document Submission: By Nov. 20; 3. Online Interview: Nov. 24; 4. Result Announcement: Nov. 25' },
  { universityId: 'bist', programme: 'associate', announced: 'Sep. 23 (Expected)', applicationPeriod: 'Sep. 28–Nov. 6', method: 'By post', documentReview: 'Nov. 9', interview: 'Nov. 12', results: 'Nov. 13', resultMethod: 'Email & Website Announcement' },
  { universityId: 'cheju-halla', programme: 'associate', announced: 'Sep. 15', applicationPeriod: 'By Oct. 31', method: 'By post', documentReview: 'Oct. 31', interview: 'Nov. 5', results: 'Nov. 13', resultMethod: 'Email' },
  { universityId: 'dong-eui', programme: 'associate', announced: 'Sep. 9', applicationPeriod: 'Sep. 9–Oct. 23', method: 'By post or in person', documentReview: 'Oct. 25', interview: 'Nov. 4 (Subject to Change)', results: 'Nov. 13', resultMethod: 'Email' },
  { universityId: 'induk', programme: 'associate', announced: 'Sep. 30 (Expected)', applicationPeriod: 'Sep. 30–Oct. 20', method: 'Application documents: by email; Original documents: by post or in person', documentReview: 'Oct. 23 (Expected)', interview: 'Oct. 29 (Expected)', results: 'Nov. 10 (Expected)', resultMethod: 'Email & Website Announcement' },
  { universityId: 'kuma', programme: 'associate', announced: 'Sep. 14', applicationPeriod: 'Sep. 14–Oct. 30', method: 'By email or post', documentReview: 'Nov. 2–5', interview: 'Nov. 9–12', results: 'Nov. 13', resultMethod: 'Email' },
  { universityId: 'kyungbok', programme: 'associate', announced: 'Sep. 10', applicationPeriod: '1. Online Application(e-mail): Sep. 7 – Nov. 5; 2. Offline Application(Post): Sep. 7 – Nov. 20', method: 'By email or post', extraDocuments: 'Portfolio (optional); * See university guidelines for details', documentReview: 'Nov. 20', interview: 'Nov. 24', results: 'Nov. 25', resultMethod: 'Email', remarks: '* Awards and other documents (up to 5 documents); * Documents will be pre-checked through the online application system; * See university guidelines for details' },
  { universityId: 'kyung-in', programme: 'associate', announced: 'Sep. 14', applicationPeriod: 'Sep. 14–Oct. 16', method: 'By post or in person', documentReview: 'Oct. 23', interview: 'Oct. 27–29', results: 'Nov. 10', resultMethod: 'Email & Website Announcement' },
  { universityId: 'kit', programme: 'associate', announced: 'Sep. 23 (Expected)', applicationPeriod: 'Sep. 23–Nov. 8', method: 'Submit by email, then send the originals by post', documentReview: 'Nov. 9–12', interview: 'Nov. 13–18', results: 'Nov. 20', resultMethod: 'Email', remarks: 'Simplified document submission for the first-round evaluation; original and authenticated documents must be submitted by Nov. 18.' },
  { universityId: 'ync', programme: 'associate', announced: 'Sep. 17', applicationPeriod: 'Sep. 28–Nov. 13', method: 'By post, email, or in person', documentReview: 'Nov. 16', interview: 'Nov. 18', results: 'Nov. 20', resultMethod: 'Email & Website Announcement' },
]
