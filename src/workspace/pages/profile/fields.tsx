import type { ReactNode } from 'react'
import { cx } from '../../../components/cx'
import { DateSelect } from '../../../components/DateSelect'
import { Icon } from '../../../components/Icon'

/**
 * Labelled controls for the My profile page. Each has an optional hint and shows its problem under it, joined to the
 * control with aria-invalid and aria-describedby, so screen readers read the label, the hint and the problem together.
 * The control's name is the profile field, which lets the page move focus to the first control with a problem.
 */

const FIELD_CLASS =
  'min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200'
const INVALID_CLASS = 'border-rose-400 ring-2 ring-rose-300'

interface FieldProps {
  id: string
  name: string
  label: string
  value: string
  onChange: (value: string) => void
  hint?: ReactNode
  problem?: string
  /** Shown under the hint, such as a link to a guide. */
  after?: ReactNode
}

function describedBy(id: string, hint: unknown, problem: unknown): string | undefined {
  return [hint ? `${id}-hint` : null, problem ? `${id}-problem` : null].filter(Boolean).join(' ') || undefined
}

function Field({ id, label, hint, problem, after, children }: Pick<FieldProps, 'id' | 'label' | 'hint' | 'problem' | 'after'> & { children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-medium text-slate-800">
        {label}
      </label>
      <div className="mt-1">{children}</div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-slate-600">
          {hint}
        </p>
      )}
      {problem && (
        <p id={`${id}-problem`} className="mt-1 flex items-start gap-1.5 text-sm font-medium text-rose-700">
          <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{problem}</span>
        </p>
      )}
      {after}
    </div>
  )
}

export interface Option {
  value: string
  label: string
}

/** A native select (phones show their own picker). The first option, "Not chosen", stands for an empty detail. */
export function SelectInput({ options, ...props }: FieldProps & { options: readonly Option[] }) {
  const { id, name, value, onChange, hint, problem } = props
  // A stored value missing from the list still shows, so the page never pretends it is empty.
  const shown = value === '' || options.some((o) => o.value === value) ? options : [...options, { value, label: value }]
  return (
    <Field {...props}>
      <select
        id={id}
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={problem ? true : undefined}
        aria-describedby={describedBy(id, hint, problem)}
        className={cx(FIELD_CLASS, problem && INVALID_CLASS)}
      >
        <option value="">Not chosen</option>
        {shown.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

/** A one-line text box. */
export function TextInput({ maxLength, autoComplete, ...props }: FieldProps & { maxLength: number; autoComplete?: string }) {
  const { id, name, value, onChange, hint, problem } = props
  return (
    <Field {...props}>
      <input
        id={id}
        name={name}
        type="text"
        value={value}
        maxLength={maxLength}
        autoComplete={autoComplete ?? 'off'}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={problem ? true : undefined}
        aria-describedby={describedBy(id, hint, problem)}
        className={cx(FIELD_CLASS, problem && INVALID_CLASS)}
      />
    </Field>
  )
}

/** A date, written YYYY-MM-DD in the value; the browser shows its own date picker. */
export function DateInput(props: FieldProps) {
  const { id, name, value, onChange, hint, problem } = props
  return (
    <Field {...props}>
      <input
        id={id}
        name={name}
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={problem ? true : undefined}
        aria-describedby={describedBy(id, hint, problem)}
        className={cx(FIELD_CLASS, 'block', problem && INVALID_CLASS)}
      />
    </Field>
  )
}

/**
 * A date picked from Day, Month and Year lists (src/components/DateSelect.tsx), for dates that may be years from
 * today. A fieldset names the three lists together; the Day list carries the field's name for focus.
 */
export function DateSelectInput({ years, yearOrder, ...props }: FieldProps & { years: { from: number; to: number }; yearOrder?: 'newest-first' | 'oldest-first' }) {
  const { id, name, label, value, onChange, hint, problem, after } = props
  return (
    <fieldset className="min-w-0">
      <legend className="block text-sm font-medium text-slate-800">{label}</legend>
      <DateSelect
        id={id}
        name={name}
        value={value}
        onChange={(v) => onChange(v)}
        years={years}
        yearOrder={yearOrder}
        invalid={Boolean(problem)}
        describedBy={describedBy(id, hint, problem)}
        className="mt-1"
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-slate-600">
          {hint}
        </p>
      )}
      {problem && (
        <p id={`${id}-problem`} className="mt-1 flex items-start gap-1.5 text-sm font-medium text-rose-700">
          <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{problem}</span>
        </p>
      )}
      {after}
    </fieldset>
  )
}
