import { describe, expect, it } from 'vitest'
import { NAV_SECTIONS } from '../app/nav'
import { eventStatus, sortEvents } from '../domain/dates'
import { dayMonthRange } from '../domain/timeline'
import { GLOSSARY } from './glossary'
import { GKSU_2027_PROGRAMMES, GKSU_2027_TOTALS, INDIA_2027_PLACES } from './gksu-2027/programme'
import { GKSU_2027_TIMELINE } from './gksu-2027/timeline'
import { TRACK_CONSIDERATIONS, TRACK_DECISION_GUIDE, TRACK_ROWS } from './gksu-2027/tracks'
import { UNIVERSITY_TRACK_PLANS_2027 } from './gksu-2027/university-track-plans'
import { GKS_101 } from './guides/gks101'
import { GKSU_ROUNDS_2026_VS_2027, PAST_CYCLES } from './history'
import type { GuideBlock, SourceId } from './model'
import { SOURCES } from './sources'
import { STAGES } from './stages'
import { UNIVERSITIES, UNIVERSITY_DATA, getUniversity } from './universities'
import { formatDay } from '../domain/dates'

/** Every route the Phase 1 plan defines (docs/implementation-plan.md §5). */
const PLANNED_ROUTES = new Set([
  '/',
  '/start',
  '/guide',
  '/gks-101',
  '/eligibility',
  '/tracks',
  '/timeline',
  '/apply',
  '/after-selection',
  '/arrival',
  '/prepare',
  '/roadmap',
  '/checklist',
  '/documents',
  '/expenses',
  '/writing',
  '/interview',
  '/universities',
  '/departments',
  '/more',
  '/updates',
  '/sources',
  '/settings',
  '/about',
])

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const KST_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/
const isYmd = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s))
const sourceExists = (id: SourceId) => id in SOURCES
const ymdOf = (iso: string) => iso.slice(0, 10)
const timeOf = (iso: string) => iso.slice(11, 16)

/** All "16 October 2026" style dates in a text, as YYYY-MM-DD, with the weekday written before them, if any. */
function datesIn(text: string): { ymd: string; weekday?: string }[] {
  const re = new RegExp(`(?:(${WEEKDAYS.join('|')}) )?(\\d{1,2}) (${MONTHS.join('|')}) (\\d{4})`, 'g')
  return [...text.matchAll(re)].map((m) => ({
    ymd: `${m[4]}-${String(MONTHS.indexOf(m[3]) + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`,
    weekday: m[1],
  }))
}

function blockTexts(b: GuideBlock): string[] {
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
      return [b.title ?? '', ...b.links.map((l) => l.label)]
  }
}

describe('2027 GKS-U timeline', () => {
  it('has unique ids and valid Korea-time dates', () => {
    const ids = GKSU_2027_TIMELINE.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const e of GKSU_2027_TIMELINE) {
      expect(e.date.start, e.id).toMatch(KST_ISO)
      expect(e.date.end, e.id).toMatch(KST_ISO)
      expect(Date.parse(e.date.start), e.id).toBeLessThanOrEqual(Date.parse(e.date.end))
      expect(e.date.display.trim(), e.id).not.toBe('')
    }
  })

  it('cites existing sources for every event', () => {
    for (const e of GKSU_2027_TIMELINE) {
      expect(e.sourceIds.length, e.id).toBeGreaterThan(0)
      for (const id of e.sourceIds) expect(sourceExists(id), `${e.id} ${id}`).toBe(true)
      if (e.noticeUrl) expect(e.noticeUrl, e.id).toMatch(/^https:\/\/www\.studyinkorea\.go\.kr\/ko\/notice\/scholarshipsRead\.do\?nttId=\d+&/)
    }
  })

  it('writes the same dates, weekdays and times as the data', () => {
    for (const e of GKSU_2027_TIMELINE) {
      const allowed = new Set([ymdOf(e.date.start), ymdOf(e.date.end)])
      for (const d of datesIn(e.date.display)) {
        expect(allowed.has(d.ymd), `${e.id}: ${d.ymd} not in ${[...allowed]}`).toBe(true)
        if (d.weekday) {
          const [y, m, day] = d.ymd.split('-').map(Number)
          expect(WEEKDAYS[new Date(Date.UTC(y, m - 1, day)).getUTCDay()], `${e.id} weekday`).toBe(d.weekday)
        }
      }
      if (e.date.precision === 'exact') {
        const times = new Set([timeOf(e.date.start), timeOf(e.date.end)])
        for (const t of e.date.display.match(/\b\d{2}:\d{2}\b/g) ?? []) expect(times.has(t), `${e.id} time ${t}`).toBe(true)
      }
    }
  })

  it('says so when a date is tentative or was changed', () => {
    for (const e of GKSU_2027_TIMELINE) {
      if (e.tentative) expect(e.date.display, e.id).toMatch(/tentative|expected/i)
      if (e.updatedByNotice) expect(e.sourceIds, e.id).toContain('S2')
    }
  })

  it('on 6 December 2026 shows applications as past and final results as upcoming', () => {
    const now = new Date('2026-12-06T12:00:00+09:00')
    const status = (id: string) => eventStatus(GKSU_2027_TIMELINE.find((e) => e.id === id)!.date, now)
    expect(status('u27-embassy-application')).toBe('past')
    expect(status('u27-university-application')).toBe('past')
    expect(status('u27-embassy-round2')).toBe('past')
    expect(status('u27-embassy-round3')).toBe('ongoing')
    expect(status('u27-final-results')).toBe('upcoming')
  })
})

