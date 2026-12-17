# GKS Applicant OS — Phase 1

A mobile-first Progressive Web App that guides Global Korea Scholarship (GKS) applicants through the process, step by step, with the official source for every rule. Initial focus: applicants from India.

It is a public website with no account. Where the browser supports it, it can be installed to the home screen and used offline.

Live site: https://komal823579-del.github.io/gks-applicant-os/ (published from `main` by GitHub Actions, see [Deployment](#deployment)).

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
| M4c University and Department explorers | Done |
| M4d Application guide, writing workspace, interview preparation, expense planner | Done |
| M4e Official updates, after selection, Korea arrival | Done |
| M5 End-to-end and link tests, accessibility, deployment, completion report | Done (13 December 2026); see `docs/completion-report.md` |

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
- Vitest and Testing Library; Playwright with axe-core for the end-to-end and accessibility tests

## Getting started

Requires Node 22 (22.22.2 or newer) or Node 24.15 or newer.

```bash
npm ci             # install exactly the versions in package-lock.json
npm run dev        # http://localhost:5173
npm run check      # type checks, lint, unit and content tests, production build
npm run build      # production build in dist/
npm run preview    # serve dist/, including the service worker (http://localhost:4173)
```

To build for a sub-path, as on GitHub Pages: `BASE_PATH=/gks-applicant-os/ npm run build`, then `BASE_PATH=/gks-applicant-os/ npm run preview` and open http://localhost:4173/gks-applicant-os/. Without `BASE_PATH` the app is built for the root (`/`).

## Testing

```bash
npm run test                                   # unit and content-integrity tests (Vitest)
npx playwright install --with-deps chromium    # once: the browser for the end-to-end tests
npm run test:e2e                               # end-to-end tests (Playwright)
npm run check-links                            # opens every official and university link; prints a Markdown report
```

The end-to-end tests build the app under `/gks-applicant-os/` and serve it the way GitHub Pages does, then run in Chromium at phone (390 × 844) and desktop (1280 × 800) size: user flows A–F, empty and error states, deep links and offline reload, the Content Security Policy on every page (and the Netlify/Vercel headers), and an accessibility scan of every page with axe (moderate, serious and critical findings fail). The HTML report is in `e2e/.output/report` (`npx playwright show-report e2e/.output/report`). Options: `npx playwright test --project=phone`, `E2E_BASE_PATH=/ npm run test:e2e` for a root build, `E2E_PORT` for other ports (default 4183 and 4184).

The link checker (`scripts/check-links.mjs`; `npm run check-links -- --out link-report.md` writes the report to a file) is run before each content release; see [docs/content-updates.md](docs/content-updates.md).

## Deployment

`main` is published to GitHub Pages by GitHub Actions:

- `.github/workflows/ci.yml` runs `npm run check` and the end-to-end tests on every pull request and every push to other branches.
- `.github/workflows/deploy.yml` runs on every push to `main` (or by hand from the Actions tab): the same checks, then a build under `/gks-applicant-os/`, then deployment to https://komal823579-del.github.io/gks-applicant-os/. Nothing is published if a check fails.

**Repository settings this needs** (set on 17 December 2026):

- Settings → Pages → Build and deployment → Source: **GitHub Actions**. With "Deploy from a branch", Pages publishes the raw source files and the site is blank.
- Settings → Environments → github-pages → Deployment branches: `main` must be allowed, or the Deploy job is rejected ("not allowed to deploy to github-pages due to environment protection rules").

Pages labels each deployment with its commit. A commit that was already published (for example from a branch, before the Source was switched) is not published again: the deploy reports success but the old copy stays. Push a new commit to `main` to publish.

Deep links work on Pages because the build also writes `404.html` (a copy of `index.html`); after the first visit the service worker serves every page, also offline. Pages cannot send HTTP headers, so the Content Security Policy is also in `index.html`.

The repository can also be imported into Netlify or Vercel without changes: `netlify.toml` and `vercel.json` build the app at the root and send the security headers (the same Content Security Policy plus `frame-ancestors 'none'`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Permissions-Policy`).

How to update content and publish it: [docs/content-updates.md](docs/content-updates.md).

## Project structure

```
src/
  app/          routes, navigation, root
  components/   shared UI: trust badges, sources, dates, cards
  content/      everything users read, with sources (no UI code)
  domain/       pure logic: eligibility, dates and time zones, timeline
  storage/      on-device data: schema, migration, export and import
  pages/        one file per page
e2e/            end-to-end tests (Playwright) and the GitHub Pages-like test server
docs/
  research/     research deliverables A–F
  implementation-plan.md
  content-updates.md   how to re-check, update and publish content
scripts/
  research/     rebuilds the university and department dataset
  check-links.mjs      link checker
.github/workflows/     CI and GitHub Pages deployment
```

## Privacy

No account, no analytics, no tracking, no third-party scripts; a strict Content Security Policy allows only the app's own files. Choices are saved only in the browser on the device. Eligibility answers are never saved. Users can export, import and delete their data on the "Your data and privacy" page.
