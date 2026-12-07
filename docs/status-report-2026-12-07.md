# Status report: issues, gaps and open checks (7 December 2026)

Written from the repository's own records (commit history, the research documents in `docs/research`, the data-quality log and the test suite), not from memory. Branch `phase-1`, latest commit pushed: `753ec01`. 170 automated tests pass.

Contents:

1. Milestones: what was done and how it was checked
2. Sources this environment could not reach
3. Questions no official source answers (need manual checking)
4. Places where official sources disagree
5. Errors found and corrected
6. Content hidden on purpose, and content that still has to be shown
7. Problems inside the official university files
8. What is left to do
9. Your manual-check list
10. Decision needed from you

---

## 1. Milestones: what was done and how it was checked

No milestone was skipped. Each one has its own commit on GitHub.

| Milestone | Status | Commits | How it was checked | Notes |
| --- | --- | --- | --- | --- |
| First build (before the full PRD) | Replaced | `9b3837f` (on `main`) | Built and checked at phone size | Built **before** the formal research gate. The research later found 6 factual errors in it (E1–E6, section 5). They are fixed on `phase-1`, but **`main` still holds this old build** until the final merge in M5. It is not deployed anywhere. |
| M1 Research gate (PRD §2) | Done | `82a0da6`, `adf83a9`, `fe0e843`, `6dbfe6a` | English and Korean 2027 guidelines compared section by section; forms, notices and the University Track plans read; 92 official university Excel files turned into a dataset with a logged build script; 98 university links tested twice | Deliverables A–F in `docs/research`. Limits: sections 2 and 3 below |
| M2 Implementation plan (PRD §18, third step) | Done | `9bdeb55` | Covers the 8 points the PRD asks for: stack, structure, data model, pages, content, sources, deployment, build order | Written as `docs/implementation-plan.md` and summarised in chat. **I started M3 straight after, without waiting for your approval.** The PRD asks to "provide" the plan before coding, and your instruction was to keep building and push after each milestone, so I did not pause. The plan had one wrong assumption (a public repository), corrected today (section 10). |
| M3 Data model and content | Done | `e71d160` | Unit tests; errors E1–E6 fixed | |
| M4a Home, Start Here, GKS 101, Eligibility, Tracks, Timeline, Sources, Settings, About | Done | `434376f`, `58018fc` | Tests; screenshots at phone size | Sources, Settings and About were moved forward from later milestones (recorded in the plan) |
| M4b Roadmap, Master Checklist, Document Guide | Done | `196381b` | Tests; phone-size check (Pixel 7): no sideways scrolling, no console errors, in-page links work, saved progress survives a reload, search works | Found conflict C25 and questions Q11, Q12 |
| M4c University and Department explorers | **In progress** | `753ec01` | Data layer and search logic only; type-check, lint and tests pass | The pages themselves are not built yet. Found conflict C26 |
| M4d Application guide, Writing, Interview, Expenses | Not started | | | |
| M4e Updates, After selection, Korea arrival | Not started | | | |
| M5 Tests, link check, deployment, completion report, merge into `main` | Not started | | | |

The session's worker process restarted during M4c. No work was lost: the unsaved changes were still on disk and were pushed as `753ec01`.

---

## 2. Sources this environment could not reach

| Source | What happened | What the app does instead | Needs |
| --- | --- | --- | --- |
| Embassy of the Republic of Korea in India (overseas.mofa.go.kr) | Connection reset on every attempt (direct, with retries, and through a separate fetch agent) | India's embassy procedure is **withheld** and marked "Not verified" (Q1). Only the phone, fax and e-mail from the guideline's Appendix B are shown | Manual check in a normal browser |
| Embassy postal address | The guideline's Appendix B gives only phone (+91-11-4200-7000), fax (+91-11-2688-4840) and e-mail (india@mofa.go.kr), no address; the embassy site, where the address would be, could not be opened | **No address is shown** | Manual check |
| Reddit | Its data access returned "403 Forbidden" | Only search-engine summaries were read. Applicant experiences shape the product's design but are **not quoted** anywhere | Read in a browser if you want first-hand accounts; anything used would be labelled "Applicant Experience" |
| Korea Immigration Service (immigration.go.kr) | Connection reset | Linked only; immigration facts come from HiKorea and other official pages | Check that the link opens |
| National Health Insurance Service (nhis.or.kr) | Connection reset | Health-insurance facts come from Study in Korea, which cites NHIS | Check that the link opens |
| KDI School (kdis.ac.kr) | Proxy error 502 | Not needed for GKS-U 2027 | None for now |
| TOPIK (topik.go.kr) | Not checked yet | Linked only | Checked in the M5 link test |
| Korea Education Centre, New Delhi | No official page found; news reports only | Not presented as a source of procedures (Q10) | Manual check |
| Ministry of External Affairs (MEA) | The apostille page was read; some other MEA addresses tried returned "not found" | Apostille facts come from the page that opened | Q11 below |
| 15 university websites | Did not open on 6 Dec 2026 (bot checks, certificate errors, server errors, time-outs). 11 institutions have no link that opened | Shown as published, with "not checked successfully on 6 Dec 2026" (**this label is not on screen yet**: it comes with the explorer pages, M4c) | Open them in a phone browser |
| Mokwon University (mokwon.ac.kr) | The site itself says access from overseas is restricted | Will say it may not open from India (M4c) | Check from India |
| 2,983 department web pages in the university files | Not opened one by one (too many) | Will be labelled "as published, not checked one by one" (M4c) | Link checker in M5 can sample them |

