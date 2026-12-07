import { describe, expect, it } from 'vitest'
import { createMemoryStore } from './kv'
import { MAX_DRAFT_CHARS, MAX_ENTRIES, STORAGE_KEY, defaultData, parseAppData, parseImportFile, toExportFile } from './schema'
import { AppStore } from './store'

describe('parseAppData', () => {
  it('returns defaults for garbage', () => {
    expect(parseAppData(null)).toEqual(defaultData())
    expect(parseAppData('x')).toEqual(defaultData())
    expect(parseAppData([1, 2])).toEqual(defaultData())
  })

  it('keeps valid version 2 fields and drops invalid ones', () => {
    const parsed = parseAppData({
      schemaVersion: 2,
      profile: { stage: 'waiting', program: 'gks-u', level: 'bachelor', track: 'embassy', country: 'IN' },
      checklist: { 'passport-copy': 'done', 'bad id!': 'done', 'form-1': 'bogus', 'form-2': 'todo' },
      documents: { 'form-4': 'in-progress' },
      roadmap: { 'check-eligibility': true, 'apply': 'yes' },
      ui: { installHintDismissed: true, lastSeenContentVersion: '2026.12.06' },
      updatedAt: '2026-12-06T00:00:00.000Z',
      evil: '<script>',
    })
    expect(parsed.profile).toEqual({ stage: 'waiting', program: 'gks-u', level: 'bachelor', track: 'embassy', country: 'IN' })
    expect(parsed.checklist).toEqual({ 'passport-copy': 'done' })
    expect(parsed.documents).toEqual({ 'form-4': 'in-progress' })
    expect(parsed.roadmap).toEqual({ 'check-eligibility': true })
    expect(parsed.ui.installHintDismissed).toBe(true)
    expect(parsed).not.toHaveProperty('evil')
  })

  it('rejects unknown values and levels from another programme', () => {
    const parsed = parseAppData({ schemaVersion: 2, profile: { stage: 'x', program: 'gks-x', track: 'secret', country: 'XX' } })
    expect(parsed.profile).toEqual(defaultData().profile)
    expect(parseAppData({ schemaVersion: 2, profile: { program: 'gks-g', level: 'bachelor' } }).profile.level).toBeNull()
  })

  it('migrates version 1 data', () => {
    const v1 = {
      schemaVersion: 1,
      profile: { program: 'gks-g', levelId: 'masters', track: 'university' },
      tasks: { 'eligibility-check': true },
      documents: { 'g-form-1': 'done' },
      ui: { installHintDismissed: true, lastSeenContentVersion: null },
      updatedAt: '2026-11-01T00:00:00.000Z',
    }
    const parsed = parseAppData(v1)
    expect(parsed.schemaVersion).toBe(2)
    expect(parsed.profile).toEqual({ stage: null, program: 'gks-g', level: 'master', track: 'university', country: null })
    expect(parsed.documents).toEqual({ 'g-form-1': 'done' })
    expect(parsed).not.toHaveProperty('tasks')
    expect(parsed.ui.installHintDismissed).toBe(true)
  })

  it('never stores eligibility answers', () => {
    const parsed = parseAppData({ schemaVersion: 2, eligibility: { birthDate: '2005-01-01' }, profile: { birthDate: '2005-01-01' } })
    expect(JSON.stringify(parsed)).not.toContain('2005-01-01')
  })
})

