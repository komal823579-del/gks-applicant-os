# Phase 2, Stage 0: audit of Phase 1 and decisions

Audit done on 18 and 19 December 2026, against the Phase 2 PRD (Personal Applicant Workspace). It was read-only: no app code was changed. The owner's decisions are in §8.

**Updated 20 December 2026:** the backend is Firebase, not Supabase (D12). Sections 7 to 11 have been brought in line with that.

## 1. Phase 1 as built

- **Stack:** React 19, TypeScript, Vite 8, Tailwind 4, react-router (pages load on demand), vite-plugin-pwa (Workbox), Vitest with Testing Library, Playwright with axe, oxlint.
- **Hosting:** GitHub Pages at `/gks-applicant-os/`, published by `.github/workflows/deploy.yml` on every push to `main` once all checks pass. Deep links work through `404.html`. `netlify.toml` and `vercel.json` hold the same settings for those hosts.
- **Checks:** on 19 December 2026, `npm run check` passed: types, lint, 357 unit tests in 32 files, and the build. The last browser test run (16 and 17 December 2026) passed 202 tests, with 2 skipped.
- **Backend and accounts:** none. The app has no server code, no database, no sign-in and no environment variables. The only network requests go to its own JSON data files.
- **Security policy:** `index.html` has a Content Security Policy as a meta tag, and `netlify.toml` and `vercel.json` send the same policy as a header. It allows connections only to the app's own address (`connect-src 'self'`). `e2e/csp.spec.ts` checks that the three copies agree.
- **Offline:** the service worker precaches the whole app and its data files. Navigations fall back to `index.html`. There is no runtime caching of other servers.

## 2. Pages (routes)

| Route | Page | What it does |
| --- | --- | --- |
| `/`, `/start` | Home, Start here | Information; stage and profile choices saved on the device |
| `/guide`, `/prepare`, `/more` | Section hubs | Links |
| `/gks-101`, `/tracks`, `/apply`, `/after-selection`, `/arrival` | Guides | Information only |
| `/eligibility` | Eligibility guide | Answers are never saved |
| `/timeline` | Timeline | Official 2027 GKS-U dates (21 events with IDs) |
| `/roadmap` | Roadmap | 10 stages; "stage done" marks saved on the device |
| `/checklist` | Master checklist | 79 items; statuses saved on the device |
| `/documents`, `/documents/:docId` | Document guide | 23 documents; statuses saved on the device |
| `/writing` | Writing workspace | Drafts saved on the device; copy and download |
| `/interview` | Interview preparation | Notes and "practised" marks saved on the device |
| `/expenses` | Expense planner | The user's estimates saved on the device; copy and download |
| `/universities`, `/universities/:uniId` | University explorer | 80 institutions; nothing saved |
| `/departments` | Department explorer | 3,089 departments; nothing saved |
| `/contacts`, `/updates`, `/differences`, `/sources`, `/about` | Reference | Information only |
| `/settings` | Your data and privacy | Download, import and delete the saved data |

Old addresses (`/journey`, `/programs`, `/benefits`, `/faq`, `/glossary`) redirect to their new pages.

## 3. What the app saves on the device

Everything is kept under one localStorage key, `gks-applicant-os:data`, in schema version 2 (`src/storage/schema.ts`). If the browser refuses storage, data is kept in memory only.

| Field | Content | Limits |
| --- | --- | --- |
| `profile` | stage (8 ids), programme (`gks-u` or `gks-g`), level, track (`embassy`, `university`, `undecided`), country (`IN`, `other`) | Controlled values only |
| `checklist` | Status per checklist item: `in-progress`, `done`, `na` (`todo` is not stored) | IDs `[a-z0-9-]` |
| `roadmap` | `true` per finished roadmap stage | |
| `documents` | Status per document: `in-progress`, `done`, `na` | |
| `writing` | Draft text per form section | 20,000 characters each, 60 entries |
| `interview` | Notes and "practised" marks per question | 4,000 characters per note |
| `expenses` | Currency (INR, KRW or USD), and per line an amount, a "not needed" mark and, for added lines, a label | Amount 0 to 1,000,000,000, stored as a JavaScript number |
| `ui` | Install hint dismissed; last content version seen | |
| `updatedAt` | One time for the whole record | |

