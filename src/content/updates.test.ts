import { describe, expect, it } from 'vitest'
import { linkProblems } from '../test/links'
import { dateProblems, wordingProblems } from '../test/text'
import { expectedSteps } from '../domain/updates'
import { GKSU_2027_TIMELINE } from './gksu-2027/timeline'
import { SCHOLARSHIP_YEARS } from './programs'
import { noticeUrl, SOURCES } from './sources'
import { EXPECTED_EVENT_IDS, UPDATE_BOARDS, UPDATES, UPDATES_LAST_CHECKED } from './updates'

const isYmd = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s)

/** Official hosts an update may link to: Study in Korea (NIIED's board), NIIED, KEC India, the Embassy of Korea in India. */
const OFFICIAL_HOSTS = ['www.studyinkorea.go.kr', 'www.niied.go.kr', 'kecindia.org', 'overseas.mofa.go.kr']

/** Every field PRD §6.15 asks each update to show. */
const PRD_FIELDS = ['title', 'summary', 'sourceId', 'url', 'publicationDate', 'applicableYear', 'program', 'scope', 'type', 'importance', 'verification'] as const

/** Labels of the scholarship years whose cycle has ended. */
const COMPLETED = new Set(SCHOLARSHIP_YEARS.filter((y) => y.status === 'previous').map((y) => y.label))

describe('official updates (PRD §6.15)', () => {
  it('have unique ids and unique links', () => {
    expect(new Set(UPDATES.map((u) => u.id)).size).toBe(UPDATES.length)
    expect(new Set(UPDATES.map((u) => u.url)).size).toBe(UPDATES.length)
  })

  it('show every PRD field', () => {
    for (const u of UPDATES) for (const f of PRD_FIELDS) expect(String(u[f] ?? '').trim(), `${u.id}.${f}`).not.toBe('')
  })

  it('have real ISO dates, none after the last check', () => {
    expect(isYmd(UPDATES_LAST_CHECKED)).toBe(true)
    for (const u of UPDATES) {
      expect(isYmd(u.publicationDate), u.id).toBe(true)
      expect(u.publicationDate <= UPDATES_LAST_CHECKED, u.id).toBe(true)
    }
  })

  it('are sorted newest first', () => {
    const dates = UPDATES.map((u) => u.publicationDate)
    expect(dates).toEqual([...dates].sort().reverse())
  })

  it('cite official sources that exist', () => {
    for (const u of UPDATES) {
      const source = SOURCES[u.sourceId]
      expect(source, `${u.id} cites ${u.sourceId}`).toBeDefined()
      expect(source.trust, u.id).toBe('official')
    }
  })

  it('link only to official sites, over https', () => {
    for (const u of UPDATES) {
      const url = new URL(u.url)
      expect(url.protocol, u.id).toBe('https:')
      expect(OFFICIAL_HOSTS, `${u.id} ${url.hostname}`).toContain(url.hostname)
    }
  })

  it('link to the notice itself: the registry link when the notice is a registry source', () => {
    for (const u of UPDATES) {
      const url = new URL(u.url)
      if (url.hostname === 'www.studyinkorea.go.kr') {
        const id = Number(url.searchParams.get('nttId'))
        expect(u.url, u.id).toBe(noticeUrl(id))
        expect(u.id, u.url).toBe(`niied-${id}`)
        // A notice that has its own registry entry is cited by that entry, not by the board.
        const registry = Object.values(SOURCES).find((s) => s.url === u.url && s.id !== 'S4')
        expect(u.sourceId, u.id).toBe(registry ? registry.id : 'S4')
      } else if (url.hostname === 'kecindia.org') {
        expect(u.sourceId, u.id).toBe('S27')
        expect(u.url, u.id).toMatch(/^https:\/\/kecindia\.org\/en\/notices\/\d+$/)
      }
    }
  })

  it('label past cycles as history and the current cycle as current', () => {
    for (const u of UPDATES) {
      if (COMPLETED.has(u.applicableYear)) expect(u.verification, u.id).toBe('historical')
      else expect(u.verification, u.id).not.toBe('historical')
    }
  })

  it('translate titles published only in Korean, and only those', () => {
    for (const u of UPDATES) {
      const koreanOnly = !/[A-Za-z]/.test(u.title)
      expect(Boolean(u.titleTranslation), u.id).toBe(koreanOnly)
    }
  })

  it('use valid dates and allowed wording', () => {
    for (const u of UPDATES) {
      const text = [u.title, u.summary, u.note ?? '', u.related?.label ?? ''].join(' ')
      expect(dateProblems(text), u.id).toEqual([])
      expect(wordingProblems(text), u.id).toEqual([])
    }
  })

  it('link only to app pages that exist', () => {
    for (const u of UPDATES) if (u.related) expect(linkProblems(u.related.to), u.id).toEqual([])
  })

  it('point to the boards where notices appear', () => {
    for (const b of UPDATE_BOARDS) expect(SOURCES[b.sourceId]?.url, b.sourceId).toBeTruthy()
  })
})

describe('expected steps', () => {
  it('are timeline events of the current cycle with no notice yet on the last check', () => {
    const steps = expectedSteps(GKSU_2027_TIMELINE, EXPECTED_EVENT_IDS, new Date(`${UPDATES_LAST_CHECKED}T12:00:00+09:00`))
    expect(steps).toHaveLength(EXPECTED_EVENT_IDS.length)
    for (const { event, status } of steps) {
      expect(event.layer, event.id).toBe('current')
      expect(status, event.id).not.toBe('past')
      expect(event.noticeUrl, event.id).toBeUndefined()
    }
  })
})
