# Phase 2, Stage 4: documents, deadlines and reminders

Status: built (30 December 2026); see `docs/phase-2/stage-4-report.md` (decisions made while building: D62–D72). The
owner chose to build straight from the PRD and the answers below, without a plan review (D44); this file records what
is built and why, for the report and for later stages.

PRD: §10 (document preparation tracker), §11 (deadlines and milestones), §12 (notifications and reminders), §17.2
(`personal_documents`, `personal_deadlines`, `notification_preferences`, `notifications`), §19.5–19.6 (workflows), §20
(design), §23 (error states), §25 (acceptance: Documents, Deadlines/notifications), §26 Stage 4.

## 1. Owner decisions (popup, 30 December 2026)

| # | Question | Answer |
|---|---|---|
| D41 | Date of birth took long to pick (the phone calendar scrolls month by month) | Day / Month / Year lists (src/components/DateSelect.tsx). Used for the date of birth (Eligibility Guide), the preparation start date (My profile) and a document's issue and expiry dates. Dates close to today (a task's or deadline's date) keep the calendar. |
| D42 | Reminder channels | In the app only. Email and phone (push) notifications need a server that sends them, which on Firebase needs the paid Blaze plan; they wait for launch (launch reminder). They are stored as off and shown as "Not available yet", never as on (PRD §12.3). |
| D43 | How documents get into the tracker | A starting list from the profile's plan, like the roadmap: a preview, then one tap. Also "Track" from the Document Guide, and documents of one's own. |
| D44 | Plan review | Build after the answers; no plan review. |

## 2. Decisions made here (where the PRD leaves a choice)

| # | Decision | Why |
|---|---|---|
| D45 | An official deadline is only ever added from the app's own timeline, and only an event that the dashboard may show (src/workspace/domain/officialDates.ts: current year's layer, verified `confirmed` or `confirmed-ko`, the profile's programme, GKS year and track), that has not passed, and whose date has a day (not "within January" or "early March"). It is stored as `official--<event ID>` with the event's first source, programme, GKS year and track, and its date and time in Korea time as they were when added. The page always shows the timeline's current date; if it differs, the deadline says "Official date changed", a reminder says so, and one tap takes the new date. The person can't type an official date or edit one. | PRD §11.1, §11.3: official deadlines need a verified source and applicability; never invent; never present an estimate as official; mark related deadlines for review when a date changes. |
| D46 | No "suggested target date" type. Personal deadlines and milestones are the person's own. | PRD §11.3; the app has no official basis for suggesting dates, and a suggestion would read as advice on timing it can't source. |
| D47 | The document starting list comes from the Document Guide of the profile's programme and GKS year (the app has one: 2027 GKS-U, set `gksu-2027`). Entries the profile shows don't apply are left out, with the reason; entries for a group whose deciding detail is missing are marked Needs review (as D26). In the preview, Required entries are ticked; Conditional, Optional and Recommended ones are not, each with its condition, so the person adds those that apply. Each document keeps the guide's own label. One transaction; document IDs come from the guide, so adding twice adds nothing twice. | PRD §10.4: requirements vary; never label a generic template mandatory; distinguish required from recommended. |
| D48 | A guide document keeps the guide's name and label when added, and a fingerprint of the entry (`guideHash`, as D30). A changed entry shows "Changed in the Document Guide" until reviewed; an entry no longer in the guide shows "No longer in the Document Guide". Personal status, dates and notes are never overwritten. | As D30 for tasks; PRD §8.2/§11.3 updates are flagged, not applied silently. |
| D49 | A document has one overall status (PRD §10.3) and three steps: translation, authentication (apostille or consular confirmation) and originals and copies, each Not needed / To do / In progress / Done. The app never changes the overall status by itself. "Ready" always carries: "Ready means ready by your own check. It is not a check by NIIED, an embassy or a university." | PRD §10.2, §10.3. |
| D50 | A guide document links to its Document Guide entry and, when the person's roadmap has a task for the checklist item about that document, to that task. | PRD §25 "records link to Phase 1 guidance". |
| D51 | Expiry reminders only for an expiry date the person entered (PRD §12.2): from N days before (30, 60 or 90; 60 by default), then "Expired" once the date has passed. | Renewals take weeks; PRD §12.2. |
| D52 | Reminders are worked out in the app each time it opens, from open tasks with a due date, active deadlines with their reminder on, documents with an expiry date (not archived, not Not applicable) and changed official dates, in the person's time zone (profile, else the device's). Each reminder's ID is its de-duplication key, type–date–record, so it is one record however often it comes up. The first time a reminder is shown, its record is created; Dismiss sets `dismissedAt` (Undo clears it). A reminder whose cause has gone (task completed, date changed, deadline dismissed) is no longer current and shows in the history as "No longer due". Records are not deleted in Stage 4. | PRD §12.4: store events, prevent duplicates, cancel when things change, keep history; Spark plan has no server to schedule anything. |
| D53 | An overdue task or deadline gives one reminder per due date; once dismissed, it stays dismissed until the date changes. | No nagging; PRD §12.1 dismiss / mark handled. |
| D54 | Settings: reminders on or off; tasks, deadlines and document expiry each on or off; how many days before (1, 3, 7 or 14; 3 by default); expiry days before (30, 60, 90); pause until a date. The time zone is the profile's (link to My profile). Quiet hours are not offered: in-app reminders interrupt nothing. Missing settings mean the defaults. | PRD §12.1, §17.2 `notification_preferences`. |
| D55 | Where reminders show: a bell with the number of current reminders in the Overview's header; a Reminders card on the Overview (the first three); the Reminders page (all current ones, history, settings), reached from both. No bell in the top bar: it would read account records on every public page. | PRD §12.3 in-app notification centre; keep public pages free of account reads. |
| D56 | Own deadlines are in the profile's time zone (else the device's) unless the person picks another; official ones in Korea time. Each shows in its own zone and, when the person's zone differs, also in theirs (as Phase 1's EventTime does for Korea time). A deadline with no time lasts the whole day in its zone. | PRD §11.3 "handle time zones explicitly". |
| D57 | Calendar files: a deadline, or all active ones, can be downloaded as an .ics file made in the browser; nothing is sent anywhere. No calendar sync. | PRD §11.3 "exportable calendar entries if practical"; no two-way sync without approval. |
| D58 | Workspace tabs: Overview, Roadmap, Documents, Deadlines, Universities, Profile; three per row on phones and tablets (two rows), six in a row on wide screens. Reminders belong to Overview. | Six tabs don't fit one phone row; scrolling sideways hides tabs. |
| D59 | Documents and deadlines are read once per account and kept in memory (src/workspace/data/recordStore.ts), shared by their pages, the Overview and the reminders, as the roadmap is (Stage 3). | One read per session; the same records everywhere. |
| D60 | Documents and deadlines have a `version`, raised by one on each change; a change made from an older version is refused, the latest is shown and the typed changes are kept on screen (as D29). | PRD §17.2 conflict detection; §23 two devices editing the same record. |
| D61 | A "Track" button on each Document Guide entry, only in builds with accounts, built like Save (D32): it loads account code only on a device marked as signed in; signed out, it explains that tracking needs an account and links to sign-in with `?next=`. Signed in, it adds the document (Not started) or opens it if tracked. | PRD §19.5 "Document Guide → add to tracker"; keeps the live site free of Firebase code. |

