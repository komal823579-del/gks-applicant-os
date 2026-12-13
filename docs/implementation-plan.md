# Phase 1 implementation plan

Written after the research gate ([docs/research](research/README.md)), as PRD §18 requires: scope, stack, structure, data model, pages, content, sources, deployment and build order.

## 1. Scope

**In scope:** PRD §6.1–6.19, built from the verified content in [E](research/E-content-plan.md), for GKS-U 2027 (current) and GKS-G (2026 rules shown as last year's), with India as the first country.

**Not in Phase 1** (later phases in PRD §5; not added silently):

- Accounts, sync between devices, any server database.
- Document uploads or a document vault. The app never asks for scans, passport numbers, grades or dates of birth to be stored.
- AI of any kind (writing help, interview simulation, assistant).
- Community features, applicant stories, comments.
- Push notifications and automatic monitoring of notices. Updates are entered by hand.
- Analytics or tracking. Feedback goes through a "Report a problem" link to the public GitHub issues page.
- Languages other than English.

## 2. Stack

Keep the existing stack; it already meets PRD §10 and is tested:

| Part | Choice | Why |
| --- | --- | --- |
| UI | React 19, TypeScript, react-router | Component reuse, type-checked content |
| Build | Vite | Fast builds, code splitting for the large department dataset |
| Styling | Tailwind CSS | Small CSS, consistent calm design |
| Offline | vite-plugin-pwa (Workbox) | Installable; works on poor connections after the first visit |
| Data | TypeScript content modules + generated JSON | Content separate from UI; checked by the compiler and tests |
| Storage | `localStorage` behind a small key-value layer, versioned schema | No account needed; user can export, import and clear |
| Tests | Vitest + Testing Library; Playwright for journeys | Unit, content-integrity and end-to-end tests |
| Hosting | Static: GitHub Pages (GitHub Actions) or Netlify/Vercel | No server to run or secure |

No backend is needed: every Phase 1 feature is static content plus on-device state.

## 3. Project structure

```
src/
  app/            routes, root layout, error boundary
  components/     shared UI: source chips, trust badges, year labels, cards, filters
  content/        everything users read (no UI code)
    model.ts      PRD §9 entity types
    config.ts     current years, last-verified date, stale threshold
    sources.ts    source registry S1–S32 (same IDs as research B)
    programs.ts   ScholarshipProgram + ScholarshipYear records
    gksu-2027/    requirements, quotas, timeline, benefits, documents, tracks
    gksg-2026/    last year's graduate rules (historical)
    guides/       GKS 101, application, post-selection, arrival guide pages
    tools/        checklist, roadmap, expense categories, writing prompts, interview questions
    updates.ts    official updates (entered by hand)
    data/         generated university and department JSON (scripts/research)
  domain/         pure logic: eligibility, dates/time zones, checklist rules, expense totals, filters
  storage/        local data schema v2, migration from v1, export/import
  pages/          one folder per section
scripts/research/ dataset rebuild (exists)
scripts/          link checker
e2e/              Playwright journey tests
docs/             research, this plan, content update guide
```

## 4. Data model (PRD §9)

| PRD entity | Implementation | Notes |
| --- | --- | --- |
| ScholarshipProgram | `programs.ts` | `gks-u`, `gks-g`; administered by NIIED (S30) |
| ScholarshipYear | `programs.ts` | status `current` / `previous` / `not-published`, guideline source, publication date, last verified |
| Requirement | `gksu-2027/requirements.ts` | IDs from research C (`U-E04`…); type, levels, tracks, country, scope, `setBy`, sources, status |
| University | `data/gksu-2027-universities.json` | generated; links carry check results from F §4 |
| Department | `data/gksu-2027-departments.json` | generated; loaded only when an explorer opens |
| Source | `sources.ts` | title, organisation, PRD §6.16 category, trust class, URL, publication date, applicable year, last verified, reachable |
| ChecklistItem | `tools/checklist.ts` | PRD §6.7 category, stage, status rule (required / conditional / recommended / not applicable / needs verification) evaluated from the user's track, level and country; dependencies; requirement and source IDs |
| ExpenseCategory | `tools/expenses.ts` | phase (before / after selection), required or optional, coverage (covered / potentially covered / not covered / unknown) with source |
| GuidePage | `guides/*.ts` | typed blocks (text, fact, steps, table, callout) so each block carries its own class and sources |
| Update | `updates.ts` | title, summary, source, link, publication date, year, programme, country or institution, type, importance, verification |

Shared building block: a **Fact** has text, `trust` (`official` / `applicant-experience` / `platform-guidance` / `unverified`), `status` (`confirmed` / `confirmed-ko` / `single-source` / `varies` / `not-verified` / `historical`), `sourceIds`, `year` and an optional note. Official facts must cite at least one official source; tests enforce it.

## 5. Pages and navigation

Five sections in the bottom bar on phones (top bar on desktop), so the 18 PRD areas stay reachable without crowding:

| Section | Pages (route) |
| --- | --- |
| Home | Home with current status and Start Here (`/`), stage picker (`/start`) |
| Guide (hub `/guide`) | GKS 101 with glossary (`/gks-101`), Eligibility (`/eligibility`), Tracks (`/tracks`), Timeline (`/timeline`), Application guide (`/apply`), After selection (`/after-selection`), Korea arrival (`/arrival`) |
| Prepare (hub `/prepare`) | Roadmap (`/roadmap`), Checklist (`/checklist`), Documents (`/documents`, `/documents/:id`), Expenses (`/expenses`), Writing (`/writing`), Interview (`/interview`) |
| Universities | University explorer (`/universities`, `/universities/:id`), Department search (`/departments`) |
| More (hub `/more`) | Contacts (`/contacts`, added 7 Dec 2026: KEC India, the embassy, NIIED and every university GKS office), Updates (`/updates`), Sources (`/sources`), Your data and privacy (`/settings`), About (`/about`) |

The eight Start Here stages (PRD §6.1) link into these pages. Old routes (`/journey`, `/journey/:id`, `/programs`, `/benefits`, `/faq`, `/glossary`) redirect to their new homes (`/start`, `/tracks`, `/gks-101#benefits`, `/gks-101`, `/gks-101#glossary`).

While Phase 1 is being built, a section appears in the navigation only once it has a page, and links to pages that do not exist yet are left out (`isAvailable` in `src/app/nav.ts`). Home, Start Here and the hubs load with the app; every other page is loaded on first use and cached for offline use.

## 6. Content architecture and year handling

- All text lives in `src/content`; pages only arrange it.
- Year-specific content sits in a folder named after the programme and year. A new guideline means a new folder; old folders stay and are labelled as history.
- `config.ts` says which year is current for each programme. If a user picks a year with no published guideline, the app shows "Current requirement not yet verified. Please consult the latest official announcement." and uses the latest rules only as labelled reference.
- Dates are stored in ISO format with the KST offset and shown in KST and the user's own time zone. Past events are styled and worded as history.
- Every page shows its last-verified date; content older than 90 days shows "may be out of date".

## 7. Source management

- Source IDs are the research IDs (S1–S32), so a fact can be traced to the inventory and the requirement matrix.
- Each fact shows a source chip: source name, official link, year, and the date checked. Unverified items show a "Not verified" badge and who to ask.
- Automated checks (Vitest): every cited source exists; official facts cite an official source; no source points to a mirror copy; no current-year timeline event lacks a source; generated data matches the universities' meta file.
- `scripts/check-links.mjs` opens every official and university link and writes a report, run before each content release.

## 8. On-device data and privacy

Stored only in the browser (schema v2, migrated from v1): chosen stage, programme, track, level and country; checklist and roadmap progress; document status; expense items; writing drafts; interview practice notes. Eligibility answers are never stored. Settings lets users export, import and delete everything. No analytics, no third-party scripts, strict Content Security Policy. A privacy section explains all of this in plain words.

## 9. Testing (PRD §18 fifth step)

- Unit: eligibility outcomes (including the 1 March 2002 boundary, expected graduates, other grading scales, years without guidelines), checklist rules, expense totals, explorer filters, date and time-zone formatting, storage migration.
- Content integrity: the source rules in §7, year labels, no "better track" wording, no probability wording.
- End-to-end (Playwright, phone and desktop sizes): PRD flows A–F, empty states (no results, nothing saved), error states (unknown route, failed data load), offline reload.
- Links: the link checker; results recorded in the completion report.

## 10. Deployment

- `main` holds the released app. Two GitHub Actions workflows: `.github/workflows/ci.yml` runs all checks (`npm run check` and the Playwright tests) on every pull request and every push to other branches; `.github/workflows/deploy.yml` runs the same checks on every push to `main`, builds under `/gks-applicant-os/` and publishes to **GitHub Pages** (https://komal823579-del.github.io/gks-applicant-os/) with the official Pages actions. Nothing is published if a check fails. One-time step for the owner: repository Settings → Pages → Source: "GitHub Actions".
- The repository is public (noted 13 Dec 2026), so GitHub Pages works on the free plan.
- Earlier note (7 Dec 2026, kept for the record): this plan first said Pages is free "for this public repository", but the repository was then **private**. On GitHub's free plan, Pages needs a public repository; a private one needs a paid plan. The owner was to decide before M5: make the repository public, use a paid plan, or host on Netlify, Vercel or Cloudflare Pages. The repository has since been made public.
- `netlify.toml` and `vercel.json` stay, so the repository can also be imported into Netlify or Vercel without changes. They send the security headers: the same Content Security Policy as `index.html` plus `frame-ancestors 'none'`, and `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Permissions-Policy`. GitHub Pages cannot send headers, so the policy is also a meta tag in `index.html`.
- The build works under a sub-path (`BASE_PATH=/gks-applicant-os/` for GitHub Pages) and at the root elsewhere: Vite's `base`, the router's basename, the web app manifest (scope, start URL, shortcuts) and the service worker follow it. The build writes `404.html`, a copy of `index.html`, so deep links and reloads work on Pages.
- How to re-check content, update it and publish: [content-updates.md](content-updates.md).

## 11. Build order (push after each)

| Milestone | Work |
| --- | --- |
| M3 | Content model and source registry; move existing content to it and apply fixes E1–E6 from F §6; new eligibility engine with the four outcomes; tests |
| M4a | Navigation, Home and Start Here, GKS 101 and glossary, Eligibility Guide, Tracks, Timeline; also storage v2, Source library, Your data and privacy, About (moved forward from M4b and M4e so the first version of the app could be removed in this milestone) |
| M4b | Roadmap, Master Checklist, Document Guide |
| M4c | University and Department explorers |
| M4d | Application guide, Writing workspace, Interview preparation, Expense planner |
| M4e | Updates, After selection, Korea arrival |
| M5 | End-to-end and link tests, accessibility pass, content update guide, deployment workflow, completion report, merge into `main` |
