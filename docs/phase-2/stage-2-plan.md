# Phase 2, Stage 2: profile and dashboard (plan)

Status: built and published to the preview, 22 December 2026 (report: `docs/phase-2/stage-2-report.md`); owner phone test pending. PRD: §6 (profile), §7 (dashboard), §5.3 step 10, §19.1, §20, §23, §25 "Profile/dashboard", §26 Stage 2.

## 1. Scope

In: the My profile page (fill in and edit the planning details), a session-aware app shell (the top-bar account button), the dashboard with useful empty states, and copying Start Here answers saved on the device into the profile.

Not in this stage:

- Roadmap and tasks; saved universities: Stage 3.
- Personal deadlines and documents: Stage 4.
- Notes and budget: Stage 5.
- Moving everything saved on the device into the account, sync, export and account deletion: Stage 6.
- The preparation report: Stage 7.

The dashboard shows none of these as placeholders (PRD §27: "Do not call a visual placeholder a completed system").

No change to `firestore.rules`: the rules have checked every profile field since Stage 1.

## 2. Owner decisions (22 December 2026)

| # | Question | Decision |
|---|---|---|
| D16 | Where the workspace and "Sign in" are found | A button in the top bar of every page: "Sign in", or "My workspace" on a device where someone is signed in. Also listed under More. Public pages stay open without an account. |
| D17 | How the profile questions are asked | No setup screens: after verifying, straight to the dashboard, which shows "Add your GKS plan details" until the plan details are filled in. |
| D18 | Start Here answers saved on the device | Offered with one tap ("Use these answers") when the profile's matching details are empty. Nothing is copied without the tap, nothing in the profile is replaced, and nothing on the device changes. |
| D19 | Official dates on the dashboard | Yes, verified dates only: from the app's timeline, matched to the profile's programme and GKS year, labelled "Official", with the source. |

## 3. App shell (done in the foundation commit)

- **Routes**: `/workspace` (dashboard) and `/workspace/profile` (My profile). Both are loaded on demand and exist only in builds with the Firebase settings, like `/account`. More lists "My workspace" and "Account". `/workspace/profile` is reached by links and is not listed.
- **Top-bar button** (`src/workspace/AccountButton.tsx`): it loads no Firebase. It reads a marker in localStorage (`gks-applicant-os:signed-in` = `1`, no account details):
  - the account code sets the marker when an account is ready, and removes it on sign-out or for an unverified address;
  - an out-of-date marker only changes the button's words: the workspace pages ask Firebase and show the sign-in step.
  - On phones narrower than 380 px only the icon shows; the name stays for screen readers.
- **WorkspaceGate** (`src/workspace/pages/WorkspaceGate.tsx`): a workspace page shows only for a verified account whose record exists. The page is keyed by account ID, so nothing of one account stays on screen for the next (PRD §19.9). Everyone else sees why an account is needed (PRD §5.3 step 2) and the way to the account page.
- **After signing in or verifying**, the account page opens the dashboard (PRD §5.3 step 10). An account that was already signed in stays on the account page, which links to the workspace.
- **Live stylesheet**: a build without the Firebase settings leaves `src/workspace` out of Tailwind's class scan (`vite.config.ts`), so the public site's stylesheet has no account-only styles.

## 4. Start Here answers saved on the device (D18)

`deviceAnswersToCopy` in `src/workspace/domain/profileView.ts`:

| Start Here (device) | Profile detail | Note |
|---|---|---|
| stage | stage | same eight stages |
| program | programme | not if the profile's degree level belongs to the other programme |
| level | degree level | only if it fits the programme the profile will have |
| track: embassy / university | track | "Not decided" is not copied |
| "Which country are you a citizen of?" India | citizenship IN | "Another country" names no country and is not copied |

Only empty details are filled. The result always passes the profile rules (tested over every combination).

## 5. My profile page (`/workspace/profile`)

