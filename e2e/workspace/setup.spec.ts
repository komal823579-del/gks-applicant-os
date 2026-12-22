import { readFileSync } from 'node:fs'
import { open } from '../fixtures.ts'
import { AUTH_EMULATOR, expect, FIRESTORE_EMULATOR, listDocumentIds, oobCodes, readDocument, test, uniqueEmail } from './helpers.ts'

/**
 * The test set-up itself: the test build, the app's emulator addresses and the helpers. The account flows are in the
 * other files of this folder.
 */

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

test.beforeEach(() => {
  test.skip(test.info().project.name !== 'desktop', 'checks the set-up, once')
})

test('the test build allows the local Firebase copies, and nothing else new', async ({ page }) => {
  await open(page, '/')
  const built = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  const source = read('index.html').match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i)![1]
  const expected = source.replace(/(connect-src [^;]+)/, `$1 ${AUTH_EMULATOR} ${FIRESTORE_EMULATOR}`)
  expect(expected).not.toBe(source)
  expect(built).toBe(expected)
})

test('the app connects to the emulators that firebase.json starts', () => {
  const config = read('src/workspace/config.ts')
  const authUrl = config.match(/authUrl: '([^']+)'/)?.[1]
  const host = config.match(/firestoreHost: '([^']+)'/)?.[1]
  const port = config.match(/firestorePort: (\d+)/)?.[1]
  expect([authUrl, host, port], 'EMULATOR_HOSTS in src/workspace/config.ts').not.toContain(undefined)
  expect(authUrl).toBe(AUTH_EMULATOR)
  expect(`http://${host}:${port}`).toBe(FIRESTORE_EMULATOR)
})

test('the helpers reach the emulators, which start empty', async () => {
  expect(await oobCodes(uniqueEmail())).toEqual([])
  expect(await listDocumentIds('users')).toEqual([])
  expect(await readDocument('users/nobody')).toBeNull()
})