The app never asks for names, dates of birth, grades or passport numbers. **There is no time per item**: only the whole record has an `updatedAt`. Version 1 data is upgraded when it is read or imported. Settings can download all saved data as a JSON backup, import it again and delete it. The Writing and Expenses pages also export text.

## 4. Phase 1 features: complete, partial or information only

| Feature | State | Notes for Phase 2 |
| --- | --- | --- |
| Home and Start here | Complete | The device profile becomes the starting point for the account profile |
| GKS 101, tracks, application guide, after selection, arrival, contacts, updates, differences, sources | Complete, information only | Link targets for tasks and deadlines |
| Eligibility guide | Complete | Answers are not saved (by design) |
| Timeline | Complete for 2027 GKS-U | No 2027 GKS-G or 2028 dates: those guidelines are not published |
| Roadmap | Complete | The 38 tasks are plain text without IDs |
| Master checklist | Complete for 2027 GKS-U | No GKS-G checklist |
| Document guide | Complete for 2027 GKS-U | |
| Expense planner | Complete | 19 categories in 2 phases, each with a coverage tag |
| University and department explorers | Complete for 2027 GKS-U | No GKS-G university list; nothing can be saved |
| Writing and interview | Complete | Saved on the device only |
| Export | Partial | JSON backup of everything, plus text export for Writing and Expenses; no CSV or PDF |
| Install and offline use | Complete | |

## 5. Public IDs that Phase 2 records will point to

- **Universities:** 80 readable IDs such as `ajou`, which stay stable.
- **Departments:** 3,089 IDs such as `ajou-e1-3`, meaning university, track file (`e` Embassy or `u` University), sheet number and **row number** (`scripts/research/build_university_data.py`). The IDs come from row positions, so the 2028 files could give the same ID to a different department. See risk R1.
- **Checklist items:** 79 readable IDs such as `elig-age`.
- **Documents:** 23 IDs such as `form-1`.
- **Expense categories:** 19 IDs such as `visa`, plus 2 phase IDs.
- **Roadmap:** 10 stage IDs; the 38 tasks have no IDs (risk R2).
- **Timeline events:** 21 IDs such as `u27-guideline`.
- **Sources:** 32 IDs (`S1`…).
- **Content version:** `CONTENT_VERSION` in `src/content/config.ts` (now `2026.12.13`).

## 6. How Phase 2 connects to Phase 1

| Phase 2 part | Built from |
| --- | --- |
| Profile | The Start here choices, plus the optional PRD fields (citizenship and residence kept apart) |
| Saved universities and departments | Explorer IDs, with the dataset year saved alongside |
| Roadmap and tasks | Checklist items and roadmap tasks, applied by fixed rules (no AI) |
| Document tracker | Document guide IDs, plus custom entries |
| Deadlines | Personal dates; official dates only from timeline events that have a source |
| Budget | Expense categories and their coverage tags; no exchange rates |
| Notes | New, plus Writing drafts and Interview notes (owner decision D9) |
| Achievements | New, light, private list (owner decision D11) |
| Export and deletion | Extends the Settings page |

Public content stays as files in the repository. GitHub is the content-admin tool: only people with write access to the repository can change it. Phase 2 adds no admin screens. A content change marks linked personal records "Needs review" through the content version and template IDs (PRD §9.6, §19.11).

## 7. Risks and how they will be handled

