import { describe, expect, it } from 'vitest'
import fixture from '../../test/fixtures/s7-forms-2-3.txt?raw'
import { linkProblems } from '../../test/links'
import { dateProblems, wordingProblems } from '../../test/text'
import { GKSU_2027_DOCUMENTS, INDIA_APOSTILLE } from '../gksu-2027/documents'
import { GKSU_2027_REQUIREMENTS } from '../gksu-2027/requirements'
import { LIFE_REQUIREMENTS } from '../life-requirements'
import type { Fact } from '../model'
import { SOURCES } from '../sources'
import { ALLOWANCE_START, BENEFIT_RECORD_IDS, EXPENSE_CATEGORIES, LIVING_COST, PHASES } from './expenses'
import { PRD_TOPICS, WRITING_ADVICE, WRITING_FORMS, WRITING_RULES, WRITING_TOPIC_IDS } from './writing'

/** Ids are stored on the device as keys; the storage layer accepts only this shape (src/storage/schema.ts). */
const STORABLE_ID = /^[a-z0-9-]{1,64}$/
const BENEFIT_IDS = new Set(GKSU_2027_REQUIREMENTS.filter((r) => r.type === 'benefit').map((r) => r.id))
const REQUIREMENT_IDS = new Set([...GKSU_2027_REQUIREMENTS, ...LIFE_REQUIREMENTS].map((r) => r.id))

/** Lines of the S7 fixture: the text as printed, with its line numbers in both track files. */
const FIXTURE = fixture
  .split('\n')
  .filter((l) => /^E\d+ U\d+ \|/.test(l))
  .map((l) => {
    const [, e, u, text] = /^E(\d+) U(\d+) \|(.*)$/.exec(l)!
    return { e: Number(e), u: Number(u), text }
  })

function expectOfficial(f: Fact) {
  expect(f.trust, f.text).toBe('official')
  expect(f.sourceIds.length, f.text).toBeGreaterThan(0)
  for (const id of f.sourceIds) {
    expect(SOURCES[id], `${f.text}: ${id}`).toBeDefined()
    expect(SOURCES[id].trust, `${f.text}: ${id}`).toBe('official')
  }
  expect(f.verification, f.text).toBeDefined()
  expect(f.year, f.text).toBeTruthy()
  if (f.verification === 'confirmed-ko') expect(f.note ?? f.languageDifference, f.text).toBeTruthy()
}

describe('Writing workspace content (PRD §6.13, content plan R5)', () => {
  it('prints Forms 2 and 3 exactly as the S7 fixture, in order, the same on both tracks', () => {
    expect(FIXTURE).toHaveLength(26)
    const printed = WRITING_FORMS.flatMap((f) => [f.printedTitle, f.instructions, f.lead, ...f.topics.map((t) => t.printed), ...f.supportingNote])
    expect(printed).toEqual(FIXTURE.map((l) => l.text))
    // The two track files hold the same block 15 lines apart.
    for (const l of FIXTURE) expect(l.e - l.u, l.text).toBe(15)
  })

  it('uses the start of each printed topic as its heading, and flags the misprint', () => {
    for (const t of WRITING_FORMS.flatMap((f) => f.topics)) expect(t.printed.startsWith(t.title), t.id).toBe(true)
    const flagged = WRITING_FORMS.flatMap((f) => f.topics).filter((t) => t.flag)
    expect(flagged.map((t) => t.id)).toEqual(['sp-language'])
    expect(flagged[0].printed).toContain('Plan(Plans')
  })

  it('has unique draft ids that can be stored, by form', () => {
    expect(new Set(WRITING_TOPIC_IDS).size).toBe(WRITING_TOPIC_IDS.length)
    for (const f of WRITING_FORMS) for (const t of f.topics) expect(t.id, t.id).toMatch(new RegExp(`^${f.id}-[a-z-]+$`))
    for (const id of WRITING_TOPIC_IDS) expect(id).toMatch(STORABLE_ID)
  })

  it('has prompts for every PRD reflection topic, each under a printed topic', () => {
    const topics = new Set(WRITING_FORMS.flatMap((f) => f.topics.flatMap((t) => t.prompts.map((p) => p.topic))))
    for (const t of PRD_TOPICS) expect(topics.has(t), t).toBe(true)
    for (const t of WRITING_FORMS.flatMap((f) => f.topics)) expect(t.prompts.length, t.id).toBeGreaterThan(0)
  })

  it('gives every official rule an official source, a year and a verification status', () => {
    for (const f of WRITING_RULES) expectOfficial(f)
    // The page limit comes from the forms only; the guideline gives none.
    const limit = WRITING_RULES.find((f) => f.text.includes('three pages'))!
    expect(limit.sourceIds).toEqual(['S7'])
    expect(limit.text).toContain('must not exceed THREE (3) Pages')
  })

  it('agrees with the Document Guide entries for Forms 2 and 3', () => {
    for (const f of WRITING_FORMS) {
      const doc = GKSU_2027_DOCUMENTS.find((d) => d.id === f.documentId)!
      expect(doc, f.documentId).toBeDefined()
      expect(doc.number).toBe(f.number)
      expect(doc.language).toBe('English or Korean.')
      expect(doc.preparation).toContain('At most three pages.')
      expect(doc.authentication).toBe('None.')
      expect(linkProblems(`/documents/${f.documentId}`)).toEqual([])
    }
    expect(linkProblems('/documents/awards')).toEqual([])
  })

  it('never estimates chances or calls a track better', () => {
    const texts = [...WRITING_RULES.flatMap((f) => [f.text, f.note ?? '']), ...WRITING_ADVICE, ...WRITING_FORMS.flatMap((f) => f.topics.flatMap((t) => t.prompts.map((p) => p.question)))]
    for (const t of texts) {
      expect(wordingProblems(t), t).toEqual([])
      expect(dateProblems(t), t).toEqual([])
    }
  })
})

