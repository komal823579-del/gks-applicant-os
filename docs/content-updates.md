# Updating the content

How to keep the app in line with the official sources, and how to publish a change. The working rules in [CLAUDE.md](../CLAUDE.md) apply throughout: official sources first, nothing invented, the Korean guideline prevails, conflicts and misprints stay visible with a flag.

## 1. When to check

**After every phase** of work (CLAUDE.md), and **before every content release**:

1. Re-open every official source the app uses and compare it with the app: the GKS notice board and guideline files, KEC India's announcements, the embassy's notice board, NIIED's pages and the university links (section 2).
2. Update anything that changed, with the date checked, and record it in the validation report ([F §9](research/F-validation-report.md), "Re-checks after each phase").
3. Anything that could not be reached or checked goes on the manual-check list (F §3 and §4, and the report to the owner).

**On these dates** (from [E §4](research/E-content-plan.md)):

| When | What to check | Affects |
| --- | --- | --- |
| 24 Dec 2026, after 10:00 KST | 3rd-round results notice | Home status, Timeline, Updates |
| By 31 Dec 2026 | University Track 2nd-round results ("within December") | Timeline, Updates |
| 7 Jan 2027 and through January 2027 | Final results; invitation letters and entry guidelines | After selection, visa content, Updates |
| From mid-January 2027, weekly | The 2027 GKS-G guideline (earlier ones came out between 24 Jan and 10 Feb) | GKS-G content, Eligibility, Timeline |
| At every check | The embassy's notice board; the university links the app flags as not confirmed | India panels, Explorer |
| September 2027 | The 2028 GKS-U guideline (earlier ones: 5 Sep 2025, 9 Sep 2026) | Everything GKS-U; rebuild the dataset (section 4) |

Pages warn that content "may be out of date" 90 days after `LAST_VERIFIED` (`STALE_AFTER_DAYS` in `src/content/config.ts`), so check at least that often even when nothing is expected.

## 2. What to open

The source registry, `src/content/sources.ts`, lists every source with its ID (S1–S32, the same IDs as [research B](research/B-information-inventory.md)), link, the date it was checked (`lastVerified`) and whether it opened (`reachable`). The ones that change:

- **GKS notice board on Study in Korea (S4)**: new notices and replaced attachments. The guideline and University Information files are compared by checksum (section 4).
- **Korean Education Centre in India, announcements (S27)**: India's own notices.
- **Embassy of the Republic of Korea in India, notice board (S20)**: often does not open from abroad or from data centres; if it does not open, say so on the manual-check list.
- **NIIED (S30)**, Study in Korea's visa, immigration and living pages (S12–S15, S17, S32), MEA's apostille page (S16), HiKorea (S24).
- **University links**: run the link checker (section 6) and open its failures in a browser.

Downloaded files are untrusted: put each in a new empty folder and read them with plain text tools or `python3 -I`.

## 3. Changing the content

- All text lives in `src/content`; pages only arrange it. Year-specific content sits in a folder named after the programme and year (`gksu-2027/`); a new guideline means a new folder, and the old one stays as history.
- Every official statement cites its sources by ID and says how it was verified (`confirmed`, `confirmed-ko`, `single-source`, `not-verified`, …). Where the Korean and English texts differ, follow the Korean (`confirmed-ko`) and add a note. A conflict or misprint is kept with a flag and gets a C-number in [F §1](research/F-validation-report.md).
- What is not published is shown as not verified (`NOT_VERIFIED_MESSAGE` in `src/content/config.ts`), with who to ask.
- New or changed dates go into `src/content/gksu-2027/timeline.ts` (in Korea time, with the source); Home and the Timeline read them from there. Past dates are history, never deadlines.
- When a source is re-checked, update its `lastVerified` (and `reachable`) in `sources.ts`.

### Adding an official update

`/updates` lists dated official notices, entered by hand in `src/content/updates.ts` (part of `phase-1`, merged into `main` with Phase 1). For a new notice:

1. Add an entry at the top of `UPDATES` (newest first):
   - `id`: `niied-<nttId>` for the GKS board, `kec-<number>` for KEC India;
   - `title`: exactly as the board shows it (Korean-only titles stay in Korean, with our English in `titleTranslation`, which the app labels as ours);
   - `summary`: only what the notice says, in plain words;
   - `sourceId` and `url`: the source ID and the notice's own page (`noticeUrl(<nttId>)` for the GKS board, `kec(<number>)` for KEC India);
   - `publicationDate` (`YYYY-MM-DD`, as posted), `applicableYear` (e.g. `2027 GKS-U`), `program` (`gks-u`, `gks-g` or `all`), `scope` (country or institution, or `All`);
   - `type`: `guideline`, `result`, `schedule`, `notice` or `safety`; `importance`: `high` or `normal`; `verification`;
   - optional `note` (misprints kept as published, missing attachments) and `related` (the app page with the dates or rules it sets).