| # | Risk | Plan |
| --- | --- | --- |
| R1 | Department IDs come from row positions | Saved departments store the dataset (`gksu-2027`), the ID, and the Korean and English names used for matching. When a new year's files arrive, a saved department is matched by university, track and name, or shown as "not in the new list". It is never quietly pointed at another department. |
| R2 | Roadmap tasks have no IDs | Add stable IDs to the 38 tasks. Nothing changes on screen. |
| R3 | Templates exist only for 2027 GKS-U | For GKS-G and 2028 applicants, the roadmap holds general tasks marked "Needs review: based on the 2027 GKS-U guideline". No dates are invented. |
| R4 | Device data has no time per item | Moving to a new, empty account copies everything. If the account already has data, each conflict shows both versions and the applicant chooses. The device copy is kept until the cloud confirms the save. |
| R5 | Device amounts are JavaScript numbers, and Firestore has no exact decimal type | Amounts are stored as whole numbers of the currency's smallest unit (paise, cents, won), always with the currency code, so sums are exact. |
| R6 | The security policy blocks connections to other servers | Add the Firebase and Google API addresses the SDK uses to `connect-src` in all three copies, and update `e2e/csp.spec.ts`. |
| R7 | The app promises "no account, no tracking, no analytics" and "saved only on this device" in Home, Start, Prepare, Writing, Expenses, Settings, About, `index.html` and the README | Rewrite: "No account needed. If you sign in, your workspace is saved in your account." Add a privacy notice page with the contact address (D7). |
| R8 | Account deletion | The app deletes the person's own records, then their account, after a fresh sign-in. No server code is needed. An interrupted deletion can be resumed. |
| R9 | Free Spark plan limits (Firebase documentation) | No backups. When a product goes over its free monthly quota, it stops until the next month. Free Firestore quota: 1 GiB stored, 50,000 reads, 20,000 writes and 20,000 deletes a day. Free sign-in limit: 3,000 daily active users. Enough while building; reconsider before launch (§9). The deletion notice states the backup situation as it really is. |
| R10 | Sign-in on phones (on iPhone, the home-screen app and Safari keep separate storage) | Email and password. The verification and password-reset emails contain links that do not sign anyone in: they confirm the address or set a new password, after which the person signs in inside the app. This works wherever the link opens. |
| R11 | Sending sign-in emails without a domain | Solved by D12: Firebase sends the verification and reset emails itself. Free limits: 1,000 verification and 150 password-reset emails a day. Email-link sign-in (5 a day on the free plan) is not used. |
| R12 | Reminders | In-app reminders only, worked out when the app opens. Email and push are not shown as options until they work (PRD §12.3). |
| R13 | Separate development and production (PRD §22.4) | Security-rule and data tests run against the Firebase Emulator Suite, locally and in GitHub Actions. One Firebase project serves development and previews. A separate production project comes at launch (§9). |
| R14 | Inconsistencies in the PRD | The feature numbers in §28 repeat (5–12 appear twice; 19 and 20 appear under Phase 3 and Phase 4), and §2.3 skips numbers. The Achievement organizer appears in §28 but not in §3.1; the owner decided to include it (D11). No other effect. |
| R15 | The PRD's data model (§17, §18) is written for PostgreSQL tables with row-level security | Adapted to Firestore: each user's records live under `users/{uid}`, and Security Rules allow access only when the signed-in user's ID matches. Duplicate saves are prevented by using the public ID as the record ID. Every PRD field is kept. The PRD allows this adaptation (§5.2, §17.1). |
| R16 | Firebase server code (Cloud Functions) needs the paid Blaze plan (Firebase pricing page) | Phase 2 is designed to need no server code (R8, R12). Analytics totals use count queries, which return numbers, not records. |
| R17 | The Firebase library is larger than the rest of the app | Loaded only on workspace pages, so public pages stay as fast as now. |
| R18 | The owner turned on Gemini in Firebase (20 December 2026) | It is an assistant inside the Firebase console, not part of the app, so Phase 2 still has no AI features. Applicants' notes must not be sent to AI (PRD §13.3), so Gemini must not be asked to read applicant data. |

