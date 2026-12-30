import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CUSTOM_DOCUMENT_MAX, type DocumentFields } from '../domain/documents'
import { GKSU_2027_DOCUMENT_SET, guideHash, planStartingList } from '../domain/documentSets'
import { emptyProfileFields } from '../domain/profile'
import type { StoredDocument } from './documentRepository'
import { SAVE_SLOW_MS } from './useProfileRecord'

// The hook reaches Firestore only through the repository, replaced here; its error classes and helpers are the real ones.
const repo = vi.hoisted(() => ({
  loadDocuments: vi.fn(),
  addDocuments: vi.fn(),
  updateDocument: vi.fn(),
  acceptGuideChange: vi.fn(),
  createCustomDocument: vi.fn(),
  deleteCustomDocument: vi.fn(),
}))
vi.mock('./documentRepository', async () => {
  const actual = await vi.importActual<typeof import('./documentRepository')>('./documentRepository')
  return { ...actual, ...repo }
})
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))

const PLAN = planStartingList(GKSU_2027_DOCUMENT_SET, { ...emptyProfileFields(), intendedLevel: 'bachelor' })
const PLANNED = PLAN.documents.map((d) => ({ id: d.id, fields: d.fields }))
const stored = (i: number, p: Partial<StoredDocument> = {}): StoredDocument => ({
  id: PLANNED[i].id,
  ...PLANNED[i].fields,
  schemaVersion: 1,
  version: 1,
  archivedAt: null,
  createdAt: 1,
  updatedAt: 1,
  ...p,
})
const ownFields = (p: Partial<DocumentFields> = {}): DocumentFields => ({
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
  ...p,
})
const own = (n: number, p: Partial<StoredDocument> = {}): StoredDocument => ({
  id: `custom-${String(n).padStart(12, '0')}`,
  ...ownFields(),
  schemaVersion: 1,
  version: 1,
  archivedAt: null,
  createdAt: 1,
  updatedAt: 1,
  ...p,
})

const fbError = (code: string) => Object.assign(new Error(code), { name: 'FirebaseError', code })

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

/** Fresh modules (the store and the session live in modules), a signed-in Alice, and her documents once read. */
async function opened(documents: StoredDocument[]) {
  vi.resetModules()
  repo.loadDocuments.mockResolvedValue(documents)
  const hooks = await import('./useDocuments')
  const errors = await import('./documentRepository')
  const { session } = await import('../auth/session')
  act(() => {
    session.userChanged({ uid: 'alice', email: 'alice@example.com', emailVerified: true })
    session.setupSucceeded('alice')
  })
  const view = renderHook(() => hooks.useDocuments('alice'))
  await waitFor(() => expect(view.result.current.load.state).toBe('loaded'))
  const records = () => {
    const load = view.result.current.load
    if (load.state !== 'loaded') throw new Error(`not loaded: ${load.state}`)
    return load.records
  }
  return { ...hooks, errors, session, view, records, actions: () => view.result.current.actions }
}