## 3. Pages and navigation

All behind WorkspaceGate, only in builds with accounts (src/app/routes.tsx, src/app/nav.ts):

- `/workspace/documents` My documents: starting list (when nothing is tracked yet), the list with filters (status,
  required or not, needs attention), add from the guide, add own, archived documents.
- `/workspace/documents/:documentId` a document: what the guide says (link), the person's status, steps, dates,
  issuing authority, label, note; archive, restore, delete (own documents only).
- `/workspace/deadlines` My deadlines: upcoming and past, official and own; add an official date from the timeline;
  add a deadline or milestone; calendar file.
- `/workspace/deadlines/:deadlineId` a deadline: details, status, reminder, links; edit (own only); calendar file.
- `/workspace/reminders` Reminders: current reminders, history, settings.

Overview: a bell in the header, and cards for Reminders, Documents and Deadlines next to Roadmap and Universities.

## 4. Documents (src/workspace/domain/documents.ts)

```
users/{uid}/documents/{documentId}     "<setId>--<guideId>" (guide) or "custom-<12>" (own)
  schemaVersion 1, setId, guideId, guideHash (8 hex) — all three null for own documents
  origin (guide | custom), applicationYear (int; required for guide documents)
  name (1–200), customLabel (null | 1–100)
  requirement (required | conditional | optional | recommended | personal), needsReview (bool)
  status (not-started | requested | received | translation-pending | authentication-pending | ready |
          needs-renewal | not-applicable)
  issuingAuthority (null | 1–200), issueDate, expiryDate (null | YYYY-MM-DD; expiry ≥ issue)
  translationStatus, authenticationStatus, copyStatus (null | not-needed | to-do | in-progress | done)
  notApplicableReason (null | 1–300, only with Not applicable), privateNote (null | 1–2000)
  archivedAt (null | server time), version (int), createdAt, updatedAt (server times)
```

No file, scan, path, document number or identity detail (PRD §10.1).

## 5. Deadlines (src/workspace/domain/deadlines.ts)

```
users/{uid}/deadlines/{deadlineId}     "official--<eventId>" or "custom-<12>"
  schemaVersion 1, kind (official | personal | milestone)
  title (1–200), description (null | 1–2000; null for official)
  dueDate (YYYY-MM-DD), dueTime (null | HH:MM), timezone (IANA name; Asia/Seoul for official)
  eventId, sourceId (official only: public event ID, S<number>)
  programme, applicationYear (required for official), track (null = both), countryCode (null = all)
  institutionId (null | public university ID), relatedTaskId, relatedDocumentId (null | record ID)
  status (active | completed | dismissed), reminderEnabled (bool)
  version (int), createdAt, updatedAt (server times)
```

## 6. Reminders (src/workspace/domain/reminders.ts, zonedTime.ts)

```
users/{uid}/settings/reminders
  schemaVersion 1, inAppEnabled, emailEnabled (always false), pushEnabled (always false),
  taskReminders, deadlineReminders, documentExpiryReminders (bool), daysBefore (1 | 3 | 7 | 14),
  expiryDaysBefore (30 | 60 | 90), pausedUntil (null | YYYY-MM-DD), createdAt, updatedAt

users/{uid}/notifications/{type--date--recordId}
  schemaVersion 1, type (task-due | task-overdue | deadline-due | deadline-overdue | document-expiring |
  document-expired | official-date-changed), entityType (task | deadline | document, fixed by type),
  entityId, date (YYYY-MM-DD), channel (in-app), deliveredAt (server time of the first showing),
  readAt, dismissedAt (null | server time), createdAt, updatedAt
```

Only `readAt`, `dismissedAt` and `updatedAt` change after a reminder record is made.

## 7. Access rules

firestore.rules gains `documents`, `deadlines`, `notifications` and `settings/{settingId}` (only `reminders`) under
`users/{uid}`, each for the verified owner only, with every key checked on create and update as for Stage 3, versions
raised by exactly one, server times, and the fields that say what a record is never changed.
