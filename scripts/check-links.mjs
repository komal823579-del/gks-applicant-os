#!/usr/bin/env node
// Link checker (implementation plan §7). Opens every official and university web address the app
// shows and writes a Markdown report. Run it before each content release (docs/content-updates.md).
//
//   npm run check-links                                  progress on stderr, report on stdout
//   npm run check-links -- --out link-report.md          report to a file
//   options: --concurrency 4   sites opened at the same time (one address at a time per site)
//            --timeout 20      seconds per request
//            --retries 1       extra tries after a timeout, a connection error or a 5xx/429 answer
//            --list            only list the addresses and where the app shows them; open nothing
//
// Addresses (each opened once; the report says where the app shows it):
//   - source registry, src/content/sources.ts: every source page and attached file (S1–S32);
//   - official contacts, src/content/contacts.ts: web links of KEC India, the embassy and NIIED;
//   - universities, src/content/data/gksu-2027-universities.json: each institution's links and the source notice;
//   - overview contacts, src/content/data/gksu-2027-overview-contacts.json: websites printed in the university
//     overviews (printed without "http://" they are opened as the app opens them, see webHref in src/domain/explorer.ts);
//   - University Track plans, src/content/gksu-2027/university-track-plans.ts: each university's call for applications;
//   - official updates, src/content/updates.ts (when the file exists): the notice each entry links to.
// Department addresses (about 2,000) are checked by scripts/research/check_links.py instead.
//
// An address "opens" when the server answers 2xx after redirects. Requests use GET, because many servers
// refuse HEAD, and stop reading after the start of the page (enough for its title), so files are not
// downloaded. Addresses the app already flags (UNCONFIRMED_LINKS in src/content/universities.ts, and sources
// marked reachable: 'no' or 'not-checked' in sources.ts) are listed apart, also when they open now (then the
// flag can be reviewed). Answers 401, 403 and 429 (often a bot check or a block on visitors from abroad) are
// listed apart too.
// Exit code: 1 when an address fails (other than 401/403/429) that the app does not flag, otherwise 0.
//
// Needs Node 22.18 or newer (it imports the TypeScript content modules directly). Behind a proxy
// (HTTPS_PROXY), Node's fetch uses it only with NODE_USE_ENV_PROXY=1; the script sets that and restarts.

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { register } from 'node:module'
import { parseArgs } from 'node:util'

const PROXY = process.env.HTTPS_PROXY || process.env.https_proxy
if (PROXY && !process.env.NODE_USE_ENV_PROXY) {
  const run = spawnSync(process.execPath, ['--disable-warning=UNDICI-EHPA', ...process.execArgv, ...process.argv.slice(1)], {
    stdio: 'inherit',
    env: { ...process.env, NODE_USE_ENV_PROXY: '1' },
  })
  process.exit(run.status ?? 1)
}

const { values: options } = parseArgs({
  options: {
    out: { type: 'string' },
    concurrency: { type: 'string', default: '4' },
    timeout: { type: 'string', default: '20' },
    retries: { type: 'string', default: '1' },
    list: { type: 'boolean', default: false },
  },
})
const CONCURRENCY = Math.max(1, Number(options.concurrency) || 4)
const TIMEOUT_S = Math.max(1, Number(options.timeout) || 20)
const RETRIES = Math.max(0, Number(options.retries) || 0)
const PAUSE_MS = 500 // between two requests to the same site
const MAX_REDIRECTS = 10
const READ_BYTES = 65_536 // enough for the <title> of a page
// A browser's user agent: several university sites refuse unknown clients.
const USER_AGENT = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'

// The content modules import each other without a file extension, as Vite allows; let Node try ".ts".
register(
  'data:text/javascript,' +
    encodeURIComponent(`export async function resolve(specifier, context, next) {
  try { return await next(specifier, context) } catch (error) {
    if (/^\\.\\.?\\//.test(specifier) && !/\\.\\w+$/.test(specifier)) return next(specifier + '.ts', context)
    throw error
  }
}`),
)

const ROOT = new URL('../', import.meta.url)
const read = (path) => readFileSync(new URL(path, ROOT), 'utf8')
const readJson = (path) => JSON.parse(read(path))

// ---------------------------------------------------------------- addresses

