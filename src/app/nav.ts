import type { IconName } from '../components/Icon'

/**
 * Navigation (PRD §8): the 18 suggested areas grouped into five sections so
 * the bar stays uncluttered. Only pages that exist are listed; sections with
 * no pages yet are hidden.
 */

export type SectionId = 'home' | 'guide' | 'prepare' | 'universities' | 'more'

export interface NavPage {
  to: string
  title: string
  description: string
  icon: IconName
}

export interface NavSection {
  id: SectionId
  label: string
  icon: IconName
  /** Where the section's tab goes. */
  to: string
  intro: string
  pages: NavPage[]
}

/**
 * Account features (Phase 2, docs/phase-2/stage-1-plan.md §2 "Switch"): only in builds with all four Firebase
 * settings, the same test as readFirebaseSettings in src/workspace/config.ts (trimmed, not empty). It is written out
 * on import.meta.env, not imported from that file: Vite puts the values in at build time, so a build without them
 * folds this to false and leaves out everything it guards. The account routes in routes.tsx use the same test.
 */
export const ACCOUNT_FEATURES = Boolean(
  import.meta.env.VITE_FIREBASE_API_KEY?.trim() &&
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() &&
    import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() &&
    import.meta.env.VITE_FIREBASE_APP_ID?.trim(),
)

export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'home',
    label: 'Home',
    icon: 'home',
    to: '/',
    intro: '',
    pages: [{ to: '/start', title: 'Start here', description: 'Pick your stage and see what to do next.', icon: 'flag' }],
  },
  {
    id: 'guide',
    label: 'Guide',
    icon: 'compass',
    to: '/guide',
    intro: 'Understand GKS: the rules, the two tracks and the dates, each with its official source.',
    pages: [
      { to: '/gks-101', title: 'GKS 101', description: 'What GKS is, what it pays for and how selection works.', icon: 'book' },
      { to: '/eligibility', title: 'Eligibility Guide', description: 'Compare your situation with the published rules.', icon: 'checkCircle' },
      { to: '/tracks', title: 'Embassy vs University Track', description: 'How the two ways to apply differ.', icon: 'scale' },
      { to: '/timeline', title: 'Timeline', description: 'Official dates in Korea time and your own, with past years as history.', icon: 'calendar' },
      { to: '/apply', title: 'Application guide', description: 'How applying works, step by step: the official rule and our advice, kept apart.', icon: 'map' },
      { to: '/after-selection', title: 'After selection', description: 'What selected scholars must do: final choice, documents, invitation letter, visa.', icon: 'check' },
      { to: '/arrival', title: 'Korea arrival', description: 'Official steps after landing (registration, insurance, emergency numbers) and practical tips.', icon: 'plane' },
    ],
  },
  {
    id: 'prepare',
    label: 'Prepare',
    icon: 'clipboard',
    to: '/prepare',
    intro: 'Plan and track your own preparation. Everything you mark is saved only on this device.',
    pages: [
      { to: '/roadmap', title: 'Roadmap', description: 'Ten stages from understanding GKS to arriving in Korea, and what comes next for you.', icon: 'route' },
      { to: '/checklist', title: 'Master Checklist', description: 'Everything to prepare, marked Required, Conditional or Needs verification.', icon: 'clipboard' },
      { to: '/documents', title: 'Document Guide', description: 'Each document: who issues it, original or copy, translation and apostille.', icon: 'doc' },
      { to: '/writing', title: 'Writing workspace', description: 'Draft your Personal Statement and Study Plan under the official form headings.', icon: 'pen' },
      { to: '/interview', title: 'Interview preparation', description: 'What the guideline says about interviews, practice questions and your notes.', icon: 'mic' },
      { to: '/expenses', title: 'Expense planner', description: 'Costs before and after selection, what GKS covers, and your own estimates.', icon: 'wallet' },
    ],
  },
  {
    id: 'universities',
    label: 'Universities',
    icon: 'school',
    to: '/universities',
    intro: 'Universities and departments in the official 2027 University Information files.',
    pages: [
      { to: '/universities', title: 'University Explorer', description: 'All 80 institutions: programmes, websites, GKS contacts and departments.', icon: 'school' },
      { to: '/departments', title: 'Department Explorer', description: 'Search 3,089 departments by name, field, region, language and TOPIK.', icon: 'search' },
    ],
  },
  {
    id: 'more',
    label: 'More',
    icon: 'more',
    to: '/more',
    intro: 'Contacts, sources, your data and information about this app.',
    pages: [
      { to: '/contacts', title: 'Contacts', description: 'KEC India, the embassy, NIIED and every university’s GKS office.', icon: 'phone' },
      { to: '/updates', title: 'Official updates', description: 'Dated official notices that matter to applicants, entered by hand.', icon: 'bell' },
      { to: '/differences', title: 'Korean vs English', description: 'Where NIIED’s Korean and English texts differ: both versions side by side.', icon: 'flag' },
      { to: '/sources', title: 'Source library', description: 'Every official source used, with links and the date checked.', icon: 'link' },
      ...(ACCOUNT_FEATURES
        ? [
            { to: '/workspace', title: 'My workspace', description: 'Your dashboard and GKS plan, kept in your account. Preview for testing.', icon: 'grid' as const },
            { to: '/account', title: 'Account', description: 'Sign in, create an account or sign out. Preview for testing.', icon: 'user' as const },
          ]
        : []),
      { to: '/settings', title: 'Your data and privacy', description: 'What is stored on this device; export, import or delete it.', icon: 'shield' },
      { to: '/about', title: 'About this app', description: 'Who made it, how information is checked, and how to report a problem.', icon: 'info' },
    ],
  },
]

