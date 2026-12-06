import { describe, expect, it } from 'vitest'
import matrixDoc from '../../docs/research/C-requirement-matrix.md?raw'
import inventoryDoc from '../../docs/research/B-information-inventory.md?raw'
import { NOT_VERIFIED_MESSAGE } from './config'
import { RULE_SETS } from './eligibility-rules'
import { GKSG_2026_REQUIREMENTS } from './gksg-2026/requirements'
import { GKSU_2027_REQUIREMENTS } from './gksu-2027/requirements'
import { LIFE_REQUIREMENTS } from './life-requirements'
import type { Fact, Requirement, SourceId } from './model'
import { PROGRAMS, SCHOLARSHIP_YEARS, latestPublished } from './programs'
import { BLOCKED_SOURCE_HOSTS, SOURCE_LIST, SOURCES } from './sources'

const REQUIREMENTS: Requirement[] = [...GKSU_2027_REQUIREMENTS, ...GKSG_2026_REQUIREMENTS, ...LIFE_REQUIREMENTS]

const ruleFacts: Fact[] = Object.values(RULE_SETS)
  .flat()
  .flatMap((r) => [...r.alsoRequired, ...r.notes])

const isYmd = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s))

describe('source registry', () => {
  it('has unique ids S1–S32 in order', () => {
    expect(SOURCE_LIST.map((s) => s.id)).toEqual(Array.from({ length: 32 }, (_, i) => `S${i + 1}`))
  })

  it('matches the research inventory: every registry id is described in B', () => {
    for (const s of SOURCE_LIST) expect(inventoryDoc, s.id).toMatch(new RegExp(`\\| ${s.id} \\|`))
  })

  it('has valid dates and https links', () => {
    for (const s of SOURCE_LIST) {
      expect(isYmd(s.lastVerified), s.id).toBe(true)
      if (s.publicationDate) expect(isYmd(s.publicationDate), s.id).toBe(true)
      for (const url of [s.url, ...(s.files ?? []).map((f) => f.url)].filter(Boolean)) {
        expect(url, s.id).toMatch(/^https:\/\//)
      }
    }
  })

  it('every official source that could be opened has a link', () => {
    for (const s of SOURCE_LIST.filter((x) => x.trust === 'official' && x.reachable === 'yes')) expect(s.url, s.id).toBeTruthy()
  })

  it('never links to unofficial copies', () => {
    for (const s of SOURCE_LIST) {
      for (const url of [s.url, ...(s.files ?? []).map((f) => f.url)].filter(Boolean) as string[]) {
        const host = new URL(url).hostname
        for (const blocked of BLOCKED_SOURCE_HOSTS) expect(host.endsWith(blocked), `${s.id} ${host}`).toBe(false)
      }
    }
  })
})

describe('requirements', () => {
  it('have unique ids', () => {
    const ids = REQUIREMENTS.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('match the research requirement matrix in both directions', () => {
    const docIds = new Set([...matrixDoc.matchAll(/^\| ([A-Z]-[A-Z]?\d{2}) \|/gm)].map((m) => m[1]))
    expect(docIds.size).toBeGreaterThan(80)
    expect(new Set(REQUIREMENTS.map((r) => r.id))).toEqual(docIds)
  })

  it('cite sources that exist, and official sources unless not verified', () => {
    for (const r of REQUIREMENTS) {
      expect(r.sourceIds.length, r.id).toBeGreaterThan(0)
      for (const id of r.sourceIds) expect(SOURCES[id], `${r.id} → ${id}`).toBeDefined()
      if (r.verification !== 'not-verified') {
        expect(r.sourceIds.some((id) => SOURCES[id].trust === 'official' && SOURCES[id].reachable === 'yes'), r.id).toBe(true)
      }
    }
  })

  it('explain every unverified item', () => {
    for (const r of REQUIREMENTS.filter((x) => x.verification === 'not-verified')) expect(r.note, r.id).toBeTruthy()
  })

  it('are labelled with the year of a published guideline', () => {
    for (const r of REQUIREMENTS) {
      if (r.year === 'current') continue
      const year = SCHOLARSHIP_YEARS.find((y) => y.programId === r.program && y.year === r.year)
      expect(year?.status, r.id).not.toBe('not-published')
      expect(year, r.id).toBeDefined()
    }
  })

  it('mark last year’s graduate rules as historical', () => {
    for (const r of GKSG_2026_REQUIREMENTS) expect(r.verification, r.id).toBe('historical')
  })
})

describe('eligibility rules', () => {
  it('refer only to requirements that exist', () => {
    const ids = new Set(REQUIREMENTS.map((r) => r.id))
    for (const rules of Object.values(RULE_SETS).flat()) {
      const refs = [
        rules.education,
        rules.age,
        rules.graduation,
        rules.grades,
        rules.citizenship,
        rules.koreanSchooling,
        rules.finalYearInKorea,
        rules.previousScholarship,
        rules.cancelledScholarship,
        rules.recentWithdrawal,
      ]
      for (const ref of refs) {
        expect(ref.requirementIds.length, rules.label).toBeGreaterThan(0)
        for (const id of ref.requirementIds) expect(ids.has(id), `${rules.label} → ${id}`).toBe(true)
        for (const s of ref.sourceIds) expect(SOURCES[s as SourceId], s).toBeDefined()
      }
    }
  })

  it('exist only for years whose guideline is published', () => {
    for (const [program, sets] of Object.entries(RULE_SETS)) {
      for (const r of sets) {
        const year = SCHOLARSHIP_YEARS.find((y) => y.programId === program && y.year === r.year)
        expect(year && year.status !== 'not-published', r.label).toBe(true)
      }
    }
  })

  it('give official facts a source and a verification status', () => {
    for (const f of ruleFacts.filter((x) => x.trust === 'official')) {
      expect(f.sourceIds.length, f.text).toBeGreaterThan(0)
      expect(f.verification, f.text).toBeTruthy()
    }
  })
})

describe('programmes and years', () => {
  it('each programme has a published year to fall back on', () => {
    for (const id of Object.keys(PROGRAMS)) expect(latestPublished(id as keyof typeof PROGRAMS).status).not.toBe('not-published')
  })

  it('unpublished years cite no guideline', () => {
    for (const y of SCHOLARSHIP_YEARS.filter((x) => x.status === 'not-published')) {
      expect(y.officialGuidelineSourceId, y.label).toBeUndefined()
      expect(y.summary, y.label).toMatch(/^Not published/)
    }
  })

  it('uses the PRD wording for unverified current requirements', () => {
    expect(NOT_VERIFIED_MESSAGE).toBe('Current requirement not yet verified. Please consult the latest official announcement.')
  })
})

describe('wording rules (PRD §6.3, §6.4, §11.5, §13.3)', () => {
  const texts = [
    ...REQUIREMENTS.flatMap((r) => [r.title, r.description, r.note ?? '']),
    ...ruleFacts.map((f) => f.text),
    ...SCHOLARSHIP_YEARS.map((y) => y.summary),
  ]

  it('never estimates chances, probabilities or success rates', () => {
    for (const t of texts) expect(t, t).not.toMatch(/\b(probabilit|chances? of|likelihood|success rate|readiness score)/i)
  })

  it('never calls one track better', () => {
    for (const t of texts) expect(t, t).not.toMatch(/\bbetter track\b|track is better|best track/i)
  })
})
