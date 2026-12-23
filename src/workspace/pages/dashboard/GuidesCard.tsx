import { Link } from 'react-router'
import { isAvailable, NAV_SECTIONS, type NavPage } from '../../../app/nav'
import { Icon } from '../../../components/Icon'
import { IconBadge, WorkspaceCard } from '../../ui/parts'

/** Phase 1 tools to continue in, named as in the navigation so the two stay the same. */
const GUIDE_PATHS = ['/timeline', '/checklist', '/documents', '/universities', '/eligibility']

/** "Continue in the guides": the Phase 1 tools as an icon grid (D21). */
export function GuidesCard() {
  const pages = NAV_SECTIONS.flatMap((s) => s.pages)
  const guides = GUIDE_PATHS.flatMap((to) => pages.find((p) => p.to === to) ?? []).filter((p: NavPage) => isAvailable(p.to))
  return (
    <WorkspaceCard icon="book" title="Continue in the guides" className="@container">
      <ul className="grid grid-cols-3 gap-2 @lg:grid-cols-5">
        {guides.map((p) => (
          <li key={p.to}>
            <Link
              to={p.to}
              className="flex h-full min-h-24 flex-col items-center gap-2 rounded-xl px-1.5 pt-3 pb-2.5 text-center ring-1 ring-slate-200 ring-inset transition-colors hover:bg-brand-50/60 hover:ring-brand-200 motion-reduce:transition-none"
            >
              <IconBadge icon={p.icon} />
              <span className="text-xs leading-snug font-semibold break-words text-slate-800">{p.title}</span>
            </Link>
          </li>
        ))}
      </ul>
      {/* True until Stage 6 moves these marks into the account. */}
      <p className="flex items-start gap-2 text-sm text-slate-600">
        <Icon name="phone" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
        <span>Your checklist and document marks are still saved only on this device.</span>
      </p>
    </WorkspaceCard>
  )
}
