import { Link, useLocation } from 'react-router'
import { cx } from '../../components/cx'
import { Icon, type IconName } from '../../components/Icon'

/**
 * The workspace's own tabs (PRD §20.2, grouped compactly for phones): shown at the top of every workspace page, as
 * one segmented bar. Pages of a tab (e.g. a task under My roadmap) mark that tab as current, as a router link does for
 * the pages under it.
 */
const WORKSPACE_TABS: { to: string; label: string; icon: IconName; also?: string[] }[] = [
  { to: '/workspace', label: 'Overview', icon: 'grid' },
  { to: '/workspace/roadmap', label: 'Roadmap', icon: 'route', also: ['/workspace/tasks'] },
  { to: '/workspace/universities', label: 'Universities', icon: 'school' },
  { to: '/workspace/profile', label: 'Profile', icon: 'user' },
]

const within = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`)

/** True when the tab stands for this page: the Overview only for itself, the others for their pages too. */
function isCurrent(tab: (typeof WORKSPACE_TABS)[number], pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  if (tab.to === '/workspace') return path === tab.to
  return [tab.to, ...(tab.also ?? [])].some((base) => within(path, base))
}

export function WorkspaceNav() {
  const { pathname } = useLocation()
  return (
    <nav aria-label="Workspace" className="-mx-1 overflow-x-auto px-1 py-0.5">
      <ul className="grid min-w-max grid-cols-4 gap-1 rounded-2xl max-[359px]:gap-0.5 bg-white p-1 shadow-sm shadow-slate-200/60 ring-1 ring-inset ring-slate-200 sm:min-w-0">
        {WORKSPACE_TABS.map((tab) => {
          const current = isCurrent(tab, pathname)
          return (
            <li key={tab.to} className="min-w-0">
              <Link
                to={tab.to}
                aria-current={current ? 'page' : undefined}
                className={cx(
                  'flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-xs font-semibold transition-colors motion-reduce:transition-none sm:min-h-11 sm:flex-row sm:gap-2 sm:text-sm max-[359px]:px-1 max-[359px]:text-[0.6875rem]',
                  current ? 'bg-brand-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                )}
              >
                <Icon name={tab.icon} className="h-5 w-5 shrink-0 sm:h-4 sm:w-4" />
                {tab.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
