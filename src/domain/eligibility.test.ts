import { describe, expect, it } from 'vitest'
import { NOT_VERIFIED_MESSAGE } from '../content/config'
import { combineOutcome, evaluateEligibility, OUTCOME_LABELS, parseGpa, rulesFor, type EligibilityAnswers } from './eligibility'

const TODAY = '2026-12-06'

/** A complete GKS-U 2027 applicant from India who meets every published rule. */
const base: EligibilityAnswers = {
  program: 'gks-u',
  year: 2027,
  level: 'bachelor',
  citizenship: 'IN',
  koreanCitizen: 'no',
  birthDate: '2005-06-15',
  education: 'high-school',
  graduation: 'graduated',
  gpaScale: '100',
  gpaValue: '86',
  topPercent: 'unsure',
  koreanSchooling: 'no',
  finalYearInKorea: 'no',
  previousScholarship: 'no',
  cancelledScholarship: 'no',
  recentWithdrawal: 'no',
}

const run = (changes: Partial<EligibilityAnswers>) => evaluateEligibility({ ...base, ...changes }, TODAY)
const status = (changes: Partial<EligibilityAnswers>, id: string) => run(changes).checks.find((c) => c.id === id)?.status

describe('outcome labels', () => {
  it('uses the four PRD outcomes', () => {
    expect(Object.values(OUTCOME_LABELS)).toEqual([
      'Appears to meet the published criteria',
      'Potentially eligible; additional verification required',
      'Appears not to meet a published criterion',
      'Insufficient information',
    ])
  })
})

describe('2027 GKS-U', () => {
  it('a complete applicant who meets every rule appears to meet the criteria', () => {
    const r = run({})
    expect(r.outcome).toBe('appears-to-meet')
    expect(r.rulesPublished).toBe(true)
    expect(r.rulesLabel).toBe('2027 GKS-U')
    expect(r.answered).toBe(r.total)
  })

  it('every check names its requirements and sources', () => {
    for (const c of run({}).checks) {
      expect(c.requirementIds.length, c.id).toBeGreaterThan(0)
      expect(c.sourceIds.length, c.id).toBeGreaterThan(0)
    }
  })

  it('says applications for 2027 have closed', () => {
    expect(run({}).notes.map((n) => n.text).join(' ')).toMatch(/closed/)
  })

  describe('age (born on or after 1 March 2002)', () => {
    it('born exactly on 1 March 2002 meets the rule', () => {
      expect(status({ birthDate: '2002-03-01' }, 'age')).toBe('meets')
    })
    it('born on 28 February 2002 does not', () => {
      expect(status({ birthDate: '2002-02-28' }, 'age')).toBe('does-not-meet')
      expect(run({ birthDate: '2002-02-28' }).outcome).toBe('appears-not-to-meet')
    })
    it('rejects impossible or future dates as unanswered', () => {
      expect(status({ birthDate: '2005-02-30' }, 'age')).toBe('unanswered')
      expect(status({ birthDate: '2030-01-01' }, 'age')).toBe('unanswered')
      expect(status({ birthDate: '15/06/2005' }, 'age')).toBe('unanswered')
    })
  })

  describe('education and graduation', () => {
    it('expected graduates by 31 December 2026 meet the rule', () => {
      expect(status({ graduation: 'expected-before' }, 'education')).toBe('meets')
    })
    it('graduating after 31 December 2026 does not', () => {
      expect(status({ graduation: 'expected-after' }, 'education')).toBe('does-not-meet')
    })
    it('bachelor’s degree holders cannot apply', () => {
      expect(status({ education: 'bachelor' }, 'education')).toBe('does-not-meet')
    })
    it('associate-degree holders can apply only to a bachelor’s programme', () => {
      expect(status({ education: 'associate', level: 'associate' }, 'education')).toBe('does-not-meet')
      expect(status({ education: 'associate', level: 'bachelor' }, 'education')).toBe('meets')
    })
    it('asks for missing answers', () => {
      expect(status({ graduation: undefined }, 'education')).toBe('unanswered')
      expect(status({ level: undefined }, 'education')).toBe('unanswered')
    })
  })

  describe('grades', () => {
    it('80% meets the minimum and 79.9% does not without a top-20% rank', () => {
      expect(status({ gpaValue: '80' }, 'grades')).toBe('meets')
      expect(status({ gpaValue: '79.9', topPercent: 'no' }, 'grades')).toBe('does-not-meet')
    })
    it('handles decimal minimums exactly', () => {
      expect(status({ gpaScale: '4.3', gpaValue: '2.8' }, 'grades')).toBe('meets')
      expect(status({ gpaScale: '4.5', gpaValue: '2.91' }, 'grades')).toBe('meets')
      expect(status({ gpaScale: '4.0', gpaValue: '2.63', topPercent: 'no' }, 'grades')).toBe('does-not-meet')
    })
    it('a top-20% rank meets the rule even with a lower grade', () => {
      expect(status({ gpaValue: '70', topPercent: 'yes' }, 'grades')).toBe('meets')
    })
    it('a lower grade with an unknown rank needs verification', () => {
      const r = run({ gpaValue: '70', topPercent: 'unsure' })
      expect(r.checks.find((c) => c.id === 'grades')?.status).toBe('verify')
      expect(r.outcome).toBe('verification-required')
    })
    it('another grading scale needs verification', () => {
      expect(status({ gpaScale: 'other', gpaValue: undefined }, 'grades')).toBe('verify')
    })
    it('adds the unresolved India marks question for percentage grades', () => {
      const grades = run({}).checks.find((c) => c.id === 'grades')
      expect(grades?.caution).toMatch(/Ask the embassy/)
      expect(run({ citizenship: 'other' }).checks.find((c) => c.id === 'grades')?.caution).toBeUndefined()
    })
  })

  describe('citizenship', () => {
    it('Korean or dual citizenship of the applicant or a parent does not meet the rule', () => {
      expect(status({ koreanCitizen: 'yes' }, 'citizenship')).toBe('does-not-meet')
    })
    it('another country must be checked against the invited list', () => {
      expect(status({ citizenship: 'other' }, 'citizenship')).toBe('verify')
    })
  })

  describe('restrictions', () => {
    it.each(['koreanSchooling', 'finalYearInKorea', 'previousScholarship', 'cancelledScholarship', 'recentWithdrawal'] as const)(
      '%s = yes does not meet a published criterion',
      (key) => {
        expect(run({ [key]: 'yes' }).outcome).toBe('appears-not-to-meet')
      },
    )
  })

  it('missing answers give insufficient information', () => {
    const r = evaluateEligibility({ program: 'gks-u', year: 2027 }, TODAY)
    expect(r.outcome).toBe('insufficient-information')
    expect(r.answered).toBe(0)
  })
})

