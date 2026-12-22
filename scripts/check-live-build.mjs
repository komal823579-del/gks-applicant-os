// Checks that a build of the app is a live-site build: no Firebase code, and the Content Security Policy of
// index.html unchanged (docs/phase-2/stage-1-plan.md §8 and §12: the GitHub Pages build has no Firebase settings,
// so it has no account features and no Firebase code). CI runs it on the build made by `npm run check`:
//
//   node scripts/check-live-build.mjs [dir]        (default: dist)
//
// A file left in the build counts even if no page loads it: the service worker downloads every file it precaches
// (vite.config.ts, workbox globPatterns). So the account code must be left out when the app is built, not only
// skipped when it runs.

import { readdirSync, readFileSync } from 'node:fs'
import { extname, join, relative, resolve } from 'node:path'

/** Strings only the Firebase Web SDK puts in a bundle: its service hosts and its package names. */
const MARKERS = ['identitytoolkit.googleapis.com', 'securetoken.googleapis.com', 'firestore.googleapis.com', '@firebase/']
const TEXT_FILES = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.txt', '.svg'])
const META_RE = /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"\s*\/?>/gi

const dir = resolve(process.argv[2] ?? 'dist')
const sourcePolicy = [...readFileSync(new URL('../index.html', import.meta.url), 'utf8').matchAll(META_RE)].map((m) => m[1])
const problems = []

function* files(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) yield* files(path)
    else if (entry.isFile()) yield path
  }
}

let checked = 0
for (const path of files(dir)) {
  if (!TEXT_FILES.has(extname(path))) continue
  checked++
  let text = readFileSync(path, 'utf8')
  const name = relative(dir, path)
  if (extname(path) === '.html') {
    // The policy names the Firebase hosts (connect-src); it must be exactly the one in index.html.
    const policies = [...text.matchAll(META_RE)].map((m) => m[1])
    if (JSON.stringify(policies) !== JSON.stringify(sourcePolicy)) {
      problems.push(`${name}: its Content-Security-Policy differs from index.html's (a test build?)`)
    }
    text = text.replace(META_RE, '')
  }
  for (const marker of MARKERS) {
    if (text.includes(marker)) problems.push(`${name}: contains "${marker}" (Firebase code)`)
  }
}

if (checked === 0) problems.push(`no built files in ${dir}`)
if (!problems.length && sourcePolicy.length !== 1) problems.push('index.html needs exactly one Content-Security-Policy meta tag')

if (problems.length) {
  console.error(`Not a live-site build (${dir}):\n${problems.map((p) => `  - ${p}`).join('\n')}`)
  process.exit(1)
}
console.log(`Live-site build in ${dir}: no Firebase code in ${checked} files; the policy is index.html's.`)
