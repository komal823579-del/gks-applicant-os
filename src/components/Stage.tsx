import { Link } from 'react-router'
import { isAvailable } from '../app/nav'
import { GKSU_2027_TIMELINE } from '../content/gksu-2027/timeline'
import { STAGES, type Stage, type StageId } from '../content/stages'
import { eventStatus } from '../domain/dates'
import { upcomingEvents } from '../domain/timeline'
import { cx } from './cx'
import { EventStatusBadge, EventTime } from './EventTime'
import { Icon } from './Icon'
import { Sources, TrustBadge } from './trust'
import { Card } from './ui'

/** The eight PRD §6.1 entry points. */
export function StagePicker({ value, onChange }: { value: StageId | null; onChange: (id: StageId) => void }) {
  return (
    <fieldset>
      <legend className="sr-only">Your stage</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {STAGES.map((s, i) => {
          const selected = value === s.id
          return (
            <label
              key={s.id}
              className={cx(
                'flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm ring-1 ring-inset transition',
                selected ? 'bg-brand-50 font-semibold text-brand-900 ring-brand-300' : 'bg-white text-slate-800 ring-slate-200 hover:bg-slate-50',
              )}
            >
              <input type="radio" name="stage" value={s.id} checked={selected} onChange={() => onChange(s.id)} className="h-4 w-4 accent-brand-700" />
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600" aria-hidden="true">
                {i + 1}
              </span>
              <span>{s.title}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/** What a stage means: where you are, what to understand, what to do next, where to verify (PRD §13.2). */
export function StageCard({ stage, now }: { stage: Stage; now: Date }) {
  const links = stage.links.filter((l) => isAvailable(l.to))
  const dates = upcomingEvents(GKSU_2027_TIMELINE, now, { phases: stage.phases, limit: 3 })
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">{stage.title}</h2>
        <TrustBadge trust="platform-guidance" />
      </div>
      <p className="mt-1 text-sm text-slate-600">{stage.where}</p>

      <h3 className="mt-4 text-sm font-semibold text-slate-900">What to understand</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-700">
        {stage.understand.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>

      <h3 className="mt-4 text-sm font-semibold text-slate-900">What to do next</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-700">
        {stage.next.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>

      {dates.length > 0 && (
        <>
          <h3 className="mt-4 text-sm font-semibold text-slate-900">Official dates coming up (2027 GKS-U)</h3>
          <ul className="mt-2 space-y-3">
            {dates.map((e) => (
              <li key={e.id}>
                <p className="text-sm font-medium text-slate-900">{e.title}</p>
                {e.who && <p className="text-xs text-slate-500">For: {e.who}</p>}
                <EventTime date={e.date} />
                <div className="mt-1">
                  <EventStatusBadge status={eventStatus(e.date, now)} date={e.date} now={now} />
                </div>
                <Sources ids={e.sourceIds} />
              </li>
            ))}
          </ul>
        </>
      )}

      {links.length > 0 && (
        <>
          <h3 className="mt-4 text-sm font-semibold text-slate-900">Go to</h3>
          <ul className="mt-1 divide-y divide-slate-100">
            {links.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="flex min-h-11 items-center justify-between gap-2 py-2 text-sm font-medium text-brand-700 hover:underline">
                  {l.label}
                  <Icon name="chevronRight" className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <h3 className="mt-4 text-sm font-semibold text-slate-900">Where to verify</h3>
      <p className="text-xs text-slate-600">These summaries are our guidance. The rules behind them are in these official sources:</p>
      <Sources ids={stage.verify} />
    </Card>
  )
}
