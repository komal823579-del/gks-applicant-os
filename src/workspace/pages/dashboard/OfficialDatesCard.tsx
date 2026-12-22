import { Link } from 'react-router'
import { EventStatusBadge, EventTime } from '../../../components/EventTime'
import { TrustBadge, VerificationBadge } from '../../../components/trust'
import { Badge, ExternalLink } from '../../../components/ui'
import type { TimelineEvent } from '../../../content/model'
import { eventStatus } from '../../../domain/dates'
import { PROGRAMME_SHORT, selectOfficialDates } from '../../domain/officialDates'
import type { ProfileFields } from '../../domain/profile'
import { TRACK_LABELS } from '../../domain/profileView'
import { SectionCard, TextLink } from './parts'

/**
 * "Upcoming official dates" (docs/phase-2/stage-2-plan.md §6.3, D19): only verified dates from the app's timeline that
 * match the profile's programme, GKS year and track, each labelled "Official" with its source. When there are none,
 * it says why and where to look.
 */
export function OfficialDatesCard({ fields, now }: { fields: ProfileFields; now: Date }) {
  const result = selectOfficialDates(fields, now)
  const timeZone = usableTimeZone(fields.timezone)

  return (
    <SectionCard title="Upcoming official dates">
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
          <p className="text-sm text-slate-600">
            For {result.year} {PROGRAMME_SHORT[result.programme]}, {fields.track ? TRACK_LABELS[fields.track] : 'both tracks'}.
          </p>
          <ul className="space-y-3">
            {result.events.map((e) => (
              <DateItem key={e.id} event={e} now={now} timeZone={timeZone} />
            ))}
          </ul>
          {/* EventTime names Korea time only for dates with a time of day; a date alone is a day in Korea too. */}
          {result.events.some((e) => e.date.precision !== 'exact') && <p className="text-xs text-slate-500">Dates are in Korea time (KST), as NIIED gives them.</p>}
        </>
      )}
    </SectionCard>
  )
}

/**
 * The profile's time zone if this browser knows it, else undefined (EventTime then uses the device's own). A zone
 * saved on another device can be one this browser doesn't have, and Intl would throw on it.
 */
function usableTimeZone(timeZone: string | null): string | undefined {
  if (timeZone === null) return undefined
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone })
    return timeZone
  } catch {
    return undefined
  }
}

function DateItem({ event: e, now, timeZone }: { event: TimelineEvent; now: Date; timeZone: string | undefined }) {
  return (
    <li className="rounded-xl p-3 ring-1 ring-inset ring-slate-200 sm:p-4">
      <div className="flex flex-wrap gap-1">
        <TrustBadge trust="official" />
        <EventStatusBadge status={eventStatus(e.date, now)} date={e.date} now={now} />
        {e.tentative && <Badge tone="warn">Tentative</Badge>}
        <VerificationBadge verification={e.verification} />
        {e.track !== 'all' && <Badge>{TRACK_LABELS[e.track]}</Badge>}
      </div>
      <h3 className="mt-2 font-semibold text-slate-900">{e.title}</h3>
      {e.who && <p className="text-xs text-slate-500">For: {e.who}</p>}
      <div className="mt-1 text-sm">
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
    </li>
  )
}