/** Sections shown in the navigation bar: Home, and any section with at least one page. */
export const VISIBLE_SECTIONS = NAV_SECTIONS.filter((s) => s.id === 'home' || s.pages.length > 0)

const PAGE_PATHS = new Set(VISIBLE_SECTIONS.flatMap((s) => [s.to, ...s.pages.map((p) => p.to)]))

/** Pages with one detail page per entry, e.g. /documents/form-1. */
const DETAIL_PARENTS = ['/documents', '/universities']

/** Account pages reached by links, not listed in the navigation (only in builds with the account features). */
const HIDDEN_PAGES: { to: string; title: string; section: SectionId }[] = ACCOUNT_FEATURES
  ? [
      { to: '/privacy', title: 'Privacy notice', section: 'more' },
      { to: '/workspace/profile', title: 'My profile', section: 'more' },
      { to: '/workspace/roadmap', title: 'My roadmap', section: 'more' },
      { to: '/workspace/universities', title: 'My universities', section: 'more' },
      { to: '/workspace/documents', title: 'My documents', section: 'more' },
      { to: '/workspace/deadlines', title: 'My deadlines', section: 'more' },
      { to: '/workspace/reminders', title: 'Reminders', section: 'more' },
    ]
  : []

/** Hidden pages with one detail page per entry, e.g. /workspace/tasks/gksu-2027--elig-citizenship or /workspace/documents/gksu-2027--form-1. */
const HIDDEN_DETAIL_PAGES: { parent: string; title: string; section: SectionId }[] = ACCOUNT_FEATURES
  ? [
      { parent: '/workspace/tasks', title: 'Task', section: 'more' },
      { parent: '/workspace/documents', title: 'Document', section: 'more' },
      { parent: '/workspace/deadlines', title: 'Deadline', section: 'more' },
    ]
  : []

function hiddenPage(pathname: string) {
  return (
    HIDDEN_PAGES.find((p) => p.to === pathname) ??
    HIDDEN_DETAIL_PAGES.map((d) => ({ to: pathname, title: d.title, section: d.section, parent: d.parent })).find(
      (d) => pathname.startsWith(`${d.parent}/`) && /^[a-z0-9-]{1,80}$/.test(pathname.slice(d.parent.length + 1)),
    )
  )
}

/** True when the app has a page at this route (ignores ?queries and #fragments). */
export function isAvailable(to: string): boolean {
  const path = to.split(/[?#]/)[0]
  if (PAGE_PATHS.has(path) || hiddenPage(path)) return true
  return DETAIL_PARENTS.some((parent) => PAGE_PATHS.has(parent) && /^[a-z0-9-]+$/.test(path.slice(parent.length + 1)) && path.startsWith(`${parent}/`))
}

/** The section a path belongs to, for highlighting the navigation. */
export function sectionFor(pathname: string): SectionId {
  const hidden = hiddenPage(pathname)
  if (hidden) return hidden.section
  for (const s of NAV_SECTIONS) {
    if (s.id === 'home') continue
    if (pathname === s.to || pathname.startsWith(`${s.to}/`)) return s.id
    if (s.pages.some((p) => pathname === p.to || pathname.startsWith(`${p.to}/`))) return s.id
  }
  return 'home'
}

/** Page titles for document.title. */
export function titleFor(pathname: string): string | undefined {
  if (pathname === '/') return undefined
  const hidden = hiddenPage(pathname)
  if (hidden) return hidden.title
  const exact = NAV_SECTIONS.flatMap((s) => s.pages).find((p) => p.to === pathname)
  if (exact) return exact.title
  for (const s of NAV_SECTIONS) {
    if (pathname === s.to) return s.label
    const page = s.pages.find((p) => pathname === p.to || pathname.startsWith(`${p.to}/`))
    if (page) return page.title
  }
  return undefined
}
