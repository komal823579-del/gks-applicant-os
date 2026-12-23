import { useId, type ReactNode } from 'react'
import { Link } from 'react-router'
import { cx } from './cx'
import { Icon, type IconName } from './Icon'
import { TONES, type Tone } from './tones'

export type { Tone } from './tones'

export function Card({ children, className, as: Tag = 'section' }: { children: ReactNode; className?: string; as?: 'section' | 'div' | 'article' | 'li' }) {
  return <Tag className={cx('rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5', className)}>{children}</Tag>
}

export function PageHeader({
  title,
  intro,
  back,
  meta,
}: {
  title: string
  intro?: ReactNode
  back?: { to: string; label: string }
  /** Year label, last-checked date and similar, shown under the title. */
  meta?: ReactNode
}) {
  return (
    <header className="mb-5">
      {back && (
        <Link to={back.to} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
          <Icon name="arrowLeft" className="h-4 w-4" />
          {back.label}
        </Link>
      )}
      <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
      {meta && <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">{meta}</div>}
      {intro && <div className="mt-3 text-base leading-relaxed text-slate-600">{intro}</div>}
    </header>
  )
}

export function SectionTitle({ children, id, className }: { children: ReactNode; id?: string; className?: string }) {
  return (
    <h2 id={id} className={cx('mb-3 scroll-mt-20 text-lg font-semibold text-slate-900', className)}>
      {children}
    </h2>
  )
}


export function Badge({ children, tone = 'neutral', className, title }: { children: ReactNode; tone?: Tone; className?: string; title?: string }) {
  return (
    <span title={title} className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', TONES[tone], className)}>
      {children}
    </span>
  )
}

export function Callout({ tone = 'brand', icon = 'info', title, children }: { tone?: Tone; icon?: IconName; title?: ReactNode; children?: ReactNode }) {
  return (
    <div className={cx('flex gap-3 rounded-xl p-3 text-sm ring-1 ring-inset', TONES[tone])} role="note">
      <Icon name={icon} className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="min-w-0 leading-relaxed">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cx(title ? 'mt-0.5' : undefined)}>{children}</div>}
      </div>
    </div>
  )
}

export function ExternalLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cx('inline-flex items-center gap-1 font-medium text-brand-700 underline-offset-2 hover:underline', className)}>
      <span>{children}</span>
      <Icon name="external" className="h-3.5 w-3.5 shrink-0" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}

export function LinkRow({ to, icon, title, description }: { to: string; icon: IconName; title: string; description?: string }) {
  return (
    <Link to={to} className="flex min-h-14 items-center gap-3 rounded-xl px-2 py-3 hover:bg-slate-50">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
        <Icon name={icon} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-slate-900">{title}</span>
        {description && <span className="block text-sm text-slate-500">{description}</span>}
      </span>
      <Icon name="chevronRight" className="h-5 w-5 shrink-0 text-slate-400" />
    </Link>
  )
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex w-full rounded-xl bg-slate-100 p-1 sm:w-auto">
      {options.map((o) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(o.value)}
            className={cx(
              'min-h-10 flex-1 rounded-lg px-3 text-sm font-medium transition sm:flex-none',
              selected ? 'bg-white text-brand-800 shadow-sm' : 'text-slate-600 hover:text-slate-900',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  type = 'button',
  className,
  disabled,
  label,
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
  type?: 'button' | 'submit'
  className?: string
  disabled?: boolean
  /** The button's full accessible name when the visible text is short, e.g. "Save: Ajou University". */
  label?: string
}) {
  const styles = {
    primary: 'bg-brand-700 text-white hover:bg-brand-800',
    secondary: 'bg-white text-slate-800 ring-1 ring-inset ring-slate-300 hover:bg-slate-50',
    danger: 'bg-white text-rose-700 ring-1 ring-inset ring-rose-300 hover:bg-rose-50',
    ghost: 'text-brand-700 hover:bg-brand-50',
  }[variant]
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cx('inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:opacity-50', styles, className)}
    >
      {children}
    </button>
  )
}

export function ButtonLink({ to, children, variant = 'primary', className }: { to: string; children: ReactNode; variant?: 'primary' | 'secondary'; className?: string }) {
  const styles = variant === 'primary' ? 'bg-brand-700 text-white hover:bg-brand-800' : 'bg-white text-slate-800 ring-1 ring-inset ring-slate-300 hover:bg-slate-50'
  return (
    <Link to={to} className={cx('inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition', styles, className)}>
      {children}
    </Link>
  )
}

export interface Choice<T extends string> {
  value: T
  label: string
  hint?: string
}

/** Accessible single-choice question: a fieldset of native radio buttons. */
export function ChoiceGroup<T extends string>({
  legend,
  description,
  value,
  options,
  onChange,
  columns = 1,
}: {
  legend: string
  description?: ReactNode
  value: T | undefined
  options: Choice<T>[]
  onChange: (v: T) => void
  columns?: 1 | 2
}) {
  const name = useId()
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold text-slate-900">{legend}</legend>
      {description && <div className="mt-1 text-sm text-slate-600">{description}</div>}
      <div className={cx('mt-2 grid gap-2', columns === 2 && 'sm:grid-cols-2')}>
        {options.map((o) => {
          const checked = o.value === value
          return (
            <label
              key={o.value}
              className={cx(
                'flex min-h-11 cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-sm ring-1 ring-inset transition',
                checked ? 'bg-brand-50 ring-brand-300' : 'bg-white ring-slate-200 hover:bg-slate-50',
              )}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={checked}
                onChange={() => onChange(o.value)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-brand-700"
              />
              <span className="min-w-0">
                <span className="block font-medium text-slate-900">{o.label}</span>
                {o.hint && <span className="block text-xs text-slate-600">{o.hint}</span>}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/** A short list of definition-style rows (label → value). */
export function KeyValue({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-slate-100">
      {rows.map((r) => (
        <div key={r.label} className="grid gap-1 py-2 sm:grid-cols-[12rem_1fr] sm:gap-4">
          <dt className="text-sm font-medium text-slate-500">{r.label}</dt>
          <dd className="text-sm text-slate-900">{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}

const fieldClass =
  'mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200'

/** A labelled search box. */
export function SearchField({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-800">
        {label}
      </label>
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={fieldClass}
        autoComplete="off"
        enterKeyHint="search"
      />
    </div>
  )
}

/** A labelled native select, which phones show as their own picker. */
export function SelectField<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  hint,
}: {
  id: string
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  hint?: string
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-800">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)} className={fieldClass} aria-describedby={hint ? `${id}-hint` : undefined}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">
          {hint}
        </p>
      )}
    </div>
  )
}
