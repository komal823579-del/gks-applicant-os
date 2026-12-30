import { describe, expect, it } from 'vitest'
import { DOCUMENT_GROUPS, GKSU_2027_DOCUMENTS } from '../../content/gksu-2027/documents'
import type { DocumentGuideEntry } from '../../content/model'
import { documentProblems, type DocumentFields } from './documents'
import {
  chooseSet,
  documentCounts,
  documentFlags,
  documentFromEntry,
  DOCUMENT_SETS,
  entriesToAdd,
  entryOf,
  expiryState,
  filterDocuments,
  getDocumentSet,
  GKSU_2027_DOCUMENT_SET,
  groupByGuideGroup,
  guideHash,
  inGuideOrder,
  needsAttention,
  NO_DOCUMENT_FILTERS,
  planEntry,
  planStartingList,
  statusGroup,
  taskForDocument,
  type DocumentRecord,
  type DocumentSet,
} from './documentSets'
import { emptyProfileFields, type ProfileFields } from './profile'
import { GKSU_2027_TEMPLATE, planRoadmap, type TaskRecord } from './roadmapTemplate'

const SET = GKSU_2027_DOCUMENT_SET
const profile = (p: Partial<ProfileFields> = {}): ProfileFields => ({ ...emptyProfileFields(), programme: 'gks-u', intendedYear: 2027, ...p })
const entry = (id: string) => GKSU_2027_DOCUMENTS.find((e) => e.id === id)!
const record = (id: string, fields: DocumentFields, extra: Partial<DocumentRecord> = {}): DocumentRecord => ({ id, ...fields, archivedAt: null, createdAt: 1, ...extra })
const guideDoc = (guideId: string, extra: Partial<DocumentFields> = {}, rec: Partial<DocumentRecord> = {}) =>
  record(`gksu-2027--${guideId}`, { ...documentFromEntry(SET, entry(guideId), false), ...extra }, rec)
const own = (extra: Partial<DocumentFields> = {}, rec: Partial<DocumentRecord> = {}) =>
  record(
    'custom-aaaaaaaaaaaa',
    {
      setId: null,
      guideId: null,
      guideHash: null,
      origin: 'custom',
      applicationYear: null,
      name: 'Bank statement',
      customLabel: null,
      requirement: 'personal',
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
      ...extra,
    },
    rec,
  )

describe('document sets', () => {
  it('has the 2027 GKS-U Document Guide only, with its entries', () => {
    expect(DOCUMENT_SETS).toEqual([SET])
    expect(SET).toMatchObject({ id: 'gksu-2027', title: '2027 GKS-U Document Guide', programme: 'gks-u', applicationYear: 2027 })
    expect(SET.entries).toBe(GKSU_2027_DOCUMENTS)
    expect(SET.version).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(getDocumentSet('gksu-2027')).toBe(SET)
    expect(getDocumentSet('gksu-2030')).toBeUndefined()
    expect(getDocumentSet(null)).toBeUndefined()
  })

  it('chooses the set for the profile’s programme and GKS year, never inventing one', () => {
    expect(chooseSet(profile())).toEqual({ kind: 'set', set: SET })
    expect(chooseSet({ programme: null, intendedYear: null })).toEqual({ kind: 'needs-profile', missing: ['programme', 'intendedYear'] })
    expect(chooseSet({ programme: 'gks-u', intendedYear: null })).toEqual({ kind: 'needs-profile', missing: ['intendedYear'] })
    expect(chooseSet({ programme: null, intendedYear: 2027 })).toEqual({ kind: 'needs-profile', missing: ['programme'] })
    expect(chooseSet({ programme: 'gks-u', intendedYear: 2028 })).toEqual({ kind: 'no-set', programme: 'gks-u', year: 2028 })
    expect(chooseSet({ programme: 'gks-g', intendedYear: 2027 })).toEqual({ kind: 'no-set', programme: 'gks-g', year: 2027 })
  })
})

