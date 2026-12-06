import { describe, expect, it } from 'vitest'
import type { ChecklistItem } from '../content/model'
import { ROADMAP } from '../content/roadmap'
import { applies, audienceLabels, audienceOf, nextStage, requirementFor, summarize, type Audience } from './checklist'

const anyone: Audience = { track: 'undecided', level: null, country: null }

const item = (id: string, extra: Partial<ChecklistItem> = {}): ChecklistItem => ({
  id,
  title: id,
  description: '',
  category: 'forms',
  stage: 'apply',
  requirement: 'required',
  sourceIds: ['S1'],
  trust: 'official',
  ...extra,
})

describe('applies', () => {
  it('shows everything while choices are not made', () => {
    expect(applies({ tracks: ['embassy'], levels: ['bachelor'], countries: ['IN'] }, anyone)).toBe(true)
  })

  it('excludes items for the other track, level or country', () => {
    expect(applies({ tracks: ['embassy'] }, { ...anyone, track: 'university' })).toBe(false)
    expect(applies({ tracks: ['embassy'] }, { ...anyone, track: 'embassy' })).toBe(true)
    expect(applies({ levels: ['bachelor'] }, { ...anyone, level: 'associate' })).toBe(false)
    expect(applies({ countries: ['IN'] }, { ...anyone, country: 'other' })).toBe(false)
    expect(applies({ countries: ['IN'] }, { ...anyone, country: 'IN' })).toBe(true)
  })

  it('needs every condition to hold', () => {
    expect(applies({ tracks: ['embassy'], countries: ['IN'] }, { ...anyone, track: 'embassy', country: 'other' })).toBe(false)
  })
})

describe('audienceOf', () => {
  it('keeps GKS-U levels and ignores graduate ones', () => {
    const base = { stage: null, program: 'gks-u' as const, track: 'embassy' as const, country: 'IN' as const }
    expect(audienceOf({ ...base, level: 'associate' })).toEqual({ track: 'embassy', level: 'associate', country: 'IN' })
    expect(audienceOf({ ...base, program: 'gks-g', level: 'master' })).toEqual({ track: 'embassy', level: null, country: 'IN' })
  })
})

describe('requirementFor and audienceLabels', () => {
  it('turns items that do not apply into "not applicable"', () => {
    const i = item('a', { requirement: 'conditional', appliesTo: { tracks: ['university'] } })
    expect(requirementFor(i, { ...anyone, track: 'embassy' })).toBe('not-applicable')
    expect(requirementFor(i, anyone)).toBe('conditional')
  })

  it('labels whom an item is limited to', () => {
    expect(audienceLabels({ tracks: ['embassy'], countries: ['IN'] })).toEqual(['Embassy Track only', 'India only'])
    expect(audienceLabels({ levels: ['bachelor'] })).toEqual(['Bachelor’s applicants only'])
    expect(audienceLabels(undefined)).toEqual([])
  })
})

describe('summarize', () => {
  const items = [
    item('r1'),
    item('r2'),
    item('r3', { appliesTo: { tracks: ['university'] } }),
    item('c1', { requirement: 'conditional' }),
    item('o1', { requirement: 'optional' }),
  ]

  it('counts only Required items that apply, minus those marked "doesn’t apply"', () => {
    const s = summarize(items, { r1: 'done', r2: 'na', c1: 'done', o1: 'in-progress' }, { ...anyone, track: 'embassy' })
    expect(s).toEqual({ required: 1, requiredDone: 1, done: 2, started: 1 })
  })

  it('includes items for both tracks while no track is chosen', () => {
    expect(summarize(items, {}, anyone).required).toBe(3)
  })
})

describe('nextStage', () => {
  it('starts at the beginning, or where Start Here put the user', () => {
    expect(nextStage(ROADMAP, {}, null)).toBe('understand')
    expect(nextStage(ROADMAP, {}, 'documents')).toBe('documents')
    expect(nextStage(ROADMAP, { documents: true }, 'documents')).toBe('writing')
  })

  it('goes back to earlier unmarked stages once the later ones are done', () => {
    const later = Object.fromEntries(ROADMAP.slice(3).map((s) => [s.id, true as const]))
    expect(nextStage(ROADMAP, later, 'documents')).toBe('understand')
  })

  it('returns null when every stage is done', () => {
    const all = Object.fromEntries(ROADMAP.map((s) => [s.id, true as const]))
    expect(nextStage(ROADMAP, all, null)).toBeNull()
  })
})