- **Header and intro**: title "My profile", a back link to the dashboard, and "All optional. Fill in what you know and change it any time."
- **Filled count**: "N of 14 details filled in", never a score (PRD §6.4). With it: "Your profile isn’t an eligibility check", linking to the Eligibility Guide (PRD §6.3).
- **Three short parts**, each saved on its own (PRD §20.3, §20.4):
  1. Your GKS plan: programme, GKS year, degree level (the options follow the programme), track, stage, field of study, language to study in, and preparation start date.
  2. Your education: current or latest education, and whether still studying or graduated.
  3. About you: name to show, citizenship, country you live in (kept separate from citizenship, PRD §6.3), and time zone.
- **App language** is not asked: English is the only one for now.
- **Saving**:
  - Text is trimmed, and an empty field is stored as "not given".
  - Problems are shown at the field, using the same checks as `firestore.rules`, and nothing is sent until they are fixed.
  - "Saved" appears only after Firestore confirms the save.
  - Offline, failed and slow saves keep what was typed and say so (PRD §23).
  - Each part sends only what changed, so saving one part never undoes another, on this device or a second one.

## 6. Dashboard (`/workspace`)

Built only from the profile, the app's verified timeline and the Phase 1 guides (PRD §7.3). There are no fake tasks and no readiness score.

1. **Welcome**: the name if given, or "Your GKS plan". Shows the GKS year, programme, degree level, track and stage that are filled in, with "Edit profile".
2. **What to do next**: each item says why it is suggested and links to a guide.
   - Start Here answers to copy, with one tap (§4).
   - "Add your GKS plan details" while programme, GKS year or stage is empty.
   - For the stage chosen, that stage's next steps from Start Here, marked as our guidance.
   - "Compare the two tracks" while no track is chosen.
3. **Upcoming official dates** (D19): from the app's timeline, only events that:
   - match the profile's programme and GKS year;
   - are in the current year's layer;
   - are verified (`confirmed` or `confirmed-ko`);
   - are for the profile's track, if one is set.

   Up to three upcoming ones, each with the "Official" label, the date in Korea time and the person's time, "Tentative" where NIIED says so, and the notice or the Timeline page. When nothing matches, it says why: no programme or year chosen, no verified dates in the app for that year, or all have passed.
4. **Your details**: the filled count, with a link to the profile.
5. **Continue in the guides**: quick links to the Phase 1 tools. It notes that their marks are still saved only on this device (moving them into the account is Stage 6).

## 7. Data and edge cases

- **Reads and writes**: the dashboard and the profile page each read the record once. A save sends only the changed keys, then reads the record again.
- **Offline**: nothing is sent, and the typed values stay. Firestore keeps nothing on the device; that decision comes with sync in Stage 6.
- **Two devices**: field-level last write wins, because each save sends only its changed keys.
- **Account switching**: covered by the gate's key and by the session store from Stage 1.

## 8. Tests

- **Unit**: the foundation (button, marker, gate, loader, device answers, countries), then the profile page and the dashboard with a fake repository and a fixed clock.
- **Browser, against the local Firebase copies** (`npm run test:e2e:workspace`):
  - sign-up ends on the dashboard;
  - the top bar changes;
  - the profile saves and survives a reload;
  - Start Here answers are copied with one tap;
  - another account sees none of it;
  - phone and desktop, with axe checks.
- **Live build**: still no Firebase code and no account pages (`scripts/check-live-build.mjs`, `e2e/live-build.spec.ts`).

## 9. Done when

1. A partial profile can be created and edited, and nothing is lost on a failed save.
2. The dashboard uses only real data, and its empty states lead somewhere useful.
3. No made-up data, dates or scores. Official dates are verified, matched and sourced.
4. The top bar and the account page lead to the workspace. Public pages are unchanged without an account.
5. All checks pass, and the preview is republished and checked live.
6. The owner tests on a phone.
