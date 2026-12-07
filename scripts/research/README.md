# Research scripts

These scripts rebuild the University and Department Explorer data from the official files. They are run by a maintainer, not by the app.

## What they produce

| Output | Contents |
| --- | --- |
| `src/content/data/gksu-2027-universities.json` | 80 institutions: Type A/B, UIC, Associate, campuses, regions, official links, UIC seats, notes |
| `src/content/data/gksu-2027-departments.json` | 3,089 department entries, copied as published, with filter keys |
| `docs/research/data/gksu-2027-data-quality.md` | Every correction and anomaly found while cleaning |

## Rebuild the 2027 data

Requires `bash`, `curl`, `unzip`, Python 3 and `openpyxl` (`pip install openpyxl`).

```bash
scripts/research/fetch_gksu_2027.sh /tmp/gksu27
python3 -I scripts/research/build_university_data.py /tmp/gksu27
git diff --stat src/content/data docs/research/data
```

To check the overview contacts after a rebuild, or when NIIED replaces a file:

```bash
python3 -I scripts/research/check_overview_contacts.py /tmp/gksu27
```

`fetch_gksu_2027.sh` downloads the nine attachments of the official notice and compares each with the checksum of the copy verified on 2026-12-06. `CHANGED` means NIIED has replaced the file: read the new version before trusting the rebuilt data.

The build stops, and changes nothing, when:

- a university folder is not listed in `gksu-2027-universities.meta.json`;
- a campus name has no region (add it to `CAMPUS_REGION` after checking the university's overview PDF);
- the files and the guideline disagree about which programme a university offers.

## Files

| File | Purpose |
| --- | --- |
| `fetch_gksu_2027.sh` | Download and checksum the official attachments; unzip the University Information files |
| `build_university_data.py` | Read the Excel files and write the JSON and the data quality log |
| `gksu-2027-universities.meta.json` | Hand-checked list of the 80 institutions from the guideline: names, programmes, folder names, website links, UIC seats |
| `check_overview_contacts.py` | Re-reads the 92 overview PDFs and checks every value in `src/content/data/gksu-2027-overview-contacts.json` (copied by hand from each file's contact section) against them; also lists e-mail addresses in the files that the app does not show. Requires `pdftotext` (poppler-utils) |
| `check_links.py`, `summarize_link_checks.py` | Try every department web address and write the link-check data and report |

## Rules the build follows

- Text is copied as published. The build adds normalised keys only for filtering: field of study, region, lowest TOPIK level, share of English teaching, start month.
- Where the English and Korean field of study disagree, the Korean value is used for filtering (the guideline says the Korean text prevails) and the case is logged.
- Rows that are notes, not departments (for example "List of departments students can choose from their 2nd year") are never shown as departments you can apply to. They are attached to the department they belong to, marked as reference only.
- Web addresses are corrected only when the fix was checked: two truncated domains (`.ac.k`) and one duplicated `https://`. Every change is in the data quality log.
- Website links come from each university's official overview PDF. Two links that did not open on 2026-12-06 were replaced with a working page on the same site; the reason is in `linkNote`.

## A new GKS-U year

1. Copy `fetch_gksu_2027.sh`, `gksu-2027-universities.meta.json` and the output file names for the new year.
2. Put the new notice's attachment ID (`ATCH`) and checksums in the fetch script.
3. Rebuild the institution list from the new guideline: Type A, Type B, UIC (with seats) and Associate.
4. Run the build, read the data quality log, and fix the meta file until the build passes.
5. Keep the old year's files. The app shows which year each record belongs to.
