// Builds the app with the development project's public Firebase settings and publishes it to that project's
// Firebase Hosting site, the private preview of the account features (docs/phase-2/stage-1-plan.md §8):
//
//   node scripts/deploy-preview.mjs                     build, check and publish (needs `firebase login`)
//   node scripts/deploy-preview.mjs --dry-run           everything except publishing
//   node scripts/deploy-preview.mjs --config <file>     use settings from a file instead of asking Firebase
//                                                       (the file `firebase apps:sdkconfig WEB <app> --out <file>` writes)
//   --out-dir <dir>                                     with --dry-run only: build into <dir> (for testing)
//
// It publishes the Hosting site ONLY (`deploy --only hosting`), never the access rules, and only to the development
// project. The settings are public by design (they end up in the browser); no secret is read or written.
//
// Steps:
//   1. The web app's public settings, from `firebase apps:sdkconfig --json` or from --config.
//   2. `npx tsc -b`, then `npx vite build` into firebase.json's hosting.public folder, with those settings as
//      VITE_FIREBASE_*. VITE_FIREBASE_EMULATORS is cleared, so the shell or an .env file can never turn the preview
//      into a test build for the local Firebase copies; BASE_PATH is cleared too (the site is served from its root).
//   3. Checks: the build contains the project ID and the Firebase service hosts, and every HTML file carries exactly
//      index.html's Content Security Policy (so no 127.0.0.1 emulator addresses).
//   4. `firebase deploy --only hosting`, unless --dry-run.

import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

export const PROJECT_ID = 'gks-applicant-os-dev-30f67'
export const WEB_APP_ID = '1:118618230933:web:a80786cef76a9d4bd5cb9c'
export const PREVIEW_URL = `https://${PROJECT_ID}.web.app`
const FIREBASE_TOOLS = 'firebase-tools@16.0.1'
/** The Firebase services the account pages talk to (the hosts in the policy's connect-src). */
export const FIREBASE_HOSTS = ['identitytoolkit.googleapis.com', 'securetoken.googleapis.com', 'firestore.googleapis.com']

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const META_RE = /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"\s*\/?>/gi
const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx'

class StepError extends Error {}

/** Runs a command in the project folder; output goes straight to the terminal unless `capture` is set. */
function run(args, { env = process.env, capture = false } = {}) {
  console.log(`\n> npx ${args.join(' ')}`)
  const result = spawnSync(NPX, args, {
    cwd: ROOT,
    env,
    stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
    encoding: 'utf8',
    shell: process.platform === 'win32',
    maxBuffer: 16 * 1024 * 1024,
  })
  if (result.error) throw new StepError(`Could not start npx: ${result.error.message}`)
  if (result.status !== 0) throw new StepError(`"npx ${args.join(' ')}" failed (exit code ${result.status}).`)
  return result.stdout ?? ''
}

/**
 * The four settings the app reads (src/workspace/config.ts) from a web app config: either the object itself, as
 * `apps:sdkconfig --out` writes it, or the `--json` output that wraps it ({ status, result: { sdkConfig } }).
 */
export function readSettings(data) {
  const config = data?.result?.sdkConfig ?? data
  const settings = {}
  for (const key of ['apiKey', 'authDomain', 'projectId', 'appId']) {
    const value = config?.[key]
    if (typeof value !== 'string' || value.trim() === '') throw new StepError(`The web app settings have no "${key}".`)
    settings[key] = value.trim()
  }
  if (settings.projectId !== PROJECT_ID) {
    throw new StepError(`The settings are for project "${settings.projectId}", not the development project "${PROJECT_ID}".`)
  }
  if (settings.appId !== WEB_APP_ID) throw new StepError(`The settings are for app "${settings.appId}", not "${WEB_APP_ID}".`)
  return settings
}

function settingsFromFirebase() {
  const stdout = run(['--yes', FIREBASE_TOOLS, 'apps:sdkconfig', 'WEB', WEB_APP_ID, '--project', PROJECT_ID, '--json'], { capture: true })
  let data
  try {
    data = JSON.parse(stdout)
  } catch {
    throw new StepError(`Unexpected answer from the Firebase tools:\n${stdout.slice(0, 500)}`)
  }
  if (data?.status !== 'success') throw new StepError(`The Firebase tools could not read the app settings:\n${stdout.slice(0, 500)}`)
  return readSettings(data)
}

