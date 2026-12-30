import { describe, expect, it } from 'vitest'
import {
  CUSTOM_DOCUMENT_ID_PATTERN,
  DOCUMENT_KEYS,
  DOCUMENT_LIMITS,
  DOCUMENT_REQUIREMENT_LABELS,
  DOCUMENT_REQUIREMENTS,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_STATUSES,
  documentEditProblems,
  documentProblems,
  guideDocumentId,
  newCustomDocumentId,
  READY_MEANING,
  STEP_STATUS_LABELS,
  STEP_STATUSES,
  type DocumentFields,
} from './documents'

const GUIDE_ID = 'gksu-2027--hs-transcript'
const OWN_ID = 'custom-abcdefghijkl'

const guide = (p: Partial<DocumentFields> = {}): DocumentFields => ({
  setId: 'gksu-2027',
  guideId: 'hs-transcript',
  guideHash: '0123abcd',
  origin: 'guide',
  applicationYear: 2027,
  name: 'High-school transcript (No. 10)',
  customLabel: null,
  requirement: 'required',
  needsReview: false,
  status: 'not-started',
  issuingAuthority: null,
  issueDate: null,
  expiryDate: null,
  translationStatus: null,
  authenticationStatus: null,
  copyStatus: null,
  notApplicableReason: null,
  privateNote: null,
  ...p,
})

const own = (p: Partial<DocumentFields> = {}): DocumentFields => ({
  ...guide(),
  setId: null,
  guideId: null,
  guideHash: null,
  origin: 'custom',
  applicationYear: null,
  name: 'Bank statement',
  requirement: 'personal',
  ...p,
})

const fields = (problems: { field: string }[]) => problems.map((p) => p.field)

describe('the document spec (docs/phase-2/stage-4-plan.md §4)', () => {
  it('lists every key of the stored record, and every value with a label', () => {
    expect(DOCUMENT_KEYS).toHaveLength(23)
    expect(new Set(DOCUMENT_KEYS).size).toBe(DOCUMENT_KEYS.length)
    for (const s of DOCUMENT_STATUSES) expect(DOCUMENT_STATUS_LABELS[s]).toBeTruthy()
    for (const s of STEP_STATUSES) expect(STEP_STATUS_LABELS[s]).toBeTruthy()
    for (const r of DOCUMENT_REQUIREMENTS) expect(DOCUMENT_REQUIREMENT_LABELS[r]).toBeTruthy()
    expect(READY_MEANING).toBe('Ready means ready by your own check. It is not a check by NIIED, an embassy or a university.')
  })

  it('builds IDs: the guide’s for guide documents, a random one for own documents', () => {
    expect(guideDocumentId('gksu-2027', 'form-1')).toBe('gksu-2027--form-1')
    expect(newCustomDocumentId()).toMatch(CUSTOM_DOCUMENT_ID_PATTERN)
    expect(newCustomDocumentId(() => 0)).toBe('custom-aaaaaaaaaaaa')
    expect(CUSTOM_DOCUMENT_ID_PATTERN.test('custom-ABCDEFGHIJKL')).toBe(false)
    expect(CUSTOM_DOCUMENT_ID_PATTERN.test('custom-abcdefghijk')).toBe(false)
  })
})

describe('documentProblems: valid documents', () => {
  it('accepts a guide document and an own document as added', () => {
    expect(documentProblems(GUIDE_ID, guide())).toEqual([])
    expect(documentProblems(OWN_ID, own())).toEqual([])
  })

  it('accepts every status, step and requirement the guide gives, and filled details at their limits', () => {
    for (const status of DOCUMENT_STATUSES) expect(documentProblems(GUIDE_ID, guide({ status }))).toEqual([])
    for (const step of STEP_STATUSES)
      expect(documentProblems(GUIDE_ID, guide({ translationStatus: step, authenticationStatus: step, copyStatus: step }))).toEqual([])
    for (const requirement of ['required', 'conditional', 'optional', 'recommended'] as const) expect(documentProblems(GUIDE_ID, guide({ requirement }))).toEqual([])
    const full = guide({
      name: 'x'.repeat(DOCUMENT_LIMITS.name),
      customLabel: 'y'.repeat(DOCUMENT_LIMITS.customLabel),
      issuingAuthority: 'z'.repeat(DOCUMENT_LIMITS.issuingAuthority),
      issueDate: '2026-02-28',
      expiryDate: '2026-02-28',
      status: 'not-applicable',
      notApplicableReason: 'r'.repeat(DOCUMENT_LIMITS.notApplicableReason),
      privateNote: 'n'.repeat(DOCUMENT_LIMITS.privateNote),
      needsReview: true,
    })
    expect(documentProblems(GUIDE_ID, full)).toEqual([])
    expect(documentProblems(OWN_ID, own({ applicationYear: 2027, expiryDate: '2028-02-29' }))).toEqual([])
  })
})

