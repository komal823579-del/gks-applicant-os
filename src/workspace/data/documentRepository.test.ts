import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DOCUMENT_KEYS, type DocumentFields } from '../domain/documents'
import { GKSU_2027_DOCUMENT_SET, guideHash, planStartingList } from '../domain/documentSets'
import { emptyProfileFields } from '../domain/profile'

/**
 * No Firebase in unit tests: Firestore is replaced by a small fake kept in memory. Its transactions read, then write
 * everything at once, and run again when a document they read was written in between (as Firestore does).
 */
const fake = vi.hoisted(() => {
  const SERVER_TIME = { sentinel: 'serverTimestamp' }
  const docs = new Map<string, Record<string, unknown>>()
  const writes = new Map<string, number>()
  const stamp = (ms: number) => ({ toMillis: () => ms })
  let clock = 1000
  const resolve = (data: Record<string, unknown>) => {
    const time = stamp(clock)
    return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v === SERVER_TIME ? time : v]))
  }
  const commit = (ops: { kind: 'set' | 'update'; path: string; data: Record<string, unknown> }[]) => {
    clock += 1000
    for (const op of ops) {
      if (op.kind === 'update' && !docs.has(op.path)) throw Object.assign(new Error('not-found'), { code: 'not-found' })
      docs.set(op.path, op.kind === 'set' ? resolve(op.data) : { ...docs.get(op.path), ...resolve(op.data) })
      writes.set(op.path, (writes.get(op.path) ?? 0) + 1)
    }
  }
  return {
    SERVER_TIME,
    resetClock: () => {
      clock = 1000
    },
    docs,
    writes,
    stamp,
    commit,
    /** Runs once between a transaction's reads and its commit (to play another tab writing first). */
    between: null as null | (() => void),
    transactions: [] as { kind: 'set' | 'update'; path: string; data: Record<string, unknown> }[][],
    db: { name: 'fake-db' },
  }
})

vi.mock('../firebase', () => ({ getFirebase: () => ({ db: fake.db }) }))
vi.mock('firebase/firestore', () => {
  const snap = (path: string) => {
    const data = fake.docs.get(path)
    return { exists: () => data !== undefined, data: () => (data ? { ...data } : undefined), id: path.split('/').pop() }
  }
  return {
    doc: vi.fn((_db: unknown, ...path: string[]) => ({ path: path.join('/') })),
    collection: vi.fn((_db: unknown, ...path: string[]) => ({ path: path.join('/') })),
    serverTimestamp: vi.fn(() => fake.SERVER_TIME),
    getDocs: vi.fn(async (ref: { path: string }) => ({
      docs: [...fake.docs.keys()].filter((p) => p.startsWith(`${ref.path}/`) && !p.slice(ref.path.length + 1).includes('/')).map(snap),
    })),
    deleteDoc: vi.fn(async (ref: { path: string }) => {
      fake.docs.delete(ref.path)
    }),
    runTransaction: vi.fn(async (_db: unknown, update: (t: unknown) => Promise<unknown>) => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const read = new Map<string, number>()
        const ops: { kind: 'set' | 'update'; path: string; data: Record<string, unknown> }[] = []
        const transaction = {
          get: vi.fn(async (ref: { path: string }) => {
            read.set(ref.path, fake.writes.get(ref.path) ?? 0)
            return snap(ref.path)
          }),
          set: vi.fn((ref: { path: string }, data: Record<string, unknown>) => ops.push({ kind: 'set', path: ref.path, data })),
          update: vi.fn((ref: { path: string }, data: Record<string, unknown>) => ops.push({ kind: 'update', path: ref.path, data })),
        }
        const result = await update(transaction)
        const between = fake.between
        fake.between = null
        between?.()
        if ([...read].some(([path, n]) => (fake.writes.get(path) ?? 0) !== n)) continue
        fake.commit(ops)
        fake.transactions.push(ops)
        return result
      }
      throw Object.assign(new Error('aborted'), { code: 'aborted' })
    }),
  }
})

const firestore = await import('firebase/firestore')
const repo = await import('./documentRepository')
const { addDocuments, acceptGuideChange, createCustomDocument, deleteCustomDocument, loadDocuments, updateDocument } = repo