/** The PRD §6.9 categories, in order. */
const PRD_BEFORE = ['Passport', 'Photographs', 'Certificates', 'Transcripts', 'Translation', 'Apostille or legalisation', 'Travel', 'Interview-related expenses', 'Other verified preparation costs']
const PRD_AFTER = [
  'Visa-related expenses',
  'Flight',
  'Luggage',
  'Initial accommodation-related expenses',
  'SIM',
  'Transportation',
  'Initial food',
  'Clothing',
  'Emergency reserve',
  'Personal setup',
]

/** An amount of money in a currency: allowed only in official figures. */
const MONEY = /(KRW|INR|USD|Rs\.?|₩|\$|₹)\s?\d|\d[\d,]*\s?(KRW|won|rupees?)\b/i

describe('Expense planner content (PRD §6.9, content plan R7)', () => {
  it('lists the PRD categories by phase, with unique ids that can be stored', () => {
    expect(EXPENSE_CATEGORIES.filter((c) => c.phase === 'before-application').map((c) => c.title)).toEqual(PRD_BEFORE)
    expect(EXPENSE_CATEGORIES.filter((c) => c.phase === 'after-selection').map((c) => c.title)).toEqual(PRD_AFTER)
    const ids = EXPENSE_CATEGORIES.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) {
      expect(id).toMatch(STORABLE_ID)
      expect(id.startsWith('custom-'), id).toBe(false)
    }
    expect(PHASES.map((p) => p.id)).toEqual(['before-application', 'after-selection'])
  })

  it('bases every coverage tag on existing benefit records and official sources', () => {
    for (const c of EXPENSE_CATEGORIES) {
      expect(c.coverageNote, c.id).toBeTruthy()
      expect(c.coverageBasis.length, c.id).toBeGreaterThan(0)
      for (const b of c.coverageBasis) expect(BENEFIT_IDS.has(b), `${c.id} ${b}`).toBe(true)
      expect(c.sourceIds.length, c.id).toBeGreaterThan(0)
      for (const s of c.sourceIds) expect(SOURCES[s], `${c.id} ${s}`).toBeDefined()
      expect(c.sourceIds.some((s) => s === 'S1' || s === 'S5'), c.id).toBe(true)
    }
    for (const id of BENEFIT_RECORD_IDS) expect(BENEFIT_IDS.has(id), id).toBe(true)
  })

  it('tags costs as the benefit rules say', () => {
    const coverage = (id: string) => EXPENSE_CATEGORIES.find((c) => c.id === id)!.coverage
    expect(coverage('flight')).toBe('covered')
    for (const id of ['accommodation', 'sim', 'transportation', 'food', 'clothing', 'setup']) expect(coverage(id), id).toBe('potentially-covered')
    for (const id of ['visa', 'luggage']) expect(coverage(id), id).toBe('unknown')
    for (const c of EXPENSE_CATEGORIES.filter((x) => x.phase === 'before-application')) expect(c.coverage, c.id).toBe('not-covered')
    for (const c of EXPENSE_CATEGORIES.filter((x) => x.coverage === 'potentially-covered')) expect(c.coverageBasis, c.id).toContain('U-B05')
  })

  it('states amounts only as official figures with their sources', () => {
    const figures = EXPENSE_CATEGORIES.flatMap((c) => [...(c.officialFigures ?? []), ...(c.indiaFigures ?? [])])
    for (const f of [...figures, LIVING_COST, ALLOWANCE_START.fact]) expectOfficial(f)
    for (const c of EXPENSE_CATEGORIES) {
      for (const t of [c.title, c.description, c.coverageNote, c.advice ?? '']) expect(t, c.id).not.toMatch(MONEY)
    }
    expect(MONEY.test(ALLOWANCE_START.advice)).toBe(false)
  })

  it('shows the published figures as published', () => {
    expect(LIVING_COST.text).toContain('“Approx. 750,000–1,000,000 KRW”')
    expect(LIVING_COST.sourceIds).toEqual(['S15'])
    const visa = EXPENSE_CATEGORIES.find((c) => c.id === 'visa')!.officialFigures!
    expect(visa).toHaveLength(1)
    expect(visa[0].sourceIds).toEqual(['S12'])
    expect(visa[0].year).toBe('General D-2/D-4 fees; GKS cases not verified')
    const mea = EXPENSE_CATEGORIES.find((c) => c.id === 'apostille')!.indiaFigures!
    expect(mea.every((f) => f.sourceIds.join() === 'S16')).toBe(true)
    // The same MEA fees as the Document Guide's India note.
    const guideFees = INDIA_APOSTILLE.points.find((p) => p.startsWith('Fees:'))!
    for (const fee of ['Rs 50 per apostille sticker', 'Rs 84 per document', 'Rs 3 per page']) {
      expect(guideFees, fee).toContain(fee)
      expect(mea[0].text, fee).toContain(fee)
    }
  })

  it('links only to pages and records that exist', () => {
    for (const c of EXPENSE_CATEGORIES) for (const l of c.links ?? []) expect(linkProblems(l.to), `${c.id} ${l.to}`).toEqual([])
    expect(REQUIREMENT_IDS.has(ALLOWANCE_START.requirementId)).toBe(true)
  })

  it('never estimates chances or calls a track better', () => {
    for (const c of EXPENSE_CATEGORIES) {
      for (const t of [c.description, c.coverageNote, c.advice ?? '']) {
        expect(wordingProblems(t), t).toEqual([])
        expect(dateProblems(t), t).toEqual([])
      }
    }
  })
})
