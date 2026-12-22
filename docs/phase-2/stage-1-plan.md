# Phase 2, Stage 1 plan: accounts and data security

**Status:** approved by the owner on 21 December 2026; being built. Updated 22 December 2026: the preview moved from Vercel to Firebase Hosting (D15, §15).
**Builds on:** `docs/phase-2/stage-0-audit.md` (audit, decisions D1–D12, risks R1–R18).
**Backend:** Firebase project `gks-applicant-os-dev-30f67`: Authentication with email and password; Firestore in Mumbai (`asia-south1`), currently locked against all access.

## 0. Summary

Stage 1 builds the base that every later stage stands on:

1. **Accounts:** create an account, verify the email address, sign in, stay signed in, sign out and reset a forgotten password.
2. **A private profile record** for each verified account.
3. **Access rules** that let a person reach only their own records, checked by automatic tests that use two separate test accounts.
4. **Settings and testing set-up:** a preview on Firebase Hosting, local copies of Firebase for tests, and a new automatic check on GitHub.

The live site does not change. Account features appear only in the preview built from `phase-2` and published to the development project's Firebase Hosting site. The public GitHub Pages build has no Firebase settings, so it shows no account features and loads no Firebase code.

## 1. Scope

**In Stage 1:**

- An "Account" page with sign in, create account and forgot password.
- After sign-up, a "Verify your email" step with "Resend email" and "I've verified".
- Signed-in state that survives a reload and a closed browser, until the person signs out.
- A profile record created once the email is verified. It is never created twice, even if the button is tapped repeatedly.
- A draft privacy notice page, linked from the sign-up form.
- Access rules for the profile record, and "deny" for everything else.
- Tests: access-rule tests, flow tests against local Firebase copies, all existing tests, and a test of the real development project.
- A preview link for the owner: https://gks-applicant-os-dev-30f67.web.app (Firebase Hosting, development project). It is not behind a login; it is marked so search engines skip it, and it holds test accounts only (D15).

**Not in Stage 1** (later stages):

- Profile editing screens and the dashboard: Stage 2.
- Saved universities, roadmap and tasks: Stage 3.
- Documents, deadlines and notifications: Stage 4.
- Notes, budget and achievements: Stage 5.
- Moving phone data into the account, sync, export and account deletion: Stage 6.
- Readiness report and final hardening: Stage 7.

During Stage 1 only test accounts exist. The account page shows: "Preview: accounts are for testing; your data may be deleted."

## 2. How the code is organised

New code goes in `src/workspace/`. It is kept apart from Phase 1 code and follows the layers in PRD §22.3.

| Layer | Folder | Stage 1 content |
| --- | --- | --- |
| Connection | `src/workspace/firebase.ts` | Starts Firebase only when settings exist; loaded on demand |
| Sign-in | `src/workspace/auth/` | Session state, sign-up, sign-in, verification, reset, sign-out, error messages |
| Data access | `src/workspace/data/` | `profileRepository`: read the profile, create it once, update it |
| Rules of the domain | `src/workspace/domain/` | Profile fields and their allowed values, shared by forms and tests |
| Screens | `src/workspace/pages/` | `AccountPage`, `PrivacyNoticePage` |
| Access rules | `firestore.rules` | Owner-only access, field checks |

- **On demand only:** the Firebase code downloads only when someone opens an account page, so public pages stay as fast as now. The size is measured and reported.
- **Switch:** account features exist only when the build has Firebase settings (`VITE_FIREBASE_*`). The GitHub Pages build has none, so the live site stays exactly as it is.
- **Minimal Firebase set-up:** `initializeAuth` with the browser's own storage (IndexedDB, falling back to localStorage) and without the pop-up/redirect module. That module is only needed for Google-style sign-in, adds code and can open a hidden frame (Firebase documentation, "custom dependencies").
- **No outside scripts:** Firebase's documentation lists outside scripts only for pop-up or redirect sign-in, phone sign-in and reCAPTCHA. Email and password need none.
- **No cache on the device in Stage 1:** Firestore keeps data in memory only. Firebase advises asking whether a device is trusted before keeping private data on it, so device storage is decided in Stage 6 (sync). Signing out then leaves no private record on the device.

