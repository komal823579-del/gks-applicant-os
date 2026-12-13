// Serves a built copy of the app the way GitHub Pages serves a project site, for the e2e tests:
//
//   node e2e/server.mjs --dir e2e/.output/dist --base /gks-applicant-os/ --port 4183 [--headers]
//
// - files are served under the base path; `/gks-applicant-os` redirects to `/gks-applicant-os/`;
// - a path with no file gets 404.html with status 404 (how deep links and reloads reach the app on Pages);
// - no rewrites and, by default, no custom headers (Pages cannot send any);
// - with --headers, every response also carries the headers vercel.json sets for all paths, which match
//   netlify.toml (e2e/csp.spec.ts checks that), so the header version of the policy is tested too.

import { createReadStream, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { parseArgs } from 'node:util'

const { values } = parseArgs({
  options: {
    dir: { type: 'string', default: 'dist' },
    base: { type: 'string', default: '/' },
    port: { type: 'string', default: '4183' },
    headers: { type: 'boolean', default: false },
  },
})

const root = resolve(values.dir)
const base = `/${values.base.replace(/^\/+|\/+$/g, '')}/`.replace('//', '/')
const extraHeaders = values.headers ? globalHeaders() : {}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
}

/** The headers vercel.json sends on every path (source "/(.*)"). */
function globalHeaders() {
  const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
  const all = config.headers.find((h) => h.source === '/(.*)')
  return Object.fromEntries(all.headers.map((h) => [h.key, h.value]))
}

function fileAt(path) {
  try {
    return statSync(path)
  } catch {
    return null
  }
}

function send(res, status, path, headers = {}) {
  res.writeHead(status, {
    'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream',
    // GitHub Pages lets browsers cache every file for 10 minutes.
    'Cache-Control': 'max-age=600',
    ...extraHeaders,
    ...headers,
  })
  createReadStream(path).pipe(res)
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost')
  const pathname = decodeURIComponent(url.pathname)
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end()
    return
  }
  if (`${pathname}/` === base) {
    res.writeHead(301, { Location: `${base}${url.search}`, ...extraHeaders }).end()
    return
  }
  if (!pathname.startsWith(base)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found (outside the site)')
    return
  }
  const relative = normalize(pathname.slice(base.length))
  let path = join(root, relative)
  if (path !== root && !path.startsWith(root + sep)) {
    res.writeHead(400).end()
    return
  }
  let stat = fileAt(path)
  if (stat?.isDirectory()) {
    if (!pathname.endsWith('/')) {
      res.writeHead(301, { Location: `${pathname}/${url.search}`, ...extraHeaders }).end()
      return
    }
    path = join(path, 'index.html')
    stat = fileAt(path)
  }
  if (stat?.isFile()) send(res, 200, path)
  else send(res, 404, join(root, '404.html'))
})

server.listen(Number(values.port), '127.0.0.1', () => {
  console.log(`Serving ${root} at http://localhost:${values.port}${base}${values.headers ? ' with vercel.json headers' : ''}`)
})