## 8. Owner decisions (18 to 20 December 2026)

| # | Question | Decision |
| --- | --- | --- |
| D1 | Supabase project | *Replaced by D12.* |
| D2 | Sign-in method | Email and password, available from launch with Firebase. |
| D3 | Email sending without a domain | *Replaced by D12:* Firebase sends the sign-in emails, so Google sign-in is not needed. |
| D4 | Accounts for under-18s | No age rule (owner's decision; see §9 for a date to review it). |
| D5 | Testing before release | Private preview links on Vercel, built from the `phase-2` branch. The live GitHub Pages site stays unchanged until the owner approves. **Replaced on 22 December 2026 by D15** (stage-1-plan.md §15): the preview is on the development project's Firebase Hosting site, not behind a login. |
| D6 | Analytics | Totals read from the database only. No tracking scripts, no per-person activity logs and no cookies. Google Analytics stays off in the Firebase project. The privacy text says so. |
| D7 | Public privacy contact | A new email address, created by the owner. |
| D8 | Documents marked "In progress" on a device | Phase 2 adds an "In progress" status next to the PRD's statuses. |
| D9 | Writing drafts and Interview notes | Both sync to the account: private, and included in export and deletion. |
| D10 | Development branch | `phase-2`; `main` stays the live Phase 1 until release. |
| D11 | Certificate and achievement organizer (§28) | Include a light version: title, date, issuer and a private note. No files. |
| D12 | Backend (20 December 2026) | Firebase: Firebase Authentication (email and password) and Cloud Firestore in Mumbai (`asia-south1`), on the free Spark plan, under a new Google account owned by the owner. Development project: `gks-applicant-os-dev-30f67`. |

## 9. Before the official launch (reminders)

1. **Domain:** when the owner buys one, use it as the sender domain for sign-in emails (they come from a Firebase address until then) and for the contact address.
2. **Firebase plan:** the free Spark plan has no backups, and a product that goes over its free quota stops until the next month. The Blaze plan is pay-as-you-go with a card and keeps the free allowance. Decide before real users depend on it.
3. **Production project:** create the separate production project and move the tested Security Rules and indexes to it.
4. **Under-18s:** the DPDP Rules' verifiable parental consent requirement is reported to apply from about 13 May 2027 (secondary sources; the Gazette text was not read). Review D4 before that date. This is not legal advice.

## 10. Setup steps for the owner

1. ✔ Create the Google account that owns Firebase (20 December 2026). Turn on 2-step verification: this account will hold the applicants' data.
2. ✔ Let Claude sign in to the Firebase tools with it (20 December 2026). **Never send passwords or keys in chat.**
3. ✔ Create the Firebase project in the Firebase console with Google Analytics turned off. Its ID is `gks-applicant-os-dev-30f67` (Firebase added the suffix).
4. ✔ Done by Claude on 20 December 2026: the Firestore database in Mumbai (`asia-south1`, Standard edition, free tier; the location cannot be changed), rules that refuse all access until the Phase 2 rules are written and tested, email and password sign-in (checked with a throwaway account, deleted at once), and the web app registered. The web configuration is public by design; access is controlled by the Security Rules.
5. Confirm the public contact address (D7).
6. ~~At Stage 1, link the Vercel project to this repository for preview links.~~ Not done: Vercel is linked to a different GitHub account. The preview moved to Firebase Hosting (D15).

## 11. Open items and manual checks

- ✔ Firebase's emails reach the inbox, not spam (owner's check, 20 December 2026). Other providers (Outlook, Yahoo, Rediffmail) not yet tried.
- ~~Whether the Vercel preview links are protected.~~ No longer applies: the Firebase Hosting preview is not behind a login (D15).
- Sign-in, sync and sign-out in the installed app on iPhone and Android.
- The Phase 1 manual-check list (`docs/research/F-validation-report.md`) still applies.
