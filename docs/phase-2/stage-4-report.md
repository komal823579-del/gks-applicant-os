# Phase 2, Stage 4: documents, deadlines and reminders (report)

30 December 2026. Plan and decisions: `docs/phase-2/stage-4-plan.md` (D41–D61, and D62–D72 below). Branch `phase-2`.
Preview: https://gks-applicant-os-dev-30f67.web.app (Firebase dev project). The live site on GitHub Pages is unchanged
and still has no account code.

## Built

- **Easier date picking (D41)**: dates that can be years away use three lists, Day, Month and Year, instead of the
  phone's calendar:
  - date of birth on the Eligibility check;
  - "Preparation start date" on My profile;
  - a document's issue and expiry dates.
  - Months use short names (Jan…Dec) so the three lists fit a 320 px phone. A day the month doesn't have
    (31 April) is named as a problem. Deadlines and task due dates keep the calendar: they are near today.
- **Workspace tabs (D58)**: Overview, Roadmap, Documents, Deadlines, Universities, Profile. Phones show two rows of three.
- **My documents** (`/workspace/documents`, PRD §10):
  - **Starting list (D43, D47)**: from the 2027 GKS-U Document Guide (23 entries).
    - Required ones come ticked; the rest show when they apply.
    - The page shows the planning details used and what was left out, and why.
    - One tap adds the ticked ones, each "Not started" with no dates. A second tap or a reload adds nothing twice.
  - **The list**:
    - counts (tracked, ready, in progress, not started, need attention);
    - a status filter, "Required only" and "Needs attention";
    - groups as in the Document Guide;
    - chips for requirement, status, steps, expiry and changes in the guide.
  - **More ways to add**: "Add from the Document Guide" for the entries not yet in the list, and "Add your own
    document" (up to 100).
  - **Archive**: archived documents fold away and can be restored.
  - "Ready" always says it means ready by the person's own check, not NIIED's, an embassy's or a university's.
- **A document's page** (`/workspace/documents/:id`):
  - **From the Document Guide**: what it says (who issues it, original or copy, language, authentication), with a link
    to the entry and to the roadmap task when there is one (D50).
  - **The person's details**: status (with an optional reason for Not applicable), own label, issuing authority,
    issue and expiry dates, translation, authentication and copies (D49), and a private note. The note's hint says
    not to write document numbers.
  - **Flags (D48)**: "Changed in the Document Guide", "No longer in the Document Guide", "Needs review" and "May not
    apply to you", each with its action.
  - **Conflicts (D60)**: a change from an older copy is refused; the latest is shown and what was typed stays.
  - **Delete and archive**: own documents can be deleted, after a confirm step; guide documents are archived.
- **Track on the Document Guide (D61)**: a Track button on each public Document Guide entry, in builds with accounts
  only.
  - Signed out, it explains and links to sign in.
  - Signed in, one tap adds the document. "Tracked" never removes on a tap; it points to My documents.
- **My deadlines** (`/workspace/deadlines`, PRD §11):
  - **Official dates (D45)**: added only from the app's verified 2027 GKS-U timeline, and only dates that apply to
    the person, have a day and haven't passed. Each keeps its source and Korea time. If the timeline's date later
    changes, the deadline shows "Official date changed" with "Use the new date".
  - **Own deadlines and milestones (D46)**:
    - title, date, optional time, time zone (D56);
    - optional description and links to a task, document or university;
    - a reminder switch.
  - **The list**: Overdue, This week and Later, each date shown in its own zone and "Your time". Done and
    dismissed ones fold away.
  - **Calendar files (D57)**: one deadline or all active ones, as an .ics file made in the browser. Nothing is sent
    anywhere.
- **Reminders** (`/workspace/reminders`, PRD §12, D42, D51–D55), in the app only:
  - **Now**: tasks, deadlines and document expiry dates that are due, overdue or expiring, each with a Dismiss
    button and Undo.
  - **Earlier**: dismissed reminders or ones no longer due, with Restore.
  - **Settings**: on or off; tasks, deadlines and expiry each on or off; days before (1, 3, 7 or 14); expiry from
    30, 60 or 90 days; pause until a date. Email and phone notifications are shown as "Not available yet".
  - The browser is never asked for notification permission.
  - A reminder record holds only its type, date and which record it is about: no titles or notes.
- **Overview**:
  - a bell in the header with the number due;
  - a Reminders card (first three);
  - My documents and My deadlines cards with counts and what is coming up.
  - Counts only: no scores, percentages or readiness claims.
- **Access rules** (`firestore.rules`): `documents`, `deadlines`, `notifications` and `settings/reminders` under the
  person's own record. Only the verified owner can read or write them. Every key and value is checked, as in
  `src/workspace/domain/documents.ts`, `deadlines.ts` and `reminders.ts`, including:
  - server times;
  - fields that never change;
  - the version going up by one;
  - an official deadline's fixed form (Korea time, a source, no description);
  - which reminder fields may change.
- **Privacy notice**: version 2026-12-30. It covers documents (names, statuses and dates only, never files, scans or
  document numbers), deadlines and reminder records, and says that reminders appear only inside the app.

## Decisions made while building

