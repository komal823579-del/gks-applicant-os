# Phase 2, Stage 2: profile and dashboard (report)

22 December 2026. Plan: `docs/phase-2/stage-2-plan.md`. Branch `phase-2`. Preview: https://gks-applicant-os-dev-30f67.web.app (Firebase dev project). The live site on GitHub Pages is unchanged and still has no account code.

## Built

- **Top-bar button (D16)**: "Sign in", or "My workspace" on a device where someone is signed in.
  - It reads a marker the account code keeps (just `1`), so public pages still load no Firebase code.
  - On phones narrower than 380 px only the icon shows.
- **Account page**: after signing in or verifying, it opens the dashboard (PRD §5.3 step 10). When already signed in, it links to the workspace. `?mode=create` opens the create form.
- **Workspace gate**: workspace pages show only for a verified account with a profile record, drawn afresh for each account. Signed-out visitors are told why an account is needed.
- **My profile** (`/workspace/profile`):
  - Three short parts, each saved on its own: Your GKS plan, Your education, About you.
  - All 14 details are optional. "N of 14 details filled in" is a count, not a score, with a note that the profile isn't an eligibility check.
  - **Problems** show at the field before anything is sent. A degree level that doesn't fit the programme is kept and explained, never cleared.
  - **Saving**:
    - "Saved." appears only after Firestore confirms the save;
    - offline, failed and slow saves keep what was typed;
    - each part sends only what changed.
  - **Leaving with unsaved changes** asks first, and closing or reloading the tab gets the browser's own question (PRD §23).
  - **Countries**: the 249 ISO 3166-1 codes, named by the browser in English. Citizenship and residence stay separate.
  - **Time zone**: from the browser's list, with "Use this device's zone".
- **Dashboard** (`/workspace`):
  - **Welcome**: the name or "Your GKS plan", the chosen details, and Edit profile.
  - **What to do next**, each item saying why it is suggested:
    - Start Here answers to copy with one tap (D18);
    - add plan details;
    - the stage's next steps from Start Here, marked "Platform guidance";
    - compare the tracks.
  - **Upcoming official dates (D19)**: only `confirmed` and `confirmed-ko` events of the current year's layer, matched to programme, GKS year and track. Each is labelled Official, with its countdown, Tentative, who it applies to, a changed date and the notice. Each empty state explains itself.
  - **Your details**: the filled count.
  - **Continue in the guides**: links to the Phase 1 tools, noting their marks are still saved only on this device.
- **Privacy notice**: new version 2026-12-22. It covers filling in the profile, the signed-in marker, and copying Start Here answers only on request. A profile keeps the version in force when it was created.
- **Build**: a build without the Firebase settings leaves `src/workspace` out of Tailwind's scan, so the public stylesheet has no account-only styles.

No change to `firestore.rules` (all fields were checked from Stage 1).

## Tests

| Check | Result |
|---|---|
| `npm run check` (types, lint, unit tests, build) | 575 tests passed |
| Browser tests on the public build (`npx playwright test`) | 226 passed, 5 skipped (as before) |
| Account and workspace browser tests, local Firebase copies (`npm run test:e2e:workspace`), phone and desktop | 57 passed, 3 skipped (as before) |
| Public build has no Firebase code (`scripts/check-live-build.mjs`) | passed, 56 files |
| Real flow on the published preview with a throwaway account (deleted afterwards) | 33 of 33 checks passed; no console errors; no policy violations |
| GitHub CI on `82c7381` (all three jobs) | passed: unit tests and build; 226 browser tests; 398 rules tests and 57 account and workspace tests |

The real flow on the preview:

1. Start Here answers saved on the device.
2. Sign-up and verification, ending on the dashboard; the top bar changes.
3. One-tap copy (stage, programme, citizenship India; residence not assumed).
4. Profile parts saved and trimmed, with `createdAt` kept.
5. The leave prompt.
6. 2027 GKS-U official dates shown with "Official".
7. No overflow at 390 and 320 px.
8. Sign-out turns the button back to "Sign in", and the signed-out workspace shows none of the data.

Afterwards the dev project holds only the owner's own account and profile.

## Decisions taken while building

1. **One save at a time** on the profile page: other parts' Save buttons wait, so two saves never race.
2. The dashboard uses the profile's time zone only when the browser knows it. A name can pass the profile's pattern check and still not be a real zone, which made date display fail in a test.
3. Dates on the dashboard also show who they apply to and the countdown, as on Timeline. Without that, a third-round date could look like everyone's deadline.
4. **Unit-test time limits** were raised for GitHub's slower runner: waits for pages loaded on demand are now 15 s, journeys 60 s, and any test 20 s. With the Stage 2 tests running beside them, the journey tests took twice as long there and one passed its 5-second wait. The tests check what appears, not how fast.

## Open items and limits

- **Official dates**: the app has verified dates only for 2027 GKS-U. GKS-G and other years show "No verified official dates … in this app yet".
- **Third-round dates**: on 22 December the Embassy Track dates shown are for third-round candidates only. They are labelled "For: …", but the dashboard can't know a person's round. Worth a look in the phone test.
- **Kosovo (XK)** is not in the country list, because ISO 3166-1 has not assigned it.
- **Same profile on two devices**: each field keeps the last save; there is no live update between devices (Stage 6 decides sync).
- **Not built**: "Recently opened guide" (PRD §7.2, continue where you left off) needs page-visit tracking; it can come with Stage 6.
- **Later stages**: roadmap and tasks, saved universities, personal deadlines, documents, notes, budget, export and account deletion (Stages 3–7).
- **Owner phone test** of the preview: pending.