describe('history (PRD §6.5: never presented as deadlines)', () => {
  it('has valid dates, in order, from the official board', () => {
    const labels = PAST_CYCLES.map((c) => c.label)
    expect(new Set(labels).size).toBe(labels.length)
    for (const c of PAST_CYCLES) {
      expect(isYmd(c.guideline.date), c.label).toBe(true)
      expect(c.sourceIds, c.label).toContain('S4')
      for (const id of c.sourceIds) expect(sourceExists(id), `${c.label} ${id}`).toBe(true)
      if (c.finalResults) {
        expect(isYmd(c.finalResults.date), c.label).toBe(true)
        expect(c.finalResults.date > c.guideline.date, c.label).toBe(true)
      }
    }
  })

  it('every past cycle except the one in progress has final results', () => {
    expect(PAST_CYCLES.filter((c) => !c.finalResults).map((c) => c.label)).toEqual(['2027 GKS-U'])
  })

  it('writes the 2026 round dates as the data says', () => {
    for (const r of GKSU_ROUNDS_2026_VS_2027) expect(formatDay(r.previous.date, 'en-GB'), r.label).toBe(r.previous.display)
  })

  it('summarises when past notices appeared', () => {
    const u = PAST_CYCLES.filter((c) => c.program === 'gks-u')
    const g = PAST_CYCLES.filter((c) => c.program === 'gks-g')
    expect(dayMonthRange(u.map((c) => c.guideline.date))).toBe('5 and 11 September')
    expect(dayMonthRange(u.flatMap((c) => (c.finalResults ? [c.finalResults.date] : [])))).toBe('9 and 12 January')
    expect(dayMonthRange(g.map((c) => c.guideline.date))).toBe('24 January and 10 February')
    expect(dayMonthRange(g.flatMap((c) => (c.finalResults ? [c.finalResults.date] : [])))).toBe('28 June and 2 July')
  })
})

describe('programmes, places and the university dataset', () => {
  it('places add up to the published totals', () => {
    const sum = (track: 'embassy' | 'university') => GKSU_2027_PROGRAMMES.filter((p) => p.track === track).reduce((n, p) => n + p.places, 0)
    expect(sum('embassy')).toBe(GKSU_2027_TOTALS.embassyPlaces)
    expect(sum('embassy') + sum('university')).toBe(GKSU_2027_TOTALS.places)
    expect(INDIA_2027_PLACES.general + INDIA_2027_PLACES.rgks + INDIA_2027_PLACES.oa).toBe(INDIA_2027_PLACES.total)
  })

  it('the dataset matches the published institution counts', () => {
    expect(UNIVERSITIES.length).toBe(GKSU_2027_TOTALS.institutions)
    expect(UNIVERSITIES.filter((u) => u.embassyType === 'A').length).toBe(GKSU_2027_TOTALS.typeA)
    expect(UNIVERSITIES.filter((u) => u.embassyType === 'B').length).toBe(GKSU_2027_TOTALS.typeB)
    expect(UNIVERSITIES.filter((u) => u.uic === 'bachelor').length).toBe(GKSU_2027_TOTALS.uicBachelorInstitutions)
    expect(UNIVERSITIES.filter((u) => u.uic === 'associate').length).toBe(GKSU_2027_TOTALS.uicAssociateInstitutions)
    expect(UNIVERSITIES.filter((u) => u.uic).length).toBe(GKSU_2027_TOTALS.uicInstitutions)
    expect(UNIVERSITIES.filter((u) => u.associate).length).toBe(GKSU_2027_TOTALS.associateInstitutions)
    expect(UNIVERSITY_DATA.programYear).toBe(2027)
  })

  it('UIC department quotas add up to the UIC places', () => {
    const uic = GKSU_2027_PROGRAMMES.find((p) => p.id === 'uic')!
    const quotas = UNIVERSITIES.flatMap((u) => u.uicQuotas ?? [])
    expect(quotas.reduce((n, q) => n + q.quota, 0)).toBe(uic.places)
  })

  it('has unique university ids', () => {
    expect(new Set(UNIVERSITIES.map((u) => u.id)).size).toBe(UNIVERSITIES.length)
  })
})