/** The build environment: the shell's, with the preview's settings, no emulators and the site root as base path. */
export function buildEnv(settings, base = process.env) {
  return {
    ...base,
    BASE_PATH: '',
    VITE_FIREBASE_API_KEY: settings.apiKey,
    VITE_FIREBASE_AUTH_DOMAIN: settings.authDomain,
    VITE_FIREBASE_PROJECT_ID: settings.projectId,
    VITE_FIREBASE_APP_ID: settings.appId,
    // Empty, not absent: a value in the shell or in an .env file would otherwise apply (Vite gives the shell's value
    // priority over .env files), and the preview must talk to the real project, never to local copies.
    VITE_FIREBASE_EMULATORS: '',
  }
}

function* files(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) yield* files(path)
    else if (entry.isFile()) yield path
  }
}

/** The problems with a preview build in `dir` (none means it is fine). */
export function checkBuild(dir, settings, sourceHtml = readFileSync(join(ROOT, 'index.html'), 'utf8')) {
  const problems = []
  const sourcePolicies = [...sourceHtml.matchAll(META_RE)].map((m) => m[1])
  if (sourcePolicies.length !== 1) return ['index.html needs exactly one Content-Security-Policy meta tag']
  let js = ''
  let htmlFiles = 0
  for (const path of files(dir)) {
    if (extname(path) === '.js') js += readFileSync(path, 'utf8')
    if (extname(path) !== '.html') continue
    htmlFiles++
    const policies = [...readFileSync(path, 'utf8').matchAll(META_RE)].map((m) => m[1])
    if (policies.length !== 1 || policies[0] !== sourcePolicies[0]) {
      const extra = policies.some((p) => p.includes('127.0.0.1')) ? ' (it allows 127.0.0.1: a test build)' : ''
      problems.push(`${path}: its Content-Security-Policy is not index.html's${extra}`)
    }
  }
  if (!htmlFiles) problems.push(`no index.html in ${dir}`)
  if (!js.includes(settings.projectId)) problems.push(`the built code does not contain the project ID "${settings.projectId}"`)
  for (const host of FIREBASE_HOSTS) {
    if (!js.includes(host)) problems.push(`the built code does not contain "${host}" (no account features in this build?)`)
  }
  return problems
}

function main() {
  const { values } = parseArgs({
    options: {
      'dry-run': { type: 'boolean', default: false },
      config: { type: 'string' },
      'out-dir': { type: 'string' },
    },
  })
  const dryRun = values['dry-run']
  const hostingPublic = JSON.parse(readFileSync(join(ROOT, 'firebase.json'), 'utf8')).hosting?.public
  if (!hostingPublic) throw new StepError('firebase.json has no hosting.public folder.')
  if (values['out-dir'] && !dryRun) throw new StepError('--out-dir is for testing and only works with --dry-run.')
  const outDir = resolve(ROOT, values['out-dir'] ?? hostingPublic)

  console.log(`Preview of the account features for ${PROJECT_ID}${dryRun ? ' (dry run: nothing is published)' : ''}`)
  let settings
  if (values.config) {
    console.log(`Settings from ${values.config}`)
    settings = readSettings(JSON.parse(readFileSync(resolve(values.config), 'utf8')))
  } else {
    settings = settingsFromFirebase()
  }

  const env = buildEnv(settings)
  run(['tsc', '-b'], { env })
  run(['vite', 'build', '--outDir', outDir, '--emptyOutDir'], { env })

  const problems = checkBuild(outDir, settings)
  if (problems.length) throw new StepError(`The preview build is not right; nothing was published:\n${problems.map((p) => `  - ${p}`).join('\n')}`)
  console.log(`\nChecked ${outDir}: project ${settings.projectId}, the Firebase services, and the live policy without local addresses.`)

  if (dryRun) {
    console.log(`\nDry run: not published. A real run publishes this build to ${PREVIEW_URL}`)
    return
  }
  run(['--yes', FIREBASE_TOOLS, 'deploy', '--only', 'hosting', '--project', PROJECT_ID, '--non-interactive'])
  console.log(`\nPreview published: ${PREVIEW_URL}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main()
  } catch (error) {
    console.error(`\n${error instanceof StepError ? error.message : error?.stack ?? error}`)
    process.exit(1)
  }
}
