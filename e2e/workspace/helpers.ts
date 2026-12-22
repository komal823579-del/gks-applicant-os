import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'
import { emulatorOrigins } from '../../scripts/vite/emulator-csp.ts'
import { WORKSPACE_PROJECT_ID } from '../env.ts'
import { expect, test as base } from '../fixtures.ts'

/**
 * Helpers for the account-flow tests: test accounts, the emails the local Auth copy "sends", and direct access to the
 * local copies' data. They use the emulators' own REST endpoints, which exist only in the emulators:
 *
 * - Auth emulator (https://firebase.google.com/docs/reference/rest/auth, "Auth emulator REST API"):
 *   DELETE /emulator/v1/projects/{project}/accounts removes every account;
 *   GET /emulator/v1/projects/{project}/oobCodes lists the pending email links as
 *   { oobCodes: [{ email, oobCode, oobLink, requestType }] };
 *   "Authorization: Bearer owner" acts as the project's administrator (firebase-tools, emulator/auth/server.js).
 * - Firestore emulator (https://firebase.google.com/docs/emulator-suite/connect_firestore):
 *   DELETE /emulator/v1/projects/{project}/databases/(default)/documents removes every document;
 *   GET /v1/projects/{project}/databases/(default)/documents/{path} reads one. With "Authorization: Bearer owner" the
 *   read bypasses the access rules, as @firebase/rules-unit-testing's withSecurityRulesDisabled() does.
 *
 * Every test starts from empty emulators (the `emptyEmulators` fixture below), which is why
 * playwright.workspace.config.ts runs one test at a time.
 */

const EMULATORS = emulatorOrigins(fileURLToPath(new URL('../../firebase.json', import.meta.url)))
export const AUTH_EMULATOR = EMULATORS.auth
export const FIRESTORE_EMULATOR = EMULATORS.firestore
const PROJECT = WORKSPACE_PROJECT_ID
const OWNER = { Authorization: 'Bearer owner' }

export { expect }

export const test = base.extend<{ emptyEmulators: void }>({
  emptyEmulators: [
    // Playwright needs the object pattern even when a fixture uses no other fixture.
    // oxlint-disable-next-line no-empty-pattern
    async ({}, run) => {
      await clearEmulators()
      await run()
    },
    { auto: true },
  ],
})

/** A request to an emulator; fails with a clear message when the emulators are not running. */
async function call(url: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(url, init)
  } catch (error) {
    throw new Error(`No answer from ${new URL(url).origin}. Are the emulators running? Use npm run test:e2e:workspace. (${String(error)})`)
  }
}

async function expectOk(response: Response, what: string): Promise<void> {
  if (!response.ok) throw new Error(`${what}: ${response.status} ${await response.text()}`)
}

/** Removes every account from the local Auth copy (pending email links stay; use a new address in each test). */
export async function clearAccounts(): Promise<void> {
  await expectOk(await call(`${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' }), 'Clearing the Auth emulator')
}

/** Removes every document from the local Firestore copy. */
export async function clearFirestore(): Promise<void> {
  const url = `${FIRESTORE_EMULATOR}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`
  await expectOk(await call(url, { method: 'DELETE' }), 'Clearing the Firestore emulator')
}

export async function clearEmulators(): Promise<void> {
  await Promise.all([clearAccounts(), clearFirestore()])
}

/** A new address for a test account, e.g. alice-1f3e9c2a@example.com (example.com never receives mail). */
export function uniqueEmail(name = 'alice'): string {
  return `${name}-${randomUUID().slice(0, 8)}@example.com`
}

/** A password that meets the app's rule (10 characters or more; docs/phase-2/stage-1-plan.md §15, D13). */
export function testPassword(): string {
  return `pw-${randomUUID().slice(0, 12)}`
}

export type OobRequestType = 'VERIFY_EMAIL' | 'PASSWORD_RESET' | 'EMAIL_SIGNIN' | 'VERIFY_AND_CHANGE_EMAIL' | 'RECOVER_EMAIL'

export interface OobCode {
  email: string
  oobCode: string
  oobLink: string
  requestType: OobRequestType
}

/** The email links the local Auth copy has "sent" and that are not used yet, oldest first; only those for `email` if given. */
export async function oobCodes(email?: string): Promise<OobCode[]> {
  const response = await call(`${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT}/oobCodes`)
  await expectOk(response, 'Reading the email links')
  const { oobCodes: codes = [] } = (await response.json()) as { oobCodes?: OobCode[] }
  return email ? codes.filter((c) => c.email.toLowerCase() === email.toLowerCase()) : codes
}

/** The newest email link of this kind for `email`, waiting briefly for it to arrive. */
export async function latestOobLink(email: string, requestType: OobRequestType): Promise<string> {
  let link: string | undefined
  await expect
    .poll(
      async () => {
        link = (await oobCodes(email)).filter((c) => c.requestType === requestType).at(-1)?.oobLink
        return link
      },
      { message: `a ${requestType} email for ${email}`, timeout: 10_000 },
    )
    .toBeDefined()
  return link!
}

/**
 * Follows an email link the way the local Auth copy handles it: it applies the code, then answers 200 with a JSON
 * message, or 303 to the link's continueUrl when the app set one (firebase-tools, emulator/auth/handlers.js). A
 * password-reset link also needs `newPassword`.
 */
export async function followOobLink(link: string, query: Record<string, string> = {}): Promise<{ status: number; location: string | null }> {
  const url = new URL(link)
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value)
  const response = await call(url.href, { redirect: 'manual' })
  if (response.status !== 200 && response.status !== 303) throw new Error(`Email link refused: ${response.status} ${await response.text()}`)
  return { status: response.status, location: response.headers.get('location') }
}

/**
 * Opens an email link in the browser page, as clicking it in the email would: the local Auth copy shows its JSON
 * message, or sends the browser on to the link's continueUrl (the app). Returns the address the page ends on.
 */
export async function openOobLink(page: Page, link: string): Promise<string> {
  const response = await page.goto(link)
  if (!response || response.status() >= 400) throw new Error(`Email link refused: ${response?.status()} ${await response?.text()}`)
  return page.url()
}

/** Verifies the address with the newest verification email, as clicking its link would. */
export async function verifyEmail(email: string): Promise<{ status: number; location: string | null }> {
  return followOobLink(await latestOobLink(email, 'VERIFY_EMAIL'))
}

/** Sets a new password with the newest reset email, as Firebase's reset page would. */
export async function resetPassword(email: string, newPassword: string): Promise<{ status: number; location: string | null }> {
  return followOobLink(await latestOobLink(email, 'PASSWORD_RESET'), { newPassword })
}

export interface Account {
  localId: string
  email: string
  emailVerified: boolean
}

/** The account with this address in the local Auth copy, or null (an administrator lookup). */
export async function accountByEmail(email: string): Promise<Account | null> {
  const response = await call(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:lookup`, {
    method: 'POST',
    headers: { ...OWNER, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: [email] }),
  })
  await expectOk(response, 'Looking up the account')
  const { users = [] } = (await response.json()) as { users?: { localId: string; email: string; emailVerified?: boolean }[] }
  const user = users[0]
  return user ? { localId: user.localId, email: user.email, emailVerified: user.emailVerified === true } : null
}

