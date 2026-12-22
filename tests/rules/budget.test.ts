/**
 * Firestore evaluates at most 1,000 expressions per request (Firebase documentation, "Security rule limits").
 * The emulator refuses a request that needs more (the calibration below shows it); the documentation does not
 * say what the service does, so this file assumes the same. Writing a profile with every field filled is the
 * costliest request the rules allow. This file checks that it stays well inside the limit, so that a later
 * addition to the rules, or a slightly different count in the real service, does not start refusing valid profiles.
 *
 * Method: the create and update rules get one more condition, pad(), made of copies of one small condition.
 * - pad() with CALIBRATION copies, on its own, goes over the limit. So one copy costs more than
 *   1000 / CALIBRATION expressions (pad() itself adds only a few more).
 * - The real rules followed by pad() with HEADROOM copies still allow the write. So the real rules use less than
 *   1000 - HEADROOM * 1000 / CALIBRATION expressions: with 40 and 130, less than about 700 of the 1,000.
 * On the emulator, in December 2026, the real rules used about 520 (one copy costs about 8).
 */
import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, serverTimestamp, setDoc, updateDoc, type Firestore } from 'firebase/firestore'
import { afterEach, describe, expect, it } from 'vitest'
import { FULL_FIELDS, firestoreOf, newProfile, rulesText, seedProfile, startTestEnvironment, STORED_CREATED_AT } from './helpers'

const CALIBRATION = 130
const HEADROOM = 40

/** Functions pad() and its parts: `units` copies of one condition, at most 10 to a function. */
function padFunctions(units: number): string {
  const condition = 'request.resource.data.schemaVersion == 1'
  const groupsOf = <T>(items: T[]) => Array.from({ length: Math.ceil(items.length / 10) }, (_, i) => items.slice(i * 10, i * 10 + 10))
  const lines: string[] = []
  const leaves = groupsOf(Array.from({ length: units }, () => condition)).map((conditions, i) => {
    lines.push(`function padLeaf${i}() { return ${conditions.join(' && ')}; }`)
    return `padLeaf${i}()`
  })
  const branches = groupsOf(leaves).map((calls, i) => {
    lines.push(`function padBranch${i}() { return ${calls.join(' && ')}; }`)
    return `padBranch${i}()`
  })
  lines.push(`function pad() { return ${branches.length > 0 ? branches.join(' && ') : 'true'}; }`)
  return lines.join('\n')
}

/** firestore.rules with `&& pad()` at the end of the create and the update rule. */
function rulesWithPadding(units: number): string {
  const lastCondition = '&& request.resource.data.updatedAt == request.time;'
  const rules = rulesText()
  // The create and the update rule both end with this condition; if that changes, this test must be updated.
  expect(rules.split(lastCondition), 'the create and update rules end with the updatedAt check').toHaveLength(3)
  const padded = rules.replaceAll(lastCondition, '&& request.resource.data.updatedAt == request.time && pad();')
  const end = /\n {2}\}\n\}\s*$/
  expect(padded, 'firestore.rules ends with the closing braces of the two outer blocks').toMatch(end)
  return padded.replace(end, `\n${padFunctions(units)}\n  }\n}\n`)
}

/** Rules that allow creating pad/{id} only through pad(). */
function padAlone(units: number): string {
  return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    ${padFunctions(units)}
    match /pad/{id} {
      allow create: if pad();
    }
  }
}
`
}

let env: RulesTestEnvironment | undefined

afterEach(async () => {
  await env?.cleanup()
  env = undefined
})

async function load(rules: string): Promise<Firestore> {
  env = await startTestEnvironment(rules)
  await env.clearFirestore()
  return firestoreOf(env.authenticatedContext('alice', { email_verified: true }))
}

describe('pad() calibration', () => {
  it(`${HEADROOM} copies on their own are within the limit`, async () => {
    const alice = await load(padAlone(HEADROOM))
    await assertSucceeds(setDoc(doc(alice, 'pad', 'x'), { schemaVersion: 1 }))
  })

  it(`${CALIBRATION} copies on their own go over the limit`, async () => {
    const alice = await load(padAlone(CALIBRATION))
    await assertFails(setDoc(doc(alice, 'pad', 'x'), { schemaVersion: 1 }))
  })
})

describe(`the profile rules leave room for ${HEADROOM} more copies (at least 30% of the budget is free)`, () => {
  const profileOf = (alice: Firestore) => doc(alice, 'users', 'alice')

  it('creating a profile with every field filled', async () => {
    const alice = await load(rulesWithPadding(HEADROOM))
    await assertSucceeds(setDoc(profileOf(alice), newProfile({ ...FULL_FIELDS })))
  })

  it('changing one field of a profile with every field filled', async () => {
    const alice = await load(rulesWithPadding(HEADROOM))
    await seedProfile(env!, 'alice', FULL_FIELDS)
    await assertSucceeds(updateDoc(profileOf(alice), { displayName: 'Asha', updatedAt: serverTimestamp() }))
  })

  it('replacing a profile with every field filled', async () => {
    const alice = await load(rulesWithPadding(HEADROOM))
    await seedProfile(env!, 'alice', FULL_FIELDS)
    await assertSucceeds(setDoc(profileOf(alice), newProfile({ ...FULL_FIELDS, createdAt: STORED_CREATED_AT })))
  })

  it('the padding is evaluated: with too many copies the same create is refused', async () => {
    const alice = await load(rulesWithPadding(CALIBRATION))
    await assertFails(setDoc(profileOf(alice), newProfile({ ...FULL_FIELDS })))
  })
})
