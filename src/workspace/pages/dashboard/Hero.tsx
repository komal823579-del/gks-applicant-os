import { Link } from 'react-router'
import { cx } from '../../../components/cx'
import { Icon } from '../../../components/Icon'
import type { RemindersLoad } from '../../data/useReminders'
import type { RoadmapSummaryLoad } from '../../data/useRoadmapSummary'
import { selectOfficialDates } from '../../domain/officialDates'
import type { ProfileFields } from '../../domain/profile'
import { EDITABLE_FIELDS, FIELD_LABELS, filledDetails, valueLabel } from '../../domain/profileView'
import { nextDateTile } from './dates'

/**
 * The top of the dashboard (owner decision D21): a coloured header with the greeting, the plan details as chips and
 * a few counts. The counts restate the person's own records and the app's verified timeline; none is a score. The bell
 * at the top right opens the Reminders page and shows how many reminders are due (docs/phase-2/stage-4-plan.md D55).
 */

/** The plan details shown at the top, in this order, when filled in. */
const PLAN_CHIPS = ['intendedYear', 'programme', 'intendedLevel', 'track', 'stage'] as const

interface Tile {
  value: string
  label: string
}

export function Hero({
  fields,
  now,
  roadmap,
  reminders,
  headingProps,
}: {
  fields: ProfileFields
  now: Date
  roadmap: RoadmapSummaryLoad
  reminders: RemindersLoad
  headingProps: Record<string, string | number>
}) {
  const chips = PLAN_CHIPS.flatMap((field) => {
    const label = valueLabel(field, fields)
    return label === null ? [] : [{ field, label }]
  })
  const summary = roadmap.state === 'loaded' && roadmap.summary.roadmap !== null ? roadmap.summary : null
  const tiles: Tile[] = [
    { value: `${filledDetails(fields).filled.length} of ${EDITABLE_FIELDS.length}`, label: 'details filled in' },
    nextDateTile(selectOfficialDates(fields, now, Infinity), now),
    ...(summary ? [{ value: `${summary.completed} of ${summary.total}`, label: 'tasks completed' }] : []),
  ]

  return (
    <section className="relative isolate overflow-hidden rounded-3xl bg-linear-to-br from-brand-900 via-brand-700 to-violet-700 p-5 text-white shadow-lg shadow-brand-900/20 sm:p-6">
      <HeroArt />
      {/* The bell stays at the top right, however narrow the screen; the greeting and "Edit profile" wrap beside it. */}
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <h2 className="min-w-0 grow basis-48 text-2xl font-bold tracking-tight break-words outline-none sm:text-3xl" {...headingProps}>
            {fields.displayName ? `Hello, ${fields.displayName}` : 'Your GKS plan'}
          </h2>
          <Link
            to="/workspace/profile"
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-4 text-sm font-semibold text-white ring-1 ring-inset ring-white/30 transition-colors hover:bg-white/25 focus-visible:outline-white motion-reduce:transition-none"
          >
            <Icon name="pen" className="h-4 w-4" />
            Edit profile
          </Link>
        </div>
        <Bell count={reminders.state === 'loaded' ? reminders.current.length : 0} />
      </div>

      {chips.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {chips.map((c) => (
            <li key={c.field}>
              <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-sm font-medium text-white ring-1 ring-inset ring-white/25">
                <span className="sr-only">{FIELD_LABELS[c.field]}: </span>
                {c.label}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 max-w-prose text-brand-100">Add your programme, GKS year and stage to see dates and guides for you.</p>
      )}

      <dl className={cx('mt-5 grid grid-cols-2 gap-3', tiles.length === 3 ? 'sm:grid-cols-3' : 'sm:max-w-xl')}>
        {tiles.map((t, i) => (
          <div
            key={i}
            className={cx('flex flex-col-reverse justify-end rounded-2xl bg-white/10 p-3 ring-1 ring-inset ring-white/20 sm:p-4', i === 2 && 'col-span-2 sm:col-span-1')}
          >
            <dt className="mt-1 text-xs font-medium leading-snug text-brand-100">{t.label}</dt>
            {/* Words such as "Add programme and year" are set smaller than a count, so they fit a phone's tile. */}
            <dd className={cx('leading-tight font-bold tracking-tight tabular-nums', t.value.length > 12 ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl')}>{t.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** The bell: a link to the Reminders page, with the number of reminders due now (none: no number). */
function Bell({ count }: { count: number }) {
  return (
    <Link
      to="/workspace/reminders"
      aria-label={count > 0 ? `Reminders: ${count} due` : 'Reminders'}
      className="relative inline-grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15 text-white ring-1 ring-inset ring-white/30 transition-colors hover:bg-white/25 focus-visible:outline-white motion-reduce:transition-none"
    >
      <Icon name="bell" className="h-5 w-5" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-amber-400 px-1 text-xs font-bold text-slate-900 tabular-nums ring-2 ring-brand-800"
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}

/** A dotted route with stops, the journey from first questions to Korea: decoration only, kept to the corner. */
function HeroArt() {
  return (
    <>
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 240 160"
        fill="none"
        className="pointer-events-none absolute -top-3 -right-8 -z-10 h-40 w-60 text-white sm:h-52 sm:w-80"
      >
        <circle cx="196" cy="38" r="74" stroke="currentColor" strokeOpacity=".1" strokeWidth="1.5" />
        <circle cx="196" cy="38" r="46" stroke="currentColor" strokeOpacity=".08" strokeWidth="1.5" />
        <path d="M6 156C58 146 66 96 118 92S188 64 230 18" stroke="currentColor" strokeOpacity=".4" strokeWidth="3" strokeLinecap="round" strokeDasharray="0.5 9" />
        <circle cx="118" cy="92" r="4.5" fill="currentColor" fillOpacity=".45" />
        <circle cx="230" cy="18" r="7" fill="currentColor" fillOpacity=".2" stroke="currentColor" strokeOpacity=".55" strokeWidth="2" />
      </svg>
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-12 -z-10 h-56 w-56 rounded-full bg-violet-400/20 blur-3xl" />
    </>
  )
}