| # | Decision |
|---|---|
| D62 | A document's page has "Document" as its main heading and the document's name on its card, as the task page does. |
| D63 | My documents filters with a status list plus two toggle buttons ("Required only", "Needs attention"), because six statuses don't fit one row of buttons at 320 px. |
| D64 | The starting list stays until a document from the profile's Document Guide is tracked, so someone who first added only their own documents still gets it. "Add from the Document Guide" lists the rest, including ones the profile leaves out, with the reason. |
| D65 | Track works only when the profile's programme and GKS year match the Document Guide's (2027 GKS-U); otherwise it says why and links to My profile. |
| D66 | A partly picked date (for example a month with no day) is saved as no date, and the field says "Choose the day, month and year." |
| D67 | Reminders use the profile's time zone if the browser knows it, else the device's. A deadline is overdue from its due moment in its own zone; it is due when its day, in the person's zone, is within the "days before" setting. |
| D68 | When the timeline changes an official date, its reminders use the new date (the one its page shows), and a separate "Official date changed" reminder shows even if deadline reminders are off. It is hidden only when reminders are off or paused, or the deadline isn't active. |
| D69 | Undo after Dismiss has no time limit (it stays until the next action), for keyboard and screen-reader users. A dismissed reminder can also be restored from Earlier. |
| D70 | Reminders are not marked as read: the record's `readAt` stays empty. The rules already allow it for later. |
| D71 | Reminder settings are read by their address and can't be listed. A reminder record is written only when it is missing, in a transaction, so a second visit never changes when it was first shown. |
| D72 | The Overview starts reading documents, deadlines and reminder records at the same time as the profile, not after it. Measured on the preview from the test machine, this took the slowest Overview load from about 11.7 s to about 8 s, in line with the other pages (see Tests). |

## Tests

| Check | Result |
|---|---|
| `npm run check` (types, lint, unit tests, build) | 1,266 tests passed (94 files); 849 before this stage |
| Access rules on the local Firestore copy (`npm run test:rules`) | 2,825 passed, 18 skipped (an opt-in measurement, and list tests that don't apply to settings); 1,502 before |
| Browser tests on the public build (`npx playwright test`) | 251 passed, 5 skipped (as before) |
| Account and workspace browser tests, local Firebase copies (`npm run test:e2e:workspace`), phone and desktop | 99 passed, 3 skipped (as before) |
| Public build has no Firebase code and no account text (`scripts/check-live-build.mjs`, plus a search for the Track, reminder and Save texts) | passed, 56 files |
| Real flow on the published preview with a throwaway account (deleted afterwards) | 37 of 37 checks passed; no console errors; no policy violations |

The real flow on the preview:

1. On Eligibility, the date of birth was picked from the lists (15 Aug 2003); the lists fit a 320 px phone.
2. A new account recorded privacy notice version 2026-12-30.
3. The starting list showed 10 of 23 ticked and added the 10 in one go. A document's status and expiry date were
   saved from its page.
4. Track on the Document Guide added the passport copy.
5. The official date "Final graduation documents to NIIED" was added with Korea time and its source. An own deadline
   was added in India time, and its calendar file gave the right UTC time.
6. Reminders listed both deadlines. Records were written without titles; dismissing recorded the time; settings were
   saved with email and phone off.
7. The Overview showed the bell (1 due), 11 documents tracked and the coming deadline, with no percentages.
8. Every new page fitted a 390 px and a 320 px phone.

Afterwards its 16 records, profile and account were deleted. The dev project holds only the owner's own account and
profile.

Load times on the preview, measured from the test machine, where each request to Firebase took about 1.8 s:

- every workspace page, Stage 3 ones included, opened in about 6–8 s;
- the Overview was the slowest (8.3–11.7 s) until D72, then 6.4–8.1 s.

On a phone in India, close to the database's region (asia-south1), each request should be much faster; this was not
measured.

New tests:

- **Browser tests**:
  - `e2e/workspace/documents.spec.ts`: the starting list, a document's page with the date lists, an own document,
    and Track signed out and signed in.
  - `e2e/workspace/deadlines.spec.ts`: official dates need a plan; an official date added once, with its source;
    an own deadline edited, downloaded and deleted.
  - `e2e/workspace/reminders.spec.ts`: the bell and Reminders, Dismiss and Undo, and settings turned off.
  - Accessibility (axe) and policy checks for every new page, in `e2e/workspace/pages.spec.ts`.
- **Rules tests**:
  - **Owners**: they can do everything to their own records; other accounts and signed-out visitors can do nothing.
  - **Settings**: settings can't be listed, and only `settings/reminders` exists.
  - **Validation**: every key, value, limit, ID tie and server time; fields that never change; the version step; and
    the official-deadline form and reminder-record changes.
  - **Agreement**: the app's checks and the rules agree.
  - **Expression budget**: every record stays at least 40% under Firestore's 1,000-expression limit; the worst case,
    archiving a fully filled guide document, measured about 600.
  - **Mutation check**: five deliberate breakages of the rules were each caught (34 failing tests).

## Open items

- **Time-zone name**: Chromium, and many Android phones, give India's time zone by its older name, Asia/Calcutta. The
  app stores and shows it as given (for example "2 January 2027, 10:15 (Asia/Calcutta)" on My deadlines). The time is
  right; only the name is the older one. The Overview writes the same time as "GMT+5:30".
- **Not checked by the rules** (the app checks these):
  - that a date exists in the calendar;
  - that an official deadline's event is in the verified timeline and applies to the person;
  - that a guide document's entry exists;
  - that a reminder's task, deadline or document exists;
  - the limits of 100 own documents and 200 own deadlines.
- **Reminders on the Overview**: each Overview visit reads the reminder settings and records once per session, and may
  write records for newly shown reminders in the background.
- **Each page load** starts with a profile transaction from Stage 1–2 (two requests). It could be lighter; not changed
  here.
- **Email and phone reminders** need a server that sends them, which on Firebase needs the paid Blaze plan (D42).
- A link from the public Roadmap and Master Checklist to the account roadmap is not built yet.
- Stage 5 (notes and budget) is next in the PRD.