describe('guideHash (D48)', () => {
  const base = entry('hs-transcript')

  it('is 8 hexadecimal digits, the same every time', () => {
    expect(guideHash(base)).toMatch(/^[0-9a-f]{8}$/)
    expect(guideHash({ ...base })).toBe(guideHash(base))
    expect(new Set(GKSU_2027_DOCUMENTS.map(guideHash)).size).toBe(GKSU_2027_DOCUMENTS.length)
  })

  it.each<[string, Partial<DocumentGuideEntry>]>([
    ['name', { name: 'High-school transcript (No. 10, new)' }],
    ['group', { group: 'other' }],
    ['requirement', { requirement: 'optional' }],
    ['condition', { condition: 'Only sometimes.' }],
    ['appliesTo', { appliesTo: { tracks: ['embassy'] } }],
    ['byTrack', { byTrack: { embassy: 'A', university: 'B' } }],
    ['originalOrCopy', { originalOrCopy: 'A copy.' }],
    ['language', { language: 'Korean only.' }],
    ['authentication', { authentication: 'None.' }],
    ['issuer', { issuer: 'Someone else.' }],
    ['requirementIds', { requirementIds: ['U-D07'] }],
    ['sourceIds', { sourceIds: ['S1'] }],
  ])('changes when %s changes', (_field, change) => {
    expect(guideHash({ ...base, ...change })).not.toBe(guideHash(base))
  })

  it('ignores the order of lists, empty audiences, and fields that say nothing about the document itself', () => {
    expect(guideHash({ ...base, sourceIds: [...base.sourceIds].reverse() })).toBe(guideHash(base))
    expect(guideHash({ ...base, requirementIds: [...base.requirementIds].reverse() })).toBe(guideHash(base))
    expect(guideHash({ ...base, appliesTo: {} })).toBe(guideHash(base))
    expect(guideHash({ ...base, appliesTo: { tracks: [] } })).toBe(guideHash(base))
    const assoc = entry('associate-graduation')
    expect(guideHash({ ...assoc, appliesTo: { levels: ['bachelor'], tracks: undefined } })).toBe(guideHash(assoc))
    expect(guideHash({ ...base, preparation: ['Other advice'], mistakes: [], tips: ['x'], purpose: 'Other' })).toBe(guideHash(base))
  })
})

