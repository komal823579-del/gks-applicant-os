import { LifeGuideSectionView } from '../components/LifeGuide'
import { NextStep, PageIndex } from '../components/NextStep'
import { CheckedOn, NotVerifiedNotice, Sources, TrustBadge, YearBadge } from '../components/trust'
import { Callout, Card, PageHeader, SectionTitle } from '../components/ui'
import { AFTER_SELECTION } from '../content/guides/after-selection'
import { useNow } from '../pwa/usePwa'
import { useProfile } from '../storage/hooks'

/** Post-Selection Guide (PRD §6.17). */
export function AfterSelectionPage() {
  const page = AFTER_SELECTION
  const now = useNow()
  const [profile] = useProfile()
  return (
    <div className="space-y-5">
      <PageHeader
        title="After selection"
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
          Official rules carry the <TrustBadge trust="official" /> label and their source. Our own advice is in green boxes marked{' '}
          <TrustBadge trust="platform-guidance" />. Anything no official source publishes yet is marked Not verified.
        </p>
      </Callout>

      {profile.program === 'gks-g' && (
        <NotVerifiedNotice title="This guide follows GKS-U">
          You chose the graduate programme (GKS-G). Its steps and dates may differ, and the 2027 GKS-G guideline is not published yet. This guide follows the 2027
          GKS-U guideline.
        </NotVerifiedNotice>
      )}

      <PageIndex items={page.sections.map((s) => ({ id: s.id, label: s.title }))} />

      {page.sections.map((s) => (
        <LifeGuideSectionView key={s.id} section={s} now={now} />
      ))}

      <Card>
        <SectionTitle>Sources for this page</SectionTitle>
        <p className="text-sm text-slate-600">Each statement above links to its own source. These are the main documents behind the page.</p>
        <Sources ids={page.sourceIds} />
      </Card>

      <NextStep to="/arrival" label="Korea arrival guide" description="Official steps after landing, and practical tips for your first weeks." />
    </div>
  )
}
