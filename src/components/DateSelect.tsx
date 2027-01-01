import { useState } from 'react'
import { cx } from './cx'
import { joinDate, MONTH_NAMES, MONTH_SHORT, splitDate, yearList, type DateParts, type DatePartsState } from './dateParts'
import { Icon } from './Icon'

/**
 * A date picked from three lists, Day, Month and Year, for dates far from today such as a date of birth or a
 * document's expiry date. Phones open their own picker for each list, so a year such as 2003 is one tap away instead
 * of many months of calendar scrolling (owner decision D41, docs/phase-2/stage-4-plan.md). Dates near today (a task's
 * due date) keep the browser's calendar.
 *
 * The value is YYYY-MM-DD, or '' while the date is not complete or not a real date (31 June): the lists keep what was
 * picked, and an impossible date is said under them. A value set from outside (a stored date, a reset) replaces what
 * the lists show.
 */

const SELECT_CLASS =
  'min-h-11 w-full min-w-0 appearance-auto rounded-xl border border-slate-300 bg-white pr-1 pl-2 text-base text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200'
const INVALID_CLASS = 'border-rose-400 ring-2 ring-rose-300'

export interface DateSelectProps {
  /** Base for the lists' IDs: `${id}-day`, `${id}-month`, `${id}-year`. The Day list has `id` itself, so a label can point at it. */
  id: string
  value: string
  /** Called with YYYY-MM-DD when the three lists make a real date, and with '' otherwise. */
  onChange: (value: string, state: DatePartsState) => void
  /** The years offered (inclusive). */
  years: { from: number; to: number }
  /** Newest first suits a date of birth or an issue date; oldest first suits an expiry date. Default newest first. */
  yearOrder?: 'newest-first' | 'oldest-first'
  /** Name of the whole date for assistive technology when no fieldset or label names it, e.g. "Date of birth". */
  groupLabel?: string
  /** IDs of a hint or a problem shown with the date. */
  describedBy?: string
  invalid?: boolean
  /** Form name of the Day list, so a form can move focus to it. */
  name?: string
  className?: string
}

export function DateSelect({ id, value, onChange, years, yearOrder = 'newest-first', groupLabel, describedBy, invalid, name, className }: DateSelectProps) {
  // What the lists show, and the value they last sent: a value from outside that differs replaces the lists.
  const [shown, setShown] = useState<{ value: string; parts: DateParts }>(() => ({ value, parts: splitDate(value) }))
  if (shown.value !== value) setShown({ value, parts: splitDate(value) })
  const parts = shown.value === value ? shown.parts : splitDate(value)

  const pick = (key: keyof DateParts, choice: string) => {
    const next = { ...parts, [key]: choice }
    const joined = joinDate(next)
    setShown({ value: joined.value, parts: next })
    onChange(joined.value, joined.state)
  }

  const { state } = joinDate(parts)
  const impossible = state === 'impossible'
  const problemId = `${id}-impossible`
  const described = [describedBy, impossible ? problemId : null].filter(Boolean).join(' ') || undefined
  const bad = invalid || impossible

  // A stored year outside the range still shows, so the page never pretends it is empty.
  const yearOptions = yearList(years.from, years.to, yearOrder)
  if (parts.year && !yearOptions.includes(Number(parts.year))) yearOptions.unshift(Number(parts.year))

  return (
    <div className={cx('min-w-0', className)}>
      <div role={groupLabel ? 'group' : undefined} aria-label={groupLabel} className="grid max-w-sm grid-cols-[minmax(3.25rem,1fr)_minmax(0,1.6fr)_minmax(4.75rem,1.4fr)] gap-1.5">
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-medium text-slate-600">Day</span>
          <select
            id={id}
            name={name}
            value={parts.day}
            onChange={(e) => pick('day', e.target.value)}
            aria-invalid={bad || undefined}
            aria-describedby={described}
            className={cx(SELECT_CLASS, bad && INVALID_CLASS)}
          >
            <option value="">Day</option>
            {Array.from({ length: 31 }, (_, i) => (
              <option key={i + 1} value={String(i + 1)}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-medium text-slate-600">Month</span>
          <select
            id={`${id}-month`}
            value={parts.month}
            onChange={(e) => pick('month', e.target.value)}
            aria-invalid={bad || undefined}
            aria-describedby={described}
            className={cx(SELECT_CLASS, bad && INVALID_CLASS)}
          >
            <option value="">Month</option>
            {MONTH_SHORT.map((month, i) => (
              <option key={month} value={String(i + 1)}>
                {month}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-xs font-medium text-slate-600">Year</span>
          <select
            id={`${id}-year`}
            value={parts.year}
            onChange={(e) => pick('year', e.target.value)}
            aria-invalid={bad || undefined}
            aria-describedby={described}
            className={cx(SELECT_CLASS, bad && INVALID_CLASS)}
          >
            <option value="">Year</option>
            {yearOptions.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </div>
      {state === 'partial' && <p className="mt-1.5 text-sm text-slate-600">Choose the day, month and year.</p>}
      {impossible && (
        <p id={problemId} className="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-rose-700">
          <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {MONTH_NAMES[Number(parts.month) - 1]} {parts.year} has no day {parts.day}. Choose another day.
          </span>
        </p>
      )}
    </div>
  )
}
