# Phase 1 completion report (13 December 2026)

Written from the repository's records (commits, `docs/research`, the test suites), after the final re-check of every official source on 13 December 2026. Branch `phase-1`, merged into `main` with this report. Content version `2026.12.13`.

Earlier report: [status-report-2026-12-07.md](status-report-2026-12-07.md). Research records: [F-validation-report.md](research/F-validation-report.md) (conflicts C1–C39, open questions Q1–Q13, unreachable sources, re-checks) and [translation-check.md](research/translation-check.md) (T1–T24).

## 1. Milestones since the last report

| Milestone | Status | Commits | How it was checked |
| --- | --- | --- | --- |
| M4c University and Department explorers, contacts | Done | `982ce9f`, `4fcd1a1`, `aef438f`, `0d614d7`, `e8a4d0e`, `477e187` (re-check) | 92 university files and 92 overview PDFs cross-checked; every department and university link tried; contacts compared with guideline Appendix B–D |
| M4d Application guide, Writing workspace, Interview preparation, Expense planner | Done | `f044da7`, `eb3c4e9`, `9bdd02f`, `19e33f5`, `740bdbf` | Every statement traced to a line of the English or Korean guideline, the forms or a Study in Korea / MEA page (evidence files sampled against the sources before each merge); the Korean text followed where the two differ |
| M4e Official updates, After selection, Korea arrival | Done | `bc7ab0c`, `00d1dc3`, `617b2cb` | 16 notices opened and summarised; selection rules checked in both guidelines; 2024 Orientation Book (S10) and Study in Korea pages S13, S14, S32 read line by line |
| M5 Tests, accessibility, deployment, this report | Done | `53410e9` and the commit with this report | See sections 2–4 |

## 2. Tests

| Suite | Result |
| --- | --- |
| `npm run check` (type checks, lint, 351 unit, content and journey tests, production build) | Passes |
| End-to-end, Playwright in Chromium at phone (390 × 844) and desktop (1280 × 800) size, built under `/gks-applicant-os/` as on GitHub Pages | 197 passed, 2 skipped (the policy-file comparison runs once, at desktop size) |
| User flows A–F (PRD §7) | All six pass in Vitest and in the browser. D–F also check that drafts, notes and expenses survive a reload, that "Copy budget" fills the real clipboard and that the download is a real file |
| Accessibility (axe), every page at both sizes | 0 moderate, serious or critical findings on all 30 routes. Fixed on 13 Dec: grey source chips and option hints on a pale background (4.26:1, now `text-slate-600`), and repeated "Related pages" landmarks on the Application guide. The test now fails on moderate findings too |
| Content Security Policy | No violation on any page, with the meta tag (GitHub Pages) and with the Netlify/Vercel headers; injected inline scripts and styles are blocked |
| Offline and deep links | Reload offline, deep links and reload under the sub-path, links back to Home inside the service worker's scope |
| Link checker (`npm run check-links`) | 189 addresses on 13 Dec: 162 opened, 16 failed that are already flagged in the app, 11 failed that are not flagged (see section 6) |

One unit-test run on 13 Dec failed in the Flow A journey while large downloads were running on the same machine; it passed in every run since.

## 3. Deployment

- `.github/workflows/ci.yml` runs the checks and the end-to-end tests on pull requests and on pushes to any branch except `main`.
- `.github/workflows/deploy.yml` runs on pushes to `main`: the same checks, then a build under the Pages sub-path, then deployment. Nothing is published unless every check passes.
- The site will be at <https://komal823579-del.github.io/gks-applicant-os/> once Pages is switched on (see section 7).
- Netlify and Vercel configurations send the same Content Security Policy as a header, plus `frame-ancestors 'none'` and other security headers.

## 4. Content check on 13 December 2026

Every official source was opened again (details in [F §9](research/F-validation-report.md#9-re-checks-after-each-phase)):

- **Unchanged:**
  - the GKS notice board (still 94 posts, newest 4 December 2026);
  - all 9 guideline files, plus the S2, S3, S8 and S10 files (checksums);
  - KEC India (newest post 2 December);
  - Study in Korea pages S12–S15, S17, S18 and S32.
- **Changed:** MEA's apostille page, rewritten on 11 December 2026. The app now follows it: fees through an outsourced service provider and through e-Sanad, the four providers, pre-authenticated originals or colour copies.
- **Still unreachable from here:**
  - the Embassy of Korea in India (S20);
  - immigration.go.kr (S25);
  - nhis.or.kr.
- **New records this phase:**
  - conflicts C33–C39;
  - translation items T11–T24;
  - the Form 3 "Plan(Plans" misprint.
- **Wording aligned with the Korean guideline:**
  - airfare is paid at actual cost; "economy class" appears only in the English guideline and is noted as such;
  - the visa clause for scholars entering Korea from a third country;
  - changing field of study after selection is "strictly restricted".

## 5. Not built or not verified (by design)

- 2027 GKS-G (graduate): its guideline is not published (checked 13 December 2026). The app shows the 2026 rules as last year's.
- Visa type and documents for GKS scholars, India's tuberculosis test, and the 2027 entry guidelines are marked "Not verified" until NIIED publishes them.
- No accounts, server or analytics: everything typed stays in the browser (export and delete in Settings).

## 6. Manual-check list for the owner

1. **Pages:** Settings → Pages → Build and deployment → Source: **GitHub Actions**. Until then the deploy workflow stops at "Configure Pages".
2. **Embassy of Korea in India (S20):** check its notice board for the India interview and original-documents procedure. It cannot be reached from here.
3. **immigration.go.kr and nhis.or.kr:** cannot be reached from here.
4. **KEC GKS e-mail:** ikecgks@ (guideline) or kecgks@ (KEC poster) (C28). Also, the phone link in KEC's own website footer is one digit short.
5. **NIIED e-mail in the December newsletter** (C32).
6. **Links that failed from here on 13 Dec; open them from India.** These are not flagged in the app:
   - cu.ac.kr, www.kongju.ac.kr, www.unist.ac.kr, www.ync.ac.kr, ic.ync.ac.kr, www.jnu.ac.kr, www.skuniv.ac.kr, www3.chosun.ac.kr;
   - certificate errors: iec.kit.ac.kr, inco.kmu.ac.kr;
   - Wonkwang's Facebook page.

   The 16 links already flagged also need a check. Mokwon blocks overseas visitors.
7. **Korean-speaker check of T1–T24**, including the 12 basic Korean phrases on the Korea arrival page.
8. **Conflicts C1–C39 and open questions Q1–Q13.** Highlights:
   - S32's six-month rule (Q5);
   - Study in Korea's living-cost total against its own breakdown (C39);
   - the Orientation Book's free interpretation line "BBC (1588-5644)": not used in the app; the name could not be checked.
9. **Possible misprints in the official university files and overviews.** These are shown as published and listed in F §5 and §5a. Kangwon's overview has no contact section.
10. **Department addresses:** still to be added.
11. **Dates to update when published:**
    - Embassy Track 3rd-round results: 24 December 2026, 10:00, tentative;
    - University Track 2nd-round results: within December;
    - final results: 7 January 2027, expected;
    - the 2027 GKS-G guideline.
