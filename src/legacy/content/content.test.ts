import { describe, expect, it } from 'vitest'
import { CYCLES } from './cycles'
import { DOCUMENT_RULES, DOCUMENTS } from './documents'
import { ELIGIBILITY } from './eligibility'
import { FAQ, GLOSSARY } from './faq'
import { JOURNEY } from './journey'
import { SOURCES, hasSource } from './sources'
import type { Fact } from './types'

/**
 * Integrity checks for the content layer. A data-entry mistake (a typo in a source id,
 * a quota that no longer adds up, a malformed date) fails the build instead of shipping.
 */

function allFacts(): Fact[] {
  const facts: Fact[] = []
  for (const c of CYCLES) {
    facts.push(...c.levels.map((l) => l.duration))
    facts.push(...c.trackFacts.embassy, ...c.trackFacts.university)
    facts.push(...c.universityChoice, ...c.language, ...c.benefitCaveats, ...c.timelineNotes, ...c.nextCycle)
    for (const b of c.benefits) facts.push(...b.facts)
  }
  for (const s of JOURNEY) facts.push(...s.facts)
  facts.push(...DOCUMENT_RULES['gks-u'], ...DOCUMENT_RULES['gks-g'])
  return facts
}

function allSourceIds(): string[] {
  const ids: string[] = []
  for (const f of allFacts()) ids.push(...f.sourceIds)
  for (const c of CYCLES) {
    ids.push(...c.guidelineSourceIds, ...c.quotaSourceIds)
    for (const e of c.timeline) ids.push(...e.sourceIds)
  }
  for (const d of [...DOCUMENTS['gks-u'], ...DOCUMENTS['gks-g']]) ids.push(...d.sourceIds)
  for (const q of FAQ) ids.push(...q.sourceIds)
  for (const g of GLOSSARY) ids.push(...(g.sourceIds ?? []))
  for (const e of Object.values(ELIGIBILITY)) {
    ids.push(
      ...e.age.sourceIds,
      ...e.graduation.sourceIds,
      ...e.gpa.sourceIds,
      ...e.citizenship.sourceIds,
      ...e.previousScholarship.sourceIds,
      ...e.withdrawnRecently.sourceIds,
      ...e.koreanEducation.sourceIds,
      ...(e.higherDegreeBar?.sourceIds ?? []),
      ...e.alsoCheck.flatMap((a) => a.sourceIds),
    )
  }
  return ids
}

