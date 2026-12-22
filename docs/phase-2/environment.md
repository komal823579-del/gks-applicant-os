# Phase 2: settings, environments and commands

Last updated 22 December 2026 (Stage 1). Plan: `docs/phase-2/stage-1-plan.md` §8–§10. Decisions D12 (Firebase) and D15 (preview on Firebase Hosting).

## Where the app runs

| Where | Built from | Firebase | Account features |
| --- | --- | --- | --- |
| Live site, GitHub Pages: https://komal823579-del.github.io/gks-applicant-os/ | `main`, by `.github/workflows/deploy.yml` | None | Hidden; no Firebase code (checked by `scripts/check-live-build.mjs` before publishing) |
| Preview, Firebase Hosting: https://gks-applicant-os-dev-30f67.web.app | `phase-2`, published by Claude with `npm run deploy:preview` | Development project | Shown. Not behind a login; `X-Robots-Tag: noindex, nofollow` |
| Automatic tests (here and GitHub Actions) | Any branch | Local copies (emulators), project `demo-gks-applicant-os`, which never reaches a real project | Shown in the test build only |
| Launch (later) | — | A separate production project | Shown |

## The development project

- **Project:** `gks-applicant-os-dev-30f67` ("GKS Applicant OS dev"), owned by the business Google account. Spark (free) plan.
- **Firestore:** `(default)` database, Mumbai (`asia-south1`), Standard edition. No backups on the free plan.
- **Authentication:** email and password only.
- **Settings applied (21 December 2026, through the Identity Toolkit API):**
  - Password policy "Require": at least 10 characters, at most 4,096, no forced character classes (D13). Confirmed from the public password-policy endpoint.
  - Email enumeration protection: on (the default for projects created on or after 15 September 2023).
  - Verification and password-reset emails: sender name "GKS Applicant OS", reply-to `merain.labs+gks@gmail.com` (D14). Subject and text cannot be changed from the API (`EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED`); they name the app by the project ID.
  - Authorized domains: the project's own `gks-applicant-os-dev-30f67.firebaseapp.com` and `.web.app` (Firebase's defaults). No other domain is needed for the preview.
- **Gemini in Firebase:** turned on by the owner for the console only. Keep applicants' data out of it (PRD §13.3).
- **Free-plan limits that matter:** 1,000 verification and 150 password-reset emails a day; 100 new accounts an hour per IP address; Firestore 50,000 reads, 20,000 writes and 20,000 deletes a day and 1 GiB stored. Over a limit, that product stops until the limit resets.

## Settings and secrets

- **Public settings** (meant to be in the browser; protection comes from `firestore.rules`): `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`. A build without all four has no account features. `VITE_FIREBASE_EMULATORS=1` is for test builds only. See `.env.example`.
- **Where the preview's settings come from:** `scripts/deploy-preview.mjs` reads them from the development project's web app with the Firebase command-line tools at build time. They are not stored in the repository, GitHub or any hosting service.
- **Secrets:** none. The workflows use no secrets. No admin or service-account key exists anywhere. The rules and the preview are deployed by Claude with the Firebase command-line tools signed in to the business Google account, never from GitHub.

## Commands

| Command | What it does | Needs |
| --- | --- | --- |
| `npm run check` | Type checks, lint, unit tests, build | — |
| `npm run test:e2e` | Browser tests of the live-site build (phone, desktop, headers) | Playwright's Chromium |
| `npm run test:rules` | Access-rule tests against the local Firestore copy | Java 25 or newer on `PATH` |
| `npm run test:e2e:workspace` | Account-flow browser tests against the local Auth and Firestore copies | Java 25 or newer, Chromium |
| `npm run deploy:preview` | Builds the preview with the development project's settings, checks it, and publishes it to Firebase Hosting (hosting only, never the rules). `--dry-run` builds and checks without publishing | Firebase command-line tools signed in to the business account |
| `npx --yes firebase-tools@16.0.1 deploy --only firestore:rules --project gks-applicant-os-dev-30f67` | Publishes `firestore.rules` to the development project | The same sign-in |

- The Firebase command-line tools are pinned to 16.0.1 in `package.json`'s scripts. The Firestore emulator needs Java 25 or newer (Firebase's current documentation). In this workspace Java 25 is in `/opt/temurin-25`.
- The local copies use the ports in `firebase.json` (Auth 9099, Firestore 8080).

## GitHub Actions

`ci.yml` runs on every push to a branch other than `main` and on pull requests, and is reused by `deploy.yml` before publishing `main`:

1. Type check, lint, unit tests, build, and the check that the build has no Firebase code.
2. End-to-end tests (Chromium, phone and desktop).
3. Access rules and sign-in (local Firebase): installs Java 25 (Temurin), caches the emulators, runs `test:rules` and `test:e2e:workspace`.

`deploy.yml` builds `main` without any Firebase settings and checks the published files again before upload.

## Security headers

The Content Security Policy exists in four copies that must match: `index.html` (meta tag), `netlify.toml`, `vercel.json` and the Hosting headers in `firebase.json`. `e2e/csp.spec.ts` checks them. `connect-src` allows `https://identitytoolkit.googleapis.com`, `https://securetoken.googleapis.com` and `https://firestore.googleapis.com`. Test builds alone also allow the local copies (`scripts/vite/emulator-csp.ts`). On Firebase Hosting, pages are sent with `Cache-Control: no-cache`, so a phone never keeps a page that points to deleted files.

## Undoing a change

- **Rules:** deploy the previous commit's `firestore.rules` with the command above.
- **Preview:** Firebase console → Hosting → release history → roll back, or publish an earlier commit with `npm run deploy:preview`.
