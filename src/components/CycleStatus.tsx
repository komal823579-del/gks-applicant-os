import { Link } from 'react-router'
import { LAST_VERIFIED } from '../content/config'
import { GKSU_2027_TIMELINE } from '../content/gksu-2027/timeline'
import type { ProgramId } from '../content/model'
import { statusYears } from '../content/programs'
import { eventStatus, formatDay } from '../domain/dates'
import { upcomingEvents } from '../domain/timeline'
import { EventStatusBadge, EventTime } from './EventTime'
import { Icon } from './Icon'
import { Sources } from './trust'
import { Badge, Card } from './ui'

const STATUS_LABEL = { current: 'In progress', previous: 'Completed', 'not-published': 'Not published' } as const
const PROGRAM_ORDER: ProgramId[] = ['gks-u', 'gks-g']

/** PRD §6.1 "current information year" with the next official dates. */
export function CycleStatus({ now, nextCount = 2 }: { now: Date; nextCount?: number }) {
  const years = PROGRAM_ORDER.flatMap(statusYears)
  const next = upcomingEvents(GKSU_2027_TIMELINE, now, { limit: nextCount })
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">Where GKS stands now</h2>
        <span className="text-xs text-slate-500">Checked {formatDay(LAST_VERIFIED, 'en-GB')}</span>
      </div>
      <ul className="mt-3 space-y-3">
        {years.map((y) => (
          <li key={y.label} className="rounded-xl bg-slate-50 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-900">{y.label}</span>
              <Badge tone={y.status === 'current' ? 'brand' : y.status === 'previous' ? 'neutral' : 'warn'}>{STATUS_LABEL[y.status]}</Badge>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">{y.summary}</p>
            <Sources ids={y.sourceIds} />
          </li>
        ))}
      </ul>
      {next.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold text-slate-900">Next official dates (2027 GKS-U)</h3>
          <ul className="mt-2 space-y-3">
            {next.map((e) => (
              <li key={e.id} className="flex gap-3">
                <Icon name="calendar" className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">{e.title}</p>
                  {e.who && <p className="text-xs text-slate-500">For: {e.who}</p>}
                  <EventTime date={e.date} />
                  <div className="mt-1">
                    <EventStatusBadge status={eventStatus(e.date, now)} date={e.date} now={now} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Link to="/timeline" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
            Full timeline <Icon name="arrowRight" className="h-4 w-4" />
          </Link>
        </div>
      )}
    </Card>
  )
}