describe('the starting list (D47)', () => {
  it('a document per entry that applies, with the guide’s own name and label, nothing personal, every one valid', () => {
    const plan = planStartingList(SET, profile({ intendedLevel: 'bachelor', track: 'embassy', citizenshipCountry: 'IN' }))
    expect(plan.set).toBe(SET)
    expect(plan.leftOut).toEqual([])
    expect(plan.documents.map((d) => d.entry.id)).toEqual(GKSU_2027_DOCUMENTS.map((e) => e.id))
    for (const d of plan.documents) {
      expect(d.id).toBe(`gksu-2027--${d.entry.id}`)
      expect(d.fields).toEqual({
        setId: 'gksu-2027',
        guideId: d.entry.id,
        guideHash: guideHash(d.entry),
        origin: 'guide',
        applicationYear: 2027,
        name: d.entry.name,
        customLabel: null,
        requirement: d.entry.requirement,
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
      })
      expect(documentProblems(d.id, d.fields)).toEqual([])
    }
  })

  it('ticks Required documents only; Conditional, Optional and Recommended keep their label and are not ticked', () => {
    const plan = planStartingList(SET, profile({ intendedLevel: 'bachelor' }))
    const ticked = plan.documents.filter((d) => d.ticked)
    expect(ticked.map((d) => d.entry.id)).toEqual(['form-1', 'form-2', 'form-3', 'form-4', 'form-5', 'form-6', 'form-7', 'citizenship-family', 'hs-graduation', 'hs-transcript'])
    expect(plan.documents.find((d) => d.entry.id === 'language-test')).toMatchObject({ ticked: false, fields: { requirement: 'optional' } })
    expect(plan.documents.find((d) => d.entry.id === 'extra-graduation-copies')).toMatchObject({ ticked: false, fields: { requirement: 'recommended' } })
    expect(plan.documents.find((d) => d.entry.id === 'passport-copy')).toMatchObject({ ticked: false, fields: { requirement: 'conditional' } })
  })

  it('leaves out entries the profile shows don’t apply, with the reason', () => {
    const plan = planStartingList(SET, profile({ intendedLevel: 'associate' }))
    expect(plan.leftOut.map((l) => [l.entry.id, l.reasons])).toEqual([
      ['associate-graduation', ['Bachelor’s applicants only']],
      ['associate-transcript', ['Bachelor’s applicants only']],
    ])
    expect(plan.documents).toHaveLength(GKSU_2027_DOCUMENTS.length - 2)
  })

  it('marks Needs review when the deciding detail is missing, and then never ticks it', () => {
    const plan = planStartingList(SET, profile())
    const review = plan.documents.filter((d) => d.fields.needsReview)
    expect(review.map((d) => [d.entry.id, d.reasons])).toEqual([
      ['associate-graduation', ['Bachelor’s applicants only']],
      ['associate-transcript', ['Bachelor’s applicants only']],
    ])
    expect(review.every((d) => !d.ticked)).toBe(true)
    // A Required entry with a missing deciding detail is not ticked either.
    const required: DocumentGuideEntry = { ...entry('form-1'), appliesTo: { tracks: ['embassy'] } }
    const set: DocumentSet = { ...SET, entries: [required] }
    expect(planStartingList(set, profile()).documents[0]).toMatchObject({ ticked: false, fields: { needsReview: true, requirement: 'required' }, reasons: ['Embassy Track only'] })
    expect(planStartingList(set, profile({ track: 'embassy' })).documents[0]).toMatchObject({ ticked: true, fields: { needsReview: false } })
  })

  it('gives the same plan for the same input', () => {
    expect(planStartingList(SET, profile({ track: 'university' }))).toEqual(planStartingList(SET, profile({ track: 'university' })))
  })

  it('plans one entry as Track adds it: an entry left out is not Needs review', () => {
    expect(planEntry(SET, entry('associate-transcript'), profile())).toMatchObject({ fields: { needsReview: true }, ticked: false })
    expect(planEntry(SET, entry('associate-transcript'), profile({ intendedLevel: 'associate' }))).toMatchObject({
      fields: { needsReview: false },
      reasons: ['Bachelor’s applicants only'],
    })
  })

  it('groups by the Document Guide’s groups, in its order, with its titles', () => {
    const plan = planStartingList(SET, profile())
    const groups = groupByGuideGroup(plan.documents, (d) => d.entry.group)
    expect(groups.map((g) => g.id)).toEqual(DOCUMENT_GROUPS.map((g) => g.id))
    expect(groups[0]).toMatchObject({ title: 'Forms to complete (No. 1–7)' })
    expect(groups[0].items).toHaveLength(7)
    expect(groupByGuideGroup(plan.documents.slice(0, 2), (d) => d.entry.group).map((g) => g.id)).toEqual(['forms'])
  })
})

describe('flags (D48)', () => {
  it('nothing to say about a document as added', () => {
    expect(documentFlags(guideDoc('hs-transcript'), profile())).toEqual({ removed: false, changed: null, noLongerApplies: null, reviewReasons: [], nowApplies: false })
    expect(documentFlags(own(), profile())).toEqual({ removed: false, changed: null, noLongerApplies: null, reviewReasons: [], nowApplies: false })
  })

  it('says when the entry changed, giving the entry as it is now', () => {
    const doc = guideDoc('hs-transcript', { guideHash: '00000000' })
    expect(documentFlags(doc, null).changed).toBe(entry('hs-transcript'))
  })

  it('says when the entry is no longer in the guide', () => {
    expect(documentFlags(guideDoc('hs-transcript', { guideId: 'gone-entry' }), null)).toMatchObject({ removed: true, changed: null })
    expect(entryOf(guideDoc('hs-transcript', { guideId: 'gone-entry' }))).toBeUndefined()
    // A set the app doesn't know: nothing can be said.
    expect(documentFlags(guideDoc('hs-transcript', { setId: 'gksu-2030' }), null).removed).toBe(false)
  })

  it('says when the profile now shows it doesn’t apply, and what a Needs review document is for', () => {
    const assoc = guideDoc('associate-graduation', { needsReview: true })
    expect(documentFlags(assoc, profile({ intendedLevel: 'associate' })).noLongerApplies).toEqual(['Bachelor’s applicants only'])
    expect(documentFlags(assoc, profile())).toMatchObject({ reviewReasons: ['Bachelor’s applicants only'], nowApplies: false })
    expect(documentFlags(assoc, profile({ intendedLevel: 'bachelor' }))).toMatchObject({ reviewReasons: [], nowApplies: true, noLongerApplies: null })
    // Without the profile, only the guide is compared.
    expect(documentFlags(assoc, null)).toMatchObject({ reviewReasons: [], nowApplies: false, noLongerApplies: null })
  })
})

