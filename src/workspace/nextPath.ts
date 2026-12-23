import { isAvailable } from '../app/nav'

/**
 * Where to go after signing in (PRD §19.2: "after sign-in return to selected university"). Links to the account page
 * carry the page to come back to as `?next=`, e.g. /account?next=%2Funiversities%2Fajou.
 *
 * Only a page of this app is accepted: a path that starts with one "/" (never "//" or "/\", which browsers read as
 * another site), with no control characters, at most 300 characters long, and whose path part is a page the app has.
 * Anything else is ignored and the dashboard opens, as before.
 */
export const NEXT_PARAM = 'next'
const MAX_NEXT = 300

export function safeNextPath(value: string | null | undefined): string | null {
  if (!value || value.length > MAX_NEXT) return null
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null
  // Control characters (including tabs and line breaks, which URL parsing removes) and backslashes.
  // oxlint-disable-next-line no-control-regex -- refusing control characters is the point
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return null
  let url: URL
  try {
    url = new URL(value, 'https://app.invalid')
  } catch {
    return null
  }
  if (url.origin !== 'https://app.invalid') return null
  if (!isAvailable(url.pathname)) return null
  return `${url.pathname}${url.search}${url.hash}`
}

/** The account page's address with a page to come back to, e.g. accountPath('/universities/ajou'). */
export function accountPath(next?: string | null, mode?: 'create'): string {
  const params = new URLSearchParams()
  if (mode) params.set('mode', mode)
  const safe = safeNextPath(next)
  if (safe) params.set(NEXT_PARAM, safe)
  const query = params.toString()
  return query ? `/account?${query}` : '/account'
}
