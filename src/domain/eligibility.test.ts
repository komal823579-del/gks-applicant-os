import { describe, expect, it } from 'vitest'
import { evaluateEligibility, parseGpa, type EligibilityAnswers } from './eligibility'

const TODAY = '2026-12-06'

const eligibleU: EligibilityAnswers = {
  levelId: 'bachelor',
  applicantKorean: 'no',
  parentKorean: 'no',
  birthDate: '2007-05-10',
  hasBachelor: 'no',
  graduation: 'expected-before',
  gpaScale: '4.0',
  gpaValue: '3.5',
  koreanEducation: 'no',
  previousScholarship: 'no',
  withdrawnRecently: 'no',
}

const eligibleG: EligibilityAnswers = {
  levelId: 'masters',
  applicantKorean: 'no',
  parentKorean: 'no',
  birthDate: '1998-01-15',
  graduation: 'graduated',
  gpaScale: '100',
  gpaValue: '82',
  koreanEducation: 'no',
  previousScholarship: 'no',
  withdrawnRecently: 'no',
}

const status = (program: 'gks-u' | 'gks-g', a: EligibilityAnswers, id: string) =>
  evaluateEligibility(program, a, TODAY).checks.find((c) => c.id === id)!.status

describe('evaluateEligibility — GKS-U 2027', () => {
  it('reports likely eligible when every rule is met', () => {
    expect(evaluateEligibility('gks-u', eligibleU, TODAY).overall).toBe('likely-eligible')
  })

  it('is incomplete with no answers', () => {
    const r = evaluateEligibility('gks-u', {}, TODAY)
    expect(r.overall).toBe('incomplete')
    expect(r.answered).toBe(0)
  })

  it('applies the "born after 1 March 2002" cut-off strictly', () => {
    expect(status('gks-u', { ...eligibleU, birthDate: '2002-03-02' }, 'age')).toBe('pass')
    expect(status('gks-u', { ...eligibleU, birthDate: '2002-03-01' }, 'age')).toBe('check')
    expect(status('gks-u', { ...eligibleU, birthDate: '2002-02-28' }, 'age')).toBe('fail')
  })

  it('rejects impossible or future birth dates as unanswered', () => {
    expect(status('gks-u', { ...eligibleU, birthDate: '2030-01-01' }, 'age')).toBe('unanswered')
    expect(status('gks-u', { ...eligibleU, birthDate: '2005-02-30' }, 'age')).toBe('unanswered')
  })

  it('bars bachelor’s degree holders', () => {
    const r = evaluateEligibility('gks-u', { ...eligibleU, hasBachelor: 'yes' }, TODAY)
    expect(r.overall).toBe('not-eligible')
  })

  it('fails graduation after 31 December 2026', () => {
    expect(status('gks-u', { ...eligibleU, graduation: 'expected-after' }, 'education')).toBe('fail')
  })

  it('fails Korean citizenship of applicant or a parent', () => {
    expect(status('gks-u', { ...eligibleU, applicantKorean: 'yes' }, 'citizenship')).toBe('fail')
    expect(status('gks-u', { ...eligibleU, parentKorean: 'yes' }, 'citizenship')).toBe('fail')
  })

  it('never hard-fails on single-source rules — they become "check"', () => {
    expect(status('gks-u', { ...eligibleU, koreanEducation: 'yes' }, 'korean-education')).toBe('check')
    expect(status('gks-u', { ...eligibleU, withdrawnRecently: 'yes' }, 'withdrawn')).toBe('check')
    expect(evaluateEligibility('gks-u', { ...eligibleU, withdrawnRecently: 'yes' }, TODAY).overall).toBe('needs-review')
  })
})

describe('grades', () => {
  it.each([
    ['4.0', '2.64', 'pass'],
    ['4.0', '2.63', 'unanswered'],
    ['4.3', '2.80', 'pass'],
    ['4.3', '2.8', 'pass'],
    ['4.3', '2.79', 'unanswered'],
    ['4.5', '2.91', 'pass'],
    ['5.0', '3.23', 'pass'],
    ['5.0', '3.22', 'unanswered'],
    ['100', '80', 'pass'],
    ['100', '79.9', 'unanswered'],
  ] as const)('scale %s, value %s → %s (before rank is asked)', (scale, value, expected) => {
    expect(status('gks-u', { ...eligibleU, gpaScale: scale, gpaValue: value, topRank: undefined }, 'grades')).toBe(expected)
  })

  it('a top-20% class rank rescues a below-minimum GPA', () => {
    expect(status('gks-u', { ...eligibleU, gpaValue: '2.5', topRank: 'yes' }, 'grades')).toBe('pass')
    expect(status('gks-u', { ...eligibleU, gpaValue: '2.5', topRank: 'no' }, 'grades')).toBe('fail')
  })

  it('an unrecognised scale needs checking unless rank qualifies', () => {
    expect(status('gks-u', { ...eligibleU, gpaScale: 'other', gpaValue: undefined }, 'grades')).toBe('check')
    expect(status('gks-u', { ...eligibleU, gpaScale: 'other', topRank: 'yes' }, 'grades')).toBe('pass')
  })

  it('parses and validates GPA input', () => {
    expect(parseGpa('3,5', '4.0')).toEqual({ ok: true, value: 3.5 })
    expect(parseGpa('4.6', '4.5').ok).toBe(false)
    expect(parseGpa('abc', '4.0').ok).toBe(false)
    expect(parseGpa('', '4.0').ok).toBe(false)
    expect(parseGpa('-1', '4.0').ok).toBe(false)
  })
})

describe('evaluateEligibility — GKS-G (2026 rules)', () => {
  it('reports likely eligible when every rule is met', () => {
    expect(evaluateEligibility('gks-g', eligibleG, TODAY).overall).toBe('likely-eligible')
  })

  it('measures age on 1 September 2026 against "born after 1 September 1986"', () => {
    expect(status('gks-g', { ...eligibleG, birthDate: '1986-09-02' }, 'age')).toBe('pass')
    expect(status('gks-g', { ...eligibleG, birthDate: '1986-09-01' }, 'age')).toBe('check')
    expect(status('gks-g', { ...eligibleG, birthDate: '1986-08-31' }, 'age')).toBe('fail')
  })

  it('confirmed rules hard-fail', () => {
    expect(status('gks-g', { ...eligibleG, koreanEducation: 'yes' }, 'korean-education')).toBe('fail')
    expect(status('gks-g', { ...eligibleG, withdrawnRecently: 'yes' }, 'withdrawn')).toBe('fail')
  })

  it('previous scholarship is "check" because the guideline lists exceptions', () => {
    expect(status('gks-g', { ...eligibleG, previousScholarship: 'yes' }, 'previous-scholarship')).toBe('check')
  })

  it('does not ask the bachelor’s-degree question', () => {
    expect(status('gks-g', { ...eligibleG, hasBachelor: undefined }, 'education')).toBe('pass')
  })
})