beforeEach(() => {
  vi.clearAllMocks()
  setOnline(true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('reading', () => {
  it('reads once and shares the records; keeps the two load messages', async () => {
    const m = await opened([stored(0)])
    expect(repo.loadDocuments).toHaveBeenCalledWith('alice')
    expect(m.records()).toEqual([stored(0)])
    renderHook(() => m.useDocumentRecords('alice'))
    expect(repo.loadDocuments).toHaveBeenCalledTimes(1)
    expect(m.DOCUMENT_MESSAGES.loadFailed).toBe('We couldn’t open your documents. Check your connection and try again.')
    expect(m.DOCUMENT_MESSAGES.noAccess).toBe('We couldn’t open your documents. Sign out, sign in again, and try once more.')
  })
})

describe('adding from the Document Guide', () => {
  it('sends only documents not held, and shows what was written', async () => {
    const m = await opened([stored(0, { status: 'ready' })])
    repo.addDocuments.mockImplementationOnce(async (_uid: string, planned: { id: string }[]) => planned.map((d) => stored(PLANNED.findIndex((p) => p.id === d.id))))
    let result: unknown
    await act(async () => {
      result = await m.actions().addDocuments(PLANNED.slice(0, 3))
    })
    expect(repo.addDocuments).toHaveBeenCalledWith('alice', PLANNED.slice(1, 3), expect.any(Function))
    expect(result).toEqual({ ok: true, value: [stored(1), stored(2)] })
    expect(m.records().map((d) => d.id)).toEqual(PLANNED.slice(0, 3).map((d) => d.id))
    expect(m.records()[0].status).toBe('ready')
    expect(repo.loadDocuments).toHaveBeenCalledTimes(1)
  })

  it('reads again when some were added on another device meanwhile', async () => {
    const m = await opened([])
    repo.addDocuments.mockResolvedValueOnce([stored(1)])
    repo.loadDocuments.mockResolvedValueOnce([stored(0, { privateNote: 'Other device' }), stored(1)])
    await act(async () => {
      await m.actions().addDocuments(PLANNED.slice(0, 2))
    })
    expect(repo.loadDocuments).toHaveBeenCalledTimes(2)
    expect(m.records().map((d) => d.privateNote)).toEqual(['Other device', null])
  })

  it('refuses while offline, and reports failures plainly', async () => {
    const m = await opened([])
    setOnline(false)
    await expect(m.actions().addDocuments(PLANNED.slice(0, 1))).resolves.toEqual({ ok: false, reason: 'offline', message: m.DOCUMENT_MESSAGES.offline })
    expect(repo.addDocuments).not.toHaveBeenCalled()
    setOnline(true)
    repo.addDocuments.mockRejectedValueOnce(fbError('permission-denied'))
    await expect(m.actions().addDocuments(PLANNED.slice(0, 1))).resolves.toEqual({ ok: false, reason: 'no-access', message: m.DOCUMENT_MESSAGES.noAccessSave })
    repo.addDocuments.mockRejectedValueOnce(fbError('internal'))
    await expect(m.actions().addDocuments(PLANNED.slice(0, 1))).resolves.toEqual({ ok: false, reason: 'failed', message: m.DOCUMENT_MESSAGES.saveFailed })
    repo.addDocuments.mockRejectedValueOnce(new m.errors.DocumentValidationError([{ field: 'id', message: 'Not a valid document.' }]))
    await expect(m.actions().addDocuments(PLANNED.slice(0, 1))).resolves.toMatchObject({ ok: false, reason: 'invalid', message: m.DOCUMENT_MESSAGES.fixFields, problems: [{ field: 'id' }] })
    expect(m.records()).toEqual([])
  })

  it('says when saving is slow, and still shows the result once it comes', async () => {
    const m = await opened([])
    vi.useFakeTimers()
    let finish: (v: StoredDocument[]) => void = () => {}
    repo.addDocuments.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    const pending = m.actions().addDocuments(PLANNED.slice(0, 1))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SAVE_SLOW_MS)
    })
    await expect(pending).resolves.toEqual({ ok: false, reason: 'slow', message: m.DOCUMENT_MESSAGES.saveSlow })
    vi.useRealTimers()
    await act(async () => finish([stored(0)]))
    expect(m.records()).toEqual([stored(0)])
  })
})

