import { Link } from 'react-router'
import { EventStatusBadge, EventTime } from '../../../components/EventTime'
import { TrustBadge, VerificationBadge } from '../../../components/trust'
import { Badge, ExternalLink } from '../../../components/ui'
import type { TimelineEvent } from '../../../content/model'
import { eventStatus, userTimeZone } from '../../../domain/dates'
import { PROGRAMME_SHORT, selectOfficialDates } from '../../domain/officialDates'
import type { ProfileFields } from '../../domain/profile'
import { TRACK_LABELS } from '../../domain/profileView'
import { WorkspaceCard } from '../../ui/parts'
import { calendarChip, usableTimeZone } from './dates'
import { TextLink } from './parts'

/**
 * "Upcoming official dates" (docs/phase-2/stage-2-plan.md §6.3, D19): only verified dates from the app's timeline that
 * match the profile's programme, GKS year and track, each labelled "Official" with its source, beside a calendar chip
 * (stage-3-plan.md §7). When there are none, it says why and where to look.
 */
export function OfficialDatesCard({ fields, now }: { fields: ProfileFields; now: Date }) {
  const result = selectOfficialDates(fields, now)
  const timeZone = usableTimeZone(fields.timezone)

  return (
    <WorkspaceCard
      icon="calendar"
      title="Upcoming official dates"
      subtitle={
        result.kind === 'dates' ? (
          <>
            For {result.year} {PROGRAMME_SHORT[result.programme]}, {fields.track ? TRACK_LABELS[fields.track] : 'both tracks'}.
          </>
        ) : undefined
      }
    >
      {result.kind === 'needs-profile' && (
        <div>
          <p className="text-slate-700">Choose your programme and GKS year in your profile to see official dates.</p>
          <TextLink to="/workspace/profile">Open my profile</TextLink>
        </div>
      )}
      {result.kind === 'none-published' && (
        <div>
          <p className="text-slate-700">
            No verified official dates for {result.year} {PROGRAMME_SHORT[result.programme]} in this app yet. NIIED publishes each year’s dates in its
            guideline.
          </p>
          <TextLink to="/updates">Official updates</TextLink>
        </div>
      )}
      {result.kind === 'all-past' && (
        <div>
          <p className="text-slate-700">
            All official dates for {result.year} {PROGRAMME_SHORT[result.programme]} in this app have passed.
          </p>
          <TextLink to="/timeline">Timeline</TextLink>
        </div>
      )}
      {result.kind === 'dates' && (
        <>
          <ul className="space-y-3">
            {result.events.map((e) => (
              <DateItem key={e.id} event={e} now={now} timeZone={timeZone} />
            ))}
          </ul>
          {/* EventTime names Korea time only for dates with a time of day; a date alone is a day in Korea too. */}
          {result.events.some((e) => e.date.precision !== 'exact') && <p className="text-xs text-slate-500">Dates are in Korea time (KST), as NIIED gives them.</p>}
        </>
      )}
    </WorkspaceCard>
  )
}

/**
 * A tear-off calendar leaf: month (or year) on the band, day (or month) below. Hidden from screen readers, which read
 * the date as written beside it.
 */
function CalendarLeaf({ event, now, timeZone }: { event: TimelineEvent; now: Date; timeZone: string }) {
  const chip = calendarChip(event, now, timeZone)
  return (
    <div aria-hidden="true" className="w-14 shrink-0 self-start overflow-hidden rounded-xl bg-white text-center shadow-sm ring-1 ring-slate-200">
      <div className="bg-brand-700 py-0.5 text-[0.6875rem] font-semibold text-white">{chip.band}</div>
      <div className="py-1.5">
        <div className="text-xl leading-none font-bold text-slate-900 tabular-nums">{chip.main}</div>
        {chip.ends && <div className="mt-0.5 text-[0.625rem] font-medium text-slate-500">ends</div>}
      </div>
    </div>
  )
}

function DateItem({ event: e, now, timeZone }: { event: TimelineEvent; now: Date; timeZone: string | undefined }) {
  return (
    <li className="flex gap-3 rounded-xl p-3 ring-1 ring-inset ring-slate-200 sm:gap-4 sm:p-4">
      <CalendarLeaf event={e} now={now} timeZone={timeZone ?? userTimeZone()} />
      <div className="min-w-0 flex-1">
        <h3 className="leading-snug font-semibold text-slate-900">{e.title}</h3>
        <div className="mt-1.5 flex flex-wrap gap-1">
          <TrustBadge trust="official" />
          <EventStatusBadge status={eventStatus(e.date, now)} date={e.date} now={now} />
          {e.tentative && <Badge tone="warn">Tentative</Badge>}
          <VerificationBadge verification={e.verification} />
          {e.track !== 'all' && <Badge>{TRACK_LABELS[e.track]}</Badge>}
        </div>
        {e.who && <p className="mt-1.5 text-xs text-slate-500">For: {e.who}</p>}
        <div className="mt-1.5 text-sm">
          <EventTime date={e.date} timeZone={timeZone} />
        </div>
        {e.updatedByNotice && (
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            <span className="font-semibold">Date changed:</span> {e.updatedByNotice}
          </p>
        )}
        <p className="mt-1 flex flex-wrap items-center gap-x-4 text-sm">
          {e.noticeUrl && (
            <ExternalLink href={e.noticeUrl} className="min-h-11">
              Official notice
            </ExternalLink>
          )}
          {/* The Timeline page lists each date's official sources. */}
          <Link to="/timeline" className="inline-flex min-h-11 items-center font-medium text-brand-700 underline-offset-2 hover:underline">
            Timeline
          </Link>
        </p>
      </div>
    </li>
  )
}
