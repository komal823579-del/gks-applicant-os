# Phase 2, Stage 3: saved universities, roadmap and tasks, and a richer workspace (report)

23 December 2026. Plan and decisions: `docs/phase-2/stage-3-plan.md` (D20–D32, and D33–D40 below). Branch
`phase-2`. Preview: https://gks-applicant-os-dev-30f67.web.app (Firebase dev project). The live site on GitHub Pages
is unchanged and still has no account code.

## Built

- **Workspace tabs** on every workspace page: Overview, Roadmap, Universities, Profile.
- **Overview, redesigned (D21)**:
  - **Hero header**: a gradient header with the greeting, the plan chips and "Edit profile". Its tiles show the
    profile details filled, the next official date, and tasks completed once a roadmap exists.
  - **What to do next**: icon tiles that scroll sideways on phones. They add Stage 3 steps:
    - create your roadmap;
    - the task due soonest, or the stage to continue;
    - save universities;
    - compare your shortlist.
  - **Official dates**: shown as calendar chips, still labelled Official.
  - **New cards**: My roadmap (completed, required completed, to review, due soon) and My universities (saved,
    shortlisted, recently changed).
  - **Guides**: an icon grid.
  - **Counts only**: no scores, percentages or badges.
- **Saving universities and departments (PRD §8, §19.2)**:
  - **Save buttons**: on each University page and each Department Explorer card. They appear in the preview build
    only (D32).
  - **Not signed in**: the button explains that saving needs an account. After signing in or creating an account,
    the app comes back to the same page (`?next=`, D31).
  - **One record per university or department (D24)**: it holds status, priority and a private note (up to 1,000
    characters), plus the GKS year of the files it was saved from.
- **My universities** (`/workspace/universities`):
  - **Current data**: saved entries always show the current public data. An entry no longer in the files is kept
    and labelled.
  - **Editing**: edit status, priority and note in place, with the leave prompt.
  - **Removing**: when the entry has a note, the app asks first.
  - **Filters**: status, programme, language of teaching, degree.
  - **Compare**: 2–3 entries side by side as cards.
  - **Fit labels**: each entry is labelled where it doesn't fit the profile, e.g. "Not on the Embassy Track in the
    2027 files".
  - A line says a saved entry doesn't reserve a place or confirm eligibility.
- **My roadmap** (`/workspace/roadmap`, PRD §9, §19.3):
  - **Preview before creating**: the planning details used, tasks per stage, what needs review, and what was left out
    and why.
  - **Creating**: one write creates the roadmap and all its tasks; a second tap or a reload never duplicates them.
  - **Template (D25)**: the 2027 GKS-U Master Checklist, the only one the app has (79 items). For example, a
    bachelor's Embassy Track applicant gets 76 tasks.
  - **Views**: By stage, opened at the person's stage, or All tasks, with filters (stage, status, priority, due
    date) and sorting (roadmap order, due date, priority).
  - **Quick complete and reopen**: shown at once, and undone with a retry message if saving fails (PRD §19.4).
  - **Own tasks**: add, edit, archive, restore and delete them.
  - **Changes to review (D30)**: new checklist items to add, changed items to review, removed items to archive,
    tasks that may no longer apply, and profile changes ("Update my roadmap"). Personal status, dates and notes are
    never overwritten.
- **Task page** (`/workspace/tasks/:id`):
  - **What it is**: the checklist item's current text, whom it is for, "Do first" links, and the official date
    labelled Official (D27). Links go to the Document Guide entry, the public roadmap and its sources.
  - **Your plan**: status (with an optional reason for Not applicable), priority, start and due dates, and a private
    note.
  - **Conflicts (D29)**: a change saved from an older copy is refused, the latest is shown, and what was typed stays
    on screen.
- **Access rules** (`firestore.rules`): four new collections under the person's own record. Only the verified owner
  can read or write them. Every key and value is checked, as in `src/workspace/domain/saved.ts` and `tasks.ts`:
  - server times;
  - fields that never change;
  - the version goes up by one;
  - completion and archive times are the server's.
- **Privacy notice**: version 2026-12-23. It covers saved universities and the roadmap, says that device marks are
  not copied (D23), and asks people to keep sensitive details out of notes.

## Decisions made while building

