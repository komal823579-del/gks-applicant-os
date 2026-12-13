import { Link } from 'react-router'
import { AdviceBlock, NotPublishedNotice, OfficialBlock, OfficialPointItem, PageLinkList } from '../components/guideParts'
import { NextStep, PageIndex } from '../components/NextStep'
import { CheckedOn, GksuBasisNotices, Sources, TrustBadge, YearBadge } from '../components/trust'
import { Callout, Card, PageHeader, SectionTitle } from '../components/ui'
import { GKSU_2027_PROGRAMMES } from '../content/gksu-2027/programme'
import { TRACK_NAMES } from '../content/gksu-2027/tracks'
import { APPLY_CHECKED, APPLY_INDIA, APPLY_OVERVIEW, APPLY_STEPS, APPLY_YEAR, lastGksuGuidelines, type ApplyStep } from '../content/guides/apply'
import type { SourceId } from '../content/model'
import { formatDay } from '../domain/dates'
import { useProfile } from '../storage/hooks'

const PAGE_SOURCES: SourceId[] = ['S1', 'S5', 'S7', 'S3', 'S4', 'S27']

function StepCard({ step, number }: { step: ApplyStep; number: number }) {
  return (
    <Card as="article" className="scroll-mt-20">
      <div className="mb-3 flex items-start gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-semibold text-brand-800" aria-hidden="true">
          {number}
        </span>
        <div className="min-w-0">
          <h2 id={step.id} className="scroll-mt-20 text-lg font-semibold text-slate-900">
            <span className="sr-only">Step {number}: </span>
            {step.title}
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">{step.summary}</p>
        </div>
      </div>
      <div className="space-y-3">
        <OfficialBlock year={APPLY_YEAR} requirementIds={step.official.requirementIds} points={step.official.points} />
        {step.notPublished?.map((n) => (
          <NotPublishedNotice key={n.text} item={n} />
        ))}
        <AdviceBlock advice={step.advice} />
        <PageLinkList links={step.links} label={`Related pages: ${step.title}`} />
      </div>
    </Card>
  )
}

export function ApplyPage() {
  const [profile] = useProfile()
  const guidelines = lastGksuGuidelines()
  return (
    <div className="space-y-5">
      <PageHeader
        title="Application guide"
        intro="How applying for a GKS undergraduate scholarship works, step by step. In every step the official requirement comes first, with its source, and our advice is kept in a separate box."
        meta={
          <>
            <YearBadge label={APPLY_YEAR} />
            <CheckedOn date={APPLY_CHECKED} />
          </>
        }
      />

      <Callout tone="warn" icon="calendar" title="The 2027 application periods have closed">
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
      </Callout>

      <GksuBasisNotices program={profile.program} subject="guide" />

      <PageIndex
        items={[
          { id: 'overview', label: 'How selection works' },
          ...APPLY_STEPS.map((s, i) => ({ id: s.id, label: `${i + 1}. ${s.title}` })),
          { id: 'india', label: 'Applying from India' },
        ]}
      />

      <Card className="scroll-mt-20">
        <SectionTitle id="overview">How selection works</SectionTitle>
        <div className="space-y-3">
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
        </div>
      </Card>

      {APPLY_STEPS.map((s, i) => (
        <StepCard key={s.id} step={s} number={i + 1} />
      ))}

      <Card className="scroll-mt-20">
        <SectionTitle id="india">Applying from India</SectionTitle>
        <p className="-mt-1 mb-3 text-sm text-slate-600">For Indian citizens on the Embassy Track. Procedures in other countries differ.</p>
        <div className="space-y-3">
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
        </div>
      </Card>

      <Card>
        <SectionTitle>Sources for this page</SectionTitle>
        <p className="text-sm text-slate-600">Each statement above links to its own source. These are the main documents behind the guide.</p>
        <Sources ids={PAGE_SOURCES} />
      </Card>

      <NextStep to="/writing" label="Writing workspace" description="Draft your Personal Statement and Study Plan under the official form headings." />
    </div>
  )
}
