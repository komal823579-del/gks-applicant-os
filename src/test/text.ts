export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** All "16 October 2026" style dates in a text, as YYYY-MM-DD, with the weekday written before them, if any. */
export function datesIn(text: string): { ymd: string; weekday?: string }[] {
  const re = new RegExp(`(?:(${WEEKDAYS.join('|')}) )?(\\d{1,2}) (${MONTHS.join('|')}) (\\d{4})`, 'g')
  return [...text.matchAll(re)].map((m) => ({
    ymd: `${m[4]}-${String(MONTHS.indexOf(m[3]) + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`,
    weekday: m[1],
  }))
}

/** Dates in a text that do not exist, or whose written weekday is wrong. */
export function dateProblems(text: string): string[] {
  const problems: string[] = []
  for (const d of datesIn(text)) {
    const [y, m, day] = d.ymd.split('-').map(Number)
    const date = new Date(Date.UTC(y, m - 1, day))
    if (date.getUTCMonth() !== m - 1) problems.push(`${d.ymd} does not exist`)
    else if (d.weekday && WEEKDAYS[date.getUTCDay()] !== d.weekday) problems.push(`${d.ymd} is not a ${d.weekday}`)
  }
  return problems
}

/** Wording the PRD rules out (§6.3, §6.4, §11.5, §13.3): chances, probabilities, readiness scores, a "better" track. */
export function wordingProblems(text: string): string[] {
  // Statements that the app does NOT estimate chances are allowed.
  const disclaimer = /\b(never|not|cannot|does not|doesn’t) (estimates?|calculates?|shows?|scores?|checks?) [^.]*?chances?\b/gi
  const cleaned = text.replace(disclaimer, '')
  const problems: string[] = []
  if (/\b(probabilit|chances? of|likelihood|success rate|readiness score)/i.test(cleaned)) problems.push('estimates chances')
  if (/\bbetter track\b|track is better|best track|better option/i.test(text)) problems.push('calls a track better')
  return problems
}
