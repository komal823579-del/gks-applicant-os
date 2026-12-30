/**
 * Who can reach the Stage 3 and Stage 4 records (docs/phase-2/stage-3-plan.md §6, stage-4-plan.md §7), and what
 * every one of them shares: only the verified owner can get, list, create, update and delete them; each has exactly
 * its keys; schemaVersion is 1; createdAt and updatedAt are the server's times and createdAt never changes. Each
 * test runs for every collection (tasks, documents and deadlines twice: from the app's content, and the person's
 * own). settings holds one document, settings/reminders, and cannot be listed, even by the owner. Each refusal is
 * paired with an allowed request that differs only in what is being tested.
 */
import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import {
  collection,
  collectionGroup,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { firestoreOf, readWithoutRules, startTestEnvironment, STORED_CREATED_AT, without } from './helpers'
import { createThroughRestAt, KINDS, recordRef, seedRecord, type RecordKind } from './records'

let env: RulesTestEnvironment
/** Alice and Bob: signed in, email verified. */
let alice: Firestore
let bob: Firestore
/** Signed in as `carol`, email not verified. */
let unverified: Firestore
/** Signed in as `dave`; the token has no email_verified claim at all. */
let noClaim: Firestore
/** Signed in as `erin`; email_verified is the text "true", not the value true. */
let textClaim: Firestore
/** Not signed in. */
let visitor: Firestore
const verifiedClients = new Map<string, Firestore>()
/** The same account ID with a verified email: shows that a refusal comes from how the person is signed in. */
function verifiedAs(uid: string): Firestore {
  let client = verifiedClients.get(uid)
  if (!client) {
    client = firestoreOf(env.authenticatedContext(uid, { email_verified: true }))
    verifiedClients.set(uid, client)
  }
  return client
}

beforeAll(async () => {
  env = await startTestEnvironment()
  alice = firestoreOf(env.authenticatedContext('alice', { email_verified: true }))
  bob = firestoreOf(env.authenticatedContext('bob', { email_verified: true }))
  unverified = firestoreOf(env.authenticatedContext('carol', { email_verified: false }))
  noClaim = firestoreOf(env.authenticatedContext('dave'))
  // The token types allow only a boolean here. The cast checks that only the value true counts, not text.
  textClaim = firestoreOf(env.authenticatedContext('erin', { email_verified: 'true' as unknown as boolean }))
  visitor = firestoreOf(env.unauthenticatedContext())
})

beforeEach(async () => {
  await env.clearFirestore()
})

afterAll(async () => {
  await env?.cleanup()
})

describe.each(KINDS)('$label', (kind: RecordKind) => {
  const [id, otherId = id] = kind.ids
  /** A query on the collection, filtered as the tests filter it (listBy), for a kind that can be listed. */
  const filtered = (db: Firestore, uid = 'alice') => query(list(db, uid), where(kind.listBy!, '==', kind.stored()[kind.listBy!]))
  const ref = (db: Firestore, uid = 'alice', recordId = id) => recordRef(db, uid, kind.collection, recordId)
  const list = (db: Firestore, uid = 'alice') => collection(db, 'users', uid, kind.collection)
  const seed = (uid = 'alice', recordId = id, data = kind.stored(recordId)) => seedRecord(env, uid, kind.collection, recordId, data)
  const path = (uid = 'alice', recordId = id) => `users/${uid}/${kind.collection}/${recordId}`

  describe('the verified owner', () => {
    it('gets a record, and its address before it exists', async () => {
      await assertSucceeds(getDoc(ref(alice)))
      await seed()
      const snapshot = await assertSucceeds(getDoc(ref(alice)))
      expect(snapshot.exists()).toBe(true)
    })

    it.runIf(kind.listBy !== null)('lists the whole collection, and queries it', async () => {
      await seed()
      await seed('alice', otherId, kind.stored(otherId))
      await seed('bob')
      const all = await assertSucceeds(getDocs(list(alice)))
      expect(all.docs.map((d) => d.id).sort()).toEqual([id, otherId].sort())
      const some = await assertSucceeds(getDocs(query(filtered(alice), orderBy('updatedAt'), limit(5))))
      expect(some.size).toBe(2)
    })

    it.runIf(kind.listBy === null)('cannot list or query the collection (she gets the one document by its address)', async () => {
      await seed()
      await assertFails(getDocs(list(alice)))
      await assertFails(getDocs(query(list(alice), where('schemaVersion', '==', 1))))
      await assertSucceeds(getDoc(ref(alice)))
    })

    it('creates a record as the app does, with exactly the keys of its list', async () => {
      await assertSucceeds(setDoc(ref(alice), kind.fresh()))
      const stored = await readWithoutRules(env, path())
      expect(Object.keys(stored ?? {}).sort()).toEqual([...kind.keys].sort())
    })

    it('creates a record with every field filled', async () => {
      await assertSucceeds(setDoc(ref(alice), kind.full()))
    })

    it('creates a record once, in a transaction that writes only if it does not exist', async () => {
      const createOnce = () =>
        runTransaction(alice, async (transaction) => {
          const snapshot = await transaction.get(ref(alice))
          if (snapshot.exists()) return false
          transaction.set(ref(alice), kind.fresh())
          return true
        })
      expect(await assertSucceeds(createOnce())).toBe(true)
      expect(await assertSucceeds(createOnce())).toBe(false)
    })

    it('updates a record with updatedAt set to the server time', async () => {
      await seed()
      await assertSucceeds(updateDoc(ref(alice), kind.change()))
    })

    it('replaces a record, keeping createdAt', async () => {
      await seed()
      await assertSucceeds(setDoc(ref(alice), kind.stored(id, kind.change())))
    })

    it('deletes a record', async () => {
      await seed()
      await assertSucceeds(deleteDoc(ref(alice)))
      expect(await readWithoutRules(env, path())).toBeUndefined()
    })
  })

  describe('another verified user (Bob) cannot reach Alice’s records, but can do the same with his own', () => {
    it('get', async () => {
      await seed()
      await seed('bob')
      await assertFails(getDoc(ref(bob)))
      await assertSucceeds(getDoc(ref(bob, 'bob')))
    })

    it.runIf(kind.listBy !== null)('list and query', async () => {
      await seed()
      await seed('bob')
      await assertFails(getDocs(list(bob)))
      await assertFails(getDocs(filtered(bob)))
      await assertSucceeds(getDocs(list(bob, 'bob')))
    })

    it('create', async () => {
      await assertFails(setDoc(ref(bob), kind.fresh()))
      expect(await readWithoutRules(env, path())).toBeUndefined()
      await assertSucceeds(setDoc(ref(bob, 'bob'), kind.fresh()))
    })

    it('update', async () => {
      await seed()
      await seed('bob')
      await assertFails(updateDoc(ref(bob), kind.change()))
      expect(await readWithoutRules(env, path())).toEqual(await readWithoutRules(env, path('bob')))
      await assertSucceeds(updateDoc(ref(bob, 'bob'), kind.change()))
    })

    it('delete', async () => {
      await seed()
      await seed('bob')
      await assertFails(deleteDoc(ref(bob)))
      expect(await readWithoutRules(env, path())).toBeDefined()
      await assertSucceeds(deleteDoc(ref(bob, 'bob')))
    })
  })

  describe('an address with a different account ID is refused', () => {
    it('Alice cannot create a record under Bob’s ID, or an ID that differs only in letter case', async () => {
      await assertFails(setDoc(ref(alice, 'bob'), kind.fresh()))
      await assertFails(setDoc(ref(alice, 'Alice'), kind.fresh()))
      await assertSucceeds(setDoc(ref(alice), kind.fresh()))
    })

    it.runIf(kind.listBy !== null)('Alice cannot list Bob’s records', async () => {
      await seed('bob')
      await assertFails(getDocs(list(alice, 'bob')))
      await assertSucceeds(getDocs(list(alice)))
    })
  })

  describe.each([
    ['signed in, email not verified', 'carol', () => unverified],
    ['signed in, no email_verified claim', 'dave', () => noClaim],
    ['signed in, email_verified is text', 'erin', () => textClaim],
    ['not signed in', 'alice', () => visitor],
  ] as const)('%s: everything is refused (the same account, verified, is allowed)', (_label, uid, client) => {
    it('get', async () => {
      await seed(uid)
      await assertFails(getDoc(ref(client(), uid)))
      await assertSucceeds(getDoc(ref(verifiedAs(uid), uid)))
    })

    it.runIf(kind.listBy !== null)('list', async () => {
      await seed(uid)
      await assertFails(getDocs(list(client(), uid)))
      await assertSucceeds(getDocs(list(verifiedAs(uid), uid)))
    })

    it('create', async () => {
      await assertFails(setDoc(ref(client(), uid), kind.fresh()))
      expect(await readWithoutRules(env, path(uid))).toBeUndefined()
      await assertSucceeds(setDoc(ref(verifiedAs(uid), uid), kind.fresh()))
    })

    it('update', async () => {
      await seed(uid)
      await assertFails(updateDoc(ref(client(), uid), kind.change()))
      await assertSucceeds(updateDoc(ref(verifiedAs(uid), uid), kind.change()))
    })

    it('delete', async () => {
      await seed(uid)
      await assertFails(deleteDoc(ref(client(), uid)))
      await assertSucceeds(deleteDoc(ref(verifiedAs(uid), uid)))
    })
  })

  it('a collection-group query is refused, even for the owner (her own record can be read, and listed if a list is allowed)', async () => {
    await seed()
    await assertSucceeds(getDoc(ref(alice)))
    if (kind.listBy !== null) await assertSucceeds(getDocs(list(alice)))
    await assertFails(getDocs(collectionGroup(alice, kind.collection)))
    await assertFails(getDocs(query(collectionGroup(alice, kind.collection), where('schemaVersion', '==', 1))))
  })

  it('a sub-collection of a record is refused, even for the owner', async () => {
    await seed()
    const nested = doc(alice, 'users', 'alice', kind.collection, id, 'notes', 'x')
    await assertFails(setDoc(nested, kind.fresh()))
    await assertFails(getDoc(nested))
    await assertFails(getDocs(collection(alice, 'users', 'alice', kind.collection, id, 'notes')))
  })

  describe('a record must have exactly its keys', () => {
    it.each(kind.keys)('create without %s is refused (with it, allowed)', async (key) => {
      await assertFails(setDoc(ref(alice), without(kind.full(), key)))
      await assertSucceeds(setDoc(ref(alice), kind.full()))
    })

    it.each(['uid', 'email', 'owner', 'score', 'schemaVersion2'])('create with an extra key %s is refused (without it, allowed)', async (key) => {
      await assertFails(setDoc(ref(alice), { ...kind.fresh(), [key]: null }))
      await assertFails(setDoc(ref(alice), { ...kind.fresh(), [key]: 'x' }))
      await assertSucceeds(setDoc(ref(alice), kind.fresh()))
    })

    it.each(kind.keys.filter((key) => key !== 'updatedAt'))('update that removes %s is refused', async (key) => {
      await seed()
      await assertFails(updateDoc(ref(alice), { ...kind.change(), [key]: deleteField() }))
      await assertSucceeds(updateDoc(ref(alice), kind.change()))
    })

    it('update that adds a key is refused (the same update without it is allowed)', async () => {
      await seed()
      await assertFails(updateDoc(ref(alice), { ...kind.change(), role: 'admin' }))
      await assertSucceeds(updateDoc(ref(alice), kind.change()))
    })
  })

  describe('schemaVersion', () => {
    it.each([
      ['2', 2],
      ['"1" (text)', '1'],
      ['1.5', 1.5],
      ['0', 0],
      ['null', null],
    ])('%s is refused on create', async (_label, value) => {
      await assertFails(setDoc(ref(alice), kind.fresh(id, { schemaVersion: value })))
      await assertSucceeds(setDoc(ref(alice), kind.fresh()))
    })

    it('1.0 stored as a floating-point number is refused (only a client other than the app could send it)', async () => {
      expect(await createThroughRestAt('alice', path(), kind.fresh(), ['schemaVersion'])).toBe(false)
      expect(await createThroughRestAt('alice', path(), kind.fresh())).toBe(true)
    })

    it('2 is refused on update', async () => {
      await seed()
      await assertFails(updateDoc(ref(alice), { ...kind.change(), schemaVersion: 2 }))
      await assertSucceeds(updateDoc(ref(alice), { ...kind.change(), schemaVersion: 1 }))
    })
  })

  describe('createdAt and updatedAt are the server’s times', () => {
    it.each(['createdAt', 'updatedAt'])('%s set by the device on create is refused', async (key) => {
      // A device clock a little behind, a little ahead, and a fixed past time: none is the server's time.
      await assertFails(setDoc(ref(alice), kind.fresh(id, { [key]: Timestamp.fromMillis(Date.now() - 1_000) })))
      await assertFails(setDoc(ref(alice), kind.fresh(id, { [key]: Timestamp.fromMillis(Date.now() + 60_000) })))
      await assertFails(setDoc(ref(alice), kind.fresh(id, { [key]: STORED_CREATED_AT })))
      await assertSucceeds(setDoc(ref(alice), kind.fresh()))
    })

    it.each(['createdAt', 'updatedAt'])('%s that is not a time is refused on create', async (key) => {
      await assertFails(setDoc(ref(alice), kind.fresh(id, { [key]: null })))
      await assertFails(setDoc(ref(alice), kind.fresh(id, { [key]: '2026-12-21T00:00:00Z' })))
      await assertSucceeds(setDoc(ref(alice), kind.fresh()))
    })

    it('changing createdAt on update is refused (keeping it is allowed)', async () => {
      await seed()
      await assertFails(updateDoc(ref(alice), { ...kind.change(), createdAt: serverTimestamp() }))
      await assertFails(updateDoc(ref(alice), { ...kind.change(), createdAt: Timestamp.fromMillis(Date.now() - 1_000) }))
      await assertSucceeds(updateDoc(ref(alice), { ...kind.change(), createdAt: STORED_CREATED_AT }))
    })

    it('writing a whole new record over the stored one (a second create) is refused', async () => {
      await seed()
      await assertFails(setDoc(ref(alice), kind.fresh(id, kind.change())))
      // The same change written over the stored record, keeping its createdAt (and a reminder's deliveredAt).
      await assertSucceeds(setDoc(ref(alice), kind.stored(id, kind.change())))
    })

    it('updatedAt set by the device on update is refused', async () => {
      await seed()
      await assertFails(updateDoc(ref(alice), { ...kind.change(), updatedAt: Timestamp.fromMillis(Date.now() - 1_000) }))
      await assertFails(updateDoc(ref(alice), { ...kind.change(), updatedAt: Timestamp.fromMillis(Date.now() + 60_000) }))
      await assertSucceeds(updateDoc(ref(alice), kind.change()))
    })

    it('an update that leaves updatedAt unchanged is refused', async () => {
      await seed()
      await assertFails(updateDoc(ref(alice), without(kind.change(), 'updatedAt')))
      await assertSucceeds(updateDoc(ref(alice), kind.change()))
    })

    it('a stored record whose createdAt is not a time cannot be updated while keeping it', async () => {
      await seed('alice', id, kind.stored(id, { createdAt: 'yesterday' }))
      await assertFails(updateDoc(ref(alice), kind.change()))
      await seed()
      await assertSucceeds(updateDoc(ref(alice), kind.change()))
    })
  })
})
