import { Link } from 'react-router'
import { DIFFERENCE_KIND_LABELS, languageDifference } from '../content/language-differences'
import { Icon } from './Icon'

/**
 * A small flag on a statement whose Korean and English texts differ. The statement itself says
 * what the Korean original says; the flag leads to both versions on the Korean vs English page.
 */
export function LanguageFlag({ id }: { id?: string }) {
  const d = id ? languageDifference(id) : undefined
  if (!d) return null
  return (
    <Link
      to={`/differences#${d.id}`}
      className="inline-flex min-h-7 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900 ring-1 ring-amber-300 ring-inset hover:bg-amber-100"
    >
      <Icon name="flag" className="h-3 w-3" />
      {d.kind === 'different' ? 'Korean and English differ' : DIFFERENCE_KIND_LABELS[d.kind]}
      <span className="sr-only">: see both versions</span>
    </Link>
  )
}
