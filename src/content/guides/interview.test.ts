import { describe, expect, it } from 'vitest'
import { linkProblems } from '../../test/links'
import { dateProblems, datesIn, wordingProblems } from '../../test/text'
import { UNIVERSITY_TRACK_PLANS_2027 } from '../gksu-2027/university-track-plans'
import type { SourceId } from '../model'
import { SOURCES } from '../sources'
import {
  APPLICANT_EXPERIENCES,
  APPLICANT_EXPERIENCES_EMPTY,
  INTERVIEW_CHECKED,
  INTERVIEW_INDIA,
  INTERVIEW_NOT_PUBLISHED,
  INTERVIEW_OFFICIAL,
  PRACTICE_ADVICE,
  PRACTICE_QUESTIONS,
  PRACTICE_THEMES,
  PREPARATION_CHECKLIST,
  SELF_REVIEW_PROMPTS,
} from './interview'
import { hasRequirement } from './refs'
import { languageDifference } from '../language-differences'

/** The storage layer keeps notes only under keys of this shape (src/storage/schema.ts). */
const STORABLE_ID = /^[a-z0-9-]{1,64}$/
const isOfficialSource = (id: SourceId) => SOURCES[id]?.trust === 'official'

const officialPoints = [...INTERVIEW_OFFICIAL.flatMap((s) => s.points), ...INTERVIEW_INDIA.points]
const requirementIds = [...INTERVIEW_OFFICIAL.flatMap((s) => s.requirementIds), ...INTERVIEW_INDIA.requirementIds]
const advice = [...PRACTICE_ADVICE, ...PREPARATION_CHECKLIST]
const practiceTexts = [...PRACTICE_THEMES.flatMap((t) => [t.title, t.focus, ...t.questions.map((q) => q.text)]), ...SELF_REVIEW_PROMPTS, ...advice.map((a) => a.text)]
const allTexts = [
  ...INTERVIEW_OFFICIAL.map((s) => s.title),
  ...officialPoints.flatMap((p) => [p.text, p.note ?? '']),
  INTERVIEW_NOT_PUBLISHED.text,
  INTERVIEW_INDIA.notPublished.text,
  ...practiceTexts,
  APPLICANT_EXPERIENCES_EMPTY,
]