describe('University Track plans (S3)', () => {
  it('refer to institutions in the dataset that run that programme', () => {
    for (const p of UNIVERSITY_TRACK_PLANS_2027) {
      const u = getUniversity(p.universityId)
      expect(u, p.universityId).toBeDefined()
      if (p.programme === 'uic-bachelor') expect(u!.uic, p.universityId).toBe('bachelor')
      if (p.programme === 'uic-associate') expect(u!.uic, p.universityId).toBe('associate')
      if (p.programme === 'associate') expect(u!.associate, p.universityId).toBe(true)
    }
  })

  it('cover every participating institution exactly once per programme', () => {
    const keys = UNIVERSITY_TRACK_PLANS_2027.map((p) => `${p.programme}:${p.universityId}`)
    expect(new Set(keys).size).toBe(keys.length)
    const count = (programme: string) => UNIVERSITY_TRACK_PLANS_2027.filter((p) => p.programme === programme).length
    expect(count('uic-bachelor')).toBe(GKSU_2027_TOTALS.uicBachelorInstitutions)
    expect(count('uic-associate')).toBe(GKSU_2027_TOTALS.uicAssociateInstitutions)
    expect(count('associate')).toBe(GKSU_2027_TOTALS.associateInstitutions)
  })

  it('copy no e-mail addresses, phone numbers or links (privacy rule)', () => {
    for (const p of UNIVERSITY_TRACK_PLANS_2027) {
      const text = Object.values(p).join(' ')
      expect(text, p.universityId).not.toMatch(/@|https?:|www\.|\+\d|\d{2,4}-\d{3,4}-\d{4}/)
    }
  })
})

describe('track comparison (PRD §6.4)', () => {
  it('covers every PRD comparison point with sources', () => {
    const ids = TRACK_ROWS.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const required of ['route', 'submission', 'stages', 'choices', 'university-requirements', 'country', 'dates']) expect(ids).toContain(required)
    for (const r of TRACK_ROWS) {
      for (const cell of [r.embassy, r.university]) {
        expect(cell.sourceIds.length, r.id).toBeGreaterThan(0)
        for (const id of cell.sourceIds) expect(sourceExists(id), `${r.id} ${id}`).toBe(true)
      }
    }
    for (const q of TRACK_DECISION_GUIDE) for (const id of q.sourceIds) expect(sourceExists(id), q.question).toBe(true)
    expect(TRACK_CONSIDERATIONS.embassy.points.length).toBeGreaterThan(0)
    expect(TRACK_CONSIDERATIONS.university.points.length).toBeGreaterThan(0)
  })
})

describe('GKS 101 and glossary (PRD §6.2)', () => {
  it('covers the PRD topics', () => {
    const ids = GKS_101.sections.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const topic of ['what', 'who-runs-it', 'levels', 'benefits', 'not-covered', 'eligibility', 'tracks', 'selection', 'language', 'universities'])
      expect(ids).toContain(topic)
  })

  it('gives every official statement a source and a verification status', () => {
    for (const section of GKS_101.sections) {
      for (const b of section.blocks) {
        if (b.kind === 'facts') {
          for (const f of b.facts) {
            for (const id of f.sourceIds) expect(sourceExists(id), f.text).toBe(true)
            if (f.trust === 'official') {
              expect(f.sourceIds.length, f.text).toBeGreaterThan(0)
              expect(f.verification, f.text).toBeDefined()
              // Year-dependent facts carry their year; facts without one may cite only sources not tied to a scholarship year.
              if (!f.year) for (const id of f.sourceIds) expect(SOURCES[id].applicableYear ?? 'All', f.text).toBe('All')
            }
          }
        }
        if ((b.kind === 'text' || b.kind === 'callout' || b.kind === 'steps') && b.trust === 'official') {
          const ids = b.kind === 'steps' ? b.steps.flatMap((s) => s.sourceIds ?? []) : (b.sourceIds ?? [])
          expect(ids.length, section.id).toBeGreaterThan(0)
        }
        if (b.kind === 'links') for (const l of b.links) expect(l.href, l.label).toMatch(/^https:\/\//)
      }
    }
    for (const id of GKS_101.sourceIds) expect(sourceExists(id)).toBe(true)
  })

  it('has unique glossary terms with existing sources', () => {
    const terms = GLOSSARY.map((t) => t.term)
    expect(new Set(terms).size).toBe(terms.length)
    for (const t of GLOSSARY) {
      expect(t.sourceIds.length, t.term).toBeGreaterThan(0)
      for (const id of t.sourceIds) expect(sourceExists(id), `${t.term} ${id}`).toBe(true)
    }
  })
})

