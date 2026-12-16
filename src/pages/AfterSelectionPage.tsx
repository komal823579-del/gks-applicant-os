import { LifeGuideSectionView } from '../components/LifeGuide'
import { FoldAll, HeadsUp, type HeadsUpItem } from '../components/fold'
import type { IconName } from '../components/Icon'
import { NextStep } from '../components/NextStep'
import { CheckedOn, PageSources, TrustBadge, YearBadge } from '../components/trust'
import { PageHeader } from '../components/ui'
import { NOT_VERIFIED_MESSAGE } from '../content/config'
import { AFTER_SELECTION } from '../content/guides/after-selection'
import { useNow } from '../pwa/usePwa'
import { useProfile } from '../storage/hooks'

const ICONS: Record<string, IconName> = {
  results: 'bell',
  'final-choice': 'school',
  documents: 'doc',
  communication: 'mail',
  withdrawal: 'xCircle',
  language: 'book',
  invitation: 'mail',
  'pre-departure': 'clipboard',
  visa: 'shield',
  medical: 'helpCircle',
  travel: 'plane',
}

/** Post-Selection Guide (PRD §6.17). */
export function AfterSelectionPage() {
  const page = AFTER_SELECTION
  const now = useNow()
  const [profile] = useProfile()
  const notices: HeadsUpItem[] = [
    {
      key: 'read',
      icon: 'info',
      tone: 'neutral',
      title: 'How to read this page',
      children: (
        <p>
          Official rules carry the <TrustBadge trust="official" /> label and their source. Our own advice is in green boxes marked{' '}
          <TrustBadge trust="platform-guidance" />. Anything no official source publishes yet is marked Not verified.
        </p>
      ),
    },
  ]
  if (profile.program === 'gks-g')
    notices.push({
      key: 'gks-g',
      title: 'This guide follows GKS-U',
      children: (
        <>
          <p>{NOT_VERIFIED_MESSAGE}</p>
          <p className="mt-1">
            You chose the graduate programme (GKS-G). Its steps and dates may differ, and the 2027 GKS-G guideline is not published yet. This guide follows the 2027
            GKS-U guideline.
          </p>
        </>
      ),
    })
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

      <HeadsUp items={notices} />

      <div>
        <FoldAll className="mb-1" />
        <div className="space-y-3">
          {page.sections.map((s) => (
            <LifeGuideSectionView key={s.id} section={s} now={now} icon={ICONS[s.id]} />
          ))}
        </div>
      </div>

      <PageSources ids={page.sourceIds} />
      <NextStep to="/arrival" label="Korea arrival guide" description="Official steps after landing, and practical tips for your first weeks." />
    </div>
  )
}
