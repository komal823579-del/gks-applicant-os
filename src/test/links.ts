import { CHECKLIST_CATEGORIES, GKSU_2027_CHECKLIST } from '../content/gksu-2027/checklist'
import { DOCUMENT_GROUPS, DOCUMENT_GUIDE_SECTIONS, GKSU_2027_DOCUMENTS } from '../content/gksu-2027/documents'
import { AFTER_SELECTION } from '../content/guides/after-selection'
import { ARRIVAL } from '../content/guides/arrival'
import { GKS_101 } from '../content/guides/gks101'
import { LANGUAGE_DIFFERENCES } from '../content/language-differences'
import { ROADMAP } from '../content/roadmap'
import { SOURCES } from '../content/sources'
import { UNIVERSITIES } from '../content/universities'
import { DEPARTMENT_PROGRAMMES, ENGLISH_FILTERS, FIELD_IDS, REGION_IDS, TOPIK_FILTERS, UNIVERSITY_PROGRAMMES } from '../domain/explorer'

/** Every route the Phase 1 plan defines (docs/implementation-plan.md §5). */
export const PLANNED_ROUTES = new Set([
  '/',
  '/start',
  '/guide',
  '/gks-101',
  '/eligibility',
  '/tracks',
  '/timeline',
  '/apply',
  '/after-selection',
  '/arrival',
  '/prepare',
  '/roadmap',
  '/checklist',
  '/documents',
  '/expenses',
  '/writing',
  '/interview',
  '/universities',
  '/departments',
  '/more',
  '/updates',
  '/contacts',
  '/differences',
  '/sources',
  '/settings',
  '/about',
])

/** In-page anchors that content may link to, by page. */
const ANCHORS: Record<string, Set<string>> = {
  '/gks-101': new Set([...GKS_101.sections.map((s) => s.id), 'glossary']),
  '/checklist': new Set([...CHECKLIST_CATEGORIES.map((c) => c.id), ...GKSU_2027_CHECKLIST.map((i) => `item-${i.id}`)]),
  '/documents': new Set([...DOCUMENT_GROUPS.map((g) => g.id), ...DOCUMENT_GUIDE_SECTIONS.map((s) => s.id)]),
  '/roadmap': new Set(ROADMAP.map((s) => s.id)),
  '/sources': new Set(Object.keys(SOURCES)),
  '/contacts': new Set(['india', 'kec-india', 'embassy-india', 'niied', 'universities']),
  '/after-selection': new Set(AFTER_SELECTION.sections.map((s) => s.id)),
  '/arrival': new Set(ARRIVAL.sections.map((s) => s.id)),
  '/interview': new Set(['official', 'india']),
  '/writing': new Set(['form-2', 'form-3', 'official-rules', 'export']),
  '/differences': new Set(LANGUAGE_DIFFERENCES.map((d) => d.id)),
}

/** Query parameters a page understands, with the values it accepts. */
const UNIVERSITY_IDS = new Set(UNIVERSITIES.map((u) => u.id))
const QUERIES: Record<string, Record<string, Set<string>>> = {
  '/checklist': { stage: new Set(ROADMAP.map((s) => s.id)) },
  '/universities': { programme: new Set(UNIVERSITY_PROGRAMMES), region: new Set(REGION_IDS) },
  '/departments': {
    programme: new Set(DEPARTMENT_PROGRAMMES),
    field: new Set(FIELD_IDS),
    region: new Set(REGION_IDS),
    english: new Set(ENGLISH_FILTERS),
    topik: new Set(TOPIK_FILTERS),
    uni: UNIVERSITY_IDS,
  },
}

/** Detail pages: the parent path and the ids that exist under it. */
const DETAILS: Record<string, Set<string>> = {
  '/documents': new Set(GKSU_2027_DOCUMENTS.map((d) => d.id)),
  '/universities': UNIVERSITY_IDS,
}

/**
 * What is wrong with an internal link written in content: a route that is
 * not planned, a detail page or anchor that does not exist, or a query the
 * page does not understand. Empty when the link is valid.
 */
export function linkProblems(to: string): string[] {
  if (!to.startsWith('/')) return [`not an app path: ${to}`]
  const url = new URL(to, 'https://app.invalid')
  const path = url.pathname
  const problems: string[] = []
  const parent = Object.keys(DETAILS).find((p) => path.startsWith(`${p}/`))
  if (parent) {
    if (!DETAILS[parent].has(path.slice(parent.length + 1))) problems.push(`no detail page ${path}`)
  } else if (!PLANNED_ROUTES.has(path)) {
    problems.push(`route not planned: ${path}`)
  }
  for (const [key, value] of url.searchParams) {
    if (!QUERIES[path]?.[key]?.has(value)) problems.push(`${path} does not understand ?${key}=${value}`)
  }
  const hash = decodeURIComponent(url.hash.slice(1))
  if (hash && !ANCHORS[path]?.has(hash)) problems.push(`${path} has no anchor #${hash}`)
  return problems
}
