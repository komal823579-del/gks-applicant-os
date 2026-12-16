import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { cx } from './cx'
import { Icon, type IconName } from './Icon'
import { Sources } from './trust'
import type { SourceId } from '../content/model'
import { TONES, type Tone } from './tones'
import type { FoldCount } from './foldCounts'

/**
 * Building blocks that keep long pages short on a phone: sections fold to a
 * single line, notices to their title, and key numbers stand out as tiles.
 * Nothing is removed: every official statement and its source is one tap away,
 * a #link to a section opens it (see Layout), and "Open all" shows everything.
 */

const COUNT_TONES: Record<NonNullable<FoldCount['tone']>, string> = {
  official: 'bg-brand-50 text-brand-800',
  advice: 'bg-emerald-50 text-emerald-800',
  warn: 'bg-amber-50 text-amber-900',
  neutral: 'bg-slate-100 text-slate-700',
}

/**
 * A page section that folds to one line: an optional step number or icon, the
 * title (a real heading, so the page outline stays intact), a one-line hint and
 * what the section holds. Closed unless `open`; a #link to `id` (the section)
 * opens it, as does a #link to anything inside it.
 */
export function Fold({
  id,
  title,
  hint,
  counts,
  number,
  icon,
  open,
  level = 2,
  meta,
  children,
  className,
}: {
  id: string
  title: ReactNode
  hint?: ReactNode
  counts?: FoldCount[]
  number?: number
  icon?: IconName
  open?: boolean
  level?: 2 | 3
  /** Shown under the counts, inside the folded line (e.g. a progress bar). */
  meta?: ReactNode
  children: ReactNode
  className?: string
}) {
  const Heading = level === 2 ? 'h2' : 'h3'
  const shown = counts?.filter((c) => c.label)
  return (
    <section id={id} className={cx('scroll-mt-20', className)}>
    <details data-fold="" open={open} className="group/fold rounded-2xl border border-slate-200 bg-white shadow-sm">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
        {number !== undefined ? (
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-700 text-sm font-bold text-white" aria-hidden="true">
            {number}
          </span>
        ) : (
          icon && (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700" aria-hidden="true">
              <Icon name={icon} className="h-5 w-5" />
            </span>
          )
        )}
        <span className="min-w-0 flex-1">
          <Heading className="text-base font-semibold leading-snug text-slate-900">
            {number !== undefined && <span className="sr-only">Step {number}: </span>}
            {title}
          </Heading>
          {hint && <span className="mt-0.5 block text-sm leading-snug text-slate-600">{hint}</span>}
          {shown && shown.length > 0 && (
            <span className="mt-1.5 flex flex-wrap gap-1">
              {shown.map((c) => (
                <span key={c.label} className={cx('rounded-full px-2 py-0.5 text-xs font-medium', COUNT_TONES[c.tone ?? 'neutral'])}>
                  {c.label}
                </span>
              ))}
            </span>
          )}
          {meta}
        </span>
        <Icon name="chevronDown" className="h-5 w-5 shrink-0 text-slate-400 transition group-open/fold:rotate-180" />
      </summary>
      <div className="space-y-4 border-t border-slate-100 px-4 pb-4 pt-3">{children}</div>
    </details>
    </section>
  )
}

/** Opens or closes every folded section of the page. */
export function FoldAll({ className }: { className?: string }) {
  const set = (open: boolean) => {
    document.querySelectorAll<HTMLDetailsElement>('main details[data-fold]').forEach((d) => {
      d.open = open
    })
  }
  return (
    <div className={cx('flex items-center justify-end gap-1 text-sm', className)}>
      <button type="button" onClick={() => set(true)} className="min-h-10 rounded-lg px-2 font-medium text-brand-700 hover:bg-brand-50">
        Open all
      </button>
      <span aria-hidden="true" className="text-slate-300">
        |
      </span>
      <button type="button" onClick={() => set(false)} className="min-h-10 rounded-lg px-2 font-medium text-brand-700 hover:bg-brand-50">
        Close all
      </button>
    </div>
  )
}

/** One notice in a HeadsUp list: the title is always visible, the rest one tap away. */
export interface HeadsUpItem {
  key: string
  title: ReactNode
  icon?: IconName
  tone?: Tone
  children: ReactNode
}

/**
 * Notices that would otherwise stack up as tall boxes at the top of a page,
 * shown as one compact list. Each title is the message in short; tapping it
 * shows the full notice and its sources.
 */
export function HeadsUp({ items, label = 'Before you read' }: { items: HeadsUpItem[]; label?: string }) {
  if (!items.length) return null
  return (
    <aside aria-label={label} className="overflow-hidden rounded-2xl border border-amber-200 bg-amber-50/60">
      <ul className="divide-y divide-amber-200/70">
        {items.map((i) => (
          <li key={i.key}>
            <details className="group/hu">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-3 py-2 text-sm hover:bg-amber-100/60 [&::-webkit-details-marker]:hidden">
                <span className={cx('grid h-7 w-7 shrink-0 place-items-center rounded-full ring-1 ring-inset', TONES[i.tone ?? 'warn'])} aria-hidden="true">
                  <Icon name={i.icon ?? 'alert'} className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1 font-semibold leading-snug text-amber-950">{i.title}</span>
                <Icon name="chevronDown" className="h-4 w-4 shrink-0 text-amber-800 transition group-open/hu:rotate-180" />
              </summary>
              <div className="px-3 pb-3 pl-12 text-sm leading-relaxed text-amber-950">{i.children}</div>
            </details>
          </li>
        ))}
      </ul>
    </aside>
  )
}

/** A key number or fact as a tile. */
export interface KeyFact {
  value: ReactNode
  label: ReactNode
  icon?: IconName
  to?: string
}

/** Key numbers as tiles, with the year and sources they share underneath. */
export function KeyFacts({ facts, label, note, sourceIds, className }: { facts: KeyFact[]; label: string; note?: ReactNode; sourceIds: SourceId[]; className?: string }) {
  return (
    <section aria-label={label} className={className}>
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {facts.map((f, i) => {
          const body = (
            <>
              {f.icon && <Icon name={f.icon} className="mb-1 h-5 w-5 text-brand-600" />}
              <span className="block text-lg font-bold leading-tight tracking-tight text-brand-900">{f.value}</span>
              <span className="mt-1 block text-sm leading-snug text-slate-700">{f.label}</span>
            </>
          )
          return (
            <li key={i} className="rounded-2xl border border-brand-100 bg-gradient-to-br from-white to-brand-50/60 shadow-sm">
              {f.to ? (
                <Link to={f.to} className="block h-full rounded-2xl p-3 hover:bg-brand-50">
                  {body}
                </Link>
              ) : (
                <div className="p-3">{body}</div>
              )}
            </li>
          )
        })}
      </ul>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-600">
        {note && <span>{note}</span>}
        <Sources ids={sourceIds} className="mt-0" />
      </div>
    </section>
  )
}

/** A paragraph cut to a few lines, with a button to show the rest. Short texts are shown whole. */
export function MoreText({ text, className, limit = 200 }: { text: string; className?: string; limit?: number }) {
  const [open, setOpen] = useState(false)
  const long = text.length > limit
  return (
    <div>
      <p className={cx(className, long && !open && 'line-clamp-3')}>{text}</p>
      {long && (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-9 text-sm font-medium text-brand-700 hover:underline">
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  )
}
