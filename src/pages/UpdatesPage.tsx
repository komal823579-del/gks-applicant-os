import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../components/Icon'
import { TrustBadge, YearBadge } from '../components/trust'
import { Badge, Button, Card, ExternalLink, KeyValue, PageHeader, SectionTitle, SelectField } from '../components/ui'
import { cx } from '../components/cx'
import { Fold, HeadsUp, MoreText } from '../components/fold'
import { plural } from '../components/foldCounts'
import { GKSU_2027_TIMELINE } from '../content/gksu-2027/timeline'
import type { UpdateType } from '../content/model'
import { getYear } from '../content/programs'
import { getSource } from '../content/sources'
import {
  EXPECTED_EVENT_IDS,
  UPDATE_BOARDS,
  UPDATE_PROGRAM_LABELS,
  UPDATE_TYPE_LABELS,
  UPDATE_VERIFICATION_LABELS,
  UPDATES,
  UPDATES_LAST_CHECKED,
  type OfficialUpdate,
} from '../content/updates'
import { formatDay } from '../domain/dates'
import { expectedSteps, filterUpdates, NO_FILTERS, type ProgramFilter, type TypeFilter } from '../domain/updates'
import { useNow } from '../pwa/usePwa'
import { LanguageFlag } from '../components/LanguageFlag'

const day = (ymd: string) => formatDay(ymd, 'en-GB')

const PROGRAM_OPTIONS: { value: ProgramFilter; label: string }[] = [
  { value: 'any', label: 'All programmes' },
  { value: 'gks-u', label: 'GKS-U (undergraduate)' },
  { value: 'gks-g', label: 'GKS-G (graduate)' },
  { value: 'general', label: 'General notices for every programme' },
]

const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: 'any', label: 'All types' },
  ...(Object.keys(UPDATE_TYPE_LABELS) as UpdateType[]).map((t) => ({ value: t as TypeFilter, label: UPDATE_TYPE_LABELS[t] })),
]

export function UpdatesPage() {
  const [filters, setFilters] = useState(NO_FILTERS)
  const shown = useMemo(() => filterUpdates(UPDATES, filters), [filters])
  const checked = day(UPDATES_LAST_CHECKED)
  const countId = useId()

  return (
    <>
      <PageHeader
        title="Official updates"
        meta={
          <>
            <YearBadge label="2027 GKS-U" />
            <span>Updated by hand; last checked {checked}</span>
          </>
        }
        intro="Dated notices from NIIED’s GKS notice board and the Korean Education Centre in India, newest first. Each links to the official notice."
      />

      <div className="space-y-6">
        <HeadsUp
          items={[
            {
              key: 'monitoring',
              icon: 'bell',
              title: 'No automatic monitoring',
              children: (
                <>
                  <p>
                    This list is entered by hand and was last compared with the official boards on {checked}. A notice published after that date may not be here
                    yet. Always check the boards themselves:
                  </p>
                  <ul className="mt-1 space-y-1">
                    {UPDATE_BOARDS.map((b) => {
                      const url = getSource(b.sourceId).url
                      return url ? (
                        <li key={b.sourceId}>
                          <ExternalLink href={url}>{b.label}</ExternalLink>
                        </li>
                      ) : null
                    })}
                  </ul>
                </>
              ),
            },
          ]}
        />

        <ExpectedSection checked={checked} />

        <section aria-labelledby="notices-title">
          <SectionTitle id="notices-title">Notices</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              id="updates-program"
              label="Programme"
              value={filters.program}
              options={PROGRAM_OPTIONS}
              onChange={(program) => setFilters((f) => ({ ...f, program }))}
            />
            <SelectField
              id="updates-type"
              label="Type of notice"
              value={filters.type}
              options={TYPE_OPTIONS}
              onChange={(type) => setFilters((f) => ({ ...f, type }))}
            />
          </div>
          <p id={countId} className="mt-3 text-sm text-slate-600" aria-live="polite">
            Showing {shown.length} of {UPDATES.length} notices.
          </p>
          {shown.length ? (
            <ol className="mt-3 space-y-4" aria-describedby={countId}>
              {shown.map((u) => (
                <UpdateCard key={u.id} update={u} />
              ))}
            </ol>
          ) : (
            <Card className="mt-3">
              <p className="text-sm text-slate-700">No notices match these filters.</p>
              <Button variant="secondary" className="mt-3" onClick={() => setFilters(NO_FILTERS)}>
                Show all notices
              </Button>
            </Card>
          )}
        </section>
      </div>
    </>
  )
}