The 15 university links: Hanyang (www), Sogang, Daejeon, Ajou (/oia), Seokyeong, Sungkyunkwan (two links), Hoseo, Keimyung, Jeju National (international admissions page), UNIST (www), Korea National University of Transportation, Mokwon, Kyungnam College of Information & Technology, Kongju (www). Details: `docs/research/F-validation-report.md` §4.

---

## 3. Questions no official source answers (need manual checking)

| # | Question | Who can answer | What the app shows now |
| --- | --- | --- | --- |
| Q1 | India 2027 first round: interview format and dates, how and when originals are submitted, which documents were accepted without an apostille | Embassy of the ROK in India | "Not verified", with embassy contacts |
| Q2 | How Indian Class 10/12 board marks become the "entire curriculum" CGPA the guideline asks for | Embassy / NIIED | The published scales only; no conversion |
| Q3 | Embassy Track recommendation letter: sealed envelope (Form 4) or scanned upload (guideline FAQ)? | Embassy / NIIED (gksniied@korea.kr) | Both instructions quoted |
| Q4 | R-GKS: if a Type A university is entered, is the whole application excluded or only that choice? | NIIED | The guideline sentence, quoted |
| Q5 | Visa type, visa documents and fees for GKS scholars; whether Indian nationals need a TB certificate | NIIED entry guidelines (January 2027) / embassy | General visa information, labelled general |
| Q6 | Amount and conditions of the planned allowance supplement for scholars exempt from the language year | NIIED | "Planned; details not published" |
| Q7 | Date of the University Track second-round results ("within December") | NIIED notice board | "Expected within December 2026" |
| Q8 | 2027 GKS-G (graduate) schedule and rules | NIIED notice board | "Not yet announced" |
| Q9 | Whether the 2024 orientation-book rules still apply | NIIED material for 2027 scholars | "2024 edition; rules may have changed" |
| Q10 | Whether the Korea Education Centre in New Delhi has any role in GKS | KEC / embassy | Not mentioned as a source of procedures |
| Q11 | Whether MEA apostilles a notarised copy ("true copy") of an Indian certificate that cannot be re-issued, as GKS allows | MEA's authorised agencies / MEA | "Not verified" note on the certificate pages |
| Q12 | Whether the school's class-rank certificate (top 20%) needs an apostille | Embassy / university / NIIED | "The guideline does not say. Ask your embassy or university." |

---

## 4. Places where official sources disagree

26 conflicts were found. The rule used: the Korean guideline prevails over the English one (both guidelines say so), and a later, more specific notice prevails over an earlier general date. Full quotes: F-validation-report §1.

