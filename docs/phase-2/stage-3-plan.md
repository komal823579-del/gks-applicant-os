# Phase 2, Stage 3: saved universities, roadmap and tasks, and a richer workspace

Status: built and published to the preview (23 December 2026); report in `stage-3-report.md`. The owner chose to build straight from the PRD without a plan review; this
file records what is built and why, for the report and for later stages.

PRD: §8 (saved universities and departments), §9 (personal roadmap and tasks), §17.2 (`saved_universities`,
`saved_departments`, `roadmaps`, `personal_tasks`), §19.2–19.4 (workflows), §20 (navigation and design), §25
(acceptance), §26 Stage 3.

## 1. Owner decisions (popup, 23 December 2026)

| # | Question | Answer |
|---|---|---|
| D20 | Which "3" | Phase 2, Stage 3 (saved universities and departments, roadmap and tasks). Phase 3 (AI) waits for its PRD. |
| D21 | Look of the workspace ("too plain") | Hero header and tiles: a coloured header with name, year and programme and two stat tiles; next steps as swipeable icon tiles; official dates as calendar chips; guides as an icon grid. |
| D22 | Plan review | Build after the answers; no plan review. |
| D23 | Progress marks saved on the device (Phase 1 Roadmap and Master Checklist) | Leave for Stage 6: the account roadmap starts fresh; the privacy notice says so. |

## 2. Decisions made here (where the PRD leaves a choice)

