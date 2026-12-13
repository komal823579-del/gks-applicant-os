import { LifeGuideSectionView } from '../components/LifeGuide'
import { NextStep, PageIndex } from '../components/NextStep'
import { CheckedOn, Sources, TrustBadge, YearBadge } from '../components/trust'
import { Callout, Card, PageHeader, SectionTitle } from '../components/ui'
import { ARRIVAL } from '../content/guides/arrival'
import { useNow } from '../pwa/usePwa'

/** Korea Arrival Guide (PRD §6.18). */
export function ArrivalPage() {
  const page = ARRIVAL
  const now = useNow()
  return (
    <div className="space-y-5">
      <PageHeader
        title="Korea arrival"
        intro={page.summary}
        meta={
          <>
            <YearBadge label={page.applicableYear} />
            <CheckedOn date={page.lastVerified} />
          </>
        }
      />

      <Callout tone="neutral" icon="info" title="How to read this page">
        <p>
          Official steps carry the <TrustBadge trust="official" /> label and their source. Practical tips are our own advice, in green boxes marked{' '}
          <TrustBadge trust="platform-guidance" />. Rules from the 2024 GKS Orientation Book are marked “2024 edition”: they may have changed.
        </p>
      </Callout>

      <PageIndex items={page.sections.map((s) => ({ id: s.id, label: s.title }))} />

      {page.sections.map((s) => (
        <LifeGuideSectionView key={s.id} section={s} now={now} />
      ))}

      <Card>
        <SectionTitle>Sources for this page</SectionTitle>
        <p className="text-sm text-slate-600">Each statement above links to its own source. These are the main documents behind the page.</p>
        <Sources ids={page.sourceIds} />
      </Card>

      <NextStep to="/checklist?stage=arrival" label="Arrival checklist" description="Mark off the arrival steps as you complete them." />
    </div>
  )
}
