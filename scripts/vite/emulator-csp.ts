import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/**
 * Test builds only (VITE_FIREBASE_EMULATORS=1, see src/workspace/config.ts): the app talks to the local Firebase
 * copies (emulators) on 127.0.0.1, which the Content Security Policy in index.html does not allow. This plugin adds
 * their addresses to `connect-src` in the built index.html (and so in 404.html, its copy). Every other build is left
 * exactly as it is (docs/phase-2/stage-1-plan.md §9).
 *
 * Both SDKs reach the emulators over plain HTTP, never WebSockets (checked in the installed SDK source): Auth with
 * fetch() to http://host:port/identitytoolkit.googleapis.com/… and …/securetoken.googleapis.com/…, Firestore with XHR
 * to http://host:port/v1/… and WebChannel (long-lived HTTP requests over XHR or fetch) to
 * http://host:port/google.firestore.v1.Firestore/…/channel. So only http:// origins are added.
 */

interface EmulatorConfig {
  host?: string
  port?: number
}

/**
 * The origins of the Auth and Firestore emulators, from the "emulators" section of firebase.json, the same file
 * `firebase emulators:exec` starts them from.
 */
export function emulatorOrigins(firebaseJsonPath: string): { auth: string; firestore: string } {
  const config = JSON.parse(readFileSync(firebaseJsonPath, 'utf8')) as { emulators?: Record<string, EmulatorConfig> }
  const origin = (name: 'auth' | 'firestore') => {
    const emulator = config.emulators?.[name]
    if (!emulator?.host || !Number.isInteger(emulator.port)) {
      throw new Error(`firebase.json: emulators.${name} needs a host and a port`)
    }
    return `http://${emulator.host}:${emulator.port}`
  }
  return { auth: origin('auth'), firestore: origin('firestore') }
}

const META_RE = /(<meta\s+http-equiv="Content-Security-Policy"\s+content=")([^"]*)(")/gi

/** Adds `origins` to the connect-src directive of the Content Security Policy meta tag in `html`. */
export function allowInConnectSrc(html: string, origins: readonly string[]): string {
  const tags = [...html.matchAll(META_RE)]
  if (tags.length !== 1) throw new Error(`index.html needs exactly one Content-Security-Policy meta tag (found ${tags.length})`)
  return html.replace(META_RE, (_tag, start: string, policy: string, end: string) => {
    const directives = policy
      .split(';')
      .map((d) => d.trim())
      .filter((d) => d !== '')
    const index = directives.findIndex((d) => /^connect-src\s/i.test(d))
    if (index < 0 || directives.findLastIndex((d) => /^connect-src\s/i.test(d)) !== index) {
      throw new Error('The Content-Security-Policy meta tag needs exactly one connect-src directive')
    }
    const present = directives[index].split(/\s+/)
    directives[index] = [...present, ...origins.filter((o) => !present.includes(o))].join(' ')
    return `${start}${directives.join('; ')}${end}`
  })
}

/** The plugin; see the comment at the top of this file. */
export function emulatorCsp(): Plugin {
  let origins: string[] | null = null
  return {
    name: 'gks:emulator-csp',
    apply: 'build',
    configResolved(config) {
      // config.env holds the VITE_ variables exactly as the app sees them in import.meta.env (shell and .env files).
      const flag = config.env.VITE_FIREBASE_EMULATORS
      if (typeof flag === 'string' && flag.trim() === '1') {
        const { auth, firestore } = emulatorOrigins(join(config.root, 'firebase.json'))
        origins = [auth, firestore]
      }
    },
    transformIndexHtml(html) {
      return origins ? allowInConnectSrc(html, origins) : html
    },
  }
}