describe('Interview preparation content (PRD §6.14)', () => {
  it('grounds every official statement in an official source', () => {
    for (const p of officialPoints) {
      expect(p.trust, p.text).toBe('official')
      expect(p.year, p.text).toBe('2027 GKS-U')
      expect(p.sourceIds.length, p.text).toBeGreaterThan(0)
      for (const id of p.sourceIds) expect(isOfficialSource(id), `${p.text} ${id}`).toBe(true)
      expect(['confirmed', 'confirmed-ko', 'single-source'], p.text).toContain(p.verification)
      if (p.verification === 'confirmed-ko') {
        expect(p.sourceIds, p.text).toContain('S5')
        // The badge says "Our translation of the Korean"; a flag or a note says why.
        if (p.languageDifference) expect(languageDifference(p.languageDifference), p.text).toBeDefined()
        else expect(p.note, p.text).toMatch(/Korean/)
      }
      if (p.verification === 'single-source') expect(p.sourceIds, p.text).toHaveLength(1)
    }
  })

  it('shows the verified records on the evaluation, the third round and India, and only records that exist', () => {
    for (const id of requirementIds) expect(hasRequirement(id), id).toBe(true)
    expect(new Set(requirementIds).size).toBe(requirementIds.length)
    expect(requirementIds).toEqual(expect.arrayContaining(['U-V01', 'U-V02', 'U-V03', 'U-V04', 'U-S08', 'I-04']))
    const ids = INTERVIEW_OFFICIAL.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('covers each round of both tracks and keeps each track’s statements in its own section', () => {
    const embassy = INTERVIEW_OFFICIAL.find((s) => s.id === 'embassy-track')!
    const university = INTERVIEW_OFFICIAL.find((s) => s.id === 'university-track')!
    expect(embassy.points.map((p) => p.text.split(':')[0])).toEqual(['Round 1, the Korean embassy', 'Round 2, NIIED', 'Round 3, the universities you chose'])
    expect(university.points.map((p) => p.text.split(':')[0])).toEqual([
      'Round 1, the university you apply to',
      '2027 cycle, as history',
      'Round 2, NIIED',
      'There is no third round',
    ])
    for (const s of [embassy, university]) for (const p of s.points) expect(p.track, p.text).toBe(s.track)
  })

  it('counts the University Track plans that list an interview from the plans themselves', () => {
    expect(SOURCES.S3.publicationDate).toBe('2026-09-23')
    for (const p of UNIVERSITY_TRACK_PLANS_2027) expect(p.interview.trim(), p.universityId).not.toBe('')
    const history = INTERVIEW_OFFICIAL.flatMap((s) => s.points).find((p) => p.text.startsWith('2027 cycle'))!
    expect(history.sourceIds).toEqual(['S3'])
    expect(history.text).toContain(`each of the ${UNIVERSITY_TRACK_PLANS_2027.length} University Track selection plans`)
    expect(history.text).toContain('published on 23 September 2026')
    expect(history.text).toContain('(one says “To be announced”)')
    expect(UNIVERSITY_TRACK_PLANS_2027.filter((p) => p.interview === 'To be announced')).toHaveLength(1)
  })

  it('says the interview itself is not published, and points India to KEC India and the embassy', () => {
    expect(INTERVIEW_NOT_PUBLISHED.text).toMatch(/does not describe the interview itself/)
    expect(INTERVIEW_NOT_PUBLISHED.ask.length).toBeGreaterThan(0)
    expect(INTERVIEW_INDIA.requirementIds).toEqual(['I-04'])
    expect(INTERVIEW_INDIA.notPublished.text).toMatch(/format and dates of India’s 2027 first-round interview were not published/)
    expect(INTERVIEW_INDIA.notPublished.ask.map((l) => l.to)).toEqual(['/contacts#kec-india', '/contacts#embassy-india'])
    for (const l of [...INTERVIEW_NOT_PUBLISHED.ask, ...INTERVIEW_INDIA.notPublished.ask]) expect(linkProblems(l.to), l.to).toEqual([])
    for (const p of INTERVIEW_INDIA.points) expect(p.sourceIds).toEqual(['S27'])
  })

  it('has practice themes for every PRD topic, with unique question ids that can be stored', () => {
    expect(PRACTICE_THEMES.map((t) => t.id)).toEqual(['motivation', 'field', 'korea', 'university', 'study-plan', 'background', 'achievements', 'korean-life', 'future'])
    const themeIds = PRACTICE_THEMES.map((t) => t.id)
    expect(new Set(themeIds).size).toBe(themeIds.length)
    const ids = PRACTICE_QUESTIONS.map((q) => q.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(STORABLE_ID)
    for (const t of PRACTICE_THEMES) expect(t.questions.length, t.id).toBeGreaterThanOrEqual(2)
  })

  it('never asks for personal data in practice questions', () => {
    for (const q of PRACTICE_QUESTIONS) expect(q.text, q.id).not.toMatch(/passport|grade|CGPA|score|marks|name|address|phone/i)
  })

  it('labels the preparation checklist and practice tips as our advice, with links that exist', () => {
    expect(PREPARATION_CHECKLIST.length).toBeGreaterThanOrEqual(5)
    for (const a of advice) {
      expect(a.trust, a.text).toBe('platform-guidance')
      if (a.to) expect(linkProblems(a.to), a.text).toEqual([])
    }
    const texts = advice.map((a) => a.text)
    expect(new Set(texts).size).toBe(texts.length)
  })

  it('publishes no applicant experiences in Phase 1, and says why', () => {
    expect(APPLICANT_EXPERIENCES).toEqual([])
    expect(APPLICANT_EXPERIENCES_EMPTY).toMatch(/Phase 1/)
    expect(APPLICANT_EXPERIENCES_EMPTY).toMatch(/verified/)
    expect(APPLICANT_EXPERIENCES_EMPTY).toMatch(/permission/)
  })

  it('never estimates chances, calls a track better, or claims what an office asks', () => {
    for (const t of allTexts) expect(wordingProblems(t), t).toEqual([])
    for (const t of practiceTexts) expect(t, t).not.toMatch(/\b(embassy|university|universities|NIIED|KEC|interviewers?) (will|always|usually|often) ask|\bAI\b/i)
  })

  it('writes only real dates in the past', () => {
    for (const t of allTexts) {
      expect(dateProblems(t), t).toEqual([])
      for (const d of datesIn(t)) expect(d.ymd <= INTERVIEW_CHECKED, t).toBe(true)
    }
  })
})
