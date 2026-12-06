# GKS Applicant OS — Phase 1

A mobile-first Progressive Web App that guides Global Korea Scholarship (GKS) applicants through the process, step by step, with the official source for every rule. Initial focus: applicants from India.

It is a public website with no account. Where the browser supports it, it can be installed to the home screen and used offline.

> Independent guide. Not affiliated with NIIED, the Ministry of Education or the Government of the Republic of Korea.

## Status

Phase 1 is being built on the `phase-1` branch, one milestone at a time (see [docs/implementation-plan.md](docs/implementation-plan.md) §11). `main` still holds the first prototype until Phase 1 is complete.

| Milestone | State |
| --- | --- |
| Research gate (PRD §2): process map, source inventory, requirement matrix, pain points, content plan, validation report | Done: [docs/research](docs/research) |
| M2 Implementation plan | Done |
| M3 Content model, source registry, eligibility engine | Done |
| M4a Home and Start Here, GKS 101, Eligibility Guide, Track comparison, Timeline, Source library, privacy, About | Done |
| M4b Roadmap, Master Checklist, Document Guide | Done |
| M4c University and Department explorers | Next |
| M4d Application guide, writing workspace, interview preparation, expense planner | Planned |
| M4e Official updates, after selection, Korea arrival | Planned |
| M5 End-to-end and link tests, accessibility, deployment, completion report | Planned |

## How information is checked

- Every rule comes from an official source: NIIED's guidelines and notices, the universities' University Information files, and Korean and Indian government pages. Sources are listed in `src/content/sources.ts` with the same IDs (S1–S32) as the research inventory.
- Each statement carries a classification (Official, Applicant experience, Platform guidance, Unverified), the year it applies to, a verification status and its sources.
- Where the English and Korean guidelines differ, the Korean text is followed, because the guidelines say it prevails. Every conflict found is recorded in [docs/research/F-validation-report.md](docs/research/F-validation-report.md).
- What could not be verified says so. For a current-year requirement the app shows: "Current requirement not yet verified. Please consult the latest official announcement."
- Dates are stored in Korea time and shown in Korea time and the user's own time. Past dates are shown as history, never as deadlines.
- The app never estimates a chance of selection.

Automated tests fail the build if, among other things, a citation points to a missing source, an official statement has no source, a date written in the text does not match its data (including weekdays and times), places do not add up to the published totals, the university dataset disagrees with the published counts, a checklist item, document or roadmap task points to a page, anchor, rule or document that does not exist, India-specific text appears outside items and notes limited to India, or any text estimates chances or calls one track better.

Known gaps (also shown in the app): the website of the Embassy of the Republic of Korea in India could not be opened during research, so India's embassy-specific round-1 procedure is marked as not verified; the guideline does not say how Indian Class 10/12 board marks become the grade average it asks for; MEA's apostille page does not say whether it apostilles a notarised copy of a certificate that cannot be re-issued, which GKS allows; the guideline does not give the visa type, visa documents or fees for GKS scholars; the 2027 graduate (GKS-G) guideline was not published when content was last checked (6 December 2026).

## Tech stack

- React 19, TypeScript and Vite
- Tailwind CSS 4
- React Router (pages other than Home and Start Here load on demand)
- `vite-plugin-pwa` (Workbox) for the service worker and manifest
- `localStorage` behind a small key-value layer, with a versioned schema, export, import and delete
- Vitest and Testing Library

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # typecheck + lint + tests + production build
npm run preview    # serve the production build, including the service worker
```

Requires Node 20.19 or newer.

## Project structure

```
src/
  app/          routes, navigation, root
  components/   shared UI: trust badges, sources, dates, cards
  content/      everything users read, with sources (no UI code)
  domain/       pure logic: eligibility, dates and time zones, timeline
  storage/      on-device data: schema, migration, export and import
  pages/        one file per page
docs/
  research/     research deliverables A–F
  implementation-plan.md
scripts/research/  rebuilds the university and department dataset
```

## Privacy

No account, no analytics, no tracking. Choices are saved only in the browser on the device. Eligibility answers are never saved. Users can export, import and delete their data on the "Your data and privacy" page.
