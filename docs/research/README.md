# Research gate (PRD §2)

Research for Phase 1 of GKS Applicant OS, done before any feature work, as PRD §2 requires. Everything was checked on **6 December 2026** from the research environment.

## Deliverables

| PRD | Document | What it contains |
| --- | --- | --- |
| A | [Verified GKS process map](A-process-map.md) | The journey from the guideline to life in Korea, with dates, status and sources |
| B | [Official information inventory](B-information-inventory.md) | Every source (S1–S32), whether it could be opened, and what it is used for |
| C | [Requirement matrix](C-requirement-matrix.md) | Each requirement with year, level, track, country, who sets it, scope, source and status |
| D | [Applicant pain-point report](D-pain-points.md) | 15 problems applicants face and how Phase 1 responds |
| E | [Phase 1 content plan](E-content-plan.md) | What must be verified before release, feature by feature, what is withheld, update checkpoints |
| F | [Research validation report](F-validation-report.md) | Conflicts, open questions, unreachable sources, unconfirmed links, data-file problems, errors in the earlier build |

Supporting files:

- [`data/gksu-2027-data-quality.md`](data/gksu-2027-data-quality.md): every correction and anomaly in the official university files.
- [`../../scripts/research/`](../../scripts/research/README.md): scripts that download the official files, check their checksums and rebuild the University and Department Explorer data.
- [`_working-notes.md`](_working-notes.md): raw notes taken during research. The deliverables above supersede them.

## Method

1. Official sources first: NIIED notices and files on Study in Korea, then other Korean government sites, the Indian Ministry of External Affairs, and the universities' own files. Every official file was downloaded from its official address; copies hosted elsewhere were compared but not used.
2. Every rule in the 2027 English guideline was checked against the Korean edition, which prevails. Where they differ, the Korean wording is used and the difference is recorded (F §1).
3. Later official notices override earlier dates; the change is shown as "updated by notice".
4. University data was extracted by script from the 92 official Excel files, with every correction logged and reproducible from checksummed downloads.
5. Secondary sources (forums, blogs, copies) were used only to find pain points and outdated information. Nothing from them is presented as fact.
6. Anything that could not be confirmed is labelled "not verified" or withheld (E §3, F §2–4).

## Status

The research gate is complete with known limits: the Embassy of the Republic of Korea in India site could not be opened, so India's embassy-specific procedure is withheld; 15 university links could not be confirmed from this environment. See F §8 for the check against PRD §2.4.

## Keeping it current

Re-check at the checkpoints in [E §4](E-content-plan.md#4-update-checkpoints). When something changes, update the deliverable, the app content, and the "last verified" date together.
