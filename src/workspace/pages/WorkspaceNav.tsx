import { Link, useLocation } from 'react-router'
import { cx } from '../../components/cx'
import { Icon, type IconName } from '../../components/Icon'

/**
 * The workspace's own tabs (PRD §20.2, grouped compactly for phones): shown at the top of every workspace page, as
 * one segmented block: two rows of three on phones and tablets, one row of six on wide screens, so every tab stays
 * in view without scrolling sideways. Pages of a tab (e.g. a task under My roadmap) mark that tab as current, as a router link does for
 * the pages under it.
 */
const WORKSPACE_TABS: { to: string; label: string; icon: IconName; also?: string[] }[] = [
  { to: '/workspace', label: 'Overview', icon: 'grid', also: ['/workspace/reminders'] },
  { to: '/workspace/roadmap', label: 'Roadmap', icon: 'route', also: ['/workspace/tasks'] },
  { to: '/workspace/documents', label: 'Documents', icon: 'doc' },
  { to: '/workspace/deadlines', label: 'Deadlines', icon: 'calendar' },
  { to: '/workspace/universities', label: 'Universities', icon: 'school' },
  { to: '/workspace/profile', label: 'Profile', icon: 'user' },
]

const within = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`)

/** True when the tab stands for this page: the Overview only for itself, the others for their pages too. */
function isCurrent(tab: (typeof WORKSPACE_TABS)[number], pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  if (tab.to === '/workspace') return path === tab.to || (tab.also ?? []).some((base) => within(path, base))
  return [tab.to, ...(tab.also ?? [])].some((base) => within(path, base))
}

export function WorkspaceNav() {
  const { pathname } = useLocation()
  return (
    <nav aria-label="Workspace" className="py-0.5">
      <ul className="grid grid-cols-3 gap-1 rounded-2xl bg-white p-1 shadow-sm shadow-slate-200/60 ring-1 ring-inset ring-slate-200 lg:grid-cols-6">
        {WORKSPACE_TABS.map((tab) => {
          const current = isCurrent(tab, pathname)
          return (
            <li key={tab.to} className="min-w-0">
              <Link
                to={tab.to}
                aria-current={current ? 'page' : undefined}
                className={cx(
                  'flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-1.5 text-xs font-semibold transition-colors motion-reduce:transition-none sm:gap-2 sm:text-sm max-[359px]:gap-1 max-[359px]:text-[0.6875rem]',
                  current ? 'bg-brand-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                )}
              >
                <Icon name={tab.icon} className="h-4 w-4 shrink-0 max-[359px]:h-3.5 max-[359px]:w-3.5" />
                <span className="min-w-0 truncate">{tab.label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
