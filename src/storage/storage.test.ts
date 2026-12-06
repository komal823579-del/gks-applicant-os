import { describe, expect, it } from 'vitest'
import { documentsFor, nextDocStatus } from '../legacy/domain/progress'
import { createMemoryStore } from './kv'
import { STORAGE_KEY, defaultData, parseAppData, parseImportFile, toExportFile } from './schema'
import { AppStore } from './store'

describe('parseAppData', () => {
  it('returns defaults for garbage', () => {
    expect(parseAppData(null)).toEqual(defaultData())
    expect(parseAppData('x')).toEqual(defaultData())
    expect(parseAppData([1, 2])).toEqual(defaultData())
  })

  it('keeps valid fields and drops invalid ones', () => {
    const parsed = parseAppData({
      profile: { program: 'gks-g', levelId: 'doctoral', track: 'embassy' },
      tasks: { 'eligibility-check': true, 'bad id!': true, 'apply-submit': 'yes' },
      documents: { 'g-form-1': 'done', 'g-form-2': 'bogus', 'g-form-3': 'todo' },
      ui: { installHintDismissed: true, lastSeenContentVersion: '2026.12.06' },
      updatedAt: '2026-12-06T00:00:00.000Z',
      evil: '<script>',
    })
    expect(parsed.profile).toEqual({ program: 'gks-g', levelId: 'doctoral', track: 'embassy' })
    expect(parsed.tasks).toEqual({ 'eligibility-check': true })
    expect(parsed.documents).toEqual({ 'g-form-1': 'done' })
    expect(parsed.ui.installHintDismissed).toBe(true)
    expect(parsed).not.toHaveProperty('evil')
  })

  it('rejects unknown programs and tracks', () => {
    const parsed = parseAppData({ profile: { program: 'gks-x', track: 'secret' } })
    expect(parsed.profile.program).toBeNull()
    expect(parsed.profile.track).toBe('undecided')
  })
})

describe('import / export', () => {
  it('round-trips', () => {
    const data = { ...defaultData(), tasks: { 'apply-submit': true as const } }
    const result = parseImportFile(JSON.stringify(toExportFile(data)))
    expect(result.ok && result.data.tasks).toEqual({ 'apply-submit': true })
  })

  it('rejects other files with a clear message', () => {
    expect(parseImportFile('not json').ok).toBe(false)
    expect(parseImportFile('{"foo":1}').ok).toBe(false)
    expect(parseImportFile(JSON.stringify({ app: 'gks-applicant-os', schemaVersion: 99, data: {} })).ok).toBe(false)
    expect(parseImportFile('x'.repeat(300_000)).ok).toBe(false)
  })
})

describe('AppStore', () => {
  it('persists updates and notifies subscribers', () => {
    const kv = createMemoryStore()
    const store = new AppStore(kv)
    let calls = 0
    store.subscribe(() => calls++)
    store.update((d) => ({ ...d, profile: { ...d.profile, program: 'gks-u' } }))
    expect(calls).toBe(1)
    expect(JSON.parse(kv.get(STORAGE_KEY)!).profile.program).toBe('gks-u')
    expect(new AppStore(kv).getSnapshot().profile.program).toBe('gks-u')
  })

  it('returns a stable snapshot until data changes', () => {
    const store = new AppStore(createMemoryStore())
    expect(store.getSnapshot()).toBe(store.getSnapshot())
  })

  it('recovers from corrupted storage', () => {
    const kv = createMemoryStore()
    kv.set(STORAGE_KEY, '{broken')
    expect(new AppStore(kv).getSnapshot()).toEqual(defaultData())
  })

  it('reset clears everything', () => {
    const kv = createMemoryStore()
    const store = new AppStore(kv)
    store.update((d) => ({ ...d, tasks: { 'apply-submit': true } }))
    store.reset()
    expect(store.getSnapshot()).toEqual(defaultData())
    expect(kv.get(STORAGE_KEY)).toBeNull()
  })
})

describe('progress helpers', () => {
  it('required documents can never be marked "not needed"', () => {
    expect(nextDocStatus('todo', 'required')).toBe('in-progress')
    expect(nextDocStatus('in-progress', 'required')).toBe('done')
    expect(nextDocStatus('done', 'required')).toBe('todo')
    expect(nextDocStatus('done', 'optional')).toBe('na')
    expect(nextDocStatus('na', 'optional')).toBe('todo')
  })

  it('only doctoral applicants get the master’s certificate item', () => {
    const ids = (level: string) => documentsFor('gks-g', level, 'undecided').map((d) => d.id)
    expect(ids('doctoral')).toContain('g-cert-master')
    expect(ids('masters')).not.toContain('g-cert-master')
  })
})
