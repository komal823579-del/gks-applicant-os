import { describe, expect, it } from 'vitest'
import type { DocumentFields } from '../../domain/documents'
import { CHECK_ID, documentFormChanged, documentFormProblems, fromDocumentForm, ownDocumentFields, toDocumentForm } from './documentForm'

const guide: DocumentFields = {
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
}

describe('the document form', () => {
  it('turns a document into text and back without change', () => {
    const filled: DocumentFields = { ...guide, customLabel: 'Class 12', issueDate: '2026-06-01', translationStatus: 'done', privateNote: 'In the blue folder' }
    expect(toDocumentForm(filled)).toMatchObject({ customLabel: 'Class 12', issueDate: '2026-06-01', translationStatus: 'done', copyStatus: '', expiryDate: '' })
    expect(fromDocumentForm(filled, toDocumentForm(filled))).toEqual(filled)
    expect(documentFormChanged(filled, toDocumentForm(filled))).toBe(false)
  })

  it('trims text, treats empty boxes as not given, and keeps a reason only with Not applicable', () => {
    const v = { ...toDocumentForm(guide), customLabel: '  Class 12 ', issuingAuthority: '   ', privateNote: ' Note ', notApplicableReason: 'Not mine', copyStatus: 'to-do' }
    expect(fromDocumentForm(guide, v)).toMatchObject({ customLabel: 'Class 12', issuingAuthority: null, privateNote: 'Note', notApplicableReason: null, copyStatus: 'to-do' })
    expect(fromDocumentForm(guide, { ...v, status: 'not-applicable' }).notApplicableReason).toBe('Not mine')
    expect(documentFormChanged(guide, { ...toDocumentForm(guide), privateNote: '   ' })).toBe(false)
    expect(documentFormChanged(guide, { ...toDocumentForm(guide), expiryDate: '2030-01-01' })).toBe(true)
  })

  it('keeps the guide’s name on a guide document; an own document takes the typed name', () => {
    expect(fromDocumentForm(guide, { ...toDocumentForm(guide), name: 'Mine' }).name).toBe(guide.name)
    const own = ownDocumentFields({ name: ' Bank statement ', customLabel: '', status: 'requested' })
    expect(own).toMatchObject({ origin: 'custom', requirement: 'personal', name: 'Bank statement', customLabel: null, status: 'requested', setId: null })
    expect(fromDocumentForm(own, { ...toDocumentForm(own), name: 'Bank letter' }).name).toBe('Bank letter')
  })

  it('lists problems in the order of the form, asking for a name in plain words', () => {
    const own = ownDocumentFields({ name: '', customLabel: '', status: 'not-started' })
    expect(documentFormProblems(CHECK_ID, own)).toEqual([{ field: 'name', message: 'Give the document a name.' }])
    const bad = { ...guide, privateNote: 'x'.repeat(2001), issueDate: '2027-05-02', expiryDate: '2027-05-01', customLabel: 'y'.repeat(101) }
    expect(documentFormProblems('gksu-2027--hs-transcript', bad).map((p) => p.field)).toEqual(['customLabel', 'expiryDate', 'privateNote'])
    expect(documentFormProblems('gksu-2027--hs-transcript', guide)).toEqual([])
  })
})
