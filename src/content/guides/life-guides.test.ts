import { describe, expect, it } from 'vitest'
import { dateProblems, MONTHS, wordingProblems } from '../../test/text'
import { linkProblems } from '../../test/links'
import type { Fact, SourceId } from '../model'
import { SOURCES } from '../sources'
import { AFTER_SELECTION } from './after-selection'
import { ARRIVAL, BASIC_KOREAN } from './arrival'
import { GKSU_2027_DOCUMENTS } from '../gksu-2027/documents'
import { BOOK_2024, BOOK_2024_INFO, CURRENT, findDocument, findEvent, findRequirement, U27, type LifeGuideBlock, type LifeGuidePage } from './life-guide'

const PAGES: [string, LifeGuidePage][] = [
  ['/after-selection', AFTER_SELECTION],
  ['/arrival', ARRIVAL],
]
const blocksOf = (page: LifeGuidePage) => page.sections.flatMap((s) => s.blocks)
const allBlocks = PAGES.flatMap(([, p]) => blocksOf(p))
const factsOf = (blocks: LifeGuideBlock[]): Fact[] => blocks.flatMap((b) => (b.kind === 'facts' ? b.facts : []))
const allFacts = factsOf(allBlocks)
const sourceExists = (id: SourceId) => id in SOURCES
/** Study in Korea and HiKorea pages: general, current information, not tied to a scholarship year. */
const GENERAL_SOURCES: SourceId[] = ['S12', 'S13', 'S14', 'S24', 'S32']

/** Every text the two guides write themselves (records from other modules are tested there). */
function ownTexts(b: LifeGuideBlock): string[] {
  switch (b.kind) {
    case 'text':
      return [b.text]
    case 'facts':
      return [b.title ?? '', ...b.facts.flatMap((f) => [f.text, f.note ?? ''])]
    case 'steps':
      return [b.title ?? '', ...b.steps.flatMap((s) => [s.title, s.text])]
    case 'callout':
      return [b.title, b.text]
    case 'links':
    case 'app-links':
      return [b.title ?? '', ...b.links.map((l) => l.label)]
    case 'not-verified':
      return [b.title, b.text, ...b.ask.map((l) => l.label)]
    case 'advice':
      return [b.title ?? '', ...b.items]
    case 'phrases':
      return [b.title ?? '', ...b.phrases.map((p) => p.english)]
    default:
      return [b.title ?? '']
  }
}
const texts = PAGES.flatMap(([, p]) => [p.title, p.summary, ...p.sections.flatMap((s) => [s.title, ...s.blocks.flatMap(ownTexts)])])