| # | Topic | What the app does |
| --- | --- | --- |
| C1 | Reapplying after giving up a final selection: English "never", Korean and notice "not for 3 years" | 3 years, with a note |
| C2 | "Degree completion grant" (English) vs return-home allowance (Korean) | Korean meaning |
| C3 | TOPIK certificate deadline weekday: "Friday" vs Thursday 24 Dec 2026 | Thursday |
| C4 | First English guideline (9 Sep) vs revised version: age wording, TOEFL band, form number | Revised file only; copies online are the outdated first version |
| C5 | Embassy Track round-2 results "within November" vs published 2 Dec 2026 | 2 Dec, "updated by notice" |
| C6 | Round-3 results: by 23 Dec vs 24 Dec 10:00 (tentative) | 24 Dec (tentative) |
| C7 | Airfare: entry only (English) vs entry and exit (Korean) | Korean wording |
| C8 | Allowance supplement "automatic" (English) vs "planned" (Korean) | "Planned" |
| C9 | GKS-G 2026 age limit "after" vs "on or after" 1 Sep 1986 | Korean wording, shown as last year's rule |
| C10 | GKS-G 2026 Type A list says 33, lists 34 names | Names as listed, with a note |
| C11 | Study in Korea's general scholarship page differs from the guideline | Guideline used |
| C12 | MEA page says "four" and "five" apostille agencies | The four named agencies |
| C13 | Recommendation letter sealed (Form 4) vs scanned (guideline) | Both quoted (Q3) |
| C14 | Part-time work: general immigration rules vs GKS rule | GKS rule first |
| C15 | Allowance amounts 2024 vs 2027 | 2027 only |
| C16 | Immigration call-centre hours | Current HiKorea wording |
| C17 | Health-insurance start date by visa type | Official wording by visa type (and the first build's error fixed) |
| C18 | Ajou UIC department: Pusan file's reference sheet vs guideline | Guideline and Ajou's file |
| C19 | Daegu UIC major: English and Korean names differ | Both shown |
| C20 | University Track result dates: English vs Korean | Korean wording |
| C21 | Simplified first-round documents: only in the Korean guideline | Korean rule, "ask which documents can be simplified" |
| C22 | University not in the files: "disqualified" vs "disadvantaged" | Korean wording |
| C23 | Extra apostilled graduation certificates: "required" vs "recommended" | "Recommended" |
| C24 | How expected graduates send final documents | Embassy Track: the 2 Dec notice; University Track: through the university |
| C25 | Certificates that cannot be re-issued: notarised copy vs copy or notarised copy | Korean wording |
| C26 | Embassy Track university order: "any order" (English guideline) vs Form 1 "Choice 1: Type B only" | Both shown: at least one Type B, and it goes in Choice 1 on Form 1 |

---

## 5. Errors found and corrected

**In the first build** (still on `main`, fixed on `phase-1` in M3):

| # | Error | Correct |
| --- | --- | --- |
| E1 | Age rule: a birth date of exactly 1 March 2002 gave "check" | Born on or after 1 March 2002 meets the rule |
| E2 | Text said "born after 1 March 2002" | "On or after" |
| E3 | Cited unofficial copies (an outdated first version of the guideline) | Official Study in Korea files |
| E4 | Round-2 result date "within November 2026" | Published 2 Dec 2026 |
| E5 | GKS-G age date not in the guideline | Official wording |
| E6 | Health insurance "from alien registration" for everyone | Differs by visa type |

**My own mistakes during M4, caught before or by the tests:**

- The results step said results come from the notice board; first-round results actually come from the embassy or university. Corrected.
- A visa sentence implied visa details would come with the entry guidelines. No source says so; replaced with what the guideline does say.
- Four checklist steps did not point to the official rule behind them; the tests caught it and the rules were added after checking the guideline text.
- A roadmap fact had no year label; fixed.
- The glossary said "Type B are the regional universities", which could suggest every Type A university is in the Seoul area; POSTECH and UNIST are Type A and are not. Made precise today.
- The validation report's summary said 10 open questions; there are 12. Corrected today.
- The implementation plan assumed the repository is public. It is private. Corrected today (section 10).
- On phones, the document search hint was cut off; shortened.

---

## 6. Content hidden on purpose, and content that still has to be shown

**Withheld until verified** (the app shows a replacement):

- India embassy procedure for round 1 → "Not verified. Check the embassy notice board" + contacts.
- Korea Education Centre, New Delhi → not used.
- Conversion of Indian board marks to CGPA → published scales only, "ask the embassy".
- GKS visa type, documents, fees, TB test → general information, labelled general.
- Processing times (apostille, visa) → no figure; "start early" as advice.
- 2027 GKS-G and 2028 GKS-U rules → "not yet announced"; last published rules labelled.
- Price tables from Namu Wiki → not used.
- University staff names and e-mail addresses → pointer to the guideline's Appendix C (Embassy Track) and D (University Track).
- Applicant stories and second-hand claims → not quoted.
- Orientation rules newer than the 2024 book → "2024 edition; rules may have changed".

**Removed from the university data on purpose** (today): 42 contact e-mail addresses inside department remarks (Gyeongkuk and Chungnam) and 114 phone/e-mail entries of University Track departments. Every removal is logged in `docs/research/data/gksu-2027-data-quality.md`. Contacts come from the guideline's appendices instead.

**Must be shown, not on screen yet** (they arrive with the pages still to build):

- The University Explorer and Department Explorer themselves: 80 institutions and 3,089 department entries. The "Universities" tab is hidden until these pages exist.
- "Not checked successfully on 6 Dec 2026" next to the 15 university links, and the overseas-access note for Mokwon.
- "As published, not checked one by one" on department web pages.
- "Reference only: not a department you can choose" on the 74 second-year lists.
- Values printed exactly as the universities published them, including their typos (for example "Korean 101%"), labelled as published.
- KOREATECH's UIC requirement, which names English tests and no TOPIK level.
- "The 2028 university files are not published yet; departments can change."
- Application guide, Writing workspace, Interview preparation, Expense planner, Updates Center, After selection and Korea arrival pages (M4d, M4e). Until they exist, links to them are left out, not shown as broken.

---

## 7. Problems inside the official university files

Logged row by row in `docs/research/data/gksu-2027-data-quality.md`. None changes a requirement.

- 74 rows are "2nd-year" reference lists, not departments one can apply to → attached to their department, marked reference only.
- 2 rows where the English and Korean field of study disagree → Korean used for filtering.
- 4 impossible teaching percentages ("Korean 101%", "102%", "110%") → shown as published.
- 2 language requirements without a TOPIK level (KOREATECH UIC) → shown as published.
- 1 missing English department name (Keimyung Adams College) → Korean column used.
- 2 truncated web addresses (".ac.k") → corrected only after the corrected address opened.
- 1 entry that is not a web address ("미개설", not yet opened) → dropped.
- 2 footnote rows (Kyung Hee English Track) → kept as a university note.
- 2 sheets without a department table (Pusan National University) → not read (see C18).

---

## 8. What is left to do

1. **M4c (in progress):** University Explorer with filters, a page for each university (programmes, location, official links with check results, departments, University Track plan, rules, contacts pointer), Department Explorer with search and filters; navigation, tests, phone check, push.
2. **M4d:** Application guide, Writing workspace, Interview preparation, Expense planner.
3. **M4e:** Updates Center, After selection, Korea arrival guide.
4. **M5:** end-to-end tests of the PRD journeys A–F, link checker (including topik.go.kr and a sample of department pages), accessibility pass, content-update guide, automatic checks and deployment, completion report, merge `phase-1` into `main` (which replaces the old build).

---

## 9. Your manual-check list

From a normal phone browser in India:

1. Open the Embassy of the ROK in India website and its notice board. Look for 2027 GKS notices (round-1 procedure, interview, submitting originals) and the embassy's postal address. Send me what you find (Q1).
2. Ask the embassy (india@mofa.go.kr): Q1, Q2 (board marks to CGPA), Q3 (recommendation letter sealed or scanned), Q12 (class-rank certificate apostille).
3. Ask NIIED (gksniied@korea.kr): Q4 (R-GKS and a Type A choice), Q6 (allowance supplement).
4. Ask an MEA-authorised apostille agency: Q11 (apostille on a notarised true copy).
5. Open the 15 university links listed in section 2 and tell me which open. Mokwon matters most: its site says it blocks overseas visitors.
6. Check that immigration.go.kr and nhis.or.kr open.
7. If you want real applicant experiences, read them yourself on Reddit or forums; I can only use them as labelled "Applicant Experience", never as fact.

Dates to watch on Study in Korea: Embassy Track round-3 results (24 Dec 2026, tentative), University Track round-2 results (within December 2026), final results (expected Thursday 7 January 2027), the 2027 GKS-G guideline, and the 2028 GKS-U guideline (not announced; past GKS-U guidelines were posted between 5 and 11 September).

---

## 10. Decision needed from you

The repository `gks-applicant-os` is **private**. My plan assumed it was public, because GitHub Pages is free only for public repositories on GitHub's free plan. Before deployment (M5), choose one:

- make the repository public (free GitHub Pages; anyone can read the code and research files), or
- keep it private and use a paid GitHub plan, or
- keep it private and host on Netlify, Vercel or Cloudflare Pages, which deploy from private repositories on their free plans (the project already has settings files for Netlify and Vercel).