describe('Start Here stages (PRD §6.1, §13.2)', () => {
  it('are the eight PRD entry points, in order', () => {
    expect(STAGES.map((s) => s.title)).toEqual([
      'Just exploring GKS',
      'Checking eligibility',
      'Preparing an application',
      'Organizing documents',
      'Waiting for results',
      'Selected for GKS',
      'Preparing for Korea',
      'Already in Korea',
    ])
  })

  it('answer the four questions and link only to planned pages', () => {
    const guideAnchors = new Set([...GKS_101.sections.map((s) => s.id), 'glossary'])
    for (const s of STAGES) {
      expect(s.where, s.id).not.toBe('')
      expect(s.understand.length, s.id).toBeGreaterThan(0)
      expect(s.next.length, s.id).toBeGreaterThan(0)
      expect(s.verify.length, s.id).toBeGreaterThan(0)
      for (const id of s.verify) expect(sourceExists(id), `${s.id} ${id}`).toBe(true)
      for (const l of s.links) {
        const [path, hash] = l.to.split('#')
        expect(PLANNED_ROUTES.has(path), `${s.id} → ${l.to}`).toBe(true)
        if (hash) {
          expect(path, l.to).toBe('/gks-101')
          expect(guideAnchors.has(hash), l.to).toBe(true)
        }
      }
    }
  })
})

describe('navigation', () => {
  it('lists only planned routes', () => {
    for (const s of NAV_SECTIONS) {
      expect(PLANNED_ROUTES.has(s.to), s.to).toBe(true)
      for (const p of s.pages) expect(PLANNED_ROUTES.has(p.to), p.to).toBe(true)
    }
  })
})

describe('wording rules for guidance content (PRD §6.3, §6.4, §11.5, §13.3)', () => {
  const texts = [
    ...GKSU_2027_TIMELINE.flatMap((e) => [e.title, e.detail ?? '', e.who ?? '', e.updatedByNotice ?? '', e.date.display]),
    ...TRACK_ROWS.flatMap((r) => [r.label, r.embassy.text, r.university.text]),
    ...Object.values(TRACK_CONSIDERATIONS).flatMap((c) => [c.title, ...c.points]),
    ...TRACK_DECISION_GUIDE.flatMap((q) => [q.question, q.answer]),
    ...GKS_101.sections.flatMap((s) => [s.title, ...s.blocks.flatMap(blockTexts)]),
    ...GLOSSARY.flatMap((t) => [t.term, t.definition]),
    ...STAGES.flatMap((s) => [s.where, ...s.understand, ...s.next]),
    ...GKSU_2027_PROGRAMMES.flatMap((p) => [p.description, p.universities]),
  ]

  it('never estimates chances, probabilities or success rates', () => {
    // Statements that the app does NOT estimate chances are allowed.
    const disclaimer = /\b(never|not|cannot) (estimates?|calculates?|shows?) (your |the )?chances? of selection\b/gi
    for (const t of texts) expect(t.replace(disclaimer, ''), t).not.toMatch(/\b(probabilit|chances? of|likelihood|success rate|readiness score)/i)
  })

  it('never calls one track better', () => {
    for (const t of texts) expect(t, t).not.toMatch(/\bbetter track\b|track is better|best track|better option/i)
  })
})

describe('scholarship years', () => {
  it('cite existing sources for their status', async () => {
    const { SCHOLARSHIP_YEARS, statusYears } = await import('./programs')
    for (const y of SCHOLARSHIP_YEARS) {
      expect(y.sourceIds.length, y.label).toBeGreaterThan(0)
      for (const id of y.sourceIds) expect(sourceExists(id), `${y.label} ${id}`).toBe(true)
    }
    expect(statusYears('gks-u').map((y) => y.label)).toEqual(['2027 GKS-U', '2028 GKS-U'])
    expect(statusYears('gks-g').map((y) => y.label)).toEqual(['2027 GKS-G', '2026 GKS-G'])
  })
})

describe('timeline order', () => {
  it('lists the invitation letters after the final results', () => {
    const order = sortEvents(GKSU_2027_TIMELINE).map((e) => e.id)
    expect(order.indexOf('u27-invitation')).toBeGreaterThan(order.indexOf('u27-final-results'))
  })
})