/** url → { url, kind: 'page' | 'file', shownIn: Set<string>, flag?: string } */
const addresses = new Map()
/** A download (rather than a page): Study in Korea's FileDown.do or a document file name. */
const isDownload = (url) => /FileDown\.do|\.(pdf|zip|xlsx?|docx?|hwpx?)(\?|$)/i.test(url)
function add(url, shownIn, flag) {
  const href = /^https?:\/\//i.test(url) ? url.trim() : `http://${url.trim()}`
  const entry = addresses.get(href) ?? { url: href, kind: isDownload(href) ? 'file' : 'page', shownIn: new Set() }
  entry.shownIn.add(shownIn)
  if (flag) entry.flag = flag
  addresses.set(href, entry)
}
const REACHABLE_FLAG = {
  no: 'source registry: reachable "no" (the app says it could not be opened when checked)',
  'not-checked': 'source registry: reachable "not-checked" (the app says the link is not yet checked)',
}

const { SOURCE_LIST } = await import(new URL('src/content/sources.ts', ROOT).href)
for (const s of SOURCE_LIST) {
  if (s.url) add(s.url, `${s.id} ${s.short}`, REACHABLE_FLAG[s.reachable])
  for (const f of s.files ?? []) add(f.url, `${s.id} file: ${f.label}`)
}

const { OFFICIAL_OFFICES } = await import(new URL('src/content/contacts.ts', ROOT).href)
for (const office of OFFICIAL_OFFICES) {
  for (const item of office.items) if (item.href && /^https?:/i.test(item.href)) add(item.href, `Contacts: ${office.name}, ${item.label}`)
}

const universities = readJson('src/content/data/gksu-2027-universities.json')
const universityName = new Map(universities.universities.map((u) => [u.id, u.nameEn]))
// sourceNotice is the address followed by a description in brackets.
const sourceNotice = /https?:\/\/\S+/.exec(universities.sourceNotice ?? '')?.[0]
if (sourceNotice) add(sourceNotice, 'University Information files (source notice)')
for (const u of universities.universities) for (const link of u.links) add(link, `${u.nameEn}: website`)

const overview = readJson('src/content/data/gksu-2027-overview-contacts.json')
for (const c of overview.entries) {
  for (const w of c.websites ?? []) add(w.url, `${universityName.get(c.universityId) ?? c.universityId}: overview contacts (${c.programme})`)
}

const { UNIVERSITY_TRACK_PLANS_2027 } = await import(new URL('src/content/gksu-2027/university-track-plans.ts', ROOT).href)
for (const p of UNIVERSITY_TRACK_PLANS_2027) {
  for (const url of p.callUrls) add(url, `${universityName.get(p.universityId) ?? p.universityId}: University Track plan`)
}

if (existsSync(new URL('src/content/updates.ts', ROOT))) {
  const { UPDATES } = await import(new URL('src/content/updates.ts', ROOT).href)
  for (const u of UPDATES) if (u.url) add(u.url, `Updates: ${u.title}`)
}

/** UNCONFIRMED_LINKS in src/content/universities.ts (read as text: that module imports JSON). Keys as linkKey() writes them. */
function flaggedLinks() {
  const block = read('src/content/universities.ts').match(/UNCONFIRMED_LINKS\b[^=]*=\s*\{([\s\S]*?)\n\}/)?.[1] ?? ''
  const flags = new Map([...block.matchAll(/^\s+'([^']+)':\s*\{\s*result:\s*'([^']*)'/gm)].map((m) => [m[1], m[2]]))
  if (!flags.size) console.error('Warning: no UNCONFIRMED_LINKS found in src/content/universities.ts; flags are not compared.')
  return flags
}
const FLAGGED = flaggedLinks()
const linkKey = (url) =>
  url
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '')
    .toLowerCase()