/**
 * Creates an account directly in the local Auth copy, as an administrator would, without the app and without an
 * email (for tests that start from an existing account). Returns its ID.
 */
export async function createAccount(email: string, password: string, { verified }: { verified: boolean }): Promise<string> {
  const response = await call(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts`, {
    method: 'POST',
    headers: { ...OWNER, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, emailVerified: verified }),
  })
  await expectOk(response, 'Creating the account')
  return ((await response.json()) as { localId: string }).localId
}

/**
 * A Firestore timestamp exactly as the server stored it (RFC 3339 with up to nanoseconds), so two of them compare
 * exactly with toEqual and a timestamp is never mistaken for a string field.
 */
export class ServerTimestamp {
  readonly value: string
  constructor(value: string) {
    this.value = value
  }
}

/** A Firestore value in the REST format (https://firebase.google.com/docs/firestore/reference/rest/v1/Value). */
type RestValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number | string }
  | { timestampValue: string }
  | { stringValue: string }
  | { bytesValue: string }
  | { referenceValue: string }
  | { geoPointValue: { latitude?: number; longitude?: number } }
  | { arrayValue: { values?: RestValue[] } }
  | { mapValue: { fields?: Record<string, RestValue> } }

/** A plain value: integers become numbers, timestamps ServerTimestamps, maps objects. */
export function plainValue(value: RestValue): unknown {
  if ('nullValue' in value) return null
  if ('booleanValue' in value) return value.booleanValue
  if ('integerValue' in value) return Number(value.integerValue)
  if ('doubleValue' in value) return Number(value.doubleValue)
  if ('timestampValue' in value) return new ServerTimestamp(value.timestampValue)
  if ('stringValue' in value) return value.stringValue
  if ('bytesValue' in value) return value.bytesValue
  if ('referenceValue' in value) return value.referenceValue
  if ('geoPointValue' in value) return value.geoPointValue
  if ('arrayValue' in value) return (value.arrayValue.values ?? []).map(plainValue)
  return plainFields(value.mapValue.fields)
}

function plainFields(fields: Record<string, RestValue> = {}): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, plainValue(value)]))
}

const documentsUrl = (path: string) =>
  `${FIRESTORE_EMULATOR}/v1/projects/${PROJECT}/databases/(default)/documents/${path.split('/').map(encodeURIComponent).join('/')}`

/** A document in the local Firestore copy as plain fields, or null if there is none. Ignores the access rules. */
export async function readDocument(path: string): Promise<Record<string, unknown> | null> {
  const response = await call(documentsUrl(path), { headers: OWNER })
  if (response.status === 404) return null
  await expectOk(response, `Reading ${path}`)
  return plainFields(((await response.json()) as { fields?: Record<string, RestValue> }).fields)
}

/** The IDs of the documents in a collection of the local Firestore copy. Ignores the access rules. */
export async function listDocumentIds(collectionPath: string): Promise<string[]> {
  const response = await call(`${documentsUrl(collectionPath)}?pageSize=300`, { headers: OWNER })
  await expectOk(response, `Listing ${collectionPath}`)
  const { documents = [] } = (await response.json()) as { documents?: { name: string }[] }
  return documents.map((d) => d.name.split('/').at(-1)!)
}
