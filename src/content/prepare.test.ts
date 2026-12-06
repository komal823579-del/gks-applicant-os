import { describe, expect, it } from 'vitest'
import { linkProblems } from '../test/links'
import { dateProblems, wordingProblems } from '../test/text'
import { GKSG_2026_REQUIREMENTS } from './gksg-2026/requirements'
import { CHECKLIST_CATEGORIES, GKSU_2027_CHECKLIST } from './gksu-2027/checklist'
import { DOCUMENT_GROUPS, DOCUMENT_GUIDE_SECTIONS, GKSU_2027_DOCUMENTS } from './gksu-2027/documents'
import { GKSU_2027_REQUIREMENTS } from './gksu-2027/requirements'
import { GKSU_2027_TIMELINE } from './gksu-2027/timeline'
import { LIFE_REQUIREMENTS } from './life-requirements'
import type { CountryNote, RoadmapStageId, SourceId } from './model'
import { ROADMAP, ROADMAP_ENTRY } from './roadmap'
import { SOURCES } from './sources'
import { STAGES } from './stages'

const REQUIREMENT_IDS = new Set([...GKSU_2027_REQUIREMENTS, ...GKSG_2026_REQUIREMENTS, ...LIFE_REQUIREMENTS].map((r) => r.id))
const EVENT_IDS = new Set(GKSU_2027_TIMELINE.map((e) => e.id))
const DOCUMENT_IDS = new Set(GKSU_2027_DOCUMENTS.map((d) => d.id))
const ITEM_IDS = new Set(GKSU_2027_CHECKLIST.map((i) => i.id))
/** Ids are stored on the device as keys; the storage layer accepts only this shape (src/storage/schema.ts). */
const STORABLE_ID = /^[a-z0-9-]{1,64}$/
const sourceExists = (id: SourceId) => id in SOURCES

/** Words that tie a text to India. Such text belongs in India-only items or country notes (PRD §6.8). */
const INDIA_TERMS = /\b(India|Indian|MEA|e-Sanad|Class 1[02]|CBSE|board mark)/
/** Mentions of India as one example among many, which are fine in general text. */
const INDIA_EXAMPLES = /\((India is one)\)|such as India/g

const ROADMAP_ORDER: RoadmapStageId[] = ['understand', 'eligibility', 'choose', 'documents', 'writing', 'apply', 'selection', 'after-selection', 'pre-departure', 'arrival']

describe('Master Checklist content (PRD §6.7)', () => {
  it('has unique ids that can be stored', () => {
    expect(ITEM_IDS.size).toBe(GKSU_2027_CHECKLIST.length)
    for (const i of GKSU_2027_CHECKLIST) expect(i.id, i.id).toMatch(STORABLE_ID)
  })

  it('covers all 17 categories of the PRD, each with items', () => {
    expect(CHECKLIST_CATEGORIES).toHaveLength(17)
    expect(new Set(CHECKLIST_CATEGORIES.map((c) => c.id)).size).toBe(17)
    for (const c of CHECKLIST_CATEGORIES) expect(GKSU_2027_CHECKLIST.filter((i) => i.category === c.id).length, c.id).toBeGreaterThan(0)
  })

  it('links only to things that exist', () => {
    for (const i of GKSU_2027_CHECKLIST) {
      expect(i.sourceIds.length, i.id).toBeGreaterThan(0)
      for (const s of i.sourceIds) expect(sourceExists(s), `${i.id} ${s}`).toBe(true)
      for (const r of i.requirementIds ?? []) expect(REQUIREMENT_IDS.has(r), `${i.id} ${r}`).toBe(true)
      if (i.documentId) expect(DOCUMENT_IDS.has(i.documentId), `${i.id} ${i.documentId}`).toBe(true)
      if (i.eventId) expect(EVENT_IDS.has(i.eventId), `${i.id} ${i.eventId}`).toBe(true)
      for (const d of i.dependencies ?? []) {
        expect(ITEM_IDS.has(d), `${i.id} depends on ${d}`).toBe(true)
        expect(d, i.id).not.toBe(i.id)
      }
      expect(ROADMAP_ORDER, i.id).toContain(i.stage)
    }
  })

  it('states the condition of every conditional item', () => {
    for (const i of GKSU_2027_CHECKLIST.filter((x) => x.requirement === 'conditional')) expect(i.condition, i.id).toBeTruthy()
  })

  it('grounds official items in a rule and a source that could be read', () => {
    for (const i of GKSU_2027_CHECKLIST.filter((x) => x.trust === 'official' && x.requirement !== 'needs-verification')) {
      expect(i.requirementIds?.length ?? 0, i.id).toBeGreaterThan(0)
      expect(
        i.sourceIds.some((s) => SOURCES[s].reachable === 'yes'),
        `${i.id} cites no source that could be opened`,
      ).toBe(true)
    }
  })

  it('agrees with the Document Guide on whether a document is required', () => {
    for (const i of GKSU_2027_CHECKLIST.filter((x) => x.documentId && x.requirement !== 'needs-verification')) {
      const doc = GKSU_2027_DOCUMENTS.find((d) => d.id === i.documentId)!
      expect(i.requirement, `${i.id} vs ${doc.id}`).toBe(doc.requirement)
      expect(i.appliesTo?.levels, `${i.id} vs ${doc.id}`).toEqual(doc.appliesTo?.levels)
    }
  })

  it('keeps India-specific text in items limited to India', () => {
    for (const i of GKSU_2027_CHECKLIST) {
      const text = [i.title, i.description, i.condition ?? ''].join(' ').replace(INDIA_EXAMPLES, '')
      if (INDIA_TERMS.test(text)) expect(i.appliesTo?.countries, i.id).toEqual(['IN'])
    }
  })
})

