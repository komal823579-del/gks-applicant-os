# Phase 2, Stage 0: audit of Phase 1 and decisions

Audit done on 18 and 19 December 2026, against the Phase 2 PRD (Personal Applicant Workspace). It was read-only: no app code was changed. The owner's decisions from the same days are in §8.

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
| R5 | Device amounts are JavaScript numbers | The database stores money as exact decimals (`numeric`), always with its currency. Totals use exact decimal arithmetic. |
| R6 | The security policy blocks connections to other servers | Add the Supabase address to `connect-src` in all three copies, and update `e2e/csp.spec.ts`. |
| R7 | The app promises "no account, no tracking, no analytics" and "saved only on this device" in Home, Start, Prepare, Writing, Expenses, Settings, About, `index.html` and the README | Rewrite: "No account needed. If you sign in, your workspace is saved in your account." Add a privacy notice page with the contact address (D7). |
| R8 | The browser key cannot delete an account | A small Supabase Edge Function deletes it. The admin key stays inside Supabase, never in the app or on GitHub. |
| R9 | Free Supabase projects are paused after about 7 days of low use and have no automatic backups (Supabase documentation) | Acceptable while building. Reconsider before launch (§9). The deletion notice states the backup situation as it really is. |
| R10 | Sign-in links can open in the wrong place on phones (on iPhone, the home-screen app and Safari keep separate storage) | Email sign-in uses 6-digit codes, not links. Google sign-in inside the iPhone home-screen app cannot be tested here and is on the manual-check list. |
| R11 | Supabase's built-in email reaches only members of the project's team | Google sign-in until the owner has a domain and an email service (D3). |
| R12 | Reminders | In-app reminders only, worked out when the app opens. Email and push are not shown as options until they work (PRD §12.3). |
| R13 | Separate development and production (PRD §22.4) | Database and access-rule tests run against a local Supabase inside GitHub Actions. One cloud project serves development and previews. A separate production project comes at launch (§9). |
| R14 | Inconsistencies in the PRD | The feature numbers in §28 repeat (5–12 appear twice; 19 and 20 appear under Phase 3 and Phase 4), and §2.3 skips numbers. The Achievement organizer appears in §28 but not in §3.1; the owner decided to include it (D11). No other effect. |

## 8. Owner decisions (18 and 19 December 2026)

| # | Question | Decision |
| --- | --- | --- |
| D1 | Supabase project | A new Supabase account, separate from the owner's existing ones, holds the GKS project. Region: Mumbai (`ap-south-1`). Free plan for now. |
| D2 | Sign-in method | Email and password with 6-digit codes; see D3 for the timing. |
| D3 | Email sending without a domain | Google sign-in for now. Email and password are switched on when the owner buys a domain at the official launch (reminder in §9). |
| D4 | Accounts for under-18s | No age rule (owner's decision; see §9 for a date to review it). |
| D5 | Testing before release | Private preview links on Vercel, built from the `phase-2` branch. The live GitHub Pages site stays unchanged until the owner approves. |
| D6 | Analytics | Totals read from the database only. No tracking scripts, no per-person activity logs and no cookies. The privacy text says so. |
| D7 | Public privacy contact | A new email address just for the app, created by the owner. |
| D8 | Documents marked "In progress" on a device | Phase 2 adds an "In progress" status next to the PRD's statuses. |
| D9 | Writing drafts and Interview notes | Both sync to the account: private, and included in export and deletion. |
| D10 | Development branch | `phase-2`; `main` stays the live Phase 1 until release. |
| D11 | Certificate and achievement organizer (§28) | Include a light version: title, date, issuer and a private note. No files. |

## 9. Before the official launch (reminders)

1. **Domain and email sending:** buy a domain and set up an email service, then switch on email and password with codes. The owner asked to be reminded of this.
2. **Supabase plan:** on Free, a project can be paused for low use and has no automatic backups. Pro costs USD 25 a month, has no pausing and keeps daily backups for 7 days. Decide before real users depend on it.
3. **Production project:** create the separate production project and move the tested migrations to it.
4. **Google:** verify the app's name and logo with Google, so the sign-in screen no longer shows the Supabase project address. Make sure the privacy notice and terms links are set.
5. **Under-18s:** the DPDP Rules' verifiable parental consent requirement is reported to apply from about 13 May 2027 (secondary sources; the Gazette text was not read). Review D4 before that date. This is not legal advice.

## 10. Setup steps for the owner

1. Create the new Supabase account. Do not add the existing personal Supabase account as an Owner or Admin of the new organization: Supabase counts the free-project allowance of every Owner and Admin, so the new organization could be blocked from creating a free project.
2. Give Claude access through the claude.ai Supabase connector: disconnect it and connect it again, signing in with the new account, then start a new session. **Never send passwords or keys in chat.**
3. Create the app's email address (D7) and tell Claude the address.
4. At Stage 1, create a Google Cloud OAuth client (steps will be given). The owner enters its secret in the Supabase dashboard; it never goes into chat or GitHub.
5. At Stage 1, link the Vercel project to this repository for preview links. Vercel's GitHub app may need permission for the repository.

## 11. Open items and manual checks

- Google sign-in inside the installed app on iPhone and Android (R10).
- Whether Google asks to verify `komal823579-del.github.io` as an authorized domain for the sign-in screen. To be confirmed during Stage 1 setup.
- Whether the Vercel preview links are protected (visible only to the owner). To be confirmed when the project is linked.
- The Phase 1 manual-check list (`docs/research/F-validation-report.md`) still applies.
