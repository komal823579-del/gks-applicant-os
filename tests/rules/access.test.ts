/**
 * Who can do what (docs/phase-2/stage-1-plan.md §4): only the verified owner reaches users/{uid}; nobody can
 * list profiles; every other address is refused. Server times are checked on create and update.
 * The Stage 3 and Stage 4 sub-collections of users/{uid} are tested in collections.test.ts; settings/reminders also
 * in reminders.test.ts.
 */
import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import {
  collection,
  collectionGroup,
  deleteDoc,
  deleteField,
  doc,
  documentId,
  getDoc,
  getDocs,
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
import { ALL_PROFILE_KEYS, PROFILE_FIELDS, SYSTEM_FIELDS } from '../../src/workspace/domain/profile'
import {
  createThroughRest,
  FULL_FIELDS,
  firestoreOf,
  newProfile,
  readWithoutRules,
  seedProfile,
  startTestEnvironment,
  STORED_CREATED_AT,
  without,
} from './helpers'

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
/** The same account ID with a verified email: shows that a refusal comes from how the person is signed in. */
const verifiedClients = new Map<string, Firestore>()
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

const aliceProfile = () => doc(alice, 'users', 'alice')

describe('the verified owner', () => {
  it('reads their own profile', async () => {
    await seedProfile(env, 'alice', { displayName: 'Alice' })
    const snapshot = await assertSucceeds(getDoc(aliceProfile()))
    expect(snapshot.data()?.displayName).toBe('Alice')
  })

  it('reads their own profile address before the profile exists (the app checks before creating it)', async () => {
    const snapshot = await assertSucceeds(getDoc(aliceProfile()))
    expect(snapshot.exists()).toBe(false)
  })

  it('creates their own profile with every field empty (null)', async () => {
    await assertSucceeds(setDoc(aliceProfile(), newProfile()))
    const stored = await readWithoutRules(env, 'users/alice')
    expect(Object.keys(stored ?? {}).sort()).toEqual([...ALL_PROFILE_KEYS].sort())
  })

  it('creates their own profile with every field filled', async () => {
    await assertSucceeds(setDoc(aliceProfile(), newProfile({ ...FULL_FIELDS })))
  })

  it('creates their own profile once, in a transaction that writes only if it does not exist', async () => {
    const createOnce = () =>
      runTransaction(alice, async (transaction) => {
        const snapshot = await transaction.get(aliceProfile())
        if (snapshot.exists()) return false
        transaction.set(aliceProfile(), newProfile())
        return true
      })
    expect(await assertSucceeds(createOnce())).toBe(true)
    expect(await assertSucceeds(createOnce())).toBe(false)
  })

  it('updates fields of their own profile, with updatedAt set to the server time', async () => {
    await seedProfile(env, 'alice')
    await assertSucceeds(updateDoc(aliceProfile(), { displayName: 'Alice', programme: 'gks-u', updatedAt: serverTimestamp() }))
    expect((await readWithoutRules(env, 'users/alice'))?.displayName).toBe('Alice')
  })

  it('replaces their own profile, keeping createdAt', async () => {
    await seedProfile(env, 'alice')
    await assertSucceeds(setDoc(aliceProfile(), newProfile({ ...FULL_FIELDS, createdAt: STORED_CREATED_AT })))
  })

  it('deletes their own profile', async () => {
    await seedProfile(env, 'alice')
    await assertSucceeds(deleteDoc(aliceProfile()))
    expect(await readWithoutRules(env, 'users/alice')).toBeUndefined()
  })
})

describe('listing profiles is refused for everyone', () => {
  const everyone = () => ({ alice, bob, unverified, noClaim, textClaim, visitor })

  it.each(['alice', 'bob', 'unverified', 'noClaim', 'textClaim', 'visitor'] as const)('a query on users by %s', async (who) => {
    await seedProfile(env, 'alice')
    await assertFails(getDocs(collection(everyone()[who], 'users')))
  })

  it('a query filtered to the person’s own ID (reading the same profile directly is allowed)', async () => {
    await seedProfile(env, 'alice')
    await assertSucceeds(getDoc(aliceProfile()))
    await assertFails(getDocs(query(collection(alice, 'users'), where(documentId(), '==', 'alice'))))
    await assertFails(getDocs(query(collection(alice, 'users'), where(documentId(), 'in', ['alice']))))
  })

  it('a query filtered on a field of the person’s own profile', async () => {
    await seedProfile(env, 'alice', { displayName: 'Alice' })
    await assertSucceeds(getDoc(aliceProfile()))
    await assertFails(getDocs(query(collection(alice, 'users'), where('displayName', '==', 'Alice'))))
  })

  it('a collection-group query on users', async () => {
    await seedProfile(env, 'alice')
    await assertFails(getDocs(collectionGroup(alice, 'users')))
  })
})

describe('another verified user (Bob) cannot reach Alice’s profile, but can do the same with his own', () => {
  const bobsView = () => doc(bob, 'users', 'alice')
  const bobsOwn = () => doc(bob, 'users', 'bob')

  it('get', async () => {
    await seedProfile(env, 'alice')
    await seedProfile(env, 'bob')
    await assertFails(getDoc(bobsView()))
    await assertSucceeds(getDoc(bobsOwn()))
  })

  it('get before it exists', async () => {
    await assertFails(getDoc(bobsView()))
    await assertSucceeds(getDoc(bobsOwn()))
  })

  it('create', async () => {
    await assertFails(setDoc(bobsView(), newProfile()))
    expect(await readWithoutRules(env, 'users/alice')).toBeUndefined()
    await assertSucceeds(setDoc(bobsOwn(), newProfile()))
  })

  it('update', async () => {
    await seedProfile(env, 'alice', { displayName: 'Alice' })
    await seedProfile(env, 'bob')
    const change = { displayName: 'Bob was here', updatedAt: serverTimestamp() }
    await assertFails(updateDoc(bobsView(), change))
    await assertFails(setDoc(bobsView(), newProfile({ createdAt: STORED_CREATED_AT })))
    expect((await readWithoutRules(env, 'users/alice'))?.displayName).toBe('Alice')
    await assertSucceeds(updateDoc(bobsOwn(), change))
    await assertSucceeds(setDoc(bobsOwn(), newProfile({ createdAt: STORED_CREATED_AT })))
  })

  it('delete', async () => {
    await seedProfile(env, 'alice')
    await seedProfile(env, 'bob')
    await assertFails(deleteDoc(bobsView()))
    expect(await readWithoutRules(env, 'users/alice')).toBeDefined()
    await assertSucceeds(deleteDoc(bobsOwn()))
  })
})

describe('a profile address with a different account ID is refused', () => {
  it('Alice cannot create a profile under Bob’s ID, only under her own', async () => {
    await assertFails(setDoc(doc(alice, 'users', 'bob'), newProfile()))
    await assertSucceeds(setDoc(aliceProfile(), newProfile()))
  })

  it('Alice cannot create a profile under an ID that differs only in letter case', async () => {
    await assertFails(setDoc(doc(alice, 'users', 'Alice'), newProfile()))
    await assertSucceeds(setDoc(aliceProfile(), newProfile()))
  })
})

describe.each([
  ['signed in, email not verified', 'carol', () => unverified],
  ['signed in, no email_verified claim', 'dave', () => noClaim],
  ['signed in, email_verified is text', 'erin', () => textClaim],
  ['not signed in', 'alice', () => visitor],
] as const)('%s: everything is refused (the same account, verified, is allowed)', (_label, uid, client) => {
  const ref = () => doc(client(), 'users', uid)
  const verifiedRef = () => doc(verifiedAs(uid), 'users', uid)

  it('get', async () => {
    await seedProfile(env, uid)
    await assertFails(getDoc(ref()))
    await assertSucceeds(getDoc(verifiedRef()))
  })

  it('create', async () => {
    await assertFails(setDoc(ref(), newProfile()))
    expect(await readWithoutRules(env, `users/${uid}`)).toBeUndefined()
    await assertSucceeds(setDoc(verifiedRef(), newProfile()))
  })

  it('update', async () => {
    await seedProfile(env, uid)
    const change = { displayName: 'Changed', updatedAt: serverTimestamp() }
    await assertFails(updateDoc(ref(), change))
    await assertSucceeds(updateDoc(verifiedRef(), change))
  })

  it('delete', async () => {
    await seedProfile(env, uid)
    await assertFails(deleteDoc(ref()))
    await assertSucceeds(deleteDoc(verifiedRef()))
  })
})

describe('the profile must have exactly the profile’s keys', () => {
  it('the key lists in profile.ts are the 4 system fields and the 15 profile fields', () => {
    expect(SYSTEM_FIELDS).toHaveLength(4)
    expect(PROFILE_FIELDS).toHaveLength(15)
    expect(new Set(ALL_PROFILE_KEYS).size).toBe(19)
  })

  it.each(ALL_PROFILE_KEYS)('create without %s is refused (with it, allowed)', async (key) => {
    await assertFails(setDoc(aliceProfile(), without(newProfile({ ...FULL_FIELDS }), key)))
    await assertSucceeds(setDoc(aliceProfile(), newProfile({ ...FULL_FIELDS })))
  })

  it.each(['email', 'role', 'isAdmin', 'uid', 'dateOfBirth'])('create with an extra key %s is refused (without it, allowed)', async (key) => {
    await assertFails(setDoc(aliceProfile(), newProfile({ [key]: null })))
    await assertFails(setDoc(aliceProfile(), newProfile({ [key]: 'x' })))
    await assertSucceeds(setDoc(aliceProfile(), newProfile()))
  })

  it('update that removes a key is refused (changing its value is allowed)', async () => {
    await seedProfile(env, 'alice')
    await assertFails(updateDoc(aliceProfile(), { displayName: deleteField(), updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(aliceProfile(), { displayName: 'Alice', updatedAt: serverTimestamp() }))
  })

  it('update that adds a key is refused (the same update without it is allowed)', async () => {
    await seedProfile(env, 'alice')
    await assertFails(updateDoc(aliceProfile(), { role: 'admin', updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(aliceProfile(), { updatedAt: serverTimestamp() }))
  })
})

describe('system fields on create (each refusal is followed by the valid profile being allowed)', () => {
  const createIsAllowed = () => assertSucceeds(setDoc(aliceProfile(), newProfile()))

  it.each([
    ['2', 2],
    ['"1" (text)', '1'],
    ['1.5', 1.5],
    ['0', 0],
    ['null', null],
  ])('schemaVersion %s is refused', async (_label, value) => {
    await assertFails(setDoc(aliceProfile(), newProfile({ schemaVersion: value })))
    await createIsAllowed()
  })

  it('schemaVersion 1.0 stored as a floating-point number is refused (only a client other than the app could send it)', async () => {
    expect(await createThroughRest('alice', { schemaVersion: { doubleValue: 1 } })).toBe(false)
    expect(await createThroughRest('alice', { schemaVersion: { integerValue: '1' } })).toBe(true)
  })

  it.each([
    ['not a date', 'v1'],
    ['empty', ''],
    ['a date with a space after it', '2026-12-21 '],
    ['month 13', '2026-13-01'],
    ['day first', '21-12-2026'],
    ['a number', 20261221],
    ['null', null],
  ])('noticeVersion %s is refused', async (_label, value) => {
    await assertFails(setDoc(aliceProfile(), newProfile({ noticeVersion: value })))
    await createIsAllowed()
  })

  it('noticeVersion of another date is allowed', async () => {
    await assertSucceeds(setDoc(aliceProfile(), newProfile({ noticeVersion: '2027-03-01' })))
  })

  it.each(['createdAt', 'updatedAt'])('%s set by the device instead of the server is refused', async (key) => {
    // A device clock a little behind, a little ahead, and a fixed past time: none is the server's time.
    await assertFails(setDoc(aliceProfile(), newProfile({ [key]: Timestamp.fromMillis(Date.now() - 1_000) })))
    await assertFails(setDoc(aliceProfile(), newProfile({ [key]: Timestamp.fromMillis(Date.now() + 60_000) })))
    await assertFails(setDoc(aliceProfile(), newProfile({ [key]: STORED_CREATED_AT })))
    await createIsAllowed()
  })

  it.each(['createdAt', 'updatedAt'])('%s that is not a time is refused', async (key) => {
    await assertFails(setDoc(aliceProfile(), newProfile({ [key]: null })))
    await assertFails(setDoc(aliceProfile(), newProfile({ [key]: '2026-12-21T00:00:00Z' })))
    await createIsAllowed()
  })
})

describe('system fields on update', () => {
  beforeEach(async () => {
    await seedProfile(env, 'alice')
  })

  it('changing createdAt is refused (keeping it is allowed)', async () => {
    await assertFails(updateDoc(aliceProfile(), { createdAt: serverTimestamp(), updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(aliceProfile(), { createdAt: Timestamp.fromMillis(Date.now() - 1_000), updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(aliceProfile(), { createdAt: STORED_CREATED_AT, updatedAt: serverTimestamp() }))
  })

  it('writing a whole new profile over the existing one (a second create) is refused', async () => {
    await assertFails(setDoc(aliceProfile(), newProfile()))
    await assertSucceeds(setDoc(aliceProfile(), newProfile({ createdAt: STORED_CREATED_AT })))
  })

  it('updatedAt set by the device instead of the server is refused', async () => {
    await assertFails(updateDoc(aliceProfile(), { displayName: 'Alice', updatedAt: Timestamp.fromMillis(Date.now() - 1_000) }))
    await assertFails(updateDoc(aliceProfile(), { displayName: 'Alice', updatedAt: Timestamp.fromMillis(Date.now() + 60_000) }))
    await assertSucceeds(updateDoc(aliceProfile(), { displayName: 'Alice', updatedAt: serverTimestamp() }))
  })

  it('an update that leaves updatedAt unchanged is refused', async () => {
    await assertFails(updateDoc(aliceProfile(), { displayName: 'Alice' }))
    await assertSucceeds(updateDoc(aliceProfile(), { displayName: 'Alice', updatedAt: serverTimestamp() }))
  })

  it('schemaVersion 2 is refused', async () => {
    await assertFails(updateDoc(aliceProfile(), { schemaVersion: 2, updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(aliceProfile(), { schemaVersion: 1, updatedAt: serverTimestamp() }))
  })

  it('an invalid field value is refused on update as on create', async () => {
    await assertFails(updateDoc(aliceProfile(), { displayName: '', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(aliceProfile(), { programme: 'gks-x', updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(aliceProfile(), { displayName: 'A', programme: 'gks-g', updatedAt: serverTimestamp() }))
  })

  it('a stored profile whose createdAt is not a time cannot be updated while keeping it', async () => {
    const change = () => updateDoc(aliceProfile(), { displayName: 'Alice', updatedAt: serverTimestamp() })
    await assertSucceeds(change())
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(firestoreOf(context), 'users', 'alice'), newProfile({ createdAt: 'yesterday', updatedAt: STORED_CREATED_AT }))
    })
    await assertFails(change())
  })

  it('a level that does not fit the stored programme is refused', async () => {
    await env.clearFirestore()
    await seedProfile(env, 'alice', { programme: 'gks-u' })
    await assertFails(updateDoc(aliceProfile(), { intendedLevel: 'master', updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(aliceProfile(), { intendedLevel: 'bachelor', updatedAt: serverTimestamp() }))
  })
})

describe('every other address is refused', () => {
  /** Stores a document directly, with the rules switched off, so reads, updates and deletes have a target. */
  async function seed(path: string, data: Record<string, unknown>) {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(firestoreOf(context), path), data)
    })
  }

  it.each(['preferences', 'notifications', 'Reminders', 'reminders2', 'reminder'])(
    'users/alice/settings/%s for Alice herself (her profile and settings/reminders are readable)',
    async (id) => {
      await seedProfile(env, 'alice')
      await assertSucceeds(getDoc(aliceProfile()))
      await assertSucceeds(getDoc(doc(alice, 'users', 'alice', 'settings', 'reminders')))
      const ref = doc(alice, 'users', 'alice', 'settings', id)
      await assertFails(setDoc(ref, { schemaVersion: 1 }))
      await assertFails(setDoc(ref, newProfile()))
      await seed(`users/alice/settings/${id}`, { schemaVersion: 1 })
      await assertFails(getDoc(ref))
      await assertFails(updateDoc(ref, { schemaVersion: 1 }))
      await assertFails(deleteDoc(ref))
      await assertFails(getDocs(collection(alice, 'users', 'alice', 'settings')))
    },
  )

  it.each(['tasks2', 'task', 'Tasks', 'savedUniversity', 'roadmap', 'document', 'Documents', 'deadline', 'notification', 'setting', 'reminders'])(
    'a sub-collection without rules (users/alice/%s) for Alice herself (users/alice/tasks is open to her)',
    async (name) => {
      await assertSucceeds(getDocs(collection(alice, 'users', 'alice', 'tasks')))
      const ref = doc(alice, 'users', 'alice', name, 'x')
      await assertFails(setDoc(ref, { title: 'x' }))
      await seed(`users/alice/${name}/x`, { title: 'x' })
      await assertFails(getDoc(ref))
      await assertFails(updateDoc(ref, { title: 'y' }))
      await assertFails(deleteDoc(ref))
      await assertFails(getDocs(collection(alice, 'users', 'alice', name)))
    },
  )

  it('a Stage 3 collection outside users/{uid} (tasks/x, savedUniversities/ajou) for Alice', async () => {
    await assertFails(setDoc(doc(alice, 'tasks', 'x'), { title: 'x' }))
    await assertFails(getDocs(collection(alice, 'tasks')))
    await assertFails(setDoc(doc(alice, 'savedUniversities', 'ajou'), { status: 'interested' }))
    await assertFails(getDocs(collection(alice, 'savedUniversities')))
  })

  it.each(['documents', 'deadlines', 'notifications', 'settings'])('a Stage 4 collection outside users/{uid} (%s) for Alice', async (name) => {
    const id = name === 'settings' ? 'reminders' : 'x'
    await assertFails(setDoc(doc(alice, name, id), { schemaVersion: 1 }))
    await seed(`${name}/${id}`, { schemaVersion: 1 })
    await assertFails(getDoc(doc(alice, name, id)))
    await assertFails(deleteDoc(doc(alice, name, id)))
    await assertFails(getDocs(collection(alice, name)))
  })

  it.each([
    ['alice', () => alice],
    ['the visitor', () => visitor],
  ])('other/x for %s', async (_label, client) => {
    const ref = doc(client(), 'other', 'x')
    await assertFails(setDoc(ref, { a: 1 }))
    await seed('other/x', { a: 1 })
    await assertFails(getDoc(ref))
    await assertFails(updateDoc(ref, { a: 2 }))
    await assertFails(deleteDoc(ref))
    await assertFails(getDocs(collection(client(), 'other')))
    expect(await readWithoutRules(env, 'other/x')).toEqual({ a: 1 })
  })

  it('a top-level collection with a person’s ID as the document (profiles/alice)', async () => {
    await assertFails(setDoc(doc(alice, 'profiles', 'alice'), newProfile()))
    await assertFails(getDoc(doc(alice, 'profiles', 'alice')))
    await assertSucceeds(setDoc(aliceProfile(), newProfile()))
  })
})
