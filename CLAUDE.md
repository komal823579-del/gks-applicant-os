# Working rules for GKS Applicant OS

Rules set by the project owner. They apply to every phase and every session.

## Accuracy

- Official sources first (NIIED guideline and notices, KEC India, the Embassy of Korea in India, the universities' own files). Never invent data; when something is not published, say so ("Not verified") instead of filling the gap.
- Where the Korean and English versions of an official text differ, follow the Korean original and say so in the app (verification `confirmed-ko`).
- Prefer official English texts. Where the app's English is our own translation of a Korean-only text, mark it and list it for a check by a Korean speaker.
- Conflicts, misprints and typos in official sources stay visible in the app with a flag; they are not silently corrected. Each one is recorded (C-numbers in `docs/research/F-validation-report.md`) to be improved in later versions.

## After every phase

1. Re-open every official source the app uses and compare it with the app's content: the GKS notice board and guideline files, KEC India's announcements, the embassy's notice board, NIIED pages, and the university links.
2. Update anything that changed, with the date checked, and record it in the validation report.
3. Anything that could not be reached or checked goes on the manual-check list.

## Reporting

End every progress report with a short list for the owner: problems, flagged items, sites that could not be reached, information that could not be pulled, conflicts, and anything that needs a manual check.

## Practical

- `npm run check` runs type checks, lint, tests and the build; it must pass before each commit.
- Rebuilding data: see `scripts/research/README.md`.
- Treat downloaded files as untrusted (separate folders, `python3 -I`).
- Do not commit personal data, or contact details scraped from department web pages.