2. Set `UPDATES_LAST_CHECKED` to the day both boards (S4 and S27) were last compared with the list.
3. If the notice sets dates or rules, change the Timeline or the page concerned too, with the same source.

### Release dates in `src/content/config.ts`

- `LAST_VERIFIED`: the day the content was last compared with the sources. Update it after every re-check, even when nothing changed.
- `CONTENT_VERSION`: the date of the last change to facts, written `YYYY.MM.DD`. Change it whenever a fact changes, so returning users see that the content was updated.

## 4. Rebuilding the university and department data

The University and Department Explorers use generated JSON in `src/content/data`. To rebuild it from NIIED's files, or to check that the files have not been replaced, follow [scripts/research/README.md](../scripts/research/README.md): `fetch_gksu_2027.sh` downloads the attachments and compares each with the checksum of the verified copy (`CHANGED` means NIIED replaced the file: read the new version before trusting the rebuilt data), then `build_university_data.py` writes the data, and `git diff --stat src/content/data docs/research/data` shows what moved. Department web addresses are checked with `scripts/research/check_links.py`.

## 5. Checks before committing

```bash
npm run check        # type checks, lint, unit and content tests, production build
npm run test:e2e     # end-to-end tests in Chromium at phone and desktop size (section 7)
```

The content tests fail on, among other things, a citation of a missing source, an official statement without a source, a date in the text that does not match its data, and any wording about chances or a "better" track.

## 6. Link checker

```bash
npm run check-links                          # progress, then the report in Markdown
npm run check-links -- --out link-report.md  # the report in a file (do not commit it)
```

`scripts/check-links.mjs` opens every address from the source registry (pages and attached files), the official contacts, the university links, the websites in the university overview contacts, the University Track plans and the official updates, at most 4 sites at a time, with a 20-second timeout and one retry (`--concurrency`, `--timeout`, `--retries`; `--list` only lists them). The report groups the addresses into: failed, refused by the site (errors 401, 403 or 429, often a bot check or a block on visitors from abroad), already flagged in the app, flagged but opening now, and redirected elsewhere. The exit code is 1 when an address fails that the app does not flag.

Results depend on the network: several Korean sites do not answer visitors from abroad or from data centres. Open every failure in a normal browser before changing anything. Then:

- an address that is wrong: correct it from an official source;
- an address that does not open: flag it in `UNCONFIRMED_LINKS` (`src/content/universities.ts`), or set `reachable: 'no'` for a source, with what happened;
- a flagged address that opens again: remove or update its flag.

Record the run (date, counts, what changed) in F §9.

## 7. End-to-end tests

The Playwright tests in `e2e/` build the app under `/gks-applicant-os/` and serve it the way GitHub Pages does (`e2e/server.mjs`, including 404.html for deep links), plus once with the Netlify and Vercel security headers. They cover flows A–C, empty and error states, offline reload, the sub-path, the Content Security Policy on every page and an accessibility scan (axe) of every page; flows D–F are written down as skipped tests until their pages exist. The first time, install Chromium with `npx playwright install --with-deps chromium`. The report is in `e2e/.output/report` (`npx playwright show-report e2e/.output/report`).

## 8. Publishing

`main` holds the released app. Merge the checked work into `main` and push: the "Deploy to GitHub Pages" workflow (`.github/workflows/deploy.yml`) runs every check (`.github/workflows/ci.yml`, end-to-end tests included), builds the app under `/gks-applicant-os/` and publishes it to https://komal823579-del.github.io/gks-applicant-os/. Nothing is published if a check fails. The workflow can also be started by hand from the Actions tab ("Run workflow").

One-time step for the owner: repository **Settings → Pages → Build and deployment → Source: "GitHub Actions"**.

After publishing, open the live site on a phone: Home shows the new `LAST_VERIFIED` date ("Checked …") and changed pages show the change. Returning visitors and installed apps get the new version in the background and then see "Updated content is available." with a Reload button.

Netlify and Vercel can also host the app without changes (`netlify.toml`, `vercel.json`: the same build at the root, with the security headers).