| # | Decision | Why |
|---|---|---|
| D24 | One save per university and per department for each person: the record's ID is the public ID. The record stores the GKS year of the University Information it was saved from (2027), not the person's level or track, which the app reads from the profile. | PRD §17.2 uniqueness "per user/context"; the app has one context (2027 GKS-U files). Copying level and track would go stale when the profile changes. |
| D25 | A roadmap is made only from a template the app has: the 2027 GKS-U Master Checklist (`gksu-2027`). It needs programme GKS-U and GKS year 2027 in the profile. Other choices get an honest message and a link to My profile. | PRD §9.2 "existing Phase 1 templates"; there is no GKS-G or other-year checklist, and none may be invented. |
| D26 | Missing planning details never hide a task. An item limited to a group (e.g. Embassy Track only) is added with "Needs review" when the detail that decides it is missing, and left out when the profile shows it doesn't apply. The preview says how many were left out and why. | PRD §9.2: "generate only safe general tasks and mark conditional items Needs review". Uses Phase 1's `applies()` (src/domain/checklist.ts). |
| D27 | Official dates are not copied into personal due dates. A task linked to a timeline event shows that event's date beside it, read from the app's timeline each time and labelled Official. | PRD §7 "never invent dates"; §8.2 keep public data current, not duplicated. |
| D28 | The stage and preparation start date in the profile set no task dates or statuses. The roadmap opens at the person's stage (Phase 1's `ROADMAP_ENTRY`); the preview lists earlier stages as "Not started" for the person to mark. | No official basis for spacing tasks; marking earlier tasks done would be a guess. |
| D29 | Each task has a `version`. A change made from an older version is refused ("This task changed on another device") and the latest is shown, with the person's typed changes kept on screen. | PRD §17.2 "version integer for conflict detection". |
| D30 | Template updates: each template task keeps a fingerprint (`templateHash`) of its checklist item. A changed item flags the task "Changed in the checklist" until the person reviews it; new items are offered; tasks whose item was removed show "No longer in the checklist" and can be archived; tasks that no longer apply to the profile are flagged, never changed. Personal status, dates and notes are never overwritten. | PRD §9.6. The roadmap keeps `templateVersion` (the template's content date). |
| D31 | Links to the account page carry `?next=` (only an app page is accepted, src/workspace/nextPath.ts); after signing in, the app returns there instead of the dashboard. | PRD §19.2 "after sign-in return to selected university". |
| D32 | Save buttons on the public University and Department pages exist only in builds with accounts (the preview). They load account code only on a device marked as signed in; elsewhere they explain that saving needs an account and link to sign-in with `?next=`. | Keeps the live site free of Firebase code (scripts/check-live-build.mjs); PRD §20.1 public content stays open. |

## 3. Pages and navigation

Workspace tabs on every workspace page (src/workspace/pages/WorkspaceNav.tsx): Overview `/workspace`, Roadmap
`/workspace/roadmap` (and its tasks `/workspace/tasks/:taskId`), Universities `/workspace/universities`, Profile
`/workspace/profile`. All behind WorkspaceGate. Only in builds with accounts.

## 4. Saved universities and departments (src/workspace/domain/saved.ts)

```
users/{uid}/savedUniversities/{universityId}
  schemaVersion 1, universityId (= document ID), applicationYear (int, never changes),
  status (interested | researching | shortlisted | not-pursuing), priority (high | medium | low | null),
  privateNote (1–1000 characters or null), createdAt, updatedAt (server times)

users/{uid}/savedDepartments/{departmentId}
  the same, plus departmentId (= document ID) and universityId (the department's university; never changes)
```

- Saving creates the record in a transaction (a second tap finds it). Removing deletes it.
- My universities lists saved entries with the current public data (name, region, Embassy Track type, UIC,
  Associate, department counts; for departments: university, field, degree, language of instruction, TOPIK).
  An ID that is no longer in the app's data shows "No longer in the app's university information" with the note
  kept (PRD §8.2).
- Filters: status, kind, programme (Embassy Track / UIC / Associate), verified attributes the explorers already
  use. Compare: two or three saved universities side by side on cards (no desktop-only table, PRD §20.4).
- A saved entry is not a place or a confirmation of eligibility: said on the page (PRD §8.2).

## 5. Roadmap and tasks (src/workspace/domain/tasks.ts)

```
users/{uid}/roadmaps/{templateId}        e.g. gksu-2027
  schemaVersion 1, templateId, templateVersion (date), programme, applicationYear, degreeLevel, track,
  countryCode (citizenship), status (active | archived), createdAt, updatedAt

users/{uid}/tasks/{taskId}               "<templateId>--<item id>" or "custom-<12 letters/digits>"
  schemaVersion 1, roadmapId, templateItemId, templateHash, origin (template | custom), title, description,
  stage, requirement, needsReview, status, priority, startDate, dueDate, completedAt, notApplicableReason,
  privateNote, archivedAt, version, createdAt, updatedAt
```

- Requirement: the checklist's own label (Required, Conditional, Optional, Recommended, Needs verification), or
  Personal for own tasks. PRD §9.3 lists Required / Conditional / Recommended / Personal; "Optional" and "Needs
  verification" are kept because the Master Checklist uses them (Phase 1: "optional" is the guideline's word).
- Statuses (PRD §9.4): Not started, In progress, Waiting, Completed, Not applicable (with an optional reason; never
  counted as completed).
- Creating the roadmap: preview (task groups by stage, counts, what needs review, what was left out and why) →
  "Create my roadmap" → one transaction writes the roadmap and all its tasks, or finds them already there
  (PRD §19.3, idempotent: task IDs come from the template).
- Completing a task shows the change at once; if saving fails, the old status comes back with a retry message
  (PRD §19.4).
- Own tasks: create, edit, archive, restore, delete. Template tasks: edit status, priority, dates, note; they are
  not deleted (mark Not applicable instead), except that tasks whose item left the checklist can be archived.
- Dependencies: shown as "Do first" from the checklist's `dependencies`, never blocking (PRD §9.6).
- Filters: stage, status, priority, due date; sort by roadmap order, due date or priority (PRD §9.5).

## 6. Access rules (firestore.rules)

Each new collection: get, list, create, update, delete only by the verified owner; every key present and valid
(same limits as saved.ts and tasks.ts, checked by tests that read those files); IDs tied to the record's fields;
server times; fields that identify a record never change; `version` goes up by exactly one on each update;
`completedAt` is the server time when a task becomes Completed, kept while it stays Completed, and null otherwise;
`archivedAt` is the server time when archived, kept, or cleared on restore. Every other address stays refused.

## 7. The richer workspace (D21)

- Overview: a hero header (gradient) with "Hello, name", programme, year and level, and two stat tiles (profile
  details filled "8 of 14"; the next official date "in N days" or the next own due date). Then next steps as
  icon tiles that scroll sideways on phones; roadmap tile (counts: completed of total, required completed of
  required, needs review); universities tile (saved and shortlisted counts); official dates as calendar chips
  (month and day) with the Official label; guides as an icon grid.
- No scores, percentages of readiness, badges or streaks (PRD §20.3). Counts only.
- Shared look for the other workspace pages: tabs, cards with icons, status chips with colour and text.
- Respects reduced motion; works at 320 px wide; colour is never the only signal.

## 8. Tests

Unit tests for every new domain function, repository (mocked Firestore) and page; rules tests on the emulator
for every new collection (allowed and refused cases, the agreement with saved.ts and tasks.ts, the expression
budget, a roadmap created in one transaction); browser tests against the local Firebase copies for saving a
university from its public page and after signing in, the roadmap preview and creation (twice), completing and
reopening a task, an own task, a version conflict, and the overview tiles.