## 3. How data is organised (all of Phase 2)

Everything private sits under the person's own record. The person's account ID (`uid`) is part of every address, so one person's records can never be reached through another's. **Stage 1 builds only `users/{uid}`.** The rest is listed now so later stages fit without reshaping. Every other address stays denied until its stage adds rules and tests.

| Address | What | Record ID | PRD table | Stage |
| --- | --- | --- | --- | --- |
| `users/{uid}` | Profile | Account ID | `profiles` | 1 |
| `users/{uid}/settings/preferences` | Dashboard and other preferences | Fixed | `user_preferences` | 2 |
| `users/{uid}/settings/notifications` | Reminder settings | Fixed | `notification_preferences` | 4 |
| `users/{uid}/savedUniversities/{universityId}` | Saved university | Public university ID, so it can't be saved twice | `saved_universities` | 3 |
| `users/{uid}/savedDepartments/{dataset}__{departmentId}` | Saved department | Dataset and public ID, e.g. `gksu-2027__ajou-e1-3` (R1) | `saved_departments` | 3 |
| `users/{uid}/roadmaps/{roadmapId}` | Roadmap, one active | Random | `roadmaps` | 3 |
| `users/{uid}/tasks/{taskId}` | Tasks | `tpl__` plus the template ID (so a second tap can't duplicate it), or random for the person's own tasks | `personal_tasks` | 3 |
| `users/{uid}/documents/{docId}` | Document tracker | `tpl__` plus the guide ID, or random | `personal_documents` | 4 |
| `users/{uid}/deadlines/{id}` | Deadlines and milestones | Random | `personal_deadlines` | 4 |
| `users/{uid}/notifications/{key}` | In-app reminders | Duplicate-prevention key, so no double reminders | `notifications` | 4 |
| `users/{uid}/notes/{id}` | Notes | Random | `personal_notes` | 5 |
| `users/{uid}/drafts/{sectionId}` | Writing drafts (D9) | Form section ID | (new, D9) | 5 |
| `users/{uid}/interview/{questionId}` | Interview notes and "practised" (D9) | Question ID | (new, D9) | 5 |
| `users/{uid}/achievements/{id}` | Achievements (D11) | Random | (new, D11) | 5 |
| `users/{uid}/budgets/{budgetId}` | Budget | Random | `personal_budgets` | 5 |
| `users/{uid}/budgets/{budgetId}/expenses/{id}` | Expenses inside their budget | Random | `personal_expenses` | 5 |
| `users/{uid}/migrations/{id}` | Record of a move from the phone: counts only | Random | `workspace_migrations` | 6 |

- **Money** is stored as whole numbers of the smallest unit (paise, cents or won), always with its currency code (R5).
- **Date-only fields** are stored as `YYYY-MM-DD` text. **Moments in time** use the server's clock.
- **No `sync_metadata` table:** Firestore tracks sync itself.
- Every record carries a `schemaVersion` so later versions can upgrade old records safely.
- **Two differences from the PRD:**
  - A university is saved once per person, and the year, degree and track are kept on that one record. The PRD asks that the same university can't be saved twice "for the same context"; one record per university is the simpler, stricter form of that.
  - Expenses live inside their budget. This also meets PRD §18.2: nobody can add an expense to someone else's budget, because the budget's address contains its owner.

## 4. Who can do what (access rules)

Deny by default. A rule allows access only if all of these hold:

- the request comes from a signed-in account;
- that account's ID equals the `uid` in the record's address;
- the account's email address is verified.

The identity comes from Firebase's signed token, never from anything the app sends.

| Action on `users/{uid}` | Not signed in | Signed in, email not verified | Owner, verified | Another verified user |
| --- | --- | --- | --- | --- |
| Read one profile | No | No | **Yes** | No |
| List all profiles | No | No | No | No |
| Create | No | No | **Yes**, valid fields only, own ID only | No |
| Update | No | No | **Yes**, valid fields only; creation time can't change | No |
| Delete | No | No | **Yes** | No |
| Any other address | No | No | No (until its stage) | No |

- Server-set times are checked: `createdAt` and `updatedAt` must equal the server's clock for the request, and `createdAt` can never change.
- Each field is checked for type, length and allowed values (§5). Unknown fields are refused.
- There is no admin role in the app. Content stays in the repository, and GitHub is the content-admin tool (audit §6). Nobody, the owner included, has an in-app way to read applicants' records.

Rule sketch (the final file will be longer, with every field check):

```
function verifiedOwner(uid) {
  return request.auth != null
    && request.auth.uid == uid
    && request.auth.token.email_verified == true;
}
match /users/{uid} {
  allow get: if verifiedOwner(uid);
  allow create: if verifiedOwner(uid) && validProfile(request.resource.data)
    && request.resource.data.createdAt == request.time
    && request.resource.data.updatedAt == request.time;
  allow update: if verifiedOwner(uid) && validProfile(request.resource.data)
    && request.resource.data.createdAt == resource.data.createdAt
    && request.resource.data.updatedAt == request.time;
  allow delete: if verifiedOwner(uid);
}
// No other rule: everything else is refused.
```

## 5. The profile record

All planning fields are optional, as PRD §6 requires; a new profile has them empty. Stage 1 creates the record, and Stage 2 adds the screens to fill it in. The rules check every field from Stage 1 onwards, so Stage 2 needs no rule changes.

| Field | Allowed values |
| --- | --- |
| `schemaVersion` | `1` |
| `noticeVersion` | Version of the privacy notice in force when the account was set up: a date, `YYYY-MM-DD` |
| `displayName` | Text, 1–60 characters, or empty |
| `citizenshipCountry`, `residenceCountry` | Two-letter country code (e.g. `IN`), or empty. Kept separate (PRD §6.3) |
| `preferredLanguage` | `en` (the only language now), or empty |
| `timezone` | Time-zone name such as `Asia/Kolkata`, up to 64 characters, or empty |
| `programme` | `gks-u`, `gks-g` or empty |
| `intendedYear` | The GKS year as NIIED names it (the year of entry, e.g. 2027 for "2027 GKS-U"), 2026–2040, or empty |
| `intendedLevel` | `associate`, `bachelor` (GKS-U), `master`, `doctoral` (GKS-G), or empty |
| `currentEducation` | `secondary`, `associate`, `bachelor`, `master`, `doctoral`, `other`, or empty |
| `graduationStatus` | `studying`, `graduated`, or empty |
| `intendedMajor` | Text, up to 100 characters, or empty |
| `preferredStudyLanguage` | `korean`, `english`, `either`, or empty |
| `stage` | The 8 Phase 1 stage IDs, or empty |
| `track` | `embassy`, `university`, or empty |
| `preparationStartDate` | `YYYY-MM-DD`, or empty |
| `createdAt`, `updatedAt` | Server time |

The profile never asks for a date of birth, passport or ID numbers, an address, grades or documents (PRD §5.3, §21.1).

## 6. Sign-up, sign-in and recovery

| Step | What the person sees | Behind it |
| --- | --- | --- |
| Create account | Email, password (show/hide, rules listed), "I have read the privacy notice" box | `createUserWithEmailAndPassword`, then a verification email whose link returns to the app |
| Verify | "Check your inbox at …", "Resend email" (one tap a minute), "I've verified", "Use a different email" (signs out) | The link opens Firebase's own confirmation page and then returns to the app. "I've verified" reloads the account and gets a fresh token, because the "verified" flag only reaches the access rules in a new token. |
| First verified sign-in | "Your account is ready" | The profile record is created in one transaction, only if it doesn't exist (PRD §19.1). If that fails: "We couldn't finish setting up your account. Try again." It never claims success early. |
| Sign in | Email, password | Wrong email or password always gives the same message: "The email or password is incorrect." Firebase's email enumeration protection, on by default for projects created on or after 15 September 2023, sends the same error for both. |
| Forgot password | Email field | Always answers "If an account exists for this address, we've sent a reset link." Firebase sends the email only to existing accounts and reports nothing either way. |
| Reset | Firebase's own reset page, then back to the app to sign in | Expired link: Firebase's page says so, and the app offers "Send a new link". |
| Sign out | "Sign out" | Ends the session and clears the private data held in memory. |

Other messages:

| Situation | Message |
| --- | --- |
| No connection | "You're offline. Check your connection and try again." What was typed is kept. |
| Too many attempts | "Too many attempts. Wait a few minutes and try again." |
| Daily email limit reached | "We can't send more emails today. Please try again tomorrow." |
| Account disabled | "This account has been disabled. Contact us at …" |
| Email already registered at sign-up | "An account can't be created with this address. If it's yours, sign in or reset your password." Firebase still reports at sign-up that an address is registered, even with enumeration protection (Firebase documentation). This is a known limit; see risk S2. |

The installed app on iPhone and Android needs no special handling. Verification and reset links don't sign anyone in. After using one, the person returns to the app and signs in there, or taps "I've verified".

## 7. Session, sign-out and the data already on the phone

- **Staying signed in:** stays signed in on this device until sign-out (Firebase's standard browser setting), and survives a reload.
- **Expired or revoked session:** the app returns to the signed-out screen and keeps any typing that is safe to keep.
- **Account switch:** everything held in memory is tied to the account ID and cleared when the ID changes. A test checks that nothing of the first account remains visible (PRD §19.9).
- **Phase 1 data stays put:** signing in, signing out and creating an account do not touch what is saved on the phone. Moving it into the account is Stage 6, and only with the person's agreement.

## 8. Settings, environments and secrets

| Where | Firebase | Account features |
| --- | --- | --- |
| Live site (GitHub Pages, `main`) | None | Hidden; no Firebase code loaded |
| Preview on Firebase Hosting (`phase-2` only) | Development project | Shown |
| Automatic tests (GitHub Actions, and here) | Local copies of Firebase with a `demo-` project ID, which never reaches a real project | Shown |
| Launch (later) | Separate production project | Shown |

- **Public settings:** `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`. These are meant to be in the browser; protection comes from the access rules. The preview script reads them from the development project with the Firebase command-line tools when it builds, so they are not stored anywhere. The names are listed in `.env.example` and `docs/phase-2/environment.md`.
- **Secrets:** none. No admin key exists in the repository, in GitHub, in a hosting service or in chat.
- **Deploying rules:** Claude deploys the access rules to the development project with the Firebase tools signed in to the owner's business Google account, never from GitHub, so GitHub holds no Firebase credential.
- **Preview hosting (D15, replaces Vercel):**
  - Vercel could not be used: the owner's Vercel account is linked to a different GitHub account from the one that owns this repository, and signing the Vercel tools in from here failed repeatedly.
  - The preview is published by Claude to the development project's Firebase Hosting site, https://gks-applicant-os-dev-30f67.web.app, with `scripts/deploy-preview.mjs` (hosting only, never the rules). This address is already allowed for the verification and reset links, so no Authentication setting changes.
  - `firebase.json` gets a `hosting` section with the same security headers as the other hosts, plus `X-Robots-Tag: noindex, nofollow`.
  - The preview is not behind a login. Anyone with the link can open it and create a test account; the access rules still keep each account's record private.
- **Database "migrations":** Firestore has no tables to migrate. The equivalent is kept in Git:
  - `firestore.rules` and `firestore.indexes.json`;
  - a `schemaVersion` on every record;
  - upgrade code for older records.
  To undo a rules change, the previous commit's rules are deployed again.

## 9. Site security policy and offline use

- **`connect-src`** gains `https://identitytoolkit.googleapis.com`, `https://securetoken.googleapis.com` and `https://firestore.googleapis.com`. These are the sign-in and database services in Firebase's API list. The change goes into every copy (`index.html`, `netlify.toml`, `vercel.json`, and the Firebase Hosting headers in `firebase.json`), and `e2e/csp.spec.ts` keeps checking that they match.
- **No new script, frame or style sources.**
- **Test builds only:** they also allow the local Firebase copies on `127.0.0.1`, added at build time and never in a real build.
- **The service worker is unchanged.** It doesn't cache Firebase requests, which go to other servers.
- **Offline:** the account page shows "You're offline". Public pages keep working offline as now.

## 10. Tests

| Kind | What | Where |
| --- | --- | --- |
| Access rules (new) | About 30 cases with `@firebase/rules-unit-testing` against the local Firestore copy: two users (Alice, Bob), a signed-out visitor and an unverified user. Read, list, create, update and delete of own and other profiles; every field's limits; unknown fields; creation time; server time; a different ID; another address. | `npm run test:rules` |
| Sign-in flows (new) | Playwright, phone and desktop sizes, against local Auth and Firestore copies: sign up; verify through the local copy's email-link endpoint; sign in; profile created once; reload keeps the session; sign out; second account sees nothing of the first; wrong password message; reset message; offline message; accessibility checks on the new pages. | `npm run test:e2e:workspace` |
| Unit (new) | Error messages, profile field checks, the switch (no settings means no account features, no Firebase code and no account link). | `npm test` |
| Existing | The 357 unit tests and the browser test suite must keep passing unchanged. The live-site build is checked for "no Firebase code, no account link". | `npm run check`, `npm run test:e2e` |
| Real project (once deployed) | Claude signs up a throwaway test account on the development project, checks that rules and verification work, then deletes it. | Manual, recorded in the report |
| Owner on phone | Checklist in §11. | Preview on Firebase Hosting |

**GitHub Actions:** a new job, "Access rules and sign-in (local Firebase)". It installs Java 25 (Firebase's current documentation requires Java 25 or newer for the Firestore emulator), uses the Firebase command-line tools at a pinned version from `package.json`, and runs both new suites. Nothing is published unless every job passes. In this workspace, Java 25 is installed in a separate folder for the same purpose.

## 11. Steps for the owner during Stage 1

1. **Password rule:** minimum **10 characters**, no forced symbols or capitals (owner's decision, 20 December 2026). **Done by Claude on 21 December 2026** through the Identity Toolkit API ("Require", minimum 10, maximum 4,096), and confirmed from the public password-policy endpoint. The sign-up form shows the same rule and checks it before sending.
2. **Allowed web address:** not needed. The preview's address (`gks-applicant-os-dev-30f67.web.app`) is one of the project's own Hosting addresses, which Firebase allows by default.
3. **Email look:** **done by Claude on 21 December 2026**: sender name "GKS Applicant OS" and reply-to `merain.labs+gks@gmail.com` on the verification and password-reset emails. Firebase refused changes to the subject and text from the API (`EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED`), so the emails still name the app by the project ID, e.g. "Verify your email for gks-applicant-os-dev-30f67".
4. **Vercel (optional):** delete the empty `gks-applicant-os` project created in the owner's Vercel team on 21 December 2026 (Vercel → project → Settings → General → Delete Project). It costs nothing if left.
5. **Phone test on the preview link:** create an account → verify → sign in → reload → sign out → reset the password → sign in with the new password. Then do it once more inside the installed app.

## 12. Stage 1 is done when

1. All access-rule tests pass, including the two-account isolation tests, locally and on GitHub.
2. The sign-in flow tests pass on phone and desktop sizes against the local Firebase copies.
3. All existing tests pass, and the live-site build contains no Firebase code and no account link.
4. The rules are deployed to the development project, and the real-project check passes.
5. The owner has finished the phone test on the preview link.
6. Nothing secret is stored anywhere: the repository, GitHub settings and the hosting set-up are checked.
7. Updated: `docs/phase-2/environment.md` (settings guide), the rules summary, and the validation and test report.

## 13. Risks and limits in Stage 1

| # | Risk | Handling |
| --- | --- | --- |
| S1 | The local Firestore copy needs Java 25 | Java 25 is installed in CI and here, and the tool version is pinned |
| S2 | Sign-up can reveal that an address is registered (Firebase limit) | Firebase limits sign-ups to 100 accounts an hour per IP address. App Check (reCAPTCHA) would add an outside Google script; that is the owner's decision before launch. |
| S3 | Unverified accounts pile up; automatic clean-up needs paid server code | They can't reach any data. Claude can list and remove them with the Firebase tools. |
| S4 | Firebase's confirmation and reset pages are generic, in English, on `…firebaseapp.com` | Acceptable for now; a page of our own can come later. That these pages work for this project is checked in Stage 1. |
| S5 | Free-plan email limits: 1,000 verification and 150 password-reset emails a day | Enough for testing and early use. Over the limit, the app shows the "try again tomorrow" message. |
| S6 | The "verified" flag reaches the rules only in a fresh token | "I've verified" refreshes the token; this is tested. |
| S7 | Bundle size | Loaded on demand; measured and reported. |
| S8 | The preview on Firebase Hosting is not behind a login (D15) | Marked `noindex`; test accounts only; the access rules protect each record; the live site stays on GitHub Pages. Strangers could create test accounts: Firebase limits sign-ups to 100 an hour per IP address, and Claude can remove accounts. |

## 14. After Stage 1 (PRD §26 order)

| Stage | Delivers |
| --- | --- |
| 2 | Profile screens, session-aware menu ("Sign in" and "My workspace"), dashboard with useful empty states |
| 3 | Saved universities and departments; roadmap built from the checklist and roadmap templates; tasks (needs roadmap task IDs, R2) |
| 4 | Document tracker (including "In progress", D8); deadlines (official ones only from timeline events that have a source); in-app reminders |
| 5 | Notes, writing drafts and interview notes (D9), achievements (D11), budget and expenses (exact amounts) |
| 6 | Moving phone data into the account, sync and offline, export (JSON, CSV), account deletion |
| 7 | Readiness report, security review, full phone and desktop testing, launch notes; the production project at launch |

**Moving phone data in (Stage 6; summary for PRD §27):**

| On the phone (Phase 1) | In the account |
| --- | --- |
| Stage, programme, level, track | Profile fields with the same values; "not decided" becomes empty |
| Country `IN` | Citizenship `IN` |
| Country "other" | Empty (asked) |
| Checklist statuses | Tasks `tpl__…`: in progress → In progress; done → Completed; not applicable → Not applicable |
| Finished roadmap stages | Stage marks on the active roadmap |
| Document statuses | Documents `tpl__…`: in progress → In progress (D8); done → Ready (self-reported); not applicable → Not applicable |
| Writing drafts, interview notes and "practised" | `drafts/…`, `interview/…` |
| Expense plan | A budget with the same currency; each line converted to the smallest unit. An amount that can't be converted exactly is shown and asked about, never changed silently. |
| Install hint, last content version | Not moved (device only) |

Conflict rules are in audit risk R4. The phone copy is kept until the account confirms the save.

## 15. Owner decisions for Stage 1 (20 December 2026)

| # | Question | Decision |
| --- | --- | --- |
| D13 | Minimum password length | 10 characters; no forced symbols or capitals |
| D14 | Public contact address (privacy notice, email reply-to) | `merain.labs+gks@gmail.com` |
| D15 | Where the preview is published (22 December 2026) | Firebase Hosting on the development project, https://gks-applicant-os-dev-30f67.web.app, published by Claude; replaces the Vercel preview (D5). Not behind a login. |
