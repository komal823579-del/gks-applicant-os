import { useId } from 'react'
import type { ChecklistRequirement } from '../content/model'
import { PROGRESS_STATUSES, type ProgressStatus } from '../storage/schema'
import { cx } from './cx'
import { PROGRESS_LABELS, REQUIREMENT_HINTS, REQUIREMENT_LABELS, REQUIREMENT_TONES } from './labels'
import { Badge } from './ui'

export function RequirementBadge({ requirement }: { requirement: ChecklistRequirement }) {
  return (
    <Badge tone={REQUIREMENT_TONES[requirement]} title={REQUIREMENT_HINTS[requirement]}>
      {REQUIREMENT_LABELS[requirement]}
    </Badge>
  )
}

const SELECTED: Record<ProgressStatus, string> = {
  todo: 'bg-slate-700 text-white ring-slate-700',
  'in-progress': 'bg-amber-100 text-amber-900 ring-amber-300',
  done: 'bg-emerald-600 text-white ring-emerald-600',
  na: 'bg-slate-200 text-slate-800 ring-slate-300',
}

/**
 * Where the user is with an item or document: to do, started, done, or does
 * not apply to them. Native radio buttons, so it works with a keyboard and a
 * screen reader. Saved on the device only.
 */
export function StatusControl({ label, value, onChange }: { label: string; value: ProgressStatus; onChange: (status: ProgressStatus) => void }) {
  const name = useId()
  return (
    <fieldset className="mt-3">
      <legend className="sr-only">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {PROGRESS_STATUSES.map((s) => {
          const checked = value === s
          return (
            <label
              key={s}
              className={cx(
                'inline-flex min-h-9 cursor-pointer items-center rounded-full px-3 text-xs font-semibold ring-1 ring-inset transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-600',
                checked ? SELECTED[s] : 'bg-white text-slate-600 ring-slate-300 hover:bg-slate-50',
              )}
            >
              <input type="radio" name={name} value={s} checked={checked} onChange={() => onChange(s)} className="sr-only" />
              {PROGRESS_LABELS[s]}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/** A small read-only pill showing what the user marked. Nothing is shown for "to do". */
export function StatusPill({ status }: { status: ProgressStatus }) {
  if (status === 'todo') return null
  return <span className={cx('inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset', SELECTED[status])}>{PROGRESS_LABELS[status]}</span>
}