function ExpectedSection({ checked }: { checked: string }) {
  const now = useNow()
  const steps = expectedSteps(GKSU_2027_TIMELINE, EXPECTED_EVENT_IDS, now)
  const gksg = getYear('gks-g', 2027)
  return (
    <Fold
      id="expected"
      icon="clock"
      title="Expected, not yet published"
      hint="Announced steps whose notice has not been posted yet."
      counts={[
        { label: plural(steps.length + (gksg ? 1 : 0), 'step'), tone: 'official' },
        { label: steps.some((x) => x.status === 'past') ? 'A date has passed' : '', tone: 'warn' },
      ]}
    >
      <p className="text-sm text-slate-700">
        NIIED has announced these steps of the 2027 GKS-U, but on {checked} no notice for them had been posted. They are listed here once the official notice
        appears. Times are Korea Standard Time; the Timeline also shows them in your own time zone.
      </p>
      <ul className="divide-y divide-slate-100">
        {steps.map(({ event, status }) => (
          <li key={event.id} className="py-2">
            <p className="font-medium text-slate-900">{event.title}</p>
            <p className="text-sm text-slate-700">
              {event.date.display}
              {event.tentative && ' — tentative'}
            </p>
            {status === 'past' && (
              <p className="mt-1 text-sm font-medium text-amber-800">This date has passed. Check the GKS notice board: the notice may not be on this page yet.</p>
            )}
          </li>
        ))}
        {gksg && (
          <li className="py-2">
            <p className="font-medium text-slate-900">2027 GKS-G guideline (graduate)</p>
            <p className="text-sm text-slate-700">{gksg.summary}</p>
          </li>
        )}
      </ul>
      <Link to="/timeline" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
        See every date on the Timeline
        <Icon name="chevronRight" className="h-4 w-4" />
      </Link>
    </Fold>
  )
}

function UpdateCard({ update: u }: { update: OfficialUpdate }) {
  const source = getSource(u.sourceId)
  const history = u.verification === 'historical'
  const headingId = `update-${u.id}`
  const [d, m, y] = day(u.publicationDate).split(' ')
  return (
    <li className={cx('flex gap-3 rounded-2xl border p-3 shadow-sm', history ? 'border-slate-200 bg-slate-50' : 'border-slate-200 bg-white')}>
      <time dateTime={u.publicationDate} className={cx('w-14 shrink-0 self-start rounded-xl py-1.5 text-center leading-tight', history ? 'bg-slate-200 text-slate-700' : 'bg-brand-50 text-brand-900')}>
        <span className="sr-only">Published {day(u.publicationDate)}</span>
        <span aria-hidden="true">
          <span className="block text-lg font-bold">{d}</span>
          <span className="block text-xs font-medium">{m?.slice(0, 3)}</span>
          <span className="block text-xs">{y}</span>
        </span>
      </time>
      <article aria-labelledby={headingId} className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap gap-1.5">
          <Badge tone="brand">{UPDATE_TYPE_LABELS[u.type]}</Badge>
          {u.importance === 'high' && <Badge tone="warn">Important</Badge>}
          {history && <Badge tone="neutral">History</Badge>}
          <TrustBadge trust="official" />
        </div>
        <h3 id={headingId} className="text-base font-semibold leading-snug text-slate-900">
          {u.title}
        </h3>
        {u.titleTranslation && (
          <p className="mt-0.5 text-sm text-slate-600">
            {u.titleTranslation} <span className="text-xs">(our translation of the Korean title)</span>
          </p>
        )}
        <MoreText text={u.summary} className="mt-1.5 text-sm leading-relaxed text-slate-700" />
        {u.languageDifference && (
          <div className="mt-1.5">
            <LanguageFlag id={u.languageDifference} />
          </div>
        )}
        <details className="group/upd mt-1 text-sm">
          <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1 font-medium text-slate-700 hover:text-slate-900 [&::-webkit-details-marker]:hidden">
            Details{u.note && ' and our note'}
            <Icon name="chevronDown" className="h-4 w-4 transition group-open/upd:rotate-180" />
          </summary>
          <KeyValue
            rows={[
              { label: 'Published', value: day(u.publicationDate) },
              { label: 'Source', value: `${source.short} (${source.organization})` },
              { label: 'Applies to', value: `${u.applicableYear === 'All' ? 'All years' : u.applicableYear} · ${UPDATE_PROGRAM_LABELS[u.program]}` },
              { label: 'Country or institution', value: u.scope },
              { label: 'Type', value: UPDATE_TYPE_LABELS[u.type] },
              { label: 'Verification', value: UPDATE_VERIFICATION_LABELS[u.verification] },
            ]}
          />
          {u.note && (
            <p className="mt-1 text-slate-700">
              <span className="font-medium">Our note: </span>
              {u.note}
            </p>
          )}
        </details>
        <div className="mt-1 flex flex-col gap-x-4 sm:flex-row sm:flex-wrap">
          <ExternalLink href={u.url} className="min-h-11">
            Open the official notice<span className="sr-only">: {u.title}</span>
          </ExternalLink>
          {u.related && (
            <Link to={u.related.to} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
              {u.related.label}
              <Icon name="chevronRight" className="h-4 w-4" />
            </Link>
          )}
        </div>
      </article>
    </li>
  )
}
