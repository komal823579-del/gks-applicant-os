import type { ReactNode } from 'react'
import { cx } from '../../../components/cx'
import { Icon } from '../../../components/Icon'

/**
 * Controls the deadline forms need beyond those of My profile and the task forms: a time of day and a tick box. Same
 * look, and the same way of joining a hint and a problem to the control (aria-invalid, aria-describedby).
 */

const FIELD_CLASS =
  'min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200'
const INVALID_CLASS = 'border-rose-400 ring-2 ring-rose-300'

function describedBy(id: string, hint: unknown, problem: unknown): string | undefined {
  return [hint ? `${id}-hint` : null, problem ? `${id}-problem` : null].filter(Boolean).join(' ') || undefined
}

/** A time of day (HH:MM, 24-hour clock in the value); the browser shows its own time picker. Empty means none. */
export function TimeInput({
  id,
  name,
  label,
  value,
  onChange,
  hint,
  problem,
}: {
  id: string
  name: string
  label: string
  value: string
  onChange: (value: string) => void
  hint?: ReactNode
  problem?: string
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-medium text-slate-800">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={problem ? true : undefined}
        aria-describedby={describedBy(id, hint, problem)}
        className={cx(FIELD_CLASS, 'mt-1 block', problem && INVALID_CLASS)}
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
    </div>
  )
}

/** A tick box with its label beside it, the whole row tappable. */
export function CheckboxField({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: ReactNode; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-white px-3 py-2.5 text-sm ring-1 ring-inset ring-slate-200 hover:bg-slate-50">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="mt-0.5 h-4 w-4 shrink-0 accent-brand-700"
        />
        <span className="min-w-0">
          <span className="block font-medium text-slate-900">{label}</span>
          {hint && (
            <span id={`${id}-hint`} className="block text-xs text-slate-600">
              {hint}
            </span>
          )}
        </span>
      </label>
    </div>
  )
}