// ---------------------------------------------------------------- opening

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const ERRORS = {
  ENOTFOUND: 'no such host (DNS)',
  EAI_AGAIN: 'host name could not be looked up (DNS)',
  ECONNREFUSED: 'connection refused',
  ECONNRESET: 'connection cut off',
  EPIPE: 'connection cut off',
  UND_ERR_SOCKET: 'connection cut off',
  UND_ERR_CONNECT_TIMEOUT: 'no answer in time (connecting)',
  CERT_HAS_EXPIRED: 'security certificate expired',
  DEPTH_ZERO_SELF_SIGNED_CERT: 'self-signed security certificate',
  SELF_SIGNED_CERT_IN_CHAIN: 'security certificate not trusted',
  // Usually a server that does not send its intermediate certificate; browsers often still open the page.
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: 'security certificate could not be verified',
  UNABLE_TO_GET_ISSUER_CERT_LOCALLY: 'security certificate could not be verified',
  ERR_TLS_CERT_ALTNAME_INVALID: 'security certificate is for another name',
}

function describeError(error) {
  if (error?.name === 'TimeoutError' || error?.cause?.name === 'TimeoutError') return { result: `no answer within ${TIMEOUT_S} s`, retry: true }
  const cause = error?.cause ?? error
  const code = cause?.code ?? cause?.name ?? 'Error'
  const proxy = /Proxy response \((\d+)\)/.exec(String(cause?.message ?? ''))
  if (proxy) return { result: `the network proxy refused the connection (${proxy[1]})`, proxyRefused: true, retry: false }
  const known = ERRORS[code]
  return { result: known ? `${known} (${code})` : `${code}: ${String(cause?.message ?? error).slice(0, 120)}`, retry: true }
}

/** Reads the start of a body (up to READ_BYTES) and lets the rest go. */
async function readStart(response) {
  if (!response.body) return Buffer.alloc(0)
  const reader = response.body.getReader()
  const chunks = []
  let size = 0
  try {
    while (size < READ_BYTES) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      size += value.length
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  return Buffer.concat(chunks)
}

function pageTitle(bytes, contentType) {
  const head = bytes.subarray(0, 4096).toString('latin1')
  let charset = (/charset=["']?([\w-]+)/i.exec(contentType)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1] ?? 'utf-8').toLowerCase()
  if (charset === 'ks_c_5601-1987') charset = 'euc-kr'
  let text
  try {
    text = new TextDecoder(charset).decode(bytes)
  } catch {
    text = new TextDecoder().decode(bytes)
  }
  const raw = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(text)?.[1]
  if (!raw) return undefined
  const title = raw
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[e])
    .replace(/\s+/g, ' ')
    .trim()
  return title ? title.slice(0, 100) : undefined
}

/** One try: follows redirects by hand, keeping cookies per host (some university sites set one, then redirect). */
async function openOnce(url) {
  const signal = AbortSignal.timeout(TIMEOUT_S * 1000) // for the whole try, redirects included
  const cookies = new Map() // host → Map(name → value)
  let current = url
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const host = new URL(current).host
    const jar = cookies.get(host) ?? new Map()
    const response = await fetch(current, {
      redirect: 'manual',
      signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        'Accept-Language': 'en-GB,en;q=0.9,ko;q=0.6',
        ...(jar.size ? { Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') } : {}),
      },
    })
    for (const line of response.headers.getSetCookie()) {
      const [pair] = line.split(';')
      const at = pair.indexOf('=')
      if (at > 0) jar.set(pair.slice(0, at).trim(), pair.slice(at + 1).trim())
    }
    cookies.set(host, jar)
    const location = response.headers.get('location')
    if (response.status >= 300 && response.status < 400 && location) {
      await response.body?.cancel().catch(() => {})
      current = new URL(location, current).href
      continue
    }
    const contentType = response.headers.get('content-type') ?? ''
    const start = await readStart(response)
    const title = /html/i.test(contentType) ? pageTitle(start, contentType) : undefined
    // A network gateway (proxy) that could not reach the site answers 503 with this plain-text message.
    const gateway = response.status === 503 && /^upstream connect error/.test(start.subarray(0, 200).toString('utf8'))
    return { status: response.status, finalUrl: current, contentType: contentType.split(';')[0].trim(), title, gateway }
  }
  return { error: `more than ${MAX_REDIRECTS} redirects` }
}

/** Gives up on a try that hangs although its request was aborted. */
function withWatchdog(promise, ms) {
  let timer
  const watchdog = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('no answer'), { name: 'TimeoutError' })), ms)
  })
  return Promise.race([promise, watchdog]).finally(() => clearTimeout(timer))
}