describe('import / export', () => {
  it('round-trips', () => {
    const data = { ...defaultData(), roadmap: { 'check-eligibility': true as const } }
    const result = parseImportFile(JSON.stringify(toExportFile(data)))
    expect(result.ok && result.data.roadmap).toEqual({ 'check-eligibility': true })
  })

  it('imports a version 1 backup', () => {
    const file = { app: 'gks-applicant-os', schemaVersion: 1, exportedAt: '2026-11-01T00:00:00.000Z', data: { profile: { program: 'gks-u', levelId: 'bachelor', track: 'embassy' } } }
    const result = parseImportFile(JSON.stringify(file))
    expect(result.ok && result.data.profile).toMatchObject({ program: 'gks-u', level: 'bachelor', track: 'embassy' })
  })

  it('rejects other files with a clear message', () => {
    expect(parseImportFile('not json').ok).toBe(false)
    expect(parseImportFile('{"foo":1}').ok).toBe(false)
    expect(parseImportFile(JSON.stringify({ app: 'gks-applicant-os', schemaVersion: 99, data: {} })).ok).toBe(false)
    expect(parseImportFile('x'.repeat(1_100_000)).ok).toBe(false)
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
    store.update((d) => ({ ...d, roadmap: { 'check-eligibility': true } }))
    store.reset()
    expect(store.getSnapshot()).toEqual(defaultData())
    expect(kv.get(STORAGE_KEY)).toBeNull()
  })
})

describe('writing, interview and expenses', () => {
  it('keeps valid entries and drops the rest', () => {
    const parsed = parseAppData({
      schemaVersion: 2,
      writing: { 'ps-motivation': 'I want to study in Korea.', 'bad id!': 'x', 'sp-goals': 42, 'sp-plan': '   ' },
      interview: { notes: { 'q-why-korea': 'Culture and research', 'q-2': { x: 1 } }, practised: { 'q-why-korea': true, 'q-3': 'yes' } },
      expenses: {
        currency: 'KRW',
        lines: {
          apostille: { amount: 500 },
          flight: { amount: -3 },
          medical: { amount: null, skip: true },
          'custom-1': { label: '  Courier to the embassy  ', amount: 800 },
          'custom-2': { amount: 100 },
          'bad id!': { amount: 1 },
          huge: { amount: 1e15, skip: true },
        },
      },
    })
    expect(parsed.writing).toEqual({ 'ps-motivation': 'I want to study in Korea.' })
    expect(parsed.interview).toEqual({ notes: { 'q-why-korea': 'Culture and research' }, practised: { 'q-why-korea': true } })
    expect(parsed.expenses.currency).toBe('KRW')
    expect(parsed.expenses.lines).toEqual({
      apostille: { amount: 500 },
      medical: { amount: null, skip: true },
      'custom-1': { label: 'Courier to the embassy', amount: 800 },
      huge: { amount: null, skip: true },
    })
  })

  it('cuts over-long texts and limits the number of entries', () => {
    const long = 'a'.repeat(MAX_DRAFT_CHARS + 50)
    const many = Object.fromEntries(Array.from({ length: MAX_ENTRIES + 10 }, (_, i) => [`s-${i}`, 'text']))
    const parsed = parseAppData({ schemaVersion: 2, writing: { 'ps-1': long, ...many } })
    expect(parsed.writing['ps-1']).toHaveLength(MAX_DRAFT_CHARS)
    expect(Object.keys(parsed.writing)).toHaveLength(MAX_ENTRIES)
    expect(parseAppData({ schemaVersion: 2, expenses: { currency: 'EUR' } }).expenses).toEqual({ currency: 'INR', lines: {} })
  })

  it('defaults for data saved before these fields existed', () => {
    const parsed = parseAppData({ schemaVersion: 2, profile: { stage: 'preparing' } })
    expect(parsed.writing).toEqual({})
    expect(parsed.interview).toEqual({ notes: {}, practised: {} })
    expect(parsed.expenses).toEqual({ currency: 'INR', lines: {} })
  })

  it('round-trips through a backup file', () => {
    const data = {
      ...defaultData(),
      writing: { 'ps-motivation': 'Draft' },
      interview: { notes: { 'q-1': 'Note' }, practised: { 'q-1': true as const } },
      expenses: { currency: 'USD' as const, lines: { 'custom-1': { label: 'Laptop', amount: 700 } } },
    }
    const result = parseImportFile(JSON.stringify(toExportFile(data)))
    expect(result.ok && result.data.writing).toEqual(data.writing)
    expect(result.ok && result.data.interview).toEqual(data.interview)
    expect(result.ok && result.data.expenses).toEqual(data.expenses)
  })
})
