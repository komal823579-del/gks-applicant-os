import { NavLink } from 'react-router'
import { cx } from '../../components/cx'
import { Icon, type IconName } from '../../components/Icon'

/**
 * The workspace's own tabs (PRD §20.2, grouped compactly for phones): shown at the top of every workspace page.
 * Pages of a tab (e.g. a task under My roadmap) mark that tab as current.
 */
export const WORKSPACE_TABS: { to: string; label: string; icon: IconName; also?: string[] }[] = [
  { to: '/workspace', label: 'Overview', icon: 'grid' },
  { to: '/workspace/roadmap', label: 'Roadmap', icon: 'route', also: ['/workspace/tasks'] },
  { to: '/workspace/universities', label: 'Universities', icon: 'school' },
  { to: '/workspace/profile', label: 'Profile', icon: 'user' },
]

export function WorkspaceNav() {
  return (
    <nav aria-label="Workspace" className="-mx-1 overflow-x-auto px-1">
      <ul className="flex gap-2">
        {WORKSPACE_TABS.map((tab) => (
          <li key={tab.to} className="shrink-0">
            <NavLink
              to={tab.to}
              end={tab.to === '/workspace'}
              className={({ isActive }) =>
                cx(
                  'flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold',
                  isActive ? 'bg-brand-700 text-white' : 'bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50',
                )
              }
            >
              <Icon name={tab.icon} className="h-4 w-4" />
              {tab.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