describe('Document Guide content (PRD §6.8)', () => {
  it('has unique ids that can be stored, and every number of the Application Checklist once', () => {
    expect(DOCUMENT_IDS.size).toBe(GKSU_2027_DOCUMENTS.length)
    for (const d of GKSU_2027_DOCUMENTS) expect(d.id, d.id).toMatch(STORABLE_ID)
    const numbers = GKSU_2027_DOCUMENTS.flatMap((d) => (d.number ? [d.number] : [])).sort((a, b) => a - b)
    expect(numbers).toEqual(Array.from({ length: 18 }, (_, i) => i + 1))
  })

  it('puts each document in a group, and every group has documents', () => {
    const groups = new Set(DOCUMENT_GROUPS.map((g) => g.id))
    for (const d of GKSU_2027_DOCUMENTS) expect(groups.has(d.group), d.id).toBe(true)
    for (const g of DOCUMENT_GROUPS) expect(GKSU_2027_DOCUMENTS.some((d) => d.group === g.id), g.id).toBe(true)
  })

  it('has page anchors that do not clash', () => {
    const ids = [...DOCUMENT_GROUPS.map((g) => g.id), ...DOCUMENT_GUIDE_SECTIONS.map((s) => s.id)]
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('fills in every field the PRD asks for', () => {
    for (const d of GKSU_2027_DOCUMENTS) {
      for (const field of ['name', 'purpose', 'who', 'originalOrCopy', 'language', 'authentication', 'issuer'] as const) expect(d[field].trim(), `${d.id} ${field}`).not.toBe('')
      expect(d.program, d.id).toBe('gks-u')
      expect(d.year, d.id).toBe(2027)
      expect(d.preparation.length, d.id).toBeGreaterThan(0)
      if (d.requirement !== 'required') expect(d.condition, d.id).toBeTruthy()
      if (d.byTrack) for (const t of ['embassy', 'university'] as const) expect(d.byTrack[t].trim(), `${d.id} ${t}`).not.toBe('')
    }
  })

  it('cites existing rules and sources', () => {
    for (const d of GKSU_2027_DOCUMENTS) {
      expect(d.requirementIds.length, d.id).toBeGreaterThan(0)
      for (const r of d.requirementIds) expect(REQUIREMENT_IDS.has(r), `${d.id} ${r}`).toBe(true)
      expect(d.sourceIds.length, d.id).toBeGreaterThan(0)
      for (const s of d.sourceIds) expect(sourceExists(s), `${d.id} ${s}`).toBe(true)
    }
  })

  it('is reachable from the Master Checklist: every document has a checklist item', () => {
    for (const d of GKSU_2027_DOCUMENTS) expect(GKSU_2027_CHECKLIST.some((i) => i.documentId === d.id), d.id).toBe(true)
  })

  it('keeps one country’s procedure out of the general text', () => {
    for (const d of GKSU_2027_DOCUMENTS) {
      const general = [d.name, d.purpose, d.who, d.originalOrCopy, d.language, d.authentication, d.issuer, d.condition ?? '', ...d.preparation, ...d.mistakes, ...(d.tips ?? [])]
      if (d.byTrack) general.push(d.byTrack.embassy, d.byTrack.university)
      for (const t of general) expect(t.replace(INDIA_EXAMPLES, ''), `${d.id}: ${t}`).not.toMatch(INDIA_TERMS)
    }
  })

  it('labels country notes honestly', () => {
    const notes = new Set<CountryNote>(GKSU_2027_DOCUMENTS.flatMap((d) => d.countryNotes ?? []))
    for (const n of notes) {
      expect(n.country, n.title).toBe('IN')
      expect(n.points.length, n.title).toBeGreaterThan(0)
      expect(n.year, n.title).not.toBe('')
      for (const s of n.sourceIds) expect(sourceExists(s), `${n.title} ${s}`).toBe(true)
      if (n.verification === 'not-verified') expect(n.trust, n.title).toBe('unverified')
      if (n.trust === 'official') expect(n.verification, n.title).not.toBe('not-verified')
    }
  })
})

describe('Roadmap content (PRD §6.6)', () => {
  it('has the ten stages in order', () => {
    expect(ROADMAP.map((s) => s.id)).toEqual(ROADMAP_ORDER)
  })

  it('builds only on earlier stages', () => {
    ROADMAP.forEach((s, i) => {
      for (const d of s.dependsOn) {
        const at = ROADMAP_ORDER.indexOf(d)
        expect(at, `${s.id} depends on ${d}`).toBeGreaterThanOrEqual(0)
        expect(at, `${s.id} depends on ${d}`).toBeLessThan(i)
      }
    })
  })

  it('gives every stage an objective, tasks, facts and timing with sources', () => {
    for (const s of ROADMAP) {
      expect(s.objective, s.id).not.toBe('')
      expect(s.tasks.length, s.id).toBeGreaterThan(0)
      expect(s.info.length, s.id).toBeGreaterThan(0)
      for (const id of [...s.sourceIds, ...s.timing.sourceIds, ...s.info.flatMap((f) => f.sourceIds)]) expect(sourceExists(id), `${s.id} ${id}`).toBe(true)
      for (const f of s.info) expect(f.year, `${s.id}: ${f.text}`).toBeTruthy()
    }
  })

  it('links tasks only to planned pages and existing anchors', () => {
    for (const s of ROADMAP) for (const t of s.tasks) if (t.to) expect(linkProblems(t.to), `${s.id} → ${t.to}`).toEqual([])
  })

  it('maps every Start Here stage to a roadmap stage', () => {
    for (const s of STAGES) expect(ROADMAP_ORDER, s.id).toContain(ROADMAP_ENTRY[s.id])
  })
})

describe('wording and dates in preparation content', () => {
  const texts = [
    ...GKSU_2027_CHECKLIST.flatMap((i) => [i.title, i.description, i.condition ?? '']),
    ...GKSU_2027_DOCUMENTS.flatMap((d) => [
      d.name,
      d.purpose,
      d.who,
      d.originalOrCopy,
      d.language,
      d.authentication,
      d.issuer,
      d.condition ?? '',
      d.note ?? '',
      ...d.preparation,
      ...d.mistakes,
      ...(d.tips ?? []),
      ...(d.byTrack ? [d.byTrack.embassy, d.byTrack.university] : []),
      ...(d.countryNotes ?? []).flatMap((n) => [n.title, ...n.points]),
    ]),
    ...ROADMAP.flatMap((s) => [s.title, s.objective, s.timing.text, ...s.tasks.map((t) => t.text), ...s.info.map((f) => f.text)]),
  ]

  it('never estimates chances or calls a track better', () => {
    for (const t of texts) expect(wordingProblems(t), t).toEqual([])
  })

  it('writes only real dates, with the right weekday', () => {
    for (const t of texts) expect(dateProblems(t), t).toEqual([])
  })
})
