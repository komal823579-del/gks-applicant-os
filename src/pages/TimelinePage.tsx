import { useState } from 'react'
import { Link } from 'react-router'
import { isAvailable } from '../app/nav'
import { EventStatusBadge, EventTime } from '../components/EventTime'
import { PlanDetails } from '../components/explorer'
import { Icon } from '../components/Icon'
import { NextStep, PageIndex } from '../components/NextStep'
import { CheckedOn, FactList, NotVerifiedNotice, Sources, TrustBadge, VerificationBadge, YearBadge } from '../components/trust'
import { Badge, Callout, Card, ExternalLink, PageHeader, SectionTitle, Segmented } from '../components/ui'
import { cx } from '../components/cx'
import { LAST_VERIFIED } from '../content/config'
import { KEC_INDIA } from '../content/contacts'
import { GKSU_2027_TIMELINE } from '../content/gksu-2027/timeline'
import { INDIA_2027_PLACES } from '../content/gksu-2027/programme'
import {
  UNIVERSITY_TRACK_PLANS_2027,
  UNIVERSITY_TRACK_PROGRAMME_LABELS,
  type UniversityTrackProgramme,
} from '../content/gksu-2027/university-track-plans'
import { GKSU_ROUNDS_2026_VS_2027, PAST_CYCLES } from '../content/history'
import type { ProgramId, TimelineEvent } from '../content/model'
import { getYear } from '../content/programs'
import { getSource, noticeUrl } from '../content/sources'
import { universityName } from '../content/universities'
import { formatDay } from '../domain/dates'
import { dayMonthRange, forTrack, PHASE_LABELS, withStatus, type TimelineEntry, type TrackFilter } from '../domain/timeline'
import { useNow } from '../pwa/usePwa'
import { LanguageFlag } from '../components/LanguageFlag'

function EventItem({ entry, now }: { entry: TimelineEntry; now: Date }) {
  const { event: e, status } = entry
  return (
    <li className={cx('relative border-l-2 pb-5 pl-4 last:pb-0', status === 'past' ? 'border-slate-200' : 'border-brand-300')}>
      <span
        className={cx(
          'absolute -left-[7px] top-1.5 h-3 w-3 rounded-full ring-2 ring-white',
          status === 'past' ? 'bg-slate-300' : status === 'ongoing' ? 'bg-amber-500' : 'bg-brand-600',
        )}
        aria-hidden="true"
      />
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {PHASE_LABELS[e.phase]}
        {e.track !== 'all' && ` · ${e.track === 'embassy' ? 'Embassy Track' : 'University Track'}`}
      </p>
      <p className={cx('mt-0.5 font-semibold', status === 'past' ? 'text-slate-600' : 'text-slate-900')}>{e.title}</p>
      {e.who && <p className="text-xs text-slate-500">For: {e.who}</p>}
      <div className="mt-1 text-sm">
        <EventTime date={e.date} />
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1">
        <EventStatusBadge status={status} date={e.date} now={now} />
        {e.tentative && <Badge tone="warn">Tentative</Badge>}
        <VerificationBadge verification={e.verification} />
      </div>
      {e.detail && <p className="mt-2 text-sm leading-relaxed text-slate-700">{e.detail}</p>}
      {e.languageDifference && (
        <div className="mt-1">
          <LanguageFlag id={e.languageDifference} />
        </div>
      )}
      {e.updatedByNotice && (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm leading-relaxed text-amber-950">
          <span className="font-semibold">Date changed:</span> {e.updatedByNotice}
        </p>
      )}
      {e.noticeUrl && (
        <p className="mt-1 text-sm">
          <ExternalLink href={e.noticeUrl}>Official notice</ExternalLink>
        </p>
      )}
      <Sources ids={e.sourceIds} />
    </li>
  )
}

function EventList({ events, now, collapsePast = true }: { events: TimelineEvent[]; now: Date; collapsePast?: boolean }) {
  const entries = withStatus(events, now)
  const past = collapsePast ? entries.filter((x) => x.status === 'past') : []
  const rest = collapsePast ? entries.filter((x) => x.status !== 'past') : entries
  return (
    <div className="space-y-4">
      {past.length > 0 && (
        <details className="group rounded-xl bg-slate-50 px-3 py-2">
          <summary className="flex min-h-10 cursor-pointer items-center justify-between gap-2 text-sm font-medium text-slate-700">
            <span>
              Steps already completed ({past.length}) · history
            </span>
            <Icon name="chevronDown" className="h-4 w-4 transition group-open:rotate-180" />
          </summary>
          <ol className="mt-3">
            {past.map((x) => (
              <EventItem key={x.event.id} entry={x} now={now} />
            ))}
          </ol>
        </details>
      )}
      {collapsePast && (
        <p className="flex items-center gap-2 text-sm font-semibold text-brand-800">
          <Icon name="flag" className="h-4 w-4" />
          Today: {new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(now)}
        </p>
      )}
      {rest.length > 0 ? (
        <ol>
          {rest.map((x) => (
            <EventItem key={x.event.id} entry={x} now={now} />
          ))}
        </ol>
      ) : (
        <p className="text-sm text-slate-600">Every step in this list has passed.</p>
      )}
    </div>
  )
}

