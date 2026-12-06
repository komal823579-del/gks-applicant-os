import { GuideSectionView } from '../components/GuideBlocks'
import { NextStep, PageIndex } from '../components/NextStep'
import { CheckedOn, Sources, YearBadge } from '../components/trust'
import { Card, PageHeader, SectionTitle } from '../components/ui'
import { GLOSSARY } from '../content/glossary'
import { GKS_101 } from '../content/guides/gks101'

export function Gks101Page() {
  const page = GKS_101
  return (
    <div className="space-y-5">
      <PageHeader
        title="GKS 101"
        intro={page.summary}
        meta={
          <>
            <YearBadge label={page.applicableYear} />
            <CheckedOn date={page.lastVerified} />
          </>
        }
      />

      <PageIndex items={[...page.sections.map((s) => ({ id: s.id, label: s.title })), { id: 'glossary', label: 'Important terms' }]} />

      {page.sections.map((s) => (
        <GuideSectionView key={s.id} section={s} />
      ))}

      <Card className="scroll-mt-20">
        <SectionTitle id="glossary">Important terms</SectionTitle>
        <dl className="divide-y divide-slate-100">
          {GLOSSARY.map((t) => (
            <div key={t.term} className="py-3 first:pt-0 last:pb-0">
              <dt className="font-semibold text-slate-900">{t.term}</dt>
              <dd className="mt-0.5 text-sm leading-relaxed text-slate-700">
                {t.definition}
                <Sources ids={t.sourceIds} />
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card>
        <SectionTitle>Sources for this page</SectionTitle>
        <p className="text-sm text-slate-600">Each statement above links to its own source. These are the main documents behind the page.</p>
        <Sources ids={page.sourceIds} />
      </Card>

      <NextStep to="/eligibility" label="Check your eligibility" description="Compare your situation with the published rules." />
    </div>
  )
}
