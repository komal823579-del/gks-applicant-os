import { describe, expect, it } from 'vitest'
import { GKSU_2027_TIMELINE } from '../../content/gksu-2027/timeline'
import type { TimelineEvent } from '../../content/model'
import { emptyProfileFields, type ProfileFields } from './profile'
import { OFFICIAL_TIMELINES, selectOfficialDates, VERIFIED_FOR_DASHBOARD } from './officialDates'

const kst = (local: string) => new Date(`${local}+09:00`)
const NOV_1 = kst('2026-11-01T00:00:00')
const DEC_22 = kst('2026-12-22T12:00:00')
const END_2027 = kst('2027-12-31T12:00:00')

const fields = (p: Partial<ProfileFields>): ProfileFields => ({ ...emptyProfileFields(), ...p })
const gksu2027 = (p: Partial<ProfileFields> = {}) => fields({ programme: 'gks-u', intendedYear: 2027, ...p })
const ids = (result: ReturnType<typeof selectOfficialDates>) => (result.kind === 'dates' ? result.events.map((e) => e.id) : result.kind)

describe('selectOfficialDates', () => {
  it('needs the programme and the GKS year', () => {
    expect(selectOfficialDates(emptyProfileFields(), DEC_22)).toEqual({ kind: 'needs-profile' })
    expect(selectOfficialDates(fields({ programme: 'gks-u' }), DEC_22)).toEqual({ kind: 'needs-profile' })
    expect(selectOfficialDates(fields({ intendedYear: 2027, track: 'embassy', stage: 'waiting' }), DEC_22)).toEqual({ kind: 'needs-profile' })
  })

  it('says when the app has no verified dates for the programme and year', () => {
    expect(selectOfficialDates(fields({ programme: 'gks-g', intendedYear: 2027 }), DEC_22)).toEqual({ kind: 'none-published', programme: 'gks-g', year: 2027 })
    expect(selectOfficialDates(fields({ programme: 'gks-u', intendedYear: 2028 }), DEC_22)).toEqual({ kind: 'none-published', programme: 'gks-u', year: 2028 })
    expect(selectOfficialDates(fields({ programme: 'gks-u', intendedYear: 2026 }), NOV_1)).toEqual({ kind: 'none-published', programme: 'gks-u', year: 2026 })
  })

  it('lists the next three 2027 GKS-U dates, soonest first, for both tracks when none is chosen', () => {
    expect(ids(selectOfficialDates(gksu2027(), NOV_1))).toEqual(['u27-university-round1', 'u27-university-documents', 'u27-university-round2'])
    expect(ids(selectOfficialDates(gksu2027(), DEC_22))).toEqual(['u27-university-round2', 'u27-embassy-round3', 'u27-topik-certificate'])
    const result = selectOfficialDates(gksu2027(), DEC_22)
    expect(result).toMatchObject({ kind: 'dates', programme: 'gks-u', year: 2027 })
  })

  it('keeps ongoing dates and leaves out passed ones', () => {
    // On 22 December the University Track result ("within December") and the 3rd round (until 23 December) are under way.
    const events = selectOfficialDates(gksu2027(), DEC_22, 50)
    expect(events.kind).toBe('dates')
    if (events.kind !== 'dates') return
    expect(events.events.map((e) => e.id)).toEqual([
      'u27-university-round2',
      'u27-embassy-round3',
      'u27-topik-certificate',
      'u27-embassy-round3-results',
      'u27-final-choice',
      'u27-graduation-documents',
      'u27-final-results',
      'u27-invitation',
    ])
    for (const e of events.events) expect(Date.parse(e.date.end)).toBeGreaterThanOrEqual(DEC_22.getTime())
  })

  it('honours the limit', () => {
    expect(ids(selectOfficialDates(gksu2027(), DEC_22, 1))).toEqual(['u27-university-round2'])
    expect(ids(selectOfficialDates(gksu2027(), DEC_22, 5))).toHaveLength(5)
  })

  it('leaves out dates that vary by university, and steps after arrival', () => {
    // The University Track application period (each university's own dates) was under way on 1 November 2026.
    const varies = GKSU_2027_TIMELINE.find((e) => e.id === 'u27-university-application')!
    expect(varies.verification).toBe('varies')
    expect(Date.parse(varies.date.end)).toBeGreaterThan(NOV_1.getTime())
    const all = selectOfficialDates(gksu2027(), NOV_1, 100)
    if (all.kind !== 'dates') throw new Error(all.kind)
    expect(all.events.map((e) => e.id)).not.toContain('u27-university-application')
    // Visa and travel (January–February 2027) and the programme starts are in the after-arrival layer.
    expect(all.events.map((e) => e.id)).not.toContain('u27-pre-departure')
    expect(all.events.some((e) => e.layer !== 'current')).toBe(false)
  })

  it('shows only the chosen track’s dates, with those for everyone', () => {
    expect(ids(selectOfficialDates(gksu2027({ track: 'embassy' }), NOV_1))).toEqual(['u27-embassy-round2', 'u27-embassy-round3', 'u27-topik-certificate'])
    expect(ids(selectOfficialDates(gksu2027({ track: 'university' }), NOV_1))).toEqual([
      'u27-university-round1',
      'u27-university-documents',
      'u27-university-round2',
    ])
    expect(ids(selectOfficialDates(gksu2027({ track: 'embassy' }), DEC_22))).toEqual(['u27-embassy-round3', 'u27-topik-certificate', 'u27-embassy-round3-results'])
    expect(ids(selectOfficialDates(gksu2027({ track: 'university' }), DEC_22))).toEqual([
      'u27-university-round2',
      'u27-topik-certificate',
      'u27-graduation-documents',
    ])
  })

  it('keeps tentative dates (the page labels them)', () => {
    const result = selectOfficialDates(gksu2027({ track: 'university' }), NOV_1)
    if (result.kind !== 'dates') throw new Error(result.kind)
    expect(result.events[0]).toMatchObject({ id: 'u27-university-round1', tentative: true, verification: 'confirmed-ko' })
  })

  it('says when every date has passed', () => {
    expect(selectOfficialDates(gksu2027(), END_2027)).toEqual({ kind: 'all-past', programme: 'gks-u', year: 2027 })
    expect(selectOfficialDates(gksu2027({ track: 'embassy' }), END_2027)).toEqual({ kind: 'all-past', programme: 'gks-u', year: 2027 })
    // The last official step, invitation letters "within January 2027", ends on 31 January.
    expect(ids(selectOfficialDates(gksu2027(), kst('2027-01-31T12:00:00')))).toEqual(['u27-invitation'])
    expect(selectOfficialDates(gksu2027(), kst('2027-02-01T00:00:00')).kind).toBe('all-past')
  })

  it('returns only verified, current-year dates for the profile’s programme, year and track', () => {
    const clocks = ['2026-08-01T00:00:00', '2026-09-20T09:00:00', '2026-11-01T00:00:00', '2026-12-22T12:00:00', '2026-12-29T19:00:00', '2027-01-10T00:00:00'].map(kst)
    for (const now of clocks)
      for (const track of [null, 'embassy', 'university'] as const) {
        const result = selectOfficialDates(gksu2027({ track }), now, 100)
        if (result.kind !== 'dates') throw new Error(`${now.toISOString()} ${track}: ${result.kind}`)
        for (const e of result.events) {
          expect(VERIFIED_FOR_DASHBOARD).toContain(e.verification)
          expect(e.layer).toBe('current')
          expect(e.program).toBe('gks-u')
          expect(e.year).toBe(2027)
          if (track) expect(['all', track]).toContain(e.track)
        }
      }
  })

  it('matches against any list of timelines, never across programmes or years', () => {
    const base = GKSU_2027_TIMELINE.find((e) => e.id === 'u27-final-results')!
    const other: TimelineEvent[] = [
      { ...base, id: 'g27-x', program: 'gks-g' },
      { ...base, id: 'u28-x', year: 2028 },
      { ...base, id: 'u27-history', layer: 'history' },
      { ...base, id: 'u27-single', verification: 'single-source' },
      { ...base, id: 'u27-unverified', verification: 'not-verified' },
      { ...base, id: 'u27-old', verification: 'historical' },
    ]
    expect(selectOfficialDates(gksu2027(), DEC_22, 3, other)).toEqual({ kind: 'none-published', programme: 'gks-u', year: 2027 })
    expect(ids(selectOfficialDates(fields({ programme: 'gks-g', intendedYear: 2027 }), DEC_22, 3, other))).toEqual(['g27-x'])
  })
})

