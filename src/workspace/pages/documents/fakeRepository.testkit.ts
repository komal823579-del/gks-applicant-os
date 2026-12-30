import { vi } from 'vitest'
import type * as Repository from '../../data/documentRepository'
import type { StoredDocument } from '../../data/documentRepository'
import { CUSTOM_DOCUMENT_ID_PATTERN, documentProblems, type DocumentFields } from '../../domain/documents'

/**
 * For the page tests only (never imported by the app): an in-memory stand-in for
 * src/workspace/data/documentRepository.ts that behaves as the real one does against Firestore (versions, conflicts,
 * archivedAt, documents added once, the guide's fields kept). The state lives in the test (vi.hoisted), so it outlives
 * vi.resetModules.
 */

export interface FakeDocumentState {
  documents: Map<string, StoredDocument>
  clock: number
  nextId: number
}

export function emptyDocumentState(): FakeDocumentState {
  return { documents: new Map(), clock: 1000, nextId: 1 }
}

const FIELD_KEYS = [
  'setId',
  'guideId',
  'guideHash',
  'origin',
  'applicationYear',
  'name',
  'customLabel',
  'requirement',
  'needsReview',
  'status',
  'issuingAuthority',
  'issueDate',
  'expiryDate',
  'translationStatus',
  'authenticationStatus',
  'copyStatus',
  'notApplicableReason',
  'privateNote',
] as const

const pick = (f: DocumentFields): DocumentFields => Object.fromEntries(FIELD_KEYS.map((k) => [k, f[k]])) as unknown as DocumentFields

/** A stored document with these fields (version 1 unless given). */
export function storedDocument(id: string, fields: DocumentFields, extra: Partial<StoredDocument> = {}): StoredDocument {
  return { id, ...pick(fields), schemaVersion: 1, version: 1, archivedAt: null, createdAt: 1, updatedAt: 1, ...extra }
}

/** The repository module, with every write and read on `state` (one account: the tests sign in as Alice). */
export function fakeDocumentRepository(state: FakeDocumentState, actual: typeof Repository): typeof Repository {
  const tick = () => (state.clock += 1000)
  const check = (id: string, fields: DocumentFields) => {
    const problems = documentProblems(id, fields)
    if (problems.length > 0) throw new actual.DocumentValidationError(problems)
  }
  const create = (id: string, fields: DocumentFields) => {
    const time = tick()
    const doc = storedDocument(id, fields, { createdAt: time, updatedAt: time })
    state.documents.set(id, doc)
    return { ...doc }
  }
  const update = (id: string, shownVersion: number, nextOf: (stored: StoredDocument) => DocumentFields, archive: Repository.ArchiveChange, guideFields: boolean) => {
    const stored = state.documents.get(id)
    if (!stored) throw new actual.DocumentNotFoundError(id)
    if (stored.version !== shownVersion) throw new actual.DocumentConflictError({ ...stored })
    const next = pick(nextOf(stored))
    check(id, next)
    const locked = ['origin', 'setId', 'guideId', 'applicationYear', ...(stored.origin === 'guide' && !guideFields ? ['name', 'requirement', 'guideHash'] : [])] as const
    if (locked.some((k) => next[k as keyof DocumentFields] !== stored[k as keyof DocumentFields]))
      throw new actual.DocumentValidationError([{ field: 'origin', message: 'Not a valid document.' }])
    const changed: string[] = FIELD_KEYS.filter((k) => next[k] !== stored[k])
    const time = state.clock + 1000
    const doc: StoredDocument = { ...stored, ...next }
    if (archive === 'archive' && stored.archivedAt === null) {
      doc.archivedAt = time
      changed.push('archivedAt')
    } else if (archive === 'restore' && stored.archivedAt !== null) {
      doc.archivedAt = null
      changed.push('archivedAt')
    }
    if (changed.length === 0) return { changed, document: { ...stored } }
    tick()
    const saved = { ...doc, version: stored.version + 1, updatedAt: time }
    state.documents.set(id, saved)
    return { changed, document: { ...saved } }
  }
  return {
    ...actual,
    loadDocuments: vi.fn(async () => [...state.documents.values()].map((d) => ({ ...d }))),
    addDocuments: vi.fn(async (_uid: string, planned: readonly Repository.PlannedDocumentRecord[]) => {
      for (const d of planned) check(d.id, d.fields)
      return planned.filter((d) => !state.documents.has(d.id)).map((d) => create(d.id, d.fields))
    }),
    createCustomDocument: vi.fn(async (_uid: string, fields: DocumentFields) => {
      const id = `custom-${String(state.nextId++).padStart(12, '0')}`
      check(id, fields)
      return create(id, fields)
    }),
    updateDocument: vi.fn(async (_uid: string, id: string, next: DocumentFields, shownVersion: number, archive: Repository.ArchiveChange = null) => {
      check(id, next)
      return update(id, shownVersion, () => next, archive, false)
    }),
    acceptGuideChange: vi.fn(async (_uid: string, id: string, refresh: Repository.GuideRefresh, shownVersion: number) =>
      update(id, shownVersion, (stored) => ({ ...pick(stored), ...refresh }), null, true),
    ),
    deleteCustomDocument: vi.fn(async (_uid: string, id: string) => {
      if (!CUSTOM_DOCUMENT_ID_PATTERN.test(id)) throw new actual.DocumentValidationError([{ field: 'id', message: 'Only your own documents can be deleted.' }])
      state.documents.delete(id)
    }),
  }
}