describe('sources', () => {
  it('have unique ids, https URLs and a short label', () => {
    const ids = SOURCES.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const s of SOURCES) {
      expect(s.url, s.id).toMatch(/^https:\/\//)
      expect(s.short.length, s.id).toBeGreaterThan(0)
      expect(s.accessed, s.id).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  it('every cited source id exists', () => {
    for (const id of allSourceIds()) expect(hasSource(id), `unknown source "${id}"`).toBe(true)
  })

  it('every source is cited somewhere (no orphans)', () => {
    const cited = new Set(allSourceIds())
    for (const s of SOURCES) expect(cited.has(s.id), `source "${s.id}" is never cited`).toBe(true)
  })

  it('every fact cites at least one source', () => {
    for (const f of allFacts()) expect(f.sourceIds.length, f.text).toBeGreaterThan(0)
  })
})

describe('cycles', () => {
  it('quota rows add up to each track total, and tracks add up to the program total', () => {
    for (const c of CYCLES) {
      for (const q of c.quotas) {
        expect(q.rows.reduce((n, r) => n + r.count, 0), `${c.id} ${q.track}`).toBe(q.total)
      }
      expect(c.quotas.reduce((n, q) => n + q.total, 0), c.id).toBe(c.totalScholars)
    }
  })

  it('matches the published totals', () => {
    const u = CYCLES.find((c) => c.id === 'gks-u-2027')!
    const g = CYCLES.find((c) => c.id === 'gks-g-2026')!
    expect(u.totalScholars).toBe(286)
    expect(u.quotas.map((q) => q.total)).toEqual([156, 130])
    expect(g.totalScholars).toBe(2000)
    expect(g.quotas.map((q) => q.total)).toEqual([800, 1200])
  })

  it('timeline dates are explicit KST timestamps with start <= end and unique ids', () => {
    const ids = new Set<string>()
    for (const c of CYCLES) {
      for (const e of c.timeline) {
        expect(ids.has(e.id), e.id).toBe(false)
        ids.add(e.id)
        expect(e.date.start, e.id).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/)
        expect(e.date.end, e.id).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/)
        expect(Number.isNaN(Date.parse(e.date.start)), e.id).toBe(false)
        expect(Date.parse(e.date.start) <= Date.parse(e.date.end), e.id).toBe(true)
        expect(e.date.display.length, e.id).toBeGreaterThan(0)
      }
    }
  })

  it('records the official application windows exactly', () => {
    const u = CYCLES.find((c) => c.id === 'gks-u-2027')!.timeline.find((e) => e.id === 'u27-apply-embassy')!
    expect(u.date.start).toBe('2026-09-15T11:00:00+09:00')
    expect(u.date.end).toBe('2026-09-30T18:00:00+09:00')
    const g = CYCLES.find((c) => c.id === 'gks-g-2026')!.timeline.find((e) => e.id === 'g26-apply-embassy')!
    expect(g.date.start).toBe('2026-02-12T11:00:00+09:00')
    expect(g.date.end).toBe('2026-02-25T18:00:00+09:00')
  })
})

describe('eligibility config', () => {
  it('uses the official GPA minimums', () => {
    for (const e of Object.values(ELIGIBILITY)) {
      expect(e.gpa.minimums).toEqual({ '4.0': 2.64, '4.3': 2.8, '4.5': 2.91, '5.0': 3.23, '100': 80 })
      expect(e.gpa.classRankTopPercent).toBe(20)
    }
  })

  it('uses the official age and graduation cut-offs', () => {
    expect(ELIGIBILITY['gks-u'].age).toMatchObject({ bornAfter: '2002-03-01', maxAgeExclusive: 25 })
    expect(ELIGIBILITY['gks-u'].graduation.deadline).toBe('2026-12-31')
    expect(ELIGIBILITY['gks-g'].age).toMatchObject({ bornAfter: '1986-09-01', asOf: '2026-09-01', maxAgeExclusive: 40 })
    expect(ELIGIBILITY['gks-g'].graduation.deadline).toBe('2026-07-31')
  })
})

describe('journey and documents', () => {
  it('has ten ordered stages with unique ids and unique task ids', () => {
    expect(JOURNEY.map((s) => s.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(new Set(JOURNEY.map((s) => s.id)).size).toBe(JOURNEY.length)
    const taskIds = JOURNEY.flatMap((s) => s.tasks.map((t) => t.id))
    expect(new Set(taskIds).size).toBe(taskIds.length)
    for (const id of taskIds) expect(id).toMatch(/^[a-z0-9-]{1,64}$/)
  })

  it('internal task links point at real routes', () => {
    const routes = ['/', '/journey', '/eligibility', '/documents', '/timeline', '/programs', '/benefits', '/faq', '/glossary', '/sources', '/settings', '/more', '/about']
    for (const s of JOURNEY) for (const t of s.tasks) if (t.to) expect(routes, t.id).toContain(t.to)
  })

  it('document ids are unique and storage-safe; form numbers are unique per program', () => {
    for (const docs of Object.values(DOCUMENTS)) {
      const ids = docs.map((d) => d.id)
      expect(new Set(ids).size).toBe(ids.length)
      for (const id of ids) expect(id).toMatch(/^[a-z0-9-]{1,64}$/)
      const forms = docs.filter((d) => d.form).map((d) => d.form)
      expect(new Set(forms).size).toBe(forms.length)
    }
  })

  it('has the complete official form sets (GKS-U Forms 1–7, GKS-G Forms 1–10)', () => {
    const formNumbers = (p: 'gks-u' | 'gks-g') =>
      DOCUMENTS[p]
        .filter((d) => d.form)
        .map((d) => Number(d.form!.replace('Form ', '')))
        .sort((a, b) => a - b)
    expect(formNumbers('gks-u')).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(formNumbers('gks-g')).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })
})
