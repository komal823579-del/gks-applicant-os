import { describe, expect, it } from 'vitest'
import { PRACTICE_QUESTIONS, PRACTICE_THEMES } from '../content/guides/interview'
import { notesAsText, practiceProgress } from './interview'

describe('interview practice helpers', () => {
  it('counts practised questions', () => {
    expect(practiceProgress(PRACTICE_THEMES, { notes: {}, practised: {} })).toEqual({ done: 0, total: PRACTICE_QUESTIONS.length })
    expect(practiceProgress(PRACTICE_THEMES, { notes: {}, practised: { 'korea-why': true, unknown: true } })).toEqual({ done: 1, total: PRACTICE_QUESTIONS.length })
  })

  it('copies nothing when there is nothing to copy', () => {
    expect(notesAsText(PRACTICE_THEMES, { notes: {}, practised: {} })).toBe('')
    expect(notesAsText(PRACTICE_THEMES, { notes: { 'korea-why': '   ' }, practised: {} })).toBe('')
  })

  it('lists notes and practised marks by theme, in page order', () => {
    const text = notesAsText(PRACTICE_THEMES, {
      notes: { 'future-after': 'Work in renewable energy.', 'motivation-why-gks': 'Study robotics.' },
      practised: { 'korea-why': true },
    })
    expect(text).toContain('## Motivation\n\nQ: Why are you applying for the Global Korea Scholarship?\nStudy robotics.')
    expect(text).toContain('Q: Why do you want to study in Korea rather than at home or in another country? (practised)')
    expect(text.indexOf('## Motivation')).toBeLessThan(text.indexOf('## Why Korea'))
    expect(text.indexOf('## Why Korea')).toBeLessThan(text.indexOf('## Future goals and contribution'))
    expect(text).not.toContain('## Academic background')
  })
})