async function check(entry) {
  let outcome
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    if (attempt) await sleep(2000 * attempt)
    try {
      const r = await withWatchdog(openOnce(entry.url), (TIMEOUT_S + 5) * 1000)
      if (r.error) {
        outcome = { ok: false, result: r.error }
        break
      }
      const ok = r.status >= 200 && r.status < 300
      const result = r.gateway ? 'no connection to the site (503 from the network gateway: connection timeout or reset)' : `HTTP ${r.status}`
      outcome = { ok, status: r.status, finalUrl: r.finalUrl, contentType: r.contentType, title: r.title, result }
      if (ok && entry.kind === 'file' && /html/i.test(r.contentType)) {
        outcome = { ...outcome, ok: false, result: `HTTP ${r.status}, but a web page instead of the file (the file may have been removed)` }
      }
      if (ok || !(r.status >= 500 || r.status === 429 || r.status === 408)) break
    } catch (error) {
      const d = describeError(error)
      outcome = { ok: false, result: d.result, proxyRefused: d.proxyRefused }
      if (!d.retry) break
    }
  }
  const refused = [401, 403, 429].includes(outcome.status)
  return { ...entry, ...outcome, refused, flag: entry.flag ?? FLAGGED.get(linkKey(entry.url)) }
}

/** Opens every address: CONCURRENCY sites at once, one address at a time per site. */
async function checkAll(entries) {
  const bySite = new Map()
  for (const e of entries) {
    const host = new URL(e.url).hostname
    bySite.set(host, [...(bySite.get(host) ?? []), e])
  }
  const queue = [...bySite.values()].sort((a, b) => b.length - a.length) // the busiest site first
  const results = []
  let done = 0
  async function worker() {
    for (let site = queue.shift(); site; site = queue.shift()) {
      for (const [i, entry] of site.entries()) {
        if (i) await sleep(PAUSE_MS)
        const r = await check(entry)
        results.push(r)
        done++
        if (!r.ok) console.error(`  ${r.flag ? 'flagged' : r.refused ? 'refused' : 'FAILED '}  ${r.url}  ${r.result}`)
        if (done % 25 === 0) console.error(`${done}/${entries.length} checked`)
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker))
  return results
}

// ---------------------------------------------------------------- report

/** Same page, ignoring http→https, "www.", case of the host and a final slash. */
const samePlace = (a, b) => {
  const norm = (u) => {
    const x = new URL(u)
    return `${x.hostname.replace(/^www\./, '')}${x.pathname.replace(/\/+$/, '')}${x.search}`.toLowerCase()
  }
  return norm(a) === norm(b)
}

const cell = (text) => String(text ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ')
const link = (url) => `<${url.replace(/>/g, '%3E')}>`
function shownIn(entry, max = 4) {
  const list = [...entry.shownIn]
  return cell(list.length > max ? `${list.slice(0, max).join('; ')}; and ${list.length - max} more` : list.join('; '))
}
function table(header, rows) {
  if (!rows.length) return 'None.\n'
  return [`| ${header.join(' | ')} |`, `| ${header.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n') + '\n'
}

function report(results, startedAt) {
  const byUrl = (a, b) => a.url.localeCompare(b.url)
  const opened = results.filter((r) => r.ok && !r.flag)
  const moved = results.filter((r) => r.ok && r.finalUrl && !samePlace(r.url, r.finalUrl))
  const notChecked = results.filter((r) => r.proxyRefused)
  const refused = results.filter((r) => !r.ok && !r.flag && r.refused)
  const failed = results.filter((r) => !r.ok && !r.flag && !r.proxyRefused && !r.refused)
  const flaggedFailed = results.filter((r) => !r.ok && r.flag && !r.proxyRefused)
  const flaggedOpen = results.filter((r) => r.ok && r.flag)
  const minutes = ((Date.now() - startedAt) / 60000).toFixed(1)
  const lines = [
    '# Link check',
    '',
    `Run on ${new Date(startedAt).toISOString().replace('T', ' ').slice(0, 16)} UTC in ${minutes} min, Node ${process.version}, ` +
      `${PROXY ? 'through a network proxy' : 'direct connection'}; ${CONCURRENCY} sites at a time, ${TIMEOUT_S} s timeout, ${RETRIES} retry. ` +
      'Results depend on the network: some Korean sites refuse visitors from abroad or from data centres, so check a failure in a normal browser before changing the app.',
    '',
    `Sources of the ${results.length} addresses: the source registry (src/content/sources.ts, pages and files), official contacts (src/content/contacts.ts), ` +
      'university links and overview contacts (src/content/data), University Track plans (src/content/gksu-2027/university-track-plans.ts). ' +
      'Department addresses: scripts/research/check_links.py.',
    '',
    table(
      ['Result', 'Addresses'],
      [
        ['Opened (HTTP 2xx)', opened.length + flaggedOpen.length],
        ['… of which at another address after redirects (listed below)', moved.length],
        ['Failed, not flagged in the app', failed.length],
        ['Refused by the site (HTTP 401, 403 or 429), not flagged', refused.length],
        ['Failed, already flagged in the app (UNCONFIRMED_LINKS)', flaggedFailed.length],
        ['Flagged in the app, but opened now', flaggedOpen.length],
        ['Not checked: refused by the network proxy', notChecked.length],
      ],
    ),
    '## Failed, not flagged in the app',
    '',
    'Open each in a browser. If it fails there too, fix the address from an official source or flag it (UNCONFIRMED_LINKS in src/content/universities.ts).',
    '',
    table(['Address', 'Result', 'Shown in'], failed.sort(byUrl).map((r) => [link(r.url), cell(r.result), shownIn(r)])),
    '## Refused by the site',
    '',
    'Often a bot check, a limit on automated visits or a block on visitors from abroad. Open each in a browser.',
    '',
    table(['Address', 'Result', 'Shown in'], refused.sort(byUrl).map((r) => [link(r.url), cell(r.result), shownIn(r)])),
    '## Failed, already flagged in the app',
    '',
    table(['Address', 'Result now', 'Flag in the app', 'Shown in'], flaggedFailed.sort(byUrl).map((r) => [link(r.url), cell(r.result), cell(r.flag), shownIn(r)])),
    '## Flagged in the app, but opened now',
    '',
    'Check the page in a browser; if it is the right page, the flag can be removed or updated.',
    '',
    table(['Address', 'Result now', 'Flag in the app', 'Title'], flaggedOpen.sort(byUrl).map((r) => [link(r.url), cell(r.result), cell(r.flag), cell(r.title)])),
    '## Opened at another address',
    '',
    'The server redirected to another page or site. Usually harmless; check that it is still the right page.',
    '',
    table(['Address', 'Opens at', 'Shown in'], moved.sort(byUrl).map((r) => [link(r.url), link(r.finalUrl), shownIn(r)])),
    ...(notChecked.length
      ? ['## Not checked', '', table(['Address', 'Result', 'Shown in'], notChecked.sort(byUrl).map((r) => [link(r.url), cell(r.result), shownIn(r)]))]
      : []),
    '## Every address',
    '',
    table(
      ['Address', 'Result', 'Type', 'Title', 'Shown in'],
      [...results].sort(byUrl).map((r) => [link(r.url), cell(r.result), cell(r.contentType), cell(r.title), shownIn(r, 3)]),
    ),
  ]
  return { text: lines.join('\n'), failed: failed.length, refused: refused.length, flaggedFailed: flaggedFailed.length, flaggedOpen: flaggedOpen.length, notChecked: notChecked.length }
}

// ---------------------------------------------------------------- run

const entries = [...addresses.values()]
if (options.list) {
  for (const e of entries) console.log(`${e.url}\t${e.kind}${e.flag ? '\tflagged' : ''}\t${[...e.shownIn].join('; ')}`)
  console.error(`${entries.length} addresses`)
  process.exit(0)
}
const startedAt = Date.now()
console.error(`Checking ${entries.length} addresses, ${CONCURRENCY} sites at a time${PROXY ? ' (through the network proxy)' : ''}…`)
const results = await checkAll(entries)
const out = report(results, startedAt)
if (options.out) writeFileSync(options.out, out.text)
else process.stdout.write(out.text)
console.error(
  `Done: ${results.length} addresses; ${out.failed} failed and not flagged, ${out.refused} refused by the site, ${out.flaggedFailed} failed and flagged, ` +
    `${out.flaggedOpen} flagged but opened, ${out.notChecked} not checked.${options.out ? ` Report: ${options.out}` : ''}`,
)
process.exitCode = out.failed ? 1 : 0
