import { accountByEmail, expect, listDocumentIds, readDocument, test, testPassword, uniqueEmail } from './helpers.ts'
import { open } from '../fixtures.ts'
import { expectDashboard, expectReady, openAccount, signOut, signUpVerified } from './account-page.ts'

/**
 * Two accounts on one device, one after the other (docs/phase-2/stage-1-plan.md §7, PRD §19.9): nothing of the first
 * shows once the second is signed in, and each has its own profile record. Who may read which record is tested in
 * tests/rules.
 */

test('a second account sees nothing of the first, and each has its own record', async ({ page }) => {
  const alice = uniqueEmail('alice')
  const bob = uniqueEmail('bob')
  await openAccount(page)
  await signUpVerified(page, alice, testPassword())
  await signOut(page)
  await signUpVerified(page, bob, testPassword())
  await expectDashboard(page)

  // Alice's address appears nowhere: not in the page's text, not in any field, not in the page title.
  const shown = await page.evaluate(() => ({
    text: document.body.innerText,
    fields: [...document.querySelectorAll('input, textarea')].map((field) => (field as HTMLInputElement).value),
    title: document.title,
  }))
  expect(shown.text).not.toContain(alice)
  expect(shown.fields.join('\n')).not.toContain(alice)
  expect(shown.title).not.toContain(alice)
  await expect(page.getByText(alice)).toHaveCount(0)

  // After a reload, too (the page starts again from what Firebase stored for Bob), and on the account page.
  await page.reload()
  await expectDashboard(page)
  expect(await page.evaluate(() => document.body.innerText)).not.toContain(alice)
  await open(page, '/account')
  await expectReady(page, bob)
  expect(await page.evaluate(() => document.body.innerText)).not.toContain(alice)

  const aliceId = (await accountByEmail(alice))!.localId
  const bobId = (await accountByEmail(bob))!.localId
  expect(aliceId).not.toBe(bobId)
  expect((await listDocumentIds('users')).sort()).toEqual([aliceId, bobId].sort())
  const [aliceProfile, bobProfile] = [await readDocument(`users/${aliceId}`), await readDocument(`users/${bobId}`)]
  expect(aliceProfile).not.toBeNull()
  expect(bobProfile).not.toBeNull()
  expect(bobProfile!.createdAt, 'two separate records, created at different times').not.toEqual(aliceProfile!.createdAt)
})
