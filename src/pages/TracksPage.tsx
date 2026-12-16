import { useState } from 'react'
import { Fold, MoreText } from '../components/fold'
import { plural } from '../components/foldCounts'
import { NextStep } from '../components/NextStep'
import { CheckedOn, FactList, Sources, TrustBadge, VerificationBadge, YearBadge } from '../components/trust'
import { Callout, Card, PageHeader, SectionTitle, Segmented } from '../components/ui'
import { cx } from '../components/cx'
import { NOT_VERIFIED_MESSAGE, LAST_VERIFIED } from '../content/config'
import { GKSU_2027_PROGRAMMES, GKSU_2027_SOURCES, GKSU_2027_TOTALS, INDIA_2027_PLACES } from '../content/gksu-2027/programme'
import { TRACK_CONSIDERATIONS, TRACK_DECISION_GUIDE, TRACK_NAMES, TRACK_ROWS, type TrackCell } from '../content/gksu-2027/tracks'
import type { TrackId } from '../content/model'

type View = 'both' | TrackId

function Cell({ track, cell }: { track: TrackId; cell: TrackCell }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{TRACK_NAMES[track]}</p>
      <MoreText text={cell.text} limit={160} className="mt-1 text-sm leading-relaxed text-slate-800" />
      {cell.verification && (
        <div className="mt-1">
          <VerificationBadge verification={cell.verification} />
        </div>
      )}
      {cell.verification === 'not-verified' && <p className="mt-1 text-xs text-amber-900">{NOT_VERIFIED_MESSAGE}</p>}
      <Sources ids={cell.sourceIds} />
    </div>
  )
}

export function TracksPage() {
  const [view, setView] = useState<View>('both')
  const tracks: TrackId[] = view === 'both' ? ['embassy', 'university'] : [view]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Embassy Track vs University Track"
        intro="GKS-U has two ways to apply. Neither is better in general: they differ in procedure, choice of universities and fields, and places."
        meta={
          <>
            <YearBadge label="2027 GKS-U" />
            <CheckedOn date={LAST_VERIFIED} />
          </>
        }
      />

      <Card>
        <SectionTitle>Programmes and places in 2027</SectionTitle>
        <ul className="divide-y divide-slate-100">
          {GKSU_2027_PROGRAMMES.map((p) => (
            <li key={p.id} className="flex items-start justify-between gap-4 py-3 first:pt-0">
              <div className="min-w-0">
                <p className="font-medium text-slate-900">{p.name}</p>
                <p className="text-sm text-slate-600">
                  {TRACK_NAMES[p.track]} · {p.degree} degree
                </p>
                <p className="text-xs text-slate-500">
                  Open to {p.countries === 'all' ? 'every country except Korea' : `${p.countries} countries`} · {p.universities}
                </p>
              </div>
              <p className="shrink-0 text-right">
                <span className="block text-xl font-semibold tabular-nums text-slate-900">{p.places}</span>
                <span className="block text-xs text-slate-500">places</span>
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-slate-700">
          In total: {GKSU_2027_TOTALS.places} places, {GKSU_2027_TOTALS.embassyPlaces} on the Embassy Track and{' '}
          {GKSU_2027_TOTALS.places - GKSU_2027_TOTALS.embassyPlaces} on the University Track.
        </p>
        <p className="mt-3 text-sm text-slate-700">
          India’s Embassy Track places: {INDIA_2027_PLACES.general} General and {INDIA_2027_PLACES.rgks} R-GKS ({INDIA_2027_PLACES.total} in total). India has no
          Overseas Koreans & Adoptees places.
        </p>
        <Sources ids={GKSU_2027_SOURCES} />
      </Card>

      <section aria-labelledby="compare-title" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="compare-title" className="text-lg font-semibold text-slate-900">
            Side by side
          </h2>
          <TrustBadge trust="official" />
        </div>
        <Segmented<View>
          label="Show"
          value={view}
          onChange={setView}
          options={[
            { value: 'both', label: 'Both tracks' },
            { value: 'embassy', label: 'Embassy' },
            { value: 'university', label: 'University' },
          ]}
        />
        <ul className="space-y-3">
          {TRACK_ROWS.map((row) => (
            <li key={row.id}>
              <Card as="div">
                <h3 className="font-semibold text-slate-900">{row.label}</h3>
                <div className={cx('mt-2 grid gap-2', tracks.length === 2 && 'sm:grid-cols-2')}>
                  {tracks.map((t) => (
                    <Cell key={t} track={t} cell={row[t]} />
                  ))}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <div className="space-y-3">
      <Fold id="weigh" icon="scale" title="Things to weigh" hint="Our summary of the differences, not official advice." counts={[{ label: plural(tracks.reduce((n, t) => n + TRACK_CONSIDERATIONS[t].points.length, 0), 'tip'), tone: 'advice' }]}>
        <TrustBadge trust="platform-guidance" />
        <p className="text-sm text-slate-600">Our summary of the procedural differences above. It is not official advice, and the right track depends on your plans.</p>
        <div className={cx('grid gap-3', tracks.length === 2 && 'sm:grid-cols-2')}>
          {tracks.map((t) => (
            <div key={t} className="rounded-xl bg-slate-50 p-3">
              <h3 className="font-semibold text-slate-900">{TRACK_CONSIDERATIONS[t].title}</h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
                {TRACK_CONSIDERATIONS[t].points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Fold>

      <Fold id="decide" icon="helpCircle" title="Questions to help you decide" counts={[{ label: plural(TRACK_DECISION_GUIDE.length, 'question'), tone: 'advice' }]}>
        <TrustBadge trust="platform-guidance" />
        <ul className="space-y-2">
          {TRACK_DECISION_GUIDE.map((q) => (
            <li key={q.question}>
              <details className="group rounded-xl bg-slate-50 px-3 py-2">
                <summary className="flex min-h-10 cursor-pointer items-center justify-between gap-2 font-medium text-slate-900">
                  {q.question}
                </summary>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">{q.answer}</p>
                <Sources ids={q.sourceIds} />
              </details>
            </li>
          ))}
        </ul>
      </Fold>

      <Fold id="gks-g" icon="layers" title="Graduate scholarships (GKS-G)" counts={[{ label: '2026 GKS-G · history' }, { label: 'Not verified', tone: 'warn' }]}>
        <FactList
          showYear
          facts={[
            {
              text: 'GKS-G also has an Embassy Track and a University Track, with rules of its own. In 2026, India had 26 Embassy Track places and 47 University Track places (5 General, 42 R-GKS).',
              trust: 'official',
              verification: 'historical',
              sourceIds: ['S8'],
              year: '2026 GKS-G',
            },
          ]}
        />
        <Callout tone="warn" icon="alert" title="2027 GKS-G guideline not published">
          {NOT_VERIFIED_MESSAGE}
        </Callout>
      </Fold>
      </div>

      <NextStep to="/timeline" label="See the timeline" description="Official dates for each track, in Korea time and your own." />
    </div>
  )
}