const PLAN = planStartingList(GKSU_2027_DOCUMENT_SET, { ...emptyProfileFields(), intendedLevel: 'bachelor', track: 'embassy', citizenshipCountry: 'IN' })
const PLANNED = PLAN.documents.map((d) => ({ id: d.id, fields: d.fields }))
const path = (id: string) => `users/alice/documents/${id}`

const own = (p: Partial<DocumentFields> = {}): DocumentFields => ({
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

/** A random source that gives these IDs in turn ("custom-" + 12 copies of one letter). */
function ids(...letters: string[]) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  const values = letters.flatMap((l) => Array(12).fill(chars.indexOf(l) / chars.length + 0.0001))
  return () => values.shift() ?? 0
}

/** Stores a document as Firestore would hold it (version 3), and returns it as the app holds it. */
function seed(id: string, fields: DocumentFields, extra: Record<string, unknown> = {}) {
  fake.docs.set(path(id), { schemaVersion: 1, ...fields, archivedAt: null, version: 3, createdAt: fake.stamp(1), updatedAt: fake.stamp(2), ...extra })
  return repo.toStoredDocument(id, fake.docs.get(path(id))!)
}

beforeEach(() => {
  vi.clearAllMocks()
  fake.docs.clear()
  fake.writes.clear()
  fake.resetClock()
  fake.transactions.length = 0
  fake.between = null
})

describe('addDocuments (D47, D61)', () => {
  it('writes every planned document in one transaction, with every key the rules require', async () => {
    const added = await addDocuments('alice', PLANNED, () => 7)
    expect(firestore.runTransaction).toHaveBeenCalledTimes(1)
    expect(fake.transactions[0]).toHaveLength(PLANNED.length)
    for (const [i, w] of fake.transactions[0].entries()) {
      expect(w).toMatchObject({ kind: 'set', path: path(PLANNED[i].id) })
      expect(Object.keys(w.data).sort()).toEqual([...DOCUMENT_KEYS].sort())
      expect(w.data).toEqual({ schemaVersion: 1, ...PLANNED[i].fields, archivedAt: null, version: 1, createdAt: fake.SERVER_TIME, updatedAt: fake.SERVER_TIME })
    }
    expect(added.map((d) => d.id)).toEqual(PLANNED.map((d) => d.id))
    expect(added[0]).toEqual({ id: PLANNED[0].id, ...PLANNED[0].fields, schemaVersion: 1, version: 1, archivedAt: null, createdAt: 7, updatedAt: 7 })
  })

  it('adding again writes nothing, and never writes over a document already there', async () => {
    seed(PLANNED[1].id, { ...PLANNED[1].fields, status: 'ready', privateNote: 'Mine' })
    const added = await addDocuments('alice', PLANNED.slice(0, 3))
    expect(added.map((d) => d.id)).toEqual([PLANNED[0].id, PLANNED[2].id])
    expect(fake.docs.get(path(PLANNED[1].id))).toMatchObject({ status: 'ready', privateNote: 'Mine', version: 3 })
    const before = new Map(fake.docs)
    await expect(addDocuments('alice', PLANNED.slice(0, 3))).resolves.toEqual([])
    expect(fake.transactions[1]).toEqual([])
    expect(fake.docs).toEqual(before)
  })

  it('two tabs at once: the one that loses runs again and adds only what is still missing', async () => {
    fake.between = () => fake.commit([{ kind: 'set', path: path(PLANNED[0].id), data: { ...PLANNED[0].fields, schemaVersion: 1, version: 1, privateNote: 'Other tab' } }])
    const added = await addDocuments('alice', PLANNED.slice(0, 2))
    expect(added.map((d) => d.id)).toEqual([PLANNED[1].id])
    expect(fake.docs.get(path(PLANNED[0].id))?.privateNote).toBe('Other tab')
  })

  it('refuses documents the rules would refuse, own documents and repeats, sending nothing', async () => {
    await expect(addDocuments('alice', [{ id: 'gksu-2027--other', fields: PLANNED[0].fields }])).rejects.toBeInstanceOf(repo.DocumentValidationError)
    await expect(addDocuments('alice', [{ id: 'custom-aaaaaaaaaaaa', fields: own() }])).rejects.toMatchObject({ problems: [{ field: 'origin' }] })
    await expect(addDocuments('alice', [PLANNED[0], PLANNED[0]])).rejects.toBeInstanceOf(repo.DocumentValidationError)
    await expect(addDocuments('alice', [{ ...PLANNED[0], fields: { ...PLANNED[0].fields, requirement: 'personal' } }])).rejects.toBeInstanceOf(
      repo.DocumentValidationError,
    )
    expect(firestore.runTransaction).not.toHaveBeenCalled()
    await expect(addDocuments('alice', [])).resolves.toEqual([])
    expect(firestore.runTransaction).not.toHaveBeenCalled()
  })

  it('passes Firestore’s errors on', async () => {
    vi.mocked(firestore.runTransaction).mockRejectedValueOnce(Object.assign(new Error('denied'), { code: 'permission-denied' }))
    await expect(addDocuments('alice', PLANNED.slice(0, 1))).rejects.toMatchObject({ code: 'permission-denied' })
  })
})

describe('loadDocuments', () => {
  it('reads every document of the person once, with times in milliseconds', async () => {
    await addDocuments('alice', PLANNED.slice(0, 2))
    fake.docs.set('users/bob/documents/custom-bbbbbbbbbbbb', { name: 'Not Alice’s' })
    const docs = await loadDocuments('alice')
    expect(firestore.getDocs).toHaveBeenCalledWith({ path: 'users/alice/documents' })
    expect(docs).toEqual(PLANNED.slice(0, 2).map((d) => ({ id: d.id, ...d.fields, schemaVersion: 1, version: 1, archivedAt: null, createdAt: 2000, updatedAt: 2000 })))
  })
})

describe('updateDocument (D60)', () => {
  const { id, fields } = PLANNED.find((d) => d.fields.guideId === 'hs-transcript')!

  it('sends only the changed keys, version + 1 and the server time', async () => {
    seed(id, fields)
    const next: DocumentFields = { ...fields, status: 'received', issueDate: '2026-11-01', translationStatus: 'to-do', privateNote: 'Ask the school' }
    const result = await updateDocument('alice', id, next, 3, null, () => 9)
    expect(result.changed).toEqual(['status', 'issueDate', 'translationStatus', 'privateNote'])
    expect(fake.transactions[0]).toEqual([
      {
        kind: 'update',
        path: path(id),
        data: { status: 'received', issueDate: '2026-11-01', translationStatus: 'to-do', privateNote: 'Ask the school', version: 4, updatedAt: fake.SERVER_TIME },
      },
    ])
    expect(result.document).toEqual({ id, ...next, schemaVersion: 1, version: 4, archivedAt: null, createdAt: 1, updatedAt: 9 })
  })

  it('archives and restores with the server time', async () => {
    seed(id, fields)
    const archived = await updateDocument('alice', id, fields, 3, 'archive', () => 9)
    expect(fake.transactions[0][0].data).toEqual({ archivedAt: fake.SERVER_TIME, version: 4, updatedAt: fake.SERVER_TIME })
    expect(archived.document.archivedAt).toBe(9)
    // Archiving again changes nothing.
    await expect(updateDocument('alice', id, fields, 4, 'archive')).resolves.toMatchObject({ changed: [] })
    expect(fake.transactions[1]).toEqual([])
    const restored = await updateDocument('alice', id, fields, 4, 'restore')
    expect(fake.transactions[2][0].data).toEqual({ archivedAt: null, version: 5, updatedAt: fake.SERVER_TIME })
    expect(restored.document.archivedAt).toBeNull()
  })

  it('writes nothing when nothing changed', async () => {
    const stored = seed(id, fields)
    await expect(updateDocument('alice', id, fields, 3)).resolves.toEqual({ changed: [], document: stored })
    expect(fake.transactions[0]).toEqual([])
  })

  it('refuses a change made from an older version, with the latest document', async () => {
    seed(id, fields, { version: 5, status: 'ready' })
    const error = await updateDocument('alice', id, { ...fields, privateNote: 'Mine' }, 4).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(repo.DocumentConflictError)
    expect((error as InstanceType<typeof repo.DocumentConflictError>).latest).toMatchObject({ id, version: 5, status: 'ready' })
    expect(fake.transactions).toEqual([])
    expect(fake.docs.get(path(id))?.privateNote).toBeNull()
  })

  it('a change that lands between the read and the commit is caught on the retry', async () => {
    seed(id, fields)
    fake.between = () => fake.commit([{ kind: 'update', path: path(id), data: { status: 'requested', version: 4 } }])
    await expect(updateDocument('alice', id, { ...fields, privateNote: 'Mine' }, 3)).rejects.toBeInstanceOf(repo.DocumentConflictError)
    expect(fake.docs.get(path(id))).toMatchObject({ status: 'requested', privateNote: null, version: 4 })
  })

  it('says when the document is gone', async () => {
    await expect(updateDocument('alice', id, fields, 1)).rejects.toBeInstanceOf(repo.DocumentNotFoundError)
  })

  it('refuses fields the rules would refuse, sending nothing', async () => {
    seed(id, fields)
    await expect(updateDocument('alice', id, { ...fields, notApplicableReason: 'No' }, 3)).rejects.toMatchObject({ problems: [{ field: 'notApplicableReason' }] })
    await expect(updateDocument('alice', id, { ...fields, expiryDate: '2027-02-30' }, 3)).rejects.toBeInstanceOf(repo.DocumentValidationError)
    await expect(updateDocument('alice', id, { ...fields, issueDate: '2027-03-02', expiryDate: '2027-03-01' }, 3)).rejects.toBeInstanceOf(repo.DocumentValidationError)
    await expect(updateDocument('alice', id, { ...fields, privateNote: ' padded ' }, 3)).rejects.toBeInstanceOf(repo.DocumentValidationError)
    expect(firestore.runTransaction).not.toHaveBeenCalled()
  })

  it('never changes what identifies a document, and a guide document keeps the guide’s name, label and fingerprint', async () => {
    seed(id, fields)
    for (const change of [
      { guideId: 'hs-graduation' },
      { applicationYear: 2028 },
      { name: 'My transcript' },
      { requirement: 'optional' as const },
      { guideHash: '00000000' },
    ]) {
      // A changed entry no longer fits the ID (refused before sending); the rest are refused in the transaction.
      await expect(updateDocument('alice', id, { ...fields, ...change }, 3)).rejects.toBeInstanceOf(repo.DocumentValidationError)
    }
    expect(fake.transactions).toEqual([])
    expect(fake.docs.get(path(id))).toMatchObject({ name: fields.name, requirement: 'required', version: 3 })
  })

  it('takes only document fields into the write', async () => {
    seed(id, fields)
    await updateDocument('alice', id, { ...fields, status: 'requested', createdAt: 'forged', version: 99, schemaVersion: 7, archivedAt: 5 } as never, 3)
    expect(fake.transactions[0][0].data).toEqual({ status: 'requested', version: 4, updatedAt: fake.SERVER_TIME })
  })

  it('an own document can be renamed', async () => {
    seed('custom-aaaaaaaaaaaa', own())
    const result = await updateDocument('alice', 'custom-aaaaaaaaaaaa', own({ name: 'Bank letter', customLabel: 'For the visa' }), 3)
    expect(result.changed).toEqual(['name', 'customLabel'])
  })
})

describe('acceptGuideChange (D48)', () => {
  const { id, fields, entry } = PLAN.documents.find((d) => d.fields.guideId === 'hs-transcript')!
  const refresh = { name: 'High-school transcript (No. 10), new name', requirement: 'conditional' as const, guideHash: 'abcdef01' }

  it('takes the entry’s current name, label and fingerprint, and nothing else', async () => {
    seed(id, { ...fields, guideHash: '00000000', status: 'ready', privateNote: 'Mine', expiryDate: '2030-01-01' })
    const result = await acceptGuideChange('alice', id, refresh, 3, () => 9)
    expect(fake.transactions[0]).toEqual([{ kind: 'update', path: path(id), data: { ...refresh, version: 4, updatedAt: fake.SERVER_TIME } }])
    expect(result.document).toMatchObject({ ...refresh, status: 'ready', privateNote: 'Mine', expiryDate: '2030-01-01', version: 4, updatedAt: 9 })
  })

  it('works from the version shown, and only for guide documents', async () => {
    seed(id, { ...fields, guideHash: '00000000' }, { version: 4 })
    await expect(acceptGuideChange('alice', id, { name: entry.name, requirement: entry.requirement, guideHash: guideHash(entry) }, 3)).rejects.toBeInstanceOf(
      repo.DocumentConflictError,
    )
    seed('custom-aaaaaaaaaaaa', own())
    await expect(acceptGuideChange('alice', 'custom-aaaaaaaaaaaa', refresh, 3)).rejects.toBeInstanceOf(repo.DocumentValidationError)
    await expect(acceptGuideChange('alice', id, { ...refresh, requirement: 'personal' }, 4)).rejects.toBeInstanceOf(repo.DocumentValidationError)
    expect(fake.transactions).toEqual([])
  })
})

describe('own documents', () => {
  it('creates one with a new ID, every key present', async () => {
    const created = await createCustomDocument('alice', own({ status: 'requested', expiryDate: '2030-05-01' }), ids('a'), () => 7)
    expect(created).toMatchObject({ id: 'custom-aaaaaaaaaaaa', version: 1, createdAt: 7, archivedAt: null, status: 'requested' })
    const [write] = fake.transactions[0]
    expect(write.path).toBe(path('custom-aaaaaaaaaaaa'))
    expect(Object.keys(write.data).sort()).toEqual([...DOCUMENT_KEYS].sort())
    expect(write.data).toMatchObject({ version: 1, archivedAt: null, origin: 'custom', requirement: 'personal', setId: null, guideId: null, guideHash: null })
  })

  it('never takes an ID already used: it tries another', async () => {
    seed('custom-aaaaaaaaaaaa', own({ name: 'Older document' }))
    const created = await createCustomDocument('alice', own(), ids('a', 'b'))
    expect(created.id).toBe('custom-bbbbbbbbbbbb')
    expect(fake.docs.get(path('custom-aaaaaaaaaaaa'))?.name).toBe('Older document')
    seed('custom-bbbbbbbbbbbb', own())
    await expect(createCustomDocument('alice', own(), ids('a', 'b', 'a', 'b', 'a'))).rejects.toBeInstanceOf(repo.DocumentIdError)
  })

  it('refuses an own document the rules would refuse', async () => {
    await expect(createCustomDocument('alice', own({ name: '' }), ids('a'))).rejects.toBeInstanceOf(repo.DocumentValidationError)
    await expect(createCustomDocument('alice', own({ requirement: 'required' }), ids('a'))).rejects.toBeInstanceOf(repo.DocumentValidationError)
    await expect(createCustomDocument('alice', PLANNED[0].fields, ids('a'))).rejects.toBeInstanceOf(repo.DocumentValidationError)
    expect(firestore.runTransaction).not.toHaveBeenCalled()
  })

  it('deletes own documents only', async () => {
    seed('custom-aaaaaaaaaaaa', own())
    await deleteCustomDocument('alice', 'custom-aaaaaaaaaaaa')
    expect(fake.docs.has(path('custom-aaaaaaaaaaaa'))).toBe(false)
    await expect(deleteCustomDocument('alice', PLANNED[0].id)).rejects.toBeInstanceOf(repo.DocumentValidationError)
    expect(firestore.deleteDoc).toHaveBeenCalledTimes(1)
  })
})

describe('the shape of the records', () => {
  it('DOCUMENT_FIELD_KEYS and the system keys make up DOCUMENT_KEYS', () => {
    expect([...repo.DOCUMENT_FIELD_KEYS, 'schemaVersion', 'archivedAt', 'version', 'createdAt', 'updatedAt'].sort()).toEqual([...DOCUMENT_KEYS].sort())
  })
})
