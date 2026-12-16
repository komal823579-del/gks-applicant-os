/**
 * Results of opening every department web address of the 2027 University
 * Information files (scripts/research/summarize_link_checks.py). Only the
 * addresses that did not open are listed; the report with every address is
 * docs/research/data/gksu-2027-link-checks.md. Loaded with the departments.
 */

import linkChecksUrl from './data/gksu-2027-link-checks.json?url'
import { fetchJson } from './fetchJson'

export type LinkProblem =
  | 'not-found'
  | 'gone'
  | 'blocked'
  | 'bad-request'
  | 'server-error'
  | 'certificate'
  | 'no-answer'
  | 'reset'
  | 'no-such-host'
  | 'gateway'
  | 'other'

export interface LinkCheckData {
  /** YYYY-MM-DD */
  checked: string
  addresses: number
  opened: number
  problems: Record<string, LinkProblem>
}

/** Problems that mean the page or host itself is missing, not just unreachable from our network. */
const MISSING: ReadonlySet<LinkProblem> = new Set(['not-found', 'gone', 'no-such-host'])

export function isMissing(problem: LinkProblem): boolean {
  return MISSING.has(problem)
}

const RESULT: Record<LinkProblem, string> = {
  'not-found': 'the page was not found (error 404)',
  gone: 'the page has been removed (error 410)',
  'no-such-host': 'this web address does not exist as printed',
  blocked: 'the site refused access (error 403)',
  'bad-request': 'the site rejected the request (error 400)',
  'server-error': 'the site had a server error',
  certificate: 'its security certificate could not be checked from our network',
  'no-answer': 'it did not answer in time',
  reset: 'the connection was cut off',
  gateway: 'our network could not reach it',
  other: 'it could not be opened',
}

/** One sentence for an applicant: what happened and what to do. */
export function problemText(problem: LinkProblem): string {
  return isMissing(problem)
    ? `When we checked, ${RESULT[problem]}. The address in the university’s file may be out of date: look for the department on the university’s main website.`
    : `When we checked, ${RESULT[problem]}. Some Korean university sites do not open from every network; it may still open for you.`
}

let loaded: LinkCheckData | null = null
let pending: Promise<LinkCheckData> | null = null

/** Loads the link-check results once; a failed load can be retried. */
export function loadLinkChecks(): Promise<LinkCheckData> {
  if (loaded) return Promise.resolve(loaded)
  pending ??= fetchJson<LinkCheckData>(linkChecksUrl).then(
    (data) => {
      loaded = data
      return loaded
    },
    (error: unknown) => {
      pending = null
      throw error
    },
  )
  return pending
}
