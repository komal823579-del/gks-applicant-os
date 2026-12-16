import type { GuideBlock, TrustClass } from '../content/model'

/** What a folded section holds, shown under its title (e.g. "4 official · 3 tips"). */
export interface FoldCount {
  label: string
  tone?: 'official' | 'advice' | 'warn' | 'neutral'
}

/** "1 tip" / "3 tips". */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`
}

/** Tally of what a guide section holds, turned into the labels under its folded title. */
export interface Tally {
  official: number
  dates: number
  documents: number
  tips: number
  experience: number
  phrases: number
  notVerified: boolean
}

export const emptyTally = (): Tally => ({ official: 0, dates: 0, documents: 0, tips: 0, experience: 0, phrases: 0, notVerified: false })

export function tallyCounts(t: Tally): FoldCount[] {
  return [
    { label: t.official ? plural(t.official, 'official point') : '', tone: 'official' },
    { label: t.dates ? plural(t.dates, 'date') : '', tone: 'official' },
    { label: t.documents ? plural(t.documents, 'document') : '', tone: 'official' },
    { label: t.tips ? plural(t.tips, 'tip') : '', tone: 'advice' },
    { label: t.experience ? plural(t.experience, 'applicant report') : '', tone: 'neutral' },
    { label: t.phrases ? plural(t.phrases, 'phrase') : '', tone: 'advice' },
    { label: t.notVerified ? 'Not verified' : '', tone: 'warn' },
  ]
}

/** Adds what a guide block holds to a section's tally. */
export function tallyGuideBlock(b: GuideBlock, t: Tally): void {
  const add = (trust: TrustClass, n = 1) => {
    if (trust === 'official') t.official += n
    else if (trust === 'platform-guidance') t.tips += n
    else if (trust === 'applicant-experience') t.experience += n
    else t.notVerified = true
  }
  switch (b.kind) {
    case 'text':
    case 'callout':
      return add(b.trust)
    case 'steps':
      return add(b.trust, b.steps.length)
    case 'facts':
      for (const f of b.facts) {
        add(f.trust)
        if (f.verification === 'not-verified') t.notVerified = true
      }
      return
    case 'links':
      return
  }
}
