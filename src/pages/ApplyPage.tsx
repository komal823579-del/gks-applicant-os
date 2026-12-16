import { Link } from 'react-router'
import { AdviceBlock, NotPublishedNotice, OfficialBlock, OfficialPointItem, PageLinkList } from '../components/guideParts'
import { NextStep } from '../components/NextStep'
import { Fold, FoldAll, type HeadsUpItem } from '../components/fold'
import { plural, type FoldCount } from '../components/foldCounts'
import { CheckedOn, PageSources, Sources, TrustBadge, YearBadge } from '../components/trust'
import { GksuBasisNotices } from '../components/notices'
import { PageHeader } from '../components/ui'
import { GKSU_2027_PROGRAMMES } from '../content/gksu-2027/programme'
import { TRACK_NAMES } from '../content/gksu-2027/tracks'
import { APPLY_CHECKED, APPLY_INDIA, APPLY_OVERVIEW, APPLY_STEPS, APPLY_YEAR, lastGksuGuidelines, type ApplyStep } from '../content/guides/apply'
import type { SourceId } from '../content/model'
import { formatDay } from '../domain/dates'
import { useProfile } from '../storage/hooks'

const PAGE_SOURCES: SourceId[] = ['S1', 'S5', 'S7', 'S3', 'S4', 'S27']

/** What a step holds, for its folded line. */
function stepCounts(step: ApplyStep): FoldCount[] {
  const official = step.official.requirementIds.length + step.official.points.length
  return [
    { label: plural(official, 'official point'), tone: 'official' },
    { label: step.advice.length ? plural(step.advice.length, 'tip') : '', tone: 'advice' },
    { label: step.notPublished?.length ? 'Not verified' : '', tone: 'warn' },
  ]
}

function StepFold({ step, number }: { step: ApplyStep; number: number }) {
  return (
    <li className="relative">
      <Fold id={step.id} number={number} title={step.title} hint={step.summary} counts={stepCounts(step)}>
        <OfficialBlock year={APPLY_YEAR} requirementIds={step.official.requirementIds} points={step.official.points} />
        {step.notPublished?.map((n) => (
          <NotPublishedNotice key={n.text} item={n} />
        ))}
        <AdviceBlock advice={step.advice} />
        <PageLinkList links={step.links} label={`Related pages: ${step.title}`} />
      </Fold>
    </li>
  )
}

export function ApplyPage() {
  const [profile] = useProfile()
  const guidelines = lastGksuGuidelines()
  const closed: HeadsUpItem = {
    key: 'closed',
    icon: 'calendar',
    title: 'The 2027 application periods have closed',
    children: (
      <>
        <p>
          The 2027 GKS-U application periods on both tracks have closed. This guide explains how the process works, using the 2027 guideline, the latest
          published. The official dates are on the{' '}
          <Link to="/timeline" className="font-semibold underline underline-offset-2">
            Timeline
          </Link>
          .
        </p>
        <p className="mt-1">
          As history only:{' '}
          {guidelines.map((c, i) => (
            <span key={c.label}>
              {i > 0 && (i === guidelines.length - 1 ? ' and ' : ', ')}
              the {c.label} guideline was posted on {formatDay(c.guideline.date, 'en-GB')}
            </span>
          ))}
          . The date of the next guideline has not been announced, and this app does not predict it.
        </p>
        <Sources ids={[...new Set(guidelines.flatMap((c) => c.sourceIds))]} />
      </>
    ),
  }
  return (
    <div className="space-y-5">
      <PageHeader
        title="Application guide"
        intro={`Applying for a GKS undergraduate scholarship, in ${APPLY_STEPS.length} steps. Tap a step to open it: the official rules come first, our advice is kept apart.`}
        meta={
          <>
            <YearBadge label={APPLY_YEAR} />
            <CheckedOn date={APPLY_CHECKED} />
          </>
        }
      />

      <GksuBasisNotices program={profile.program} subject="guide" before={[closed]} />

      <Fold id="overview" icon="layers" title="How selection works" hint={`The two tracks, who runs each round, and the ${GKSU_2027_PROGRAMMES.length} programmes.`} counts={[{ label: plural(APPLY_OVERVIEW.length, 'official point'), tone: 'official' }]}>
        <div className="rounded-xl border border-brand-200 bg-white p-3" data-trust="official">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-slate-900">Official</h3>
            <TrustBadge trust="official" />
            <YearBadge label={APPLY_YEAR} tone="neutral" />
          </div>
          <ul className="space-y-3">
            {APPLY_OVERVIEW.map((p) => (
              <li key={p.text} className="border-l-2 border-brand-200 pl-3">
                <OfficialPointItem point={p} />
              </li>
            ))}
          </ul>
          <h3 className="mt-4 font-semibold text-slate-900">The five programmes</h3>
          <ul className="mt-2 divide-y divide-slate-100 text-sm">
            {GKSU_2027_PROGRAMMES.map((p) => (
              <li key={p.id} className="py-2">
                <p className="font-medium text-slate-900">
                  {p.name} <span className="font-normal text-slate-500">· {TRACK_NAMES[p.track]}</span>
                </p>
                <p className="text-slate-700">
                  {p.degree}. {p.description} {p.universities}.
                </p>
              </li>
            ))}
          </ul>
          <Sources ids={['S1', 'S5']} />
        </div>
        <PageLinkList
          links={[{ label: 'Compare the two tracks', to: '/tracks' }, { label: 'Timeline', to: '/timeline' }]}
          label="Related pages: the two tracks"
        />
      </Fold>

      <section aria-labelledby="steps-title">
        <div className="mb-2 flex items-end justify-between gap-2">
          <h2 id="steps-title" className="text-lg font-semibold text-slate-900">
            The steps
          </h2>
          <FoldAll />
        </div>
        <ol className="relative space-y-3 before:absolute before:bottom-6 before:left-[2.1rem] before:top-6 before:w-0.5 before:bg-brand-200">
          {APPLY_STEPS.map((s, i) => (
            <StepFold key={s.id} step={s} number={i + 1} />
          ))}
        </ol>
      </section>

      <Fold id="india" icon="map" title="Applying from India" hint="For Indian citizens on the Embassy Track. Procedures in other countries differ." counts={[
        { label: plural(APPLY_INDIA.requirementIds.length + APPLY_INDIA.points.length, 'official point'), tone: 'official' },
        { label: APPLY_INDIA.advice.length ? plural(APPLY_INDIA.advice.length, 'tip') : '', tone: 'advice' },
        { label: APPLY_INDIA.notPublished.length ? 'Not verified' : '', tone: 'warn' },
      ]}>
        <OfficialBlock title="Official information for India" year={APPLY_YEAR} requirementIds={APPLY_INDIA.requirementIds} points={APPLY_INDIA.points} />
        {APPLY_INDIA.notPublished.map((n) => (
          <NotPublishedNotice key={n.text} item={n} />
        ))}
        <AdviceBlock advice={APPLY_INDIA.advice} />
        <PageLinkList
          label="Related pages: applying from India"
          links={[
            { label: 'KEC India and embassy contacts', to: '/contacts#india' },
            { label: 'Checklist: apostille in India', to: '/checklist#item-auth-india' },
          ]}
        />
      </Fold>

      <PageSources ids={PAGE_SOURCES} />

      <NextStep to="/writing" label="Writing workspace" description="Draft your Personal Statement and Study Plan under the official form headings." />
    </div>
  )
}
