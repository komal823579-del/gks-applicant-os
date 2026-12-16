import { describe, expect, it } from 'vitest'
import { linkProblems } from '../test/links'
import { DIFFERENCE_GROUPS, LANGUAGE_DIFFERENCES, languageDifference } from './language-differences'
import { getSource } from './sources'

/** Every content file, as text, to find the flags that point at this list. */
const CONTENT = import.meta.glob<string>(['./**/*.ts', '!./**/*.test.ts', '!./language-differences.ts'], { query: '?raw', import: 'default', eager: true })
const FLAGGED = Object.entries(CONTENT).flatMap(([file, text]) => [...text.matchAll(/languageDifference: '([^']+)'/g)].map((m) => ({ file, id: m[1] })))

/** Notes that mention both texts without describing a difference: an earlier English file that was corrected, a quote given in both languages, a pointer to the page. */
const AGREE = ['The first English file (9 Sep 2026) said', 'Quoted from the results tables of the English guideline', 'The guideline files now attached are the revised version']

describe('Korean vs English differences (owner’s request, 16 Dec 2026)', () => {
  it('has unique ids, a known group and both or one version, as its kind says', () => {
    const ids = LANGUAGE_DIFFERENCES.map((d) => d.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const d of LANGUAGE_DIFFERENCES) {
      expect(DIFFERENCE_GROUPS.map((g) => g.id), d.id).toContain(d.group)
      if (d.kind === 'english-only') expect(d.korean, d.id).toBeUndefined()
      else expect(d.korean?.text, d.id).toBeTruthy()
      if (d.kind !== 'korean-only') expect(d.english?.text, d.id).toBeTruthy()
      expect(d.app.length, d.id).toBeGreaterThan(10)
      for (const id of d.sourceIds) expect(getSource(id).id).toBe(id)
    }
  })

  it('quotes Korean text in Korean, except the India row the Korean guideline prints in English', () => {
    for (const d of LANGUAGE_DIFFERENCES) {
      if (!d.korean || d.id === 'india-office') continue
      expect(d.korean.text, d.id).toMatch(/[가-힣]/)
    }
  })

  it('links only to pages and anchors that exist', () => {
    for (const d of LANGUAGE_DIFFERENCES) for (const l of d.usedIn) expect(linkProblems(l.to), `${d.id} ${l.to}`).toEqual([])
  })

  it('every flag in the content points at an entry, and every entry is used', () => {
    expect(FLAGGED.length).toBeGreaterThan(20)
    for (const f of FLAGGED) expect(languageDifference(f.id), `${f.file}: ${f.id}`).toBeDefined()
    const used = new Set(FLAGGED.map((f) => f.id))
    for (const d of LANGUAGE_DIFFERENCES) expect(used.has(d.id), d.id).toBe(true)
  })

  it('no content note explains a Korean/English difference any more: that is what the flag is for', () => {
    const notes = Object.entries(CONTENT).flatMap(([file, text]) => [...text.matchAll(/note: '((?:[^'\\]|\\.)*)'/g)].map((m) => ({ file, note: m[1] })))
    const offending = notes.filter(
      (n) => /English/.test(n.note) && /Korean/.test(n.note) && !n.file.includes('sources.ts') && !AGREE.some((a) => n.note.startsWith(a)),
    )
    expect(offending).toEqual([])
  })
})
