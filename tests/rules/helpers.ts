import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, type RulesTestContext, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, serverTimestamp, setDoc, setLogLevel, Timestamp, type DocumentData, type Firestore } from 'firebase/firestore'
import {
  emptyProfileFields,
  PRIVACY_NOTICE_VERSION,
  PROFILE_FIELDS,
  PROFILE_SCHEMA_VERSION,
  type ProfileFields,
} from '../../src/workspace/domain/profile'

/** A `demo-` project ID never reaches a real Firebase project. The emulator runs in single-project mode with it. */
export const PROJECT_ID = 'demo-gks-applicant-os'

const RULES_FILE = new URL('../../firestore.rules', import.meta.url)
const FIREBASE_JSON = new URL('../../firebase.json', import.meta.url)

/**
 * Where the Firestore emulator listens. `firebase emulators:exec` (npm run test:rules) sets FIRESTORE_EMULATOR_HOST;
 * without it, the address in firebase.json is used (for an emulator started by hand).
 */
export function firestoreEmulator(): { host: string; port: number } {
  const fromEnv = process.env.FIRESTORE_EMULATOR_HOST
  if (fromEnv) {
    const url = new URL(`http://${fromEnv}`)
    const port = Number(url.port)
    if (!Number.isInteger(port) || port <= 0) throw new Error(`FIRESTORE_EMULATOR_HOST has no valid port: ${fromEnv}`)
    return { host: url.hostname.replace(/^\[|\]$/g, ''), port }
  }
  const config = JSON.parse(readFileSync(FIREBASE_JSON, 'utf8')) as { emulators?: { firestore?: { host?: string; port?: number } } }
  const { host, port } = config.emulators?.firestore ?? {}
  if (!host || !port) throw new Error('firebase.json has no emulators.firestore host and port')
  return { host, port }
}

/** The text of firestore.rules. */
export function rulesText(): string {
  return readFileSync(RULES_FILE, 'utf8')
}

/**
 * Starts a test environment and loads rules into the emulator: firestore.rules unless other rules are given.
 * Every test file calls this before its tests, so each file runs against the rules it expects.
 */
export async function startTestEnvironment(rules: string = rulesText()): Promise<RulesTestEnvironment> {
  // Refused requests are expected here; keep the SDK's own warnings about them out of the test output.
  setLogLevel('error')
  return initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { ...firestoreEmulator(), rules },
  })
}

/**
 * The client for a test context. rules-unit-testing types it as the compat Firestore, but the modular functions
 * (doc, getDoc, setDoc, ...) accept that instance at run time: they unwrap it to the modular one.
 */
export function firestoreOf(context: RulesTestContext): Firestore {
  return context.firestore() as unknown as Firestore
}

/**
 * Resolves to true if the request succeeded and false if the rules refused it. Any other error (for example
 * the emulator not answering) fails the test, so a refusal for the wrong reason is never counted as a refusal.
 */
export async function rulesAllow(request: Promise<unknown>): Promise<boolean> {
  try {
    await request
    return true
  } catch (error) {
    if ((error as { code?: unknown }).code === 'permission-denied') return false
    throw error
  }
}

/** Every profile field filled with a valid value. */
export const FULL_FIELDS: ProfileFields = {
  displayName: 'Asha Example',
  citizenshipCountry: 'IN',
  residenceCountry: 'IN',
  preferredLanguage: 'en',
  timezone: 'Asia/Kolkata',
  programme: 'gks-g',
  intendedYear: 2027,
  intendedLevel: 'master',
  currentEducation: 'bachelor',
  graduationStatus: 'graduated',
  intendedMajor: 'Computer Science and Engineering',
  preferredStudyLanguage: 'english',
  stage: 'preparing',
  track: 'embassy',
  preparationStartDate: '2026-12-21',
}

/**
 * A profile as the app writes it when creating one: every field null unless overridden, and the server's time
 * for createdAt and updatedAt. `overrides` may set any key, including system fields and keys that do not exist.
 */
export function newProfile(overrides: Record<string, unknown> = {}): DocumentData {
  return {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    noticeVersion: PRIVACY_NOTICE_VERSION,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...emptyProfileFields(),
    ...overrides,
  }
}

/** A copy of `data` without `key`. */
export function without(data: DocumentData, key: string): DocumentData {
  const copy = { ...data }
  delete copy[key]
  return copy
}

/** Fixed times for profiles seeded with the rules switched off; never equal to a request's server time. */
export const STORED_CREATED_AT = Timestamp.fromDate(new Date('2026-12-01T09:00:00Z'))
export const STORED_UPDATED_AT = Timestamp.fromDate(new Date('2026-12-02T09:00:00Z'))

/** Stores a valid profile for `uid` directly, with the rules switched off. */
export async function seedProfile(env: RulesTestEnvironment, uid: string, fields: Partial<ProfileFields> = {}): Promise<void> {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(firestoreOf(context), 'users', uid), {
      ...newProfile(fields),
      createdAt: STORED_CREATED_AT,
      updatedAt: STORED_UPDATED_AT,
    })
  })
}

/** Reads a document directly, with the rules switched off. Undefined if it does not exist. */
export async function readWithoutRules(env: RulesTestEnvironment, path: string): Promise<DocumentData | undefined> {
  let data: DocumentData | undefined
  await env.withSecurityRulesDisabled(async (context) => {
    data = (await getDoc(doc(firestoreOf(context), path))).data()
  })
  return data
}

/** A field value as Firestore's REST interface writes it. */
export type RestValue =
  | { nullValue: null }
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }

/** An unsigned ID token, as the emulator accepts it: the same claims rules-unit-testing puts in its tokens. */
export function emulatorIdToken(uid: string, claims: Record<string, unknown>): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const payload = {
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    iat: 0,
    exp: 3600,
    auth_time: 0,
    sub: uid,
    user_id: uid,
    firebase: { sign_in_provider: 'custom', identities: {} },
    ...claims,
  }
  return [part({ alg: 'none', type: 'JWT' }), part(payload), ''].join('.')
}

/**
 * Creates users/{uid} through Firestore's REST interface, signed in as `uid` with a verified email: a client other
 * than the app can send values that the JavaScript SDK never sends, such as 1.0 as a floating-point number (the
 * SDK sends every whole number as an integer). The profile has every field null unless `overrides` sets it;
 * createdAt and updatedAt are set to the request time by the server, as serverTimestamp() does.
 * Resolves to true if the request succeeded and false if the rules refused it; any other answer fails the test.
 */
export async function createThroughRest(uid: string, overrides: Record<string, RestValue> = {}): Promise<boolean> {
  const fields: Record<string, RestValue> = {
    schemaVersion: { integerValue: String(PROFILE_SCHEMA_VERSION) },
    noticeVersion: { stringValue: PRIVACY_NOTICE_VERSION },
  }
  for (const key of PROFILE_FIELDS) fields[key] = { nullValue: null }
  Object.assign(fields, overrides)
  const database = `projects/${PROJECT_ID}/databases/(default)`
  const { host, port } = firestoreEmulator()
  const response = await fetch(`http://${host}:${port}/v1/${database}/documents:commit`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${emulatorIdToken(uid, { email_verified: true })}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      writes: [
        {
          update: { name: `${database}/documents/users/${uid}`, fields },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
          currentDocument: { exists: false },
        },
      ],
    }),
  })
  if (response.ok) return true
  const body = await response.text()
  if (response.status === 403 && body.includes('PERMISSION_DENIED')) return false
  throw new Error(`Unexpected answer from the emulator: ${response.status} ${body}`)
}