function PlanList({ programme }: { programme: UniversityTrackProgramme }) {
  const plans = UNIVERSITY_TRACK_PLANS_2027.filter((p) => p.programme === programme)
  return (
    <div>
      <h3 className="mb-2 font-semibold text-slate-900">
        {UNIVERSITY_TRACK_PROGRAMME_LABELS[programme]} ({plans.length})
      </h3>
      <ul className="space-y-2">
        {plans.map((p) => (
          <li key={`${p.programme}-${p.universityId}`}>
            <details className="group rounded-xl bg-slate-50 px-3 py-2">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2">
                <span className="min-w-0">
                  <span className="block font-medium text-slate-900">{universityName(p.universityId)}</span>
                  <span className="block text-xs text-slate-500">Results: {p.results} (2026)</span>
                </span>
                <Icon name="chevronDown" className="h-4 w-4 shrink-0 text-slate-500 transition group-open:rotate-180" />
              </summary>
              <div className="mt-2">
                <PlanDetails plan={p} />
                {isAvailable(`/universities/${p.universityId}`) && (
                  <Link to={`/universities/${p.universityId}`} className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-brand-700 hover:underline">
                    University profile and departments
                  </Link>
                )}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  )
}

function PastCyclesTable({ program }: { program: ProgramId }) {
  const cycles = PAST_CYCLES.filter((c) => c.program === program)
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Dates of earlier {program === 'gks-u' ? 'GKS-U' : 'GKS-G'} cycles, from the official notice board</caption>
        <thead>
          <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
            <th scope="col" className="px-1 py-2 font-semibold">
              Cycle
            </th>
            <th scope="col" className="px-1 py-2 font-semibold">
              Guideline posted
            </th>
            <th scope="col" className="px-1 py-2 font-semibold">
              Final results posted
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {cycles.map((c) => (
            <tr key={c.label}>
              <th scope="row" className="px-1 py-2 font-medium text-slate-900">
                {c.label}
              </th>
              <td className="px-1 py-2 text-slate-700">
                {c.guideline.noticeUrl ? <ExternalLink href={c.guideline.noticeUrl}>{formatDay(c.guideline.date, 'en-GB')}</ExternalLink> : formatDay(c.guideline.date, 'en-GB')}
              </td>
              <td className="px-1 py-2 text-slate-700">
                {c.finalResults ? (
                  c.finalResults.noticeUrl ? (
                    <ExternalLink href={c.finalResults.noticeUrl}>{formatDay(c.finalResults.date, 'en-GB')}</ExternalLink>
                  ) : (
                    formatDay(c.finalResults.date, 'en-GB')
                  )
                ) : (
                  'Not yet (cycle in progress)'
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** "In the last N cycles…" sentence built from the dates in PAST_CYCLES, so it can never disagree with the table. */
function Pattern({ program }: { program: ProgramId }) {
  const cycles = PAST_CYCLES.filter((c) => c.program === program)
  const guidelines = cycles.map((c) => c.guideline.date)
  const finals = cycles.flatMap((c) => (c.finalResults ? [c.finalResults.date] : []))
  return (
    <p className="text-sm leading-relaxed text-slate-700">
      In the {guidelines.length} cycles above, the guideline was posted between {dayMonthRange(guidelines)}
      {finals.length > 0 && (
        <>
          , and the final results ({finals.length} completed cycles) between {dayMonthRange(finals)}
        </>
      )}
      . This is history, not a forecast: the next dates are set only when NIIED announces them.
    </p>
  )
}

function History({ program }: { program: ProgramId }) {
  return (
    <Card className="scroll-mt-20">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <SectionTitle id="history" className="mb-0">
          Earlier years (history)
        </SectionTitle>
        <Badge>History · not a deadline</Badge>
      </div>
      <PastCyclesTable program={program} />
      <div className="mt-3">
        <Pattern program={program} />
      </div>
      <Sources ids={['S4']} />

      {program === 'gks-u' && (
        <div className="mt-5">
          <h3 className="mb-2 font-semibold text-slate-900">Selection rounds: 2026 cycle next to 2027</h3>
          <div className="-mx-1 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Selection results of the 2026 GKS-U cycle compared with the 2027 cycle</caption>
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th scope="col" className="px-1 py-2 font-semibold">
                    Step
                  </th>
                  <th scope="col" className="px-1 py-2 font-semibold">
                    2026 GKS-U (history)
                  </th>
                  <th scope="col" className="px-1 py-2 font-semibold">
                    2027 GKS-U
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {GKSU_ROUNDS_2026_VS_2027.map((r) => (
                  <tr key={r.label}>
                    <th scope="row" className="px-1 py-2 font-medium text-slate-900">
                      {r.label}
                    </th>
                    <td className="px-1 py-2 text-slate-700">
                      {r.previous.noticeUrl ? <ExternalLink href={r.previous.noticeUrl}>{r.previous.display}</ExternalLink> : r.previous.display}
                    </td>
                    <td className="px-1 py-2 text-slate-700">
                      {r.current.noticeUrl ? <ExternalLink href={r.current.noticeUrl}>{r.current.display}</ExternalLink> : r.current.display}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Sources ids={['S4', 'S22', 'S2']} />
        </div>
      )}
    </Card>
  )
}

function WhereToCheck() {
  const board = getSource('S4')
  return (
    <Callout icon="bell" title="Where new dates appear">
      <p>
        NIIED posts guidelines, schedule changes and results on the GKS notice board of Study in Korea. Results are not sent to applicants individually by NIIED;
        check the board and My Page.
      </p>
      {board.url && (
        <p className="mt-1">
          <ExternalLink href={board.url}>GKS notice board</ExternalLink>
        </p>
      )}
    </Callout>
  )
}

function UndergraduateTimeline({ now }: { now: Date }) {
  const [track, setTrack] = useState<TrackFilter>('all')
  const current = forTrack(
    GKSU_2027_TIMELINE.filter((e) => e.layer === 'current'),
    track,
  )
  const after = GKSU_2027_TIMELINE.filter((e) => e.layer === 'after-arrival')
  const cycle = getYear('gks-u', 2027)

  return (
    <>
      <PageIndex
        items={[
          { id: 'current', label: '2027 official dates' },
          { id: 'india', label: 'India' },
          { id: 'universities', label: 'University Track universities' },
          { id: 'after', label: 'After selection and arrival' },
          { id: 'history', label: 'Earlier years' },
          { id: 'next-cycle', label: 'The next cycle' },
        ]}
      />

      <Card className="scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <SectionTitle id="current" className="mb-0">
            2027 GKS-U official dates
          </SectionTitle>
          <TrustBadge trust="official" />
        </div>
        {cycle && <p className="mb-3 text-sm leading-relaxed text-slate-700">{cycle.summary}</p>}
        <div className="mb-4">
          <Segmented<TrackFilter>
            label="Show dates for"
            value={track}
            onChange={setTrack}
            options={[
              { value: 'all', label: 'Both tracks' },
              { value: 'embassy', label: 'Embassy' },
              { value: 'university', label: 'University' },
            ]}
          />
        </div>
        <EventList events={current} now={now} />
      </Card>

      <Card className="scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <SectionTitle id="india" className="mb-0">
            India
          </SectionTitle>
          <YearBadge label="2027 GKS-U" tone="neutral" />
        </div>
        <FactList
          facts={[
            {
              text: `India has ${INDIA_2027_PLACES.total} Embassy Track places in 2027: ${INDIA_2027_PLACES.general} General and ${INDIA_2027_PLACES.rgks} R-GKS.`,
              trust: 'official',
              verification: 'confirmed',
              sourceIds: ['S1', 'S5'],
            },
            ...KEC_INDIA.facts,
          ]}
        />
        <div className="mt-3">
          <NotVerifiedNotice title="Interview format and the originals procedure are not published">
            India’s first round included an interview stage, but neither the Korean Education Centre in India nor the embassy pages that could be read give
            the interview format and dates, or how and by when first-round passers hand in their originals. Ask the centre.
          </NotVerifiedNotice>
        </div>
        <p className="mt-3 text-sm text-slate-700">
          Korean Education Centre in India: phone{' '}
          <a href="tel:+911145019360" className="whitespace-nowrap font-medium text-brand-700 underline underline-offset-2">
            +91-11-4501-9360
          </a>
          . Its GKS e-mail is printed two ways:{' '}
          <a href="mailto:ikecgks@kecindia.org" className="break-words font-medium text-brand-700 underline underline-offset-2">
            ikecgks@kecindia.org
          </a>{' '}
          in the Korean guideline and{' '}
          <a href="mailto:kecgks@kecindia.org" className="break-words font-medium text-brand-700 underline underline-offset-2">
            kecgks@kecindia.org
          </a>{' '}
          on the centre’s 2027 poster. One of the two may be a misprint; until it is confirmed, you can write to both. The embassy is listed too:{' '}
          <Link to="/contacts#india" className="font-medium text-brand-700 underline underline-offset-2">
            all contacts
          </Link>
          .
        </p>
        <Sources ids={['S27', 'S5', 'S1', 'S20']} />
        <div className="mt-3">
          <Callout tone="good" icon="clock" title="Allow time for apostilles">
            <p>
              In India, educational documents are authenticated by the state and then apostilled by the Ministry of External Affairs, unless they can go
              through e-Sanad. In the 2027 cycle the Embassy Track application closed 21 days after the guideline was posted, so it helps to start before the
              guideline appears.
            </p>
            <div className="mt-1.5">
              <TrustBadge trust="platform-guidance" />
            </div>
            <Sources ids={['S16', 'S1']} />
          </Callout>
        </div>
      </Card>

      <Card className="scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <SectionTitle id="universities" className="mb-0">
            University Track universities
          </SectionTitle>
          <Badge>2027 cycle · periods closed</Badge>
        </div>
        <p className="mb-4 text-sm leading-relaxed text-slate-700">
          Each University Track university set its own dates and method. These are the plans NIIED published on 23 September 2026, as written there. All dates
          are in 2026, Korea time, and all of these periods have now passed. Some plans were marked “expected” or “subject to change”: the university’s own call
          was the final word.
        </p>
        <div className="space-y-5">
          <PlanList programme="uic-bachelor" />
          <PlanList programme="uic-associate" />
          <PlanList programme="associate" />
        </div>
        <p className="mt-4 text-sm">
          <ExternalLink href={noticeUrl(4527)}>University Track selection plans (notice of 23 September 2026)</ExternalLink>
        </p>
        <Sources ids={['S3']} />
      </Card>

      <Card className="scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <SectionTitle id="after" className="mb-0">
            After selection and arrival
          </SectionTitle>
          <YearBadge label="2027 GKS-U" tone="neutral" />
        </div>
        <EventList events={after} now={now} collapsePast={false} />
      </Card>

      <History program="gks-u" />

      <Card className="scroll-mt-20">
        <SectionTitle id="next-cycle">The next cycle (2028 GKS-U)</SectionTitle>
        <NotVerifiedNotice title="2028 GKS-U guideline not published">
          No 2028 dates exist yet. Use the dates above to see how long each step took, not as deadlines.
        </NotVerifiedNotice>
      </Card>

      <WhereToCheck />
    </>
  )
}

function GraduateTimeline() {
  const latest = getYear('gks-g', 2026)
  return (
    <>
      <Card>
        <SectionTitle>2027 GKS-G</SectionTitle>
        <NotVerifiedNotice title="2027 GKS-G guideline not published">
          On {formatDay(LAST_VERIFIED, 'en-GB')} the 2027 graduate guideline had not been posted, so there are no 2027 GKS-G dates yet.
        </NotVerifiedNotice>
        {latest && (
          <p className="mt-3 text-sm leading-relaxed text-slate-700">
            Latest completed cycle: {latest.label}. {latest.summary}
          </p>
        )}
        <Sources ids={['S4', 'S8', 'S21']} />
      </Card>
      <History program="gks-g" />
      <WhereToCheck />
    </>
  )
}

export function TimelinePage() {
  const now = useNow()
  const [program, setProgram] = useState<ProgramId>('gks-u')
  return (
    <div className="space-y-5">
      <PageHeader
        title="GKS Timeline"
        intro="Official dates in Korea time (KST), the time the guidelines use. Where a time of day is given, your own time is shown too. Dates that have passed are shown as history, never as open deadlines."
        meta={
          <>
            <YearBadge label={program === 'gks-u' ? '2027 GKS-U' : 'GKS-G'} />
            <CheckedOn date={LAST_VERIFIED} />
          </>
        }
      />
      <Segmented<ProgramId>
        label="Programme"
        value={program}
        onChange={setProgram}
        options={[
          { value: 'gks-u', label: 'Undergraduate (GKS-U)' },
          { value: 'gks-g', label: 'Graduate (GKS-G)' },
        ]}
      />
      {program === 'gks-u' ? <UndergraduateTimeline now={now} /> : <GraduateTimeline />}
      <NextStep to="/roadmap" label="Plan your preparation" description="Turn the dates into steps on your roadmap." />
    </div>
  )
}
