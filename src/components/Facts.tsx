import { Link } from 'react-router'
import { getSource } from '../content/sources'
import type { Fact, SourceId, Verification } from '../content/types'
import { Icon } from './Icon'
import { cx } from './cx'

export function VerifyBadge({ verification }: { verification: Verification }) {
  if (verification === 'confirmed') return null
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900 ring-1 ring-inset ring-amber-200"
      title="Found in one source only, or the source wording was unclear. Confirm in the official guideline."
    >
      <Icon name="alert" className="h-3 w-3" />
      Verify
    </span>
  )
}

export function SourceChips({ ids, className }: { ids: SourceId[]; className?: string }) {
  if (ids.length === 0) return null
  // Show each distinct short label once.
  const seen = new Set<string>()
  const unique = ids.map(getSource).filter((s) => (seen.has(s.short) ? false : (seen.add(s.short), true)))
  return (
    <span className={cx('flex flex-wrap items-center gap-1', className)}>
      <span className="sr-only">Sources:</span>
      {unique.map((s) => (
        <Link
          key={s.id}
          to={`/sources#${s.id}`}
          className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-200 hover:text-slate-900"
        >
          <Icon name="link" className="h-3 w-3" />
          {s.short}
        </Link>
      ))}
    </span>
  )
}

export function FactItem({ fact }: { fact: Fact }) {
  return (
    <li className="py-2.5 first:pt-0 last:pb-0">
      <p className="leading-relaxed text-slate-800">{fact.text}</p>
      {fact.note && <p className="mt-1 text-sm leading-relaxed text-slate-500">{fact.note}</p>}
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        <VerifyBadge verification={fact.verification} />
        <SourceChips ids={fact.sourceIds} />
      </div>
    </li>
  )
}

export function FactList({ facts, className }: { facts: Fact[]; className?: string }) {
  return (
    <ul className={cx('divide-y divide-slate-100', className)}>
      {facts.map((f) => (
        <FactItem key={f.text} fact={f} />
      ))}
    </ul>
  )
}