describe('documentEditProblems: what a person can change', () => {
  it.each<[string, Partial<DocumentFields>, string]>([
    ['an empty name', { name: '' }, 'name'],
    ['a name too long', { name: 'x'.repeat(201) }, 'name'],
    ['a name with spaces round it', { name: ' Passport ' }, 'name'],
    ['an empty label', { customLabel: '' }, 'customLabel'],
    ['a label too long', { customLabel: 'x'.repeat(101) }, 'customLabel'],
    ['an unknown status', { status: 'lost' as never }, 'status'],
    ['an authority too long', { issuingAuthority: 'x'.repeat(201) }, 'issuingAuthority'],
    ['an issue date that is not a date', { issueDate: '2027-02-30' }, 'issueDate'],
    ['an issue date in another format', { issueDate: '30/01/2027' }, 'issueDate'],
    ['an expiry date that is not a date', { expiryDate: '2027-13-01' }, 'expiryDate'],
    ['an unknown translation step', { translationStatus: 'maybe' as never }, 'translationStatus'],
    ['an unknown authentication step', { authenticationStatus: 'maybe' as never }, 'authenticationStatus'],
    ['an unknown copies step', { copyStatus: 'maybe' as never }, 'copyStatus'],
    ['a note too long', { privateNote: 'x'.repeat(2001) }, 'privateNote'],
    ['a note with a lone surrogate', { privateNote: 'a\ud800b' }, 'privateNote'],
  ])('refuses %s', (_label, change, field) => {
    expect(fields(documentEditProblems(guide(change)))).toEqual([field])
  })

  it('refuses an expiry date before the issue date, but not on the same day', () => {
    expect(documentEditProblems(guide({ issueDate: '2027-03-02', expiryDate: '2027-03-01' }))).toEqual([
      { field: 'expiryDate', message: 'The expiry date can’t be before the issue date.' },
    ])
    expect(documentEditProblems(guide({ issueDate: '2027-03-01', expiryDate: '2027-03-01' }))).toEqual([])
    // Only one date given: nothing to compare.
    expect(documentEditProblems(guide({ issueDate: '2027-03-02' }))).toEqual([])
    expect(documentEditProblems(guide({ expiryDate: '2020-03-02' }))).toEqual([])
  })

  it('keeps a reason only with Not applicable, and checks its length', () => {
    expect(documentEditProblems(guide({ notApplicableReason: 'No' }))).toEqual([{ field: 'notApplicableReason', message: 'A reason is kept only for “Not applicable”.' }])
    expect(fields(documentEditProblems(guide({ status: 'not-applicable', notApplicableReason: 'x'.repeat(301) })))).toEqual(['notApplicableReason'])
    expect(documentEditProblems(guide({ status: 'not-applicable', notApplicableReason: null }))).toEqual([])
  })

  it('reports several problems at once', () => {
    expect(fields(documentEditProblems(guide({ name: '', issueDate: 'x', privateNote: '' })))).toEqual(['name', 'issueDate', 'privateNote'])
  })
})

describe('documentProblems: what a document is', () => {
  it.each<[string, string, Partial<DocumentFields>, string[]]>([
    ['an own document with a guide ID', GUIDE_ID, {}, ['id']],
    ['an own document with a bad ID', 'custom-ABC', {}, ['id']],
    ['an own document with a set', OWN_ID, { setId: 'gksu-2027' }, ['origin']],
    ['an own document with a guide entry', OWN_ID, { guideId: 'form-1' }, ['origin']],
    ['an own document with a fingerprint', OWN_ID, { guideHash: '0123abcd' }, ['origin']],
    ['an own document labelled Required', OWN_ID, { requirement: 'required' }, ['requirement']],
    ['an own document marked Needs review', OWN_ID, { needsReview: true }, ['needsReview']],
    ['an own document with a year out of range', OWN_ID, { applicationYear: 2025 }, ['applicationYear']],
    ['an own document with a year that is not whole', OWN_ID, { applicationYear: 2027.5 }, ['applicationYear']],
  ])('refuses %s', (_label, id, change, expected) => {
    expect(fields(documentProblems(id, own(change)))).toEqual(expected)
  })

  it.each<[string, string, Partial<DocumentFields>, string[]]>([
    ['a guide document whose ID doesn’t match its entry', 'gksu-2027--form-1', {}, ['id']],
    ['a guide document with an own ID', OWN_ID, {}, ['id']],
    ['a guide document with no set', GUIDE_ID, { setId: null }, ['id']],
    ['a guide document with a bad set', 'GKSU--hs-transcript', { setId: 'GKSU' }, ['id']],
    ['a guide document with a set ID too long', `${'a'.repeat(41)}--hs-transcript`, { setId: 'a'.repeat(41) }, ['id']],
    ['a guide document with no entry', 'gksu-2027--null', { guideId: null }, ['id']],
    ['a guide document with a bad entry ID', 'gksu-2027--Form_1', { guideId: 'Form_1' }, ['id']],
    ['a guide document with no fingerprint', GUIDE_ID, { guideHash: null }, ['id']],
    ['a guide document with a bad fingerprint', GUIDE_ID, { guideHash: 'XYZ' }, ['id']],
    ['a guide document labelled Personal', GUIDE_ID, { requirement: 'personal' }, ['requirement']],
    ['a guide document with an unknown label', GUIDE_ID, { requirement: 'mandatory' as never }, ['requirement']],
    ['a guide document with no GKS year', GUIDE_ID, { applicationYear: null }, ['applicationYear']],
    ['a guide document with a GKS year out of range', GUIDE_ID, { applicationYear: 2041 }, ['applicationYear']],
  ])('refuses %s', (_label, id, change, expected) => {
    expect(fields(documentProblems(id, guide(change)))).toEqual(expected)
  })

  it('refuses an unknown origin', () => {
    expect(fields(documentProblems(OWN_ID, own({ origin: 'scan' as never })))).toEqual(['origin'])
  })

  it('checks the person’s fields on both kinds', () => {
    expect(fields(documentProblems(GUIDE_ID, guide({ issueDate: '2027-02-29' })))).toEqual(['issueDate'])
    expect(fields(documentProblems(OWN_ID, own({ name: '' })))).toEqual(['name'])
  })
})
