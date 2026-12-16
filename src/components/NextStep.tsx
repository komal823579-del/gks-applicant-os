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

/** "On this page": in-page links as a row of chips that scrolls sideways on a phone. */
export function PageIndex({ items }: { items: { id: string; label: string }[] }) {
  return (
    <nav aria-label="On this page" className="-mx-4 sm:mx-0">
      <ul className="flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:px-0">
        {items.map((i) => (
          <li key={i.id} className="shrink-0">
            <Link
              to={{ hash: `#${i.id}` }}
              className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full bg-white px-3.5 text-sm font-medium text-brand-800 shadow-sm ring-1 ring-inset ring-slate-200 hover:bg-brand-50"
            >
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
