import { describe, expect, it } from 'vitest'
import { linkProblems } from '../../test/links'
import { dateProblems, datesIn, wordingProblems } from '../../test/text'
import type { SourceId } from '../model'
import { SOURCES } from '../sources'
import { APPLY_CHECKED, APPLY_INDIA, APPLY_OVERVIEW, APPLY_STEPS, PRD_APPLY_TOPICS, lastGksuGuidelines } from './apply'
import type { AdvicePoint, OfficialPoint, PageLink } from './guide-types'
import { hasRequirement } from './refs'
import { languageDifference } from '../language-differences'

const SLUG = /^[a-z0-9-]+$/
/** Ids used on the page besides the steps. */
const PAGE_ANCHORS = new Set(['overview', 'india'])
const ANCHORS = new Set([...PAGE_ANCHORS, ...APPLY_STEPS.map((s) => s.id)])
/** Words that tie a text to India; such text belongs in the India section or in a note that starts with "India:". */
const INDIA_TERMS = /\b(India|Indian|KEC|MEA|e-Sanad|Class 1[02]|CBSE)\b/

const officialPoints: OfficialPoint[] = [...APPLY_OVERVIEW, ...APPLY_STEPS.flatMap((s) => s.official.points), ...APPLY_INDIA.points]
const advice: AdvicePoint[] = [...APPLY_STEPS.flatMap((s) => s.advice), ...APPLY_INDIA.advice]
const notPublished = [...APPLY_STEPS.flatMap((s) => s.notPublished ?? []), ...APPLY_INDIA.notPublished]
const links: PageLink[] = [...APPLY_STEPS.flatMap((s) => s.links), ...notPublished.flatMap((n) => n.ask)]
const requirementIds = [...APPLY_STEPS.flatMap((s) => s.official.requirementIds), ...APPLY_INDIA.requirementIds]

const allTexts = [
  ...APPLY_STEPS.flatMap((s) => [s.title, s.summary]),
  ...officialPoints.flatMap((p) => [p.text, p.note ?? '']),
  ...advice.map((a) => a.text),
  ...notPublished.map((n) => n.text),
  ...links.map((l) => l.label),
]

const isOfficialSource = (id: SourceId) => SOURCES[id]?.trust === 'official'

