import { Link } from 'react-router'
import { isAvailable } from '../app/nav'
import { Icon } from './Icon'

/** "What next" link at the end of a page (PRD §13.2); hidden while the target page is not built. */
export function NextStep({ to, label, description }: { to: string; label: string; description?: string }) {
  if (!isAvailable(to)) return null
  return (
    <Link
      to={to}
      className="flex min-h-16 items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-brand-900 hover:bg-brand-100"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium uppercase tracking-wide text-brand-700">Next</span>
        <span className="block font-semibold">{label}</span>
        {description && <span className="block text-sm text-brand-800">{description}</span>}
      </span>
      <Icon name="arrowRight" className="h-5 w-5 shrink-0" />
    </Link>
  )
}

/** "On this page" list of in-page links. */
export function PageIndex({ items }: { items: { id: string; label: string }[] }) {
  return (
    <nav aria-label="On this page" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-sm font-semibold text-slate-900">On this page</p>
      <ul className="mt-2 grid gap-x-4 sm:grid-cols-2">
        {items.map((i) => (
          <li key={i.id}>
            <Link to={{ hash: `#${i.id}` }} className="flex min-h-10 items-center gap-2 text-sm font-medium text-brand-700 hover:underline">
              <Icon name="chevronRight" className="h-4 w-4 text-slate-400" />
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