describe('status groups, expiry and attention', () => {
  it('gathers requested, received and the pending steps as In progress', () => {
    expect(statusGroup('not-started')).toBe('not-started')
    for (const s of ['requested', 'received', 'translation-pending', 'authentication-pending'] as const) expect(statusGroup(s)).toBe('in-progress')
    expect(statusGroup('ready')).toBe('ready')
    expect(statusGroup('needs-renewal')).toBe('needs-renewal')
    expect(statusGroup('not-applicable')).toBe('not-applicable')
  })

  it('works out the expiry: none, later, within 90 days (today included), or passed', () => {
    const today = '2027-01-10'
    expect(expiryState({ expiryDate: null }, today)).toBe('none')
    expect(expiryState({ expiryDate: '2027-04-11' }, today)).toBe('ok')
    expect(expiryState({ expiryDate: '2027-04-10' }, today)).toBe('soon')
    expect(expiryState({ expiryDate: '2027-01-10' }, today)).toBe('soon')
    expect(expiryState({ expiryDate: '2027-01-09' }, today)).toBe('expired')
  })

  it('needs attention: review, changes, renewal, an expiry soon or passed; never archived or a Not applicable expiry', () => {
    const today = '2027-01-10'
    const p = profile({ intendedLevel: 'bachelor' })
    expect(needsAttention(guideDoc('hs-transcript'), p, today)).toBe(false)
    expect(needsAttention(guideDoc('hs-transcript', { needsReview: true }), p, today)).toBe(true)
    expect(needsAttention(guideDoc('hs-transcript', { guideHash: '00000000' }), p, today)).toBe(true)
    expect(needsAttention(guideDoc('hs-transcript', { guideId: 'gone' }), p, today)).toBe(true)
    expect(needsAttention(guideDoc('hs-transcript', { status: 'needs-renewal' }), p, today)).toBe(true)
    expect(needsAttention(own({ expiryDate: '2027-02-01' }), p, today)).toBe(true)
    expect(needsAttention(own({ expiryDate: '2026-12-01' }), p, today)).toBe(true)
    expect(needsAttention(own({ expiryDate: '2028-02-01' }), p, today)).toBe(false)
    expect(needsAttention(own({ expiryDate: '2026-12-01', status: 'not-applicable' }), p, today)).toBe(false)
    expect(needsAttention(own({ expiryDate: '2026-12-01' }, { archivedAt: 5 }), p, today)).toBe(false)
    const assoc = guideDoc('associate-graduation')
    expect(needsAttention(assoc, profile({ intendedLevel: 'associate' }), today)).toBe(true)
    expect(needsAttention({ ...assoc, status: 'not-applicable' }, profile({ intendedLevel: 'associate' }), today)).toBe(false)
  })

  it('filters by status group, Required only and Needs attention', () => {
    const today = '2027-01-10'
    const docs = [
      guideDoc('form-1', { status: 'ready' }),
      guideDoc('hs-transcript', { status: 'translation-pending' }),
      guideDoc('language-test', { status: 'requested', expiryDate: '2027-01-20' }),
      own({ status: 'not-applicable' }),
    ]
    const ids = (f: Partial<typeof NO_DOCUMENT_FILTERS>) => filterDocuments(docs, { ...NO_DOCUMENT_FILTERS, ...f }, null, today).map((d) => d.guideId ?? d.id)
    expect(ids({})).toEqual(['form-1', 'hs-transcript', 'language-test', 'custom-aaaaaaaaaaaa'])
    expect(ids({ status: 'in-progress' })).toEqual(['hs-transcript', 'language-test'])
    expect(ids({ status: 'in-progress', requiredOnly: true })).toEqual(['hs-transcript'])
    expect(ids({ attention: true })).toEqual(['language-test'])
    expect(ids({ status: 'ready', attention: true })).toEqual([])
  })

  it('counts what is marked, archived documents left out: never a percentage', () => {
    const today = '2027-01-10'
    const docs = [
      guideDoc('form-1', { status: 'ready' }),
      guideDoc('form-2', { status: 'received' }),
      guideDoc('hs-transcript', { needsReview: true }),
      guideDoc('awards', { status: 'needs-renewal' }),
      own({ status: 'not-applicable' }),
      own({ status: 'ready' }, { id: 'custom-bbbbbbbbbbbb', archivedAt: 3 }),
    ]
    expect(documentCounts(docs, null, today)).toEqual({
      tracked: 5,
      byGroup: { 'not-started': 1, 'in-progress': 1, ready: 1, 'needs-renewal': 1, 'not-applicable': 1 },
      required: 3,
      attention: 2,
    })
  })
})