| # | Decision |
|---|---|
| D33 | The quick-complete button keeps one label, "Complete", and shows its state with `aria-pressed` and colour, so screen readers don't hear a changing name. Reopening sets "In progress". |
| D34 | Changes to review are worked out against the planning details stored on the roadmap. When the profile differs, "Update my roadmap" records the new details first; only then are added or no-longer-applying tasks offered. A profile naming another programme or year gets a note only. |
| D35 | "Mark as reviewed" takes the item's new title, requirement and stage. Status, dates and notes are never touched. Completed and Not applicable tasks are never flagged as "may not apply". |
| D36 | Own tasks work without a roadmap, so GKS-G or other-year applicants can still keep a task list. The own-task limit (300) counts archived ones too. |
| D37 | "Save universities" is not suggested to GKS-G applicants: the explorers hold 2027 GKS-U information only. |
| D38 | A Save button ignores taps for the moment it is reading the person's saved entries (shown dimmed and busy). |
| D39 | Buttons whose visible text is short ("Edit", "Remove", "Save", "Compare") carry their full name for screen readers, e.g. "Edit: Ajou University", as a label rather than hidden text, so every browser reads it the same way (found by the browser tests). |
| D40 | When a recently changed saved entry is a department, the overview loads the department file (as the Department Explorer does) to show its current name. |

## Tests

| Check | Result |
|---|---|
| `npm run check` (types, lint, unit tests, build) | 849 tests passed (65 files) |
| Access rules on the local Firestore copy (`npm run test:rules`) | 1,502 passed, 1 skipped (an opt-in measurement); 398 before this stage |
| Browser tests on the public build (`npx playwright test`) | 236 passed, 5 skipped (as before) |
| Account and workspace browser tests, local Firebase copies (`npm run test:e2e:workspace`), phone and desktop | 79 passed, 3 skipped (as before) |
| Public build has no Firebase code and no Save buttons (`scripts/check-live-build.mjs`) | passed, 56 files |
| Real flow on the published preview with a throwaway account (deleted afterwards) | 27 of 27 checks passed; no console errors; no policy violations |
| GitHub CI on `6967f35` (all three jobs) | passed: 849 unit tests and the build; 236 browser tests; 1,502 rules tests and 79 account and workspace tests |

New browser tests:
The real flow on the preview, with a throwaway account:

1. Signed out, Save explained that saving needs an account.
2. "Create an account" from that panel; after verifying, the app returned to the university.
3. The university and a department were saved, and their records checked on the real project.
4. The roadmap was created in one write with 76 tasks, as the preview said, and a reload created nothing more.
5. A task was completed, with the server's time recorded; another got a status, due date and note.
6. My universities saved a status.
7. The overview showed the roadmap and university counts and the due task, with no percentages.
8. Every new page fitted a 390 px and a 320 px phone.

Afterwards its 79 records, profile and account were deleted; the dev project holds only the owner's own account and
profile.

New browser tests:

- `e2e/workspace/universities.spec.ts`: Save signed out, then back after sign-in; edit and reload; a department;
  compare and remove; a second account sees nothing.
- `e2e/workspace/roadmap.spec.ts`: no plan; preview and create once; complete and reopen; task page and a conflict
  between two tabs; an own task.
- Accessibility (axe) and policy checks for every new page, in `e2e/workspace/pages.spec.ts`.

The rules tests:
- **Owners**: they can do everything to their own records; every other account and signed-out visitors can do
  nothing.
- **Validation**: every key, value, limit, ID tie, server time, never-changing field, version step, and completion and
  archive time.
- **Roadmap write**: a roadmap with 96 tasks written in one transaction.
- **Agreement**: the app's checks and the rules agree.
- **Expression budget**: each record type stays at least 30% under Firestore's 1,000-expression limit; the worst case
  measured about 593.
- **Mutation check**: 30 deliberate breakages of the rules were each caught.

## Open items

- The 1,000-expression limit is counted per document on the emulator; Firebase's documentation doesn't say how the
  real service counts a transaction. The live check on the preview created a full roadmap in one write
  (76 tasks and the roadmap record, accepted by the real service).
- The account roadmap starts fresh: progress marks saved on a device are moved into the account in Stage 6 (D23).
- A link from the public Roadmap and Master Checklist to the account roadmap is not built yet.
- Stage 4 (documents and deadlines) is next in the PRD.