describe('years without a published guideline', () => {
  it('2028 GKS-U is compared with the 2027 rules and never confirmed', () => {
    const r = run({ year: 2028 })
    expect(r.rulesPublished).toBe(false)
    expect(r.rulesLabel).toBe('2027 GKS-U (latest published)')
    expect(r.outcome).toBe('verification-required')
    expect(r.notes[0].text).toContain(NOT_VERIFIED_MESSAGE)
  })

  it('does not apply the 2027 age or graduation dates to 2028', () => {
    expect(status({ year: 2028, birthDate: '1999-01-01' }, 'age')).toBe('verify')
    expect(status({ year: 2028, graduation: 'expected' }, 'education')).toBe('verify')
  })

  it('still reports rules that do not depend on the year', () => {
    expect(run({ year: 2028, koreanCitizen: 'yes' }).outcome).toBe('appears-not-to-meet')
  })

  it('2027 GKS-G is compared with the 2026 rules', () => {
    const r = evaluateEligibility(
      { ...base, program: 'gks-g', year: 2027, level: 'master', education: 'bachelor', birthDate: '1995-01-01' },
      TODAY,
    )
    expect(r.rulesLabel).toBe('2026 GKS-G (latest published)')
    expect(r.outcome).toBe('verification-required')
  })
})

describe('2026 GKS-G rules (reference set)', () => {
  const g: EligibilityAnswers = { ...base, program: 'gks-g', year: 2026, level: 'master', education: 'bachelor' }
  const gs = (changes: Partial<EligibilityAnswers>, id: string) =>
    evaluateEligibility({ ...g, ...changes }, TODAY).checks.find((c) => c.id === id)?.status

  it('born on 1 September 1986 meets the age rule (Korean text: on or after)', () => {
    expect(gs({ birthDate: '1986-09-01' }, 'age')).toBe('meets')
    expect(gs({ birthDate: '1986-08-31', odaProfessor: 'no' }, 'age')).toBe('does-not-meet')
  })

  it('applies the professor exception from 1 September 1981', () => {
    expect(gs({ birthDate: '1983-05-05', odaProfessor: 'yes' }, 'age')).toBe('meets')
    expect(gs({ birthDate: '1983-05-05' }, 'age')).toBe('unanswered')
    expect(gs({ birthDate: '1981-08-31', odaProfessor: 'yes' }, 'age')).toBe('does-not-meet')
  })

  it('doctoral applicants need a master’s degree', () => {
    expect(gs({ level: 'doctoral', education: 'bachelor' }, 'education')).toBe('does-not-meet')
    expect(gs({ level: 'doctoral', education: 'master' }, 'education')).toBe('meets')
  })
})

describe('helpers', () => {
  it('parseGpa accepts commas and rejects text and out-of-range values', () => {
    expect(parseGpa('3,2', '4.0')).toEqual({ ok: true, value: 3.2 })
    expect(parseGpa('abc', '4.0').ok).toBe(false)
    expect(parseGpa('4.1', '4.0').ok).toBe(false)
    expect(parseGpa('', '100').ok).toBe(false)
  })

  it('a failed criterion outweighs missing answers', () => {
    const fail = { id: 'a', title: 'a', status: 'does-not-meet' as const, message: '', requirementIds: [], sourceIds: [] }
    const open = { ...fail, id: 'b', status: 'unanswered' as const }
    expect(combineOutcome([fail, open], true)).toBe('appears-not-to-meet')
  })

  it('rulesFor falls back to the latest published year', () => {
    expect(rulesFor('gks-u', 2027)).toMatchObject({ published: true })
    expect(rulesFor('gks-u', 2030).published).toBe(false)
    expect(rulesFor('gks-u', 2030).rules.year).toBe(2027)
  })
})
