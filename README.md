# GKS Applicant OS — Phase 1

A mobile-first Progressive Web App that guides Global Korea Scholarship (GKS) applicants through the whole process, from understanding the scholarship to graduating in Korea.

It's a public website with no install and no account. Where the browser supports it, people can also install it to their home screen and use it offline.

> Independent guide. Not affiliated with NIIED, the Ministry of Education or the Government of the Republic of Korea.

## Phase 1 scope

| Area | What's included |
| --- | --- |
| Onboarding | Choose undergraduate (GKS-U) or graduate (GKS-G), then a level and a track. Stored only on the device. |
| Journey | 10 stages from "Understand GKS" to "Graduation", with checkable tasks. Stages 1–6 have full tools; stages 7–10 show verified key facts for now. |
| Eligibility check | Self-check of citizenship, age, graduation date, GPA (4.0/4.3/4.5/5.0/100 scales plus top-20% class rank), previous scholarships and Korean education. Answers are never saved. |
| Document checklist | Official Forms 1–7 (GKS-U) or 1–10 (GKS-G), certificates and optional items, filtered by level. Each item has a status: To do / In progress / Ready / Not needed. |
| Timeline | Every official date with live status and countdown. Exact KST deadlines are also shown in the user's own time zone. |
| Reference | Tracks and quotas, Type A/B university rules, language requirement, benefits, FAQ, glossary. |
| Sources | Every fact links to its source document. Facts confirmed in only one source carry a **Verify** badge. |
| PWA | Installable on Android, iOS and desktop. Works fully offline after the first visit and asks before applying updates. |
| Data | Backup to a JSON file, restore, and erase everything. No server, analytics or tracking. |

## Content accuracy

The content was verified on **6 December 2026** (`src/content/meta.ts`).

- **Undergraduate:** the app uses the **2027 GKS-U** guideline. That is the cycle in progress: applications closed 30 Sep 2026 and final results are expected 7 Jan 2027.
- **Graduate:** the app uses the **2026 GKS-G** guideline, because the 2027 graduate guideline had not been published yet. Every screen that uses graduate rules says so, and the eligibility check warns that the cut-off dates will change.

### How facts are checked

Every fact has `sourceIds` and a `verification` level:

- `confirmed`: matches the NIIED guideline text, cross-checked against a second official copy (the other language edition, an embassy notice, or a host university's copy).
- `verify`: found in only one source, or the source wording was unclear. The UI shows an amber **Verify** badge. In the eligibility check, a `verify` rule can only produce "Needs checking", never a hard "Does not meet".

Automated tests in `src/content/content.test.ts` fail the build if:

- a citation points to a source that doesn't exist;
- a source is never cited;
- quotas don't add up to their totals;
- a date isn't a valid KST timestamp;
- the official windows, cut-offs or GPA minimums drift from the guideline values;
- a form number is missing or duplicated.

To list every item still marked `verify`, run:

```bash
npm run report:verify
```

Items worth confirming against the official PDFs first:

- the GKS-G 2026 allowance table mapping;
- the GKS-G tuition cap;
- GKS-U bonus-point weights;
- the GKS regulations used for life in Korea.

### When NIIED publishes a new guideline

1. Add a new `Cycle` in `src/content/cycles.ts` and point `CURRENT_CYCLE_BY_PROGRAM` at it. Keep the old cycle; don't edit it in place.
2. Update `src/content/eligibility.ts` (cut-off dates, GPA rules), `src/content/documents.ts` (form numbers) and any journey facts that quote dates.
3. Add the new guideline to `src/content/sources.ts`.
4. Update the pinned values in `src/content/content.test.ts`.
5. Bump `CONTENT_VERSION` and `LAST_VERIFIED` in `src/content/meta.ts`.
6. Run `npm run check` and deploy. Open apps then show "Updated content is available." with a Reload button.

If `LAST_VERIFIED` is more than 90 days old, the app shows a banner telling users to check the official notice board.

## Tech stack

- React 19, TypeScript and Vite 8
- Tailwind CSS 4
- React Router 8
- `vite-plugin-pwa` (Workbox) for the service worker and manifest
- `localStorage` behind a small `KeyValueStore` interface
- Vitest and Testing Library for tests

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # typecheck + lint + tests + production build
npm run preview    # serve the production build, including the service worker
```

Requires Node 20.19 or newer.

Optional environment variable (see `.env.example`): `VITE_FEEDBACK_URL` is a link to a feedback form (Google Form, GitHub Issues, …). When it's set, the About page shows a "feedback form" link.

## Deploy

### 1. Push to GitHub

```bash
git remote add origin https://github.com/<you>/gks-applicant-os.git
git push -u origin main
```

### 2. Deploy with Vercel or Netlify

Both configurations are included. Each provides:

- SPA routing;
- security headers, including a strict Content-Security-Policy;
- no caching for `sw.js` and the manifest, so updates reach users;
- immutable caching for hashed assets.

**Vercel** (`vercel.json`):

1. On vercel.com, choose Add New → Project and import the repository.
2. Vercel detects Vite automatically. Click Deploy.

**Netlify** (`netlify.toml`):

1. On netlify.com, choose Add new site → Import from Git and pick the repository.
2. The build settings are read from `netlify.toml`. Click Deploy.

Every push to `main` then deploys automatically, and pull requests get preview URLs.

## Project structure

```
src/
  content/   Structured, typed content: cycles, eligibility rules, documents, journey, FAQ, sources
  domain/    Pure logic: eligibility rules engine, dates/time zones, progress (unit-tested)
  storage/   Versioned, validated local data (KeyValueStore → AppStore → React hooks)
  pwa/       Install prompt, online status, clock hooks
  components/, pages/, app/   UI and routing
```

## Built for later phases

- **Accounts and cloud sync:** add a cloud implementation of `KeyValueStore`, or sync `AppData`. The data is already versioned (`schemaVersion`), validated on read and exportable. No UI changes are needed.
- **AI features:** the content is typed and every fact is citable. A future assistant can be grounded on `src/content` and cite the same sources.
- **Institutional dashboards:** the content and domain logic don't depend on the UI and can be reused by a separate app or API.
- **Play Store:** this PWA can be wrapped as a Trusted Web Activity (for example with Bubblewrap or PWABuilder), so the web app doesn't need to be rebuilt.
- **More languages:** user-facing text lives in `src/content`, so adding locales means translating those files.

## Privacy

No account, cookies, analytics or third-party requests. The profile (program, level, track) and progress stay in the browser's `localStorage`. Eligibility answers live only in memory while the page is open.
