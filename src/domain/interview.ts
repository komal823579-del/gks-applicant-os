import type { PracticeTheme } from '../content/guides/interview'
import type { InterviewNotes } from '../storage/schema'

/** How many practice questions are marked practised, out of all of them. */
export function practiceProgress(themes: PracticeTheme[], interview: InterviewNotes): { done: number; total: number } {
  const ids = themes.flatMap((t) => t.questions.map((q) => q.id))
  return { done: ids.filter((id) => interview.practised[id]).length, total: ids.length }
}

/**
 * The user's notes as plain text, for "Copy my notes": each question with a
 * note or a practised mark, grouped by theme, in page order. Empty when there
 * is nothing to copy.
 */
export function notesAsText(themes: PracticeTheme[], interview: InterviewNotes): string {
  const parts: string[] = []
  for (const theme of themes) {
    const lines: string[] = []
    for (const q of theme.questions) {
      const note = (interview.notes[q.id] ?? '').trim()
      const practised = interview.practised[q.id] === true
      if (!note && !practised) continue
      lines.push(`Q: ${q.text}${practised ? ' (practised)' : ''}`)
      if (note) lines.push(note)
      lines.push('')
    }
    if (lines.length) parts.push(`## ${theme.title}`, '', ...lines)
  }
  if (!parts.length) return ''
  return ['My interview practice notes (GKS Applicant OS)', '', ...parts].join('\n').trimEnd() + '\n'
}
