# Phase 2, Stage 1 report: accounts and data security

**Date:** 22 December 2026. **Branch:** `phase-2`. **Plan:** `docs/phase-2/stage-1-plan.md`. **Settings guide:** `docs/phase-2/environment.md`.

## What was built

- **Account page** (`/account`): sign in, create an account, verify the email address, reset a forgotten password, and sign out. The page always shows "Preview: accounts are for testing; your data may be deleted."
- **Draft privacy notice** (`/privacy`): version 2026-12-21, contact `merain.labs+gks@gmail.com`. Statements about Google's handling are taken from https://firebase.google.com/support/privacy (last modified 16 November 2026, read 21–22 December 2026).
- **Profile record** `users/{uid}`: created once, in a single transaction, only after the email address is verified. It has all 19 keys; the 15 planning fields start empty (null).
- **Access rules** (`firestore.rules`): deployed to the development project on 22 December 2026.
- **Switch:** the account features and Firebase code exist only in builds that have Firebase settings. The live GitHub Pages build is unchanged: it has no account link and no Firebase code, and this is checked before every publish.
- **Preview:** https://gks-applicant-os-dev-30f67.web.app (Firebase Hosting, development project; D15).

## Access rules in short

| `users/{uid}` | Signed out | Signed in, not verified | Owner, verified | Another verified user |
| --- | --- | --- | --- | --- |
| Read one | No | No | Yes | No |
| List or query | No | No | No | No |
| Create / update | No | No | Yes, valid fields only; times are the server's; creation time never changes | No |
| Delete | No | No | Yes | No |
| Any other address | No | No | No | No |

**Field checks.** Each field is checked as `src/workspace/domain/profile.ts` defines it:
- type, length and allowed values;
- the level must fit the programme;
- no unknown keys, and no missing keys.

**How text is measured.** Two findings, first seen on the emulator and then confirmed on the real service:
- Firestore's `size()` counts text the way JavaScript does (UTF-16 units). So 60 Hindi letters count as 60, and 30 emoji count as 60.
- The rules language's own `trim()` does not match JavaScript's. The rules therefore use a pattern for exactly the spaces that JavaScript removes.

The app also refuses text containing a broken character (a lone UTF-16 surrogate), which Firestore cannot store.

## Tests

| Kind | Result | Where |
| --- | --- | --- |
| Unit tests | 458 passed (the 357 existing ones unchanged, plus 101 new) | `npm run check` |
| Access rules on the local Firestore copy | 398 passed. Covers two users, unverified, no claim, signed out, every field's limits, unknown and missing keys, server times, other addresses, client–rules agreement, and the 1,000-expression budget (about 520 used) | `npm run test:rules` |
| Account flows on the local Auth and Firestore copies | 37 passed, 3 skipped by design. These are 13 cases on phone and desktop, plus 3 set-up checks on desktop only. Passed twice in a row | `npm run test:e2e:workspace` |
| Existing browser tests (live-site build) | 216 passed, 5 skipped (as before) | `npm run test:e2e` |
| Access rules on the real development project | 33 of 33 passed, using two throwaway accounts that were then deleted | Claude, 22 December 2026 |
| Real sign-up on the published preview (Chromium, phone size) | 19 of 19 passed, with no policy violations. The throwaway account and its record were deleted | Claude, 22 December 2026 |
| GitHub Actions | All three jobs passed on commit `deba771`, the commit that adds the account-flow tests, including the new "Access rules and sign-in (local Firebase)" job with Java 25 | GitHub |

**Covered by the account-flow tests:**
- sign-up and verification through the emailed link;
- the profile is created exactly once, with every key;
- the session survives a reload;
- sign-out and sign-in;
- a wrong password and an unknown address get the same message;
- password reset through the emailed link;
- an address that is already in use;
- a 9-character password is refused;
- offline;
- the resend cooldown;
- a second account sees nothing of the first;
- the links;
- no security-policy violations;
- accessibility (axe) on every step.

**Checked on the real project:**
- the 10-character password rule;
- unverified accounts are refused;
- the owner can read, write and delete their own record;
- another account can do none of these, and listing is refused;
- writes under another uid or in a sub-collection are refused;
- Hindi and emoji name lengths;
- unusual spaces (no-break space, ideographic space);
- level against programme;
- whole-number years;
- country codes;
- unknown fields;
- the creation time cannot change.

**Published preview headers:**
- pages are sent with `Cache-Control: no-cache`;
- `/assets` files are cached as immutable;
- `sw.js` and the manifest are revalidated;
- `X-Robots-Tag: noindex, nofollow` is on every response;
- the security policy matches the other hosts.

**Bundle size:**
- The account page's chunk, which holds the Firebase code, is 551 kB (165 kB compressed). It loads only on the account pages.
- The main chunk grows by 0.7 kB in the preview build.
- The live build is byte-for-byte the same as before, apart from file-name hashes.

## Done criteria (plan §12)

| # | Criterion | Status |
| --- | --- | --- |
| 1 | Access-rule tests pass, including two-account isolation, locally and on GitHub | Done |
| 2 | Sign-in flow tests pass on phone and desktop against the local copies | Done, locally and on GitHub |
| 3 | Existing tests pass; the live build has no Firebase code and no account link | Done |
| 4 | Rules deployed to the development project; the real-project check passes | Done |
| 5 | The owner has finished the phone test on the preview link | **Waiting for the owner** |
| 6 | Nothing secret is stored anywhere | Repository and workflows checked: no keys, and no secrets used. GitHub's secret settings could not be listed from here (the proxy refuses that API), so this is on the manual-check list |
| 7 | Docs updated | Done: `environment.md`, this report, the plan and the audit |

## Changes from the plan

1. **Preview host:** Firebase Hosting instead of Vercel (D15). Vercel is linked to a different GitHub account, and signing in from here failed repeatedly. The preview is not behind a login.
2. **`noticeVersion`:** a date (`YYYY-MM-DD`), not free text.
3. **More messages than plan §6 lists:**
   - missing email or password;
   - session ended;
   - accounts unavailable;
   - a password that no longer meets the rule.
   Each comes from an error code the SDK really produces. Apostrophes are typographic (’), as elsewhere in the app.
4. **`updateProfile`** takes the saved record as a third argument, so it can check the whole record and send only the changes. It is not used until Stage 2.
5. **Extra session state "unavailable":** shown only if Firebase fails to start.
6. **Email subject and text** still name the project ID, because Firebase refuses changes from the API (see `environment.md`).

## Open items

- **Privacy notice:**
  - It does not mention Firebase Hosting's request logs for the preview.
  - It is a draft, to be reviewed before launch together with the under-18 question (audit, launch reminders).
- **Firebase limits:**
  - Which server code the daily email limit really returns is not confirmed. The app assumes `QUOTA_EXCEEDED`.
  - Whether a sign-in with a too-short old password fails before or after the credentials are checked is also not confirmed. The message is worded to be true either way.
- **reCAPTCHA:** if reCAPTCHA enforcement for email and password is ever switched on, the security policy must allow Google's script first.
- **Clean-up:** the empty Vercel project in the owner's team can be deleted by the owner.
- **After Phase 2:** the after-phase re-check of official sources (CLAUDE.md) is due at the end of Phase 2, not after this stage.
