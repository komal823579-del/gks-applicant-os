import { WRITING_FORMS, type WritingForm } from '../content/tools/writing'

/**
 * Writing workspace logic (PRD §6.13): counts and the plain-text export. The
 * official limit is three pages; the app never converts words into pages.
 */

export interface TextCounts {
  words: number
  /** Characters, spaces and line breaks included; a Hangul syllable counts once. */
  characters: number
}

/** Words are runs of non-space characters, so Korean text is counted by spacing units (어절). */
export function countText(text: string): TextCounts {
  const trimmed = text.trim()
  return {
    words: trimmed === '' ? 0 : trimmed.split(/\s+/u).length,
    characters: Array.from(text).length,
  }
}

export function addCounts(counts: TextCounts[]): TextCounts {
  return counts.reduce((a, c) => ({ words: a.words + c.words, characters: a.characters + c.characters }), { words: 0, characters: 0 })
}

export function formCounts(form: WritingForm, drafts: Record<string, string>): TextCounts {
  return addCounts(form.topics.map((t) => countText(drafts[t.id] ?? '')))
}

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`

/** "120 words, 640 characters". */
export function describeCounts(c: TextCounts): string {
  return `${plural(c.words, 'word', 'words')}, ${plural(c.characters, 'character', 'characters')}`
}

/** Whether any topic of the form has a draft. */
export function formHasText(form: WritingForm, drafts: Record<string, string>): boolean {
  return form.topics.some((t) => (drafts[t.id] ?? '').trim() !== '')
}

/** One form as plain text: the printed topic lines as headings, each followed by the user's draft. */
export function formText(form: WritingForm, drafts: Record<string, string>): string {
  const out = [
    `${form.name} (Form ${form.number}): my draft`,
    `Printed on the form: "${form.instructions}"`,
    `Length of this draft: ${describeCounts(formCounts(form, drafts))}. The limit is in pages; the app does not convert words into pages.`,
    'The headings below are the topics printed on the form, which says the text "may include, but is not limited to" them. Delete them if you do not use them as headings.',
  ]
  for (const topic of form.topics) {
    out.push('', `## ${topic.printed}`, '', (drafts[topic.id] ?? '').trim() || '(nothing written yet)')
  }
  return out.join('\n')
}

/** One or both forms, with a short header. `exportedOn` is the date written at the top (already formatted). */
export function writingText(drafts: Record<string, string>, exportedOn: string, forms: WritingForm[] = WRITING_FORMS): string {
  const header = [
    'GKS Applicant OS: writing workspace (2027 GKS-U forms)',
    `Exported on ${exportedOn}. The app has no AI: this is the text as typed in the workspace.`,
  ]
  return [header.join('\n'), ...forms.map((f) => formText(f, drafts))].join('\n\n') + '\n'
}