describe('After selection and Korea arrival guides (PRD §6.17, §6.18)', () => {
  it('cover the PRD topics, with unique section ids', () => {
    for (const [, page] of PAGES) {
      const ids = page.sections.map((s) => s.id)
      expect(new Set(ids).size, page.id).toBe(ids.length)
    }
    expect(AFTER_SELECTION.sections.map((s) => s.id)).toEqual(
      expect.arrayContaining(['results', 'final-choice', 'documents', 'communication', 'withdrawal', 'language', 'invitation', 'pre-departure', 'visa', 'medical', 'travel']),
    )
    // PRD §6.18 sections, in the PRD's order.
    const prd = ['before-departure', 'airport', 'transport', 'university', 'dormitory', 'registration', 'banking', 'sim', 'orientation', 'basic-korean', 'emergency', 'first-week', 'first-month']
    expect(ARRIVAL.sections.map((s) => s.id).filter((id) => prd.includes(id))).toEqual(prd)
    expect(ARRIVAL.sections.map((s) => s.id)).toContain('gks-rules')
  })

  it('give every official statement an official source that exists, and a verification status', () => {
    for (const f of allFacts) {
      for (const id of f.sourceIds) expect(sourceExists(id), `${f.text} ${id}`).toBe(true)
      if (f.trust !== 'official') continue
      expect(f.sourceIds.length, f.text).toBeGreaterThan(0)
      expect(f.verification, f.text).toBeDefined()
      expect(f.year, f.text).toBeTruthy()
      for (const id of f.sourceIds) expect(SOURCES[id].trust, `${f.text} ${id}`).toBe('official')
    }
    for (const b of allBlocks) {
      if ((b.kind === 'text' || b.kind === 'callout') && b.trust === 'official') expect(b.sourceIds?.length, b.text).toBeGreaterThan(0)
      if (b.kind === 'steps' && b.trust === 'official') for (const s of b.steps) expect(s.sourceIds?.length, s.title).toBeGreaterThan(0)
      if (b.kind === 'links') for (const l of b.links) expect(l.href, l.label).toMatch(/^https:\/\//)
    }
    for (const [, page] of PAGES) for (const id of page.sourceIds) expect(sourceExists(id), `${page.id} ${id}`).toBe(true)
  })

  it('label everything from the 2024 orientation book with its edition', () => {
    for (const f of allFacts) {
      if (f.sourceIds.includes('S10')) expect(f.year, f.text).toMatch(/^2024 edition; (rules )?may have changed$/)
      if (f.year?.startsWith('2024 edition')) expect(f.sourceIds, f.text).toContain('S10')
    }
    for (const b of allBlocks) {
      if (b.kind !== 'requirements') continue
      for (const id of b.ids) {
        const r = findRequirement(id)!
        // Records whose main source is the book carry its edition (P-01 is mainly the current S14 page).
        if (r.sourceIds[0] === 'S10') expect(r.edition, id).toBe('2024 edition')
      }
    }
  })

  it('refer only to requirements, timeline events and documents that exist', () => {
    for (const b of allBlocks) {
      if (b.kind === 'requirements') for (const id of b.ids) expect(findRequirement(id), id).toBeDefined()
      if (b.kind === 'events') for (const id of b.ids) expect(findEvent(id), id).toBeDefined()
      if (b.kind === 'documents') for (const id of b.ids) expect(findDocument(id), id).toBeDefined()
    }
    // The after-selection guide shows every after-selection and language record, and the after-selection documents.
    const shown = new Set(allBlocks.flatMap((b) => (b.kind === 'requirements' ? b.ids : [])))
    for (const id of ['U-S01', 'U-S02', 'U-S03', 'U-S04', 'U-S05', 'U-S06', 'U-S07', 'U-S08', 'U-S09', 'U-L01', 'U-L02', 'U-L03', 'U-L04']) expect(shown, id).toContain(id)
    for (const id of ['P-01', 'P-02', 'P-03', 'P-04', 'P-05', 'P-06', 'P-07', 'P-08', 'P-09', 'P-10', 'P-11']) expect(shown, id).toContain(id)
    const docs = new Set(allBlocks.flatMap((b) => (b.kind === 'documents' ? b.ids : [])))
    // The whole after-selection group of the Document Guide, and Form 6 for the medical part.
    for (const d of GKSU_2027_DOCUMENTS.filter((d) => d.group === 'after-selection')) expect(docs, d.id).toContain(d.id)
    expect(docs).toContain('form-6')
  })

  it('link only to pages, anchors and queries that exist', () => {
    const anchors: Record<string, Set<string>> = Object.fromEntries(PAGES.map(([path, p]) => [path, new Set(p.sections.map((s) => s.id))]))
    const links = allBlocks.flatMap((b) => (b.kind === 'app-links' ? b.links : b.kind === 'not-verified' ? b.ask : []))
    expect(links.length).toBeGreaterThan(0)
    for (const l of links) {
      const [path, hash] = l.to.split('#')
      if (anchors[path]) {
        expect(!hash || anchors[path].has(hash), l.to).toBe(true)
      } else {
        expect(linkProblems(l.to), l.to).toEqual([])
      }
    }
  })

  it('show what no official source publishes as not verified, with someone to ask', () => {
    const withheld = allBlocks.flatMap((b) => (b.kind === 'not-verified' ? [b] : []))
    const ids = withheld.map((b) => b.id)
    expect(new Set(ids).size).toBe(ids.length)
    // E-content-plan §3: GKS visa type, documents and fees; TB test for Indian nationals; the unpublished entry guidelines.
    for (const id of ['gks-visa', 'tb-india', 'entry-guidelines', 'airfare-arrangements', 'university-track-instructions', 'orientation-2027']) expect(ids).toContain(id)
    for (const b of withheld) expect(b.ask.length, b.id).toBeGreaterThan(0)
    // Nothing states the visa type of GKS scholars or a TB rule for India as fact.
    for (const f of allFacts) expect(f.text, f.text).not.toMatch(/GKS scholars (receive|get) (a |the )?D-[24]|India[a-z]* nationals? (need|must)/i)
  })

  it('label general visa and tuberculosis information as not specific to GKS', () => {
    for (const b of allBlocks) {
      if (b.kind !== 'facts') continue
      if (b.facts.some((f) => f.sourceIds.some((id) => GENERAL_SOURCES.includes(id))) && blocksOf(AFTER_SELECTION).includes(b))
        expect(b.title, b.facts[0].text).toMatch(/general information, not specific to GKS/i)
    }
  })

  it('keep advice apart from official rules', () => {
    for (const b of allBlocks) {
      if (b.kind === 'advice' || b.kind === 'phrases') expect(b.trust).toBe('platform-guidance')
      if (b.kind === 'facts') for (const f of b.facts) expect(f.trust, f.text).toBe('official')
    }
    for (const [, page] of PAGES) expect(blocksOf(page).some((b) => b.kind === 'advice'), page.id).toBe(true)
  })

  it('never estimates chances, calls a track better, writes an impossible date or quotes prices', () => {
    for (const t of texts) {
      expect(wordingProblems(t), t).toEqual([])
      expect(dateProblems(t), t).toEqual([])
      expect(t, t).not.toMatch(/\b(KRW|USD|INR|Rs\.?)\s?\d|[₩$₹]\s?\d|\d\s?(won|rupees?)\b/i)
    }
  })

  it('give each official statement the year it applies to', () => {
    for (const f of allFacts) {
      if (f.sourceIds.includes('S10')) continue // tested above
      if (f.sourceIds.every((id) => GENERAL_SOURCES.includes(id))) expect(f.year, f.text).toBe(CURRENT)
      else expect(f.year, f.text).toBe(U27)
    }
    expect([BOOK_2024, BOOK_2024_INFO].every((l) => l.startsWith('2024 edition'))).toBe(true)
  })

  it('quote the guideline on the invitation letter and entry guidelines word for word', () => {
    const invitation = AFTER_SELECTION.sections.find((s) => s.id === 'invitation')!
    const quoted = factsOf(invitation.blocks).find((f) => f.text.startsWith('“'))!
    expect(quoted.text).toBe('“Send invitation letters and entry guidelines: Within January, 2027. Sent to the personal email address provided in the application.”')
    expect(quoted.note).toContain('초청장 및 입국안내문 발송 (NIIED) ’27. 1월중 지원서에 기재한 개인 이메일로 발송')
    expect(quoted.sourceIds).toEqual(['S1', 'S5'])
  })

  it('date every “not yet published” notice with the day the page was checked, or a later re-check', () => {
    const dateRe = new RegExp(`(\\d{1,2}) (${MONTHS.join('|')}) (\\d{4})`, 'g')
    for (const [, page] of PAGES) {
      for (const b of blocksOf(page)) {
        if (b.kind !== 'not-verified' || !/had (not )?been (posted|published)/.test(b.text)) continue
        const dates = [...b.text.matchAll(dateRe)].map(([, d, m, y]) => `${y}-${String(MONTHS.indexOf(m) + 1).padStart(2, '0')}-${d.padStart(2, '0')}`)
        expect(dates.some((ymd) => ymd >= page.lastVerified), `${b.id}: ${dates.join(', ')}`).toBe(true)
      }
    }
  })

  it('lists a few basic Korean phrases in Hangul, with a romanisation and the meaning', () => {
    expect(BASIC_KOREAN.length).toBeGreaterThanOrEqual(8)
    expect(BASIC_KOREAN.length).toBeLessThanOrEqual(15)
    expect(new Set(BASIC_KOREAN.map((p) => p.korean)).size).toBe(BASIC_KOREAN.length)
    for (const p of BASIC_KOREAN) {
      expect(p.korean, p.english).toMatch(/^[가-힣 /?]+$/)
      expect(p.romanisation, p.english).toMatch(/^[a-z /?]+$/)
      expect(p.english.trim(), p.korean).not.toBe('')
    }
  })
})