describe('saving a document (D60)', () => {
  it('saves from the version shown and shows the stored result', async () => {
    const m = await opened([stored(0)])
    const next = { ...m.documentFields(stored(0)), status: 'requested' as const }
    repo.updateDocument.mockResolvedValueOnce({ changed: ['status'], document: stored(0, { status: 'requested', version: 2 }) })
    let result: unknown
    await act(async () => {
      result = await m.actions().saveDocument(stored(0), next)
    })
    expect(repo.updateDocument).toHaveBeenCalledWith('alice', PLANNED[0].id, next, 1, null, expect.any(Function))
    expect(result).toMatchObject({ ok: true, value: { status: 'requested', version: 2 } })
    expect(m.records()[0]).toMatchObject({ status: 'requested', version: 2 })
  })

  it('archives and restores through the same save', async () => {
    const m = await opened([stored(0)])
    repo.updateDocument.mockResolvedValueOnce({ changed: ['archivedAt'], document: stored(0, { archivedAt: 5, version: 2 }) })
    await act(async () => {
      await m.actions().saveDocument(stored(0), m.documentFields(stored(0)), 'archive')
    })
    expect(repo.updateDocument).toHaveBeenCalledWith('alice', PLANNED[0].id, m.documentFields(stored(0)), 1, 'archive', expect.any(Function))
    expect(m.records()[0].archivedAt).toBe(5)
  })

  it('on a conflict, shows the latest and says so', async () => {
    const m = await opened([stored(0)])
    const latest = stored(0, { status: 'ready', version: 3 })
    repo.updateDocument.mockRejectedValueOnce(new m.errors.DocumentConflictError(latest))
    let result: unknown
    await act(async () => {
      result = await m.actions().saveDocument(stored(0), { ...m.documentFields(stored(0)), privateNote: 'Mine' })
    })
    expect(result).toEqual({ ok: false, reason: 'conflict', message: 'This document changed on another device.', latest })
    expect(m.records()[0]).toEqual(latest)
  })

  it('a document deleted elsewhere comes out of the list', async () => {
    const m = await opened([own(1), stored(0)])
    repo.updateDocument.mockRejectedValueOnce(new m.errors.DocumentNotFoundError(own(1).id))
    let result: unknown
    await act(async () => {
      result = await m.actions().saveDocument(own(1), m.documentFields(own(1)))
    })
    expect(result).toEqual({ ok: false, reason: 'not-found', message: 'This document is no longer in your documents.' })
    expect(m.records().map((d) => d.id)).toEqual([PLANNED[0].id])
  })

  it('accepts a changed guide entry with its current name, label and fingerprint', async () => {
    const m = await opened([stored(0, { guideHash: '00000000' })])
    const entry = PLAN.documents[0].entry
    repo.acceptGuideChange.mockResolvedValueOnce({ changed: ['guideHash'], document: stored(0, { version: 2 }) })
    await act(async () => {
      await m.actions().acceptGuideChange(stored(0, { guideHash: '00000000' }), entry)
    })
    expect(repo.acceptGuideChange).toHaveBeenCalledWith('alice', PLANNED[0].id, { name: entry.name, requirement: entry.requirement, guideHash: guideHash(entry) }, 1, expect.any(Function))
    expect(m.records()[0]).toMatchObject({ guideHash: guideHash(entry), version: 2 })
  })
})

describe('own documents', () => {
  it('creates and deletes, showing each at once', async () => {
    const m = await opened([])
    repo.createCustomDocument.mockResolvedValueOnce(own(1))
    await act(async () => {
      await m.actions().createOwnDocument(ownFields())
    })
    expect(repo.createCustomDocument).toHaveBeenCalledWith('alice', ownFields(), Math.random, expect.any(Function))
    expect(m.records()).toEqual([own(1)])
    repo.deleteCustomDocument.mockResolvedValueOnce(undefined)
    await act(async () => {
      await m.actions().deleteOwnDocument(own(1).id)
    })
    expect(repo.deleteCustomDocument).toHaveBeenCalledWith('alice', own(1).id)
    expect(m.records()).toEqual([])
  })

  it('keeps at most the limit of own documents', async () => {
    const m = await opened(Array.from({ length: CUSTOM_DOCUMENT_MAX }, (_, i) => own(i + 1)))
    await expect(m.actions().createOwnDocument(ownFields())).resolves.toEqual({ ok: false, reason: 'limit', message: m.DOCUMENT_MESSAGES.customLimit })
    expect(m.DOCUMENT_MESSAGES.customLimit).toBe('You have 100 of your own documents, the most the app keeps. Delete one to add another.')
    expect(repo.createCustomDocument).not.toHaveBeenCalled()
  })

  it('says why a delete failed, and keeps the document', async () => {
    const m = await opened([own(1)])
    repo.deleteCustomDocument.mockRejectedValueOnce(fbError('unavailable'))
    await expect(m.actions().deleteOwnDocument(own(1).id)).resolves.toMatchObject({ ok: false, reason: 'failed' })
    expect(m.records()).toEqual([own(1)])
  })
})

describe('accounts', () => {
  it('forgets the documents on sign-out', async () => {
    const m = await opened([stored(0)])
    act(() => m.session.userChanged(null))
    expect(m.view.result.current.load).toEqual({ state: 'loading' })
  })
})