describe('order and what can still be added', () => {
  it('lists guide documents in guide order, then own documents by when they were made', () => {
    const docs = [
      own({}, { id: 'custom-cccccccccccc', createdAt: 9 }),
      guideDoc('hs-transcript'),
      own({}, { id: 'custom-bbbbbbbbbbbb', createdAt: 2 }),
      guideDoc('form-1'),
      guideDoc('form-1', { guideId: 'gone' }, { id: 'gksu-2027--gone', createdAt: 5 }),
    ]
    expect(inGuideOrder(docs, SET).map((d) => d.id)).toEqual(['gksu-2027--form-1', 'gksu-2027--hs-transcript', 'custom-bbbbbbbbbbbb', 'gksu-2027--gone', 'custom-cccccccccccc'])
  })

  it('offers the entries not tracked yet (archived counts as tracked), marking those the profile leaves out', () => {
    const docs = [guideDoc('form-1'), guideDoc('form-2', {}, { archivedAt: 4 }), own()]
    const offers = entriesToAdd(SET, docs, profile({ intendedLevel: 'associate' }))
    expect(offers.map((o) => o.entry.id)).toEqual(GKSU_2027_DOCUMENTS.slice(2).map((e) => e.id))
    expect(offers.find((o) => o.entry.id === 'associate-graduation')).toMatchObject({ leftOut: ['Bachelor’s applicants only'], fields: { needsReview: false } })
    expect(offers.find((o) => o.entry.id === 'hs-transcript')).toMatchObject({ leftOut: null, id: 'gksu-2027--hs-transcript' })
  })
})

describe('the roadmap task about a document (D50)', () => {
  const plan = planRoadmap(GKSU_2027_TEMPLATE, { ...emptyProfileFields(), track: 'embassy', intendedLevel: 'bachelor', citizenshipCountry: 'IN' })
  const tasks: TaskRecord[] = plan.tasks.map((t) => ({ id: t.id, ...t.fields, archivedAt: null }))
  const itemFor = (guideId: string) => GKSU_2027_TEMPLATE.items.find((i) => i.documentId === guideId)!

  it('finds the task whose checklist item is about the entry', () => {
    expect(taskForDocument('hs-transcript', tasks, GKSU_2027_TEMPLATE)?.templateItemId).toBe(itemFor('hs-transcript').id)
    expect(taskForDocument('form-1', tasks, GKSU_2027_TEMPLATE)?.templateItemId).toBe(itemFor('form-1').id)
  })

  it('none for an archived task, an own document, no roadmap, or an entry no item is about', () => {
    const archived = tasks.map((t) => (t.templateItemId === itemFor('hs-transcript').id ? { ...t, archivedAt: 3 } : t))
    expect(taskForDocument('hs-transcript', archived, GKSU_2027_TEMPLATE)).toBeUndefined()
    expect(taskForDocument(null, tasks, GKSU_2027_TEMPLATE)).toBeUndefined()
    expect(taskForDocument('hs-transcript', tasks, undefined)).toBeUndefined()
    expect(taskForDocument('not-an-entry', tasks, GKSU_2027_TEMPLATE)).toBeUndefined()
  })
})