describe('OFFICIAL_TIMELINES', () => {
  // Each timeline file lives in a folder named after its programme and year, e.g. src/content/gksu-2027/timeline.ts.
  const files = import.meta.glob<Record<string, unknown>>('/src/content/*/timeline.ts', { eager: true })
  const fileEvents = Object.entries(files).map(([path, module]) => {
    const match = /\/gks([ug])-(\d{4})\/timeline\.ts$/.exec(path)
    if (!match) throw new Error(`Timeline file outside a programme-and-year folder: ${path}`)
    const events = Object.values(module).filter(Array.isArray).flat() as TimelineEvent[]
    return { path, program: `gks-${match[1]}`, year: Number(match[2]), events }
  })

  it('takes in every timeline file of the app', () => {
    expect(fileEvents.length).toBeGreaterThan(0)
    for (const file of fileEvents) for (const e of file.events) expect(OFFICIAL_TIMELINES, `${file.path} ${e.id}`).toContain(e)
  })

  it('has each event under the programme and year of its file', () => {
    for (const e of OFFICIAL_TIMELINES) {
      const file = fileEvents.find((f) => f.events.includes(e))
      expect(file, e.id).toBeDefined()
      expect({ id: e.id, program: e.program, year: e.year }).toEqual({ id: e.id, program: file!.program, year: file!.year })
    }
  })

  it('has each event once', () => {
    const all = OFFICIAL_TIMELINES.map((e) => e.id)
    expect(new Set(all).size).toBe(all.length)
  })
})
