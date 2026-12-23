import type { ReactNode } from 'react'
import { cx } from '../../../components/cx'
import { Icon } from '../../../components/Icon'
import type { Option } from '../profile/fields'

/**
 * Controls the task forms need beyond those of My profile (src/workspace/pages/profile/fields.tsx): longer text with a
 * count of characters, and a list with no empty choice. Same look and the same way of joining a hint and a problem to
 * the control (aria-invalid, aria-describedby).
 */

const FIELD_CLASS =
  'w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200'
const INVALID_CLASS = 'border-rose-400 ring-2 ring-rose-300'

interface Props {
  id: string
  name: string
  label: string
  value: string
  onChange: (value: string) => void
  hint?: ReactNode
  problem?: string
}

function ids(id: string, ...parts: (string | false | undefined)[]): string | undefined {
  return parts.filter(Boolean).map((p) => `${id}-${p}`).join(' ') || undefined
}

function Problem({ id, problem }: { id: string; problem?: string }) {
  if (!problem) return null
  return (
    <p id={`${id}-problem`} className="mt-1 flex items-start gap-1.5 text-sm font-medium text-rose-700">
      <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{problem}</span>
    </p>
  )
}

/** Text over several lines, with the number of characters used out of the most allowed. */
export function TextArea({ id, name, label, value, onChange, hint, problem, maxLength, rows = 4 }: Props & { maxLength: number; rows?: number }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-medium text-slate-800">
        {label}
      </label>
      <textarea
        id={id}
        name={name}
        value={value}
        rows={rows}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={problem ? true : undefined}
        aria-describedby={ids(id, hint ? 'hint' : false, 'count', problem ? 'problem' : false)}
        className={cx(FIELD_CLASS, 'mt-1 block py-2', problem && INVALID_CLASS)}
      />
      <div className="mt-1 flex flex-wrap items-start justify-between gap-x-3 text-sm text-slate-600">
        {hint ? <p id={`${id}-hint`}>{hint}</p> : <span />}
        <p id={`${id}-count`} className="tabular-nums">
          {value.length} of {maxLength} characters
        </p>
      </div>
      <Problem id={id} problem={problem} />
    </div>
  )
}

/** A native list where one choice is always made (no "Not chosen"). */
export function PlainSelect({ id, name, label, value, onChange, hint, problem, options }: Props & { options: readonly Option[] }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-medium text-slate-800">
        {label}
      </label>
      <select
        id={id}
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={problem ? true : undefined}
        aria-describedby={ids(id, hint ? 'hint' : false, problem ? 'problem' : false)}
        className={cx(FIELD_CLASS, 'mt-1 min-h-11', problem && INVALID_CLASS)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-slate-600">
          {hint}
        </p>
      )}
      <Problem id={id} problem={problem} />
    </div>
  )
}
