import { describe, expect, it } from 'vitest'
import { WRITING_FORMS } from '../content/tools/writing'
import { countText, describeCounts, formCounts, formHasText, writingText } from './writing'

const [ps, sp] = WRITING_FORMS

describe('countText', () => {
  it('counts words between spaces and every character', () => {
    expect(countText('')).toEqual({ words: 0, characters: 0 })
    expect(countText('   \n ')).toEqual({ words: 0, characters: 5 })
    expect(countText('I like  maths.\nAnd physics')).toEqual({ words: 5, characters: 26 })
  })

  it('counts Korean by spacing units and a syllable as one character', () => {
    expect(countText('저는 한국에서 공부하고 싶습니다.')).toEqual({ words: 4, characters: 18 })
  })
})

describe('form counts and export', () => {
  const drafts = { 'ps-motivation': 'I want to study engineering.', 'ps-education': 'Class 12, science.', 'sp-study': '' }

  it('adds up the topics of one form', () => {
    expect(formCounts(ps, drafts)).toEqual({ words: 8, characters: 46 })
    expect(describeCounts(formCounts(ps, drafts))).toBe('8 words, 46 characters')
    expect(describeCounts({ words: 1, characters: 1 })).toBe('1 word, 1 character')
    expect(formHasText(ps, drafts)).toBe(true)
    expect(formHasText(sp, drafts)).toBe(false)
  })

  it('exports each printed topic as a heading with the draft under it', () => {
    const text = writingText(drafts, '13 December 2026')
    expect(text).toContain('Exported on 13 December 2026. The app has no AI')
    expect(text).toContain('Personal Statement (Form 2): my draft')
    expect(text).toContain('Printed on the form: "Instructions: Please write your personal statement in English or Korean. The personal statement must not exceed THREE (3) Pages."')
    expect(text).toContain('Length of this draft: 8 words, 46 characters.')
    expect(text).toContain('## Motivations with which you apply for this program\n\nI want to study engineering.')
    expect(text).toContain('## Language Study Plan(Plans to improve')
    expect(text).toContain('## Future Plan after Completion of the GKS Program (Your future plans in Korea or abroad after completing the GKS Program)\n\n(nothing written yet)')
    expect(text.endsWith('\n')).toBe(true)
  })

  it('exports one form on its own', () => {
    const text = writingText(drafts, '13 December 2026', [sp])
    expect(text).toContain('Study Plan (Form 3): my draft')
    expect(text).not.toContain('Personal Statement (Form 2)')
  })
})