describe('Application guide content (PRD §6.12)', () => {
  it('has one step per PRD topic, with unique anchors that do not clash', () => {
    const ids = APPLY_STEPS.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) {
      expect(id).toMatch(SLUG)
      expect(PAGE_ANCHORS.has(id), id).toBe(false)
    }
    const topics = new Set(APPLY_STEPS.map((s) => s.topic))
    for (const t of PRD_APPLY_TOPICS) expect(topics.has(t), t).toBe(true)
  })

  it('splits every step into an official requirement and our advice', () => {
    for (const s of APPLY_STEPS) {
      expect(s.official.requirementIds.length + s.official.points.length, s.id).toBeGreaterThan(0)
      expect(s.advice.length, s.id).toBeGreaterThan(0)
      expect(s.links.length, s.id).toBeGreaterThan(0)
    }
  })

  it('grounds every official statement in an official source', () => {
    for (const p of officialPoints) {
      expect(p.trust, p.text).toBe('official')
      expect(p.sourceIds.length, p.text).toBeGreaterThan(0)
      for (const id of p.sourceIds) expect(isOfficialSource(id), `${p.text} ${id}`).toBe(true)
      expect(p.year, p.text).toBe('2027 GKS-U')
      expect(['confirmed', 'confirmed-ko', 'single-source'], p.text).toContain(p.verification)
    }
  })

  it('explains every statement that follows the Korean text or rests on one source', () => {
    for (const p of officialPoints.filter((x) => x.verification === 'confirmed-ko')) {
      expect(p.sourceIds, p.text).toContain('S5')
      // The badge says "Our translation of the Korean"; a flag or a note says why.
      if (p.languageDifference) expect(languageDifference(p.languageDifference), p.text).toBeDefined()
      else expect(p.note, p.text).toMatch(/Korean/)
    }
    for (const p of officialPoints.filter((x) => x.verification === 'single-source')) expect(p.sourceIds, p.text).toHaveLength(1)
  })

  it('labels every statement about one track with that track', () => {
    for (const p of officialPoints) {
      if (p.text.startsWith('Embassy Track')) expect(p.track, p.text).toBe('embassy')
      else if (p.text.startsWith('University Track')) expect(p.track, p.text).toBe('university')
      else if (p.track && !APPLY_INDIA.points.includes(p)) throw new Error(`Track label without "${p.track}" in the text: ${p.text}`)
    }
  })

  it('labels all advice as Platform Guidance', () => {
    for (const a of advice) expect(a.trust, a.text).toBe('platform-guidance')
  })

  it('cites only verified requirement records that exist', () => {
    for (const id of requirementIds) expect(hasRequirement(id), id).toBe(true)
    for (const s of APPLY_STEPS) expect(new Set(s.official.requirementIds).size, s.id).toBe(s.official.requirementIds.length)
  })

  it('shows every verified application and document record, and India’s records', () => {
    const used = new Set(requirementIds)
    const expected = [
      ...Array.from({ length: 8 }, (_, i) => `U-A0${i + 1}`),
      ...Array.from({ length: 19 }, (_, i) => `U-D${String(i + 1).padStart(2, '0')}`),
      'U-V01',
      'U-V02',
      'U-V03',
      'U-V05',
      ...Array.from({ length: 5 }, (_, i) => `I-0${i + 1}`),
    ]
    for (const id of expected) expect(used.has(id), id).toBe(true)
  })

  it('links only to pages, documents and anchors that exist', () => {
    for (const l of [...links, ...advice.filter((a) => a.to).map((a) => ({ label: a.text, to: a.to! }))]) {
      if (l.to.startsWith('#')) expect(ANCHORS.has(l.to.slice(1)), l.to).toBe(true)
      else expect(linkProblems(l.to), `${l.label} → ${l.to}`).toEqual([])
    }
  })

  it('points to the contacts for everything India has not published', () => {
    for (const n of notPublished.filter((x) => INDIA_TERMS.test(x.text))) {
      expect(n.ask.map((l) => l.to)).toEqual(expect.arrayContaining(['/contacts#kec-india', '/contacts#embassy-india']))
    }
    expect(APPLY_INDIA.requirementIds).toEqual(expect.arrayContaining(['I-01', 'I-02', 'I-03', 'I-04', 'I-05']))
  })

  it('keeps India out of the general steps, except in notes that say they are about India', () => {
    for (const s of APPLY_STEPS) {
      for (const t of [s.title, s.summary, ...s.official.points.map((p) => p.text), ...s.advice.map((a) => a.text)]) expect(INDIA_TERMS.test(t), t).toBe(false)
      for (const n of s.notPublished ?? []) if (INDIA_TERMS.test(n.text)) expect(n.text.startsWith('India:'), n.text).toBe(true)
    }
  })

  it('never estimates chances or calls a track better', () => {
    for (const t of allTexts) expect(wordingProblems(t), t).toEqual([])
  })

  it('writes only real dates, all of them in the past: nothing is presented as an upcoming deadline', () => {
    for (const t of allTexts) {
      expect(dateProblems(t), t).toEqual([])
      for (const d of datesIn(t)) expect(d.ymd <= APPLY_CHECKED, `${d.ymd} in "${t}"`).toBe(true)
    }
  })

  it('gives the last two guideline dates as history, in order', () => {
    const last = lastGksuGuidelines()
    expect(last.map((c) => c.label)).toEqual(['2026 GKS-U', '2027 GKS-U'])
    expect(last.map((c) => c.guideline.date)).toEqual(['2025-09-05', '2026-09-09'])
    for (const c of last) expect(c.guideline.date < APPLY_CHECKED).toBe(true)
  })
})
