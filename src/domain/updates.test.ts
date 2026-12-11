import { describe, expect, it } from 'vitest'
import { kstDay } from '../content/kst'
import type { TimelineEvent, Update } from '../content/model'
import { expectedSteps, filterUpdates, NO_FILTERS } from './updates'

const u = (id: string, publicationDate: string, program: Update['program'], type: Update['type']): Update => ({
  id,
  title: id,
  summary: 's',
  sourceId: 'S4',
  url: `https://www.studyinkorea.go.kr/${id}`,
  publicationDate,
  applicableYear: 'All',
  program,
  scope: 'All countries',
  type,
  importance: 'normal',
  verification: 'confirmed',
})

const LIST = [u('a', '2025-01-01', 'gks-u', 'guideline'), u('b', '2026-06-01', 'gks-g', 'result'), u('c', '2024-07-22', 'all', 'safety')]

describe('filterUpdates', () => {
  it('sorts newest first without filters', () => {
    expect(filterUpdates(LIST, NO_FILTERS).map((x) => x.id)).toEqual(['b', 'a', 'c'])
  })

  it('filters by programme; "general" means notices for every programme', () => {
    expect(filterUpdates(LIST, { program: 'gks-u', type: 'any' }).map((x) => x.id)).toEqual(['a'])
    expect(filterUpdates(LIST, { program: 'gks-g', type: 'any' }).map((x) => x.id)).toEqual(['b'])
    expect(filterUpdates(LIST, { program: 'general', type: 'any' }).map((x) => x.id)).toEqual(['c'])
  })

  it('filters by type and combines filters', () => {
    expect(filterUpdates(LIST, { program: 'any', type: 'safety' }).map((x) => x.id)).toEqual(['c'])
    expect(filterUpdates(LIST, { program: 'gks-u', type: 'result' })).toEqual([])
  })

  it('does not change the list it is given', () => {
    const copy = [...LIST]
    filterUpdates(LIST, NO_FILTERS)
    expect(LIST).toEqual(copy)
  })
})

describe('expectedSteps', () => {
  const event: TimelineEvent = {
    id: 'x',
    program: 'gks-u',
    year: 2027,
    layer: 'current',
    phase: 'final-results',
    title: 'Final results',
    date: kstDay('2027-01-07', '7 January 2027'),
    track: 'all',
    sourceIds: ['S1'],
    verification: 'confirmed',
  }

  it('says whether the date has passed', () => {
    expect(expectedSteps([event], ['x'], new Date('2026-12-11T12:00:00+09:00'))[0].status).toBe('upcoming')
    expect(expectedSteps([event], ['x'], new Date('2027-01-08T00:00:00+09:00'))[0].status).toBe('past')
  })

  it('rejects unknown events', () => {
    expect(() => expectedSteps([event], ['missing'], new Date())).toThrow(/missing/)
  })
})
