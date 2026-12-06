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
    ],
  },
  {
    id: 'prepare',
    label: 'Prepare',
    icon: 'clipboard',
    to: '/prepare',
    intro: 'Plan and track your own preparation. Everything you mark is saved only on this device.',
    pages: [],
  },
  {
    id: 'universities',
    label: 'Universities',
    icon: 'school',
    to: '/universities',
    intro: '',
    pages: [],
  },
  {
    id: 'more',
    label: 'More',
    icon: 'more',
    to: '/more',
    intro: 'Sources, your data and information about this app.',
    pages: [
      { to: '/sources', title: 'Source library', description: 'Every official source used, with links and the date checked.', icon: 'link' },
      { to: '/settings', title: 'Your data and privacy', description: 'What is stored on this device; export, import or delete it.', icon: 'shield' },
      { to: '/about', title: 'About this app', description: 'Who made it, how information is checked, and how to report a problem.', icon: 'info' },
    ],
  },
]

/** Sections shown in the navigation bar: Home, and any section with at least one page. */
export const VISIBLE_SECTIONS = NAV_SECTIONS.filter((s) => s.id === 'home' || s.pages.length > 0)

const PAGE_PATHS = new Set(VISIBLE_SECTIONS.flatMap((s) => [s.to, ...s.pages.map((p) => p.to)]))

/** True when the app has a page at this route (ignores #fragments). */
export function isAvailable(to: string): boolean {
  return PAGE_PATHS.has(to.split('#')[0])
}

/** The section a path belongs to, for highlighting the navigation. */
export function sectionFor(pathname: string): SectionId {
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
  for (const s of NAV_SECTIONS) {
    if (pathname === s.to) return s.label
    const page = s.pages.find((p) => pathname === p.to || pathname.startsWith(`${p.to}/`))
    if (page) return page.title
  }
  return undefined
}
