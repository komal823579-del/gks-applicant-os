import { LifeGuideSectionView } from '../components/LifeGuide'
import { FoldAll, HeadsUp } from '../components/fold'
import type { IconName } from '../components/Icon'
import { NextStep } from '../components/NextStep'
import { CheckedOn, PageSources, TrustBadge, YearBadge } from '../components/trust'
import { PageHeader } from '../components/ui'
import { ARRIVAL } from '../content/guides/arrival'
import { useNow } from '../pwa/usePwa'

const ICONS: Record<string, IconName> = {
  'before-departure': 'clipboard',
  airport: 'plane',
  transport: 'route',
  university: 'school',
  dormitory: 'home',
  registration: 'shield',
  banking: 'wallet',
  sim: 'phone',
  orientation: 'compass',
  'gks-rules': 'scale',
  'basic-korean': 'mic',
  emergency: 'alert',
  'first-week': 'calendar',
  'first-month': 'calendar',
}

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

      <HeadsUp
        items={[
          {
            key: 'read',
            icon: 'info',
            tone: 'neutral',
            title: 'How to read this page',
            children: (
              <p>
                Official steps carry the <TrustBadge trust="official" /> label and their source. Practical tips are our own advice, in green boxes marked{' '}
                <TrustBadge trust="platform-guidance" />. Rules from the 2024 GKS Orientation Book are marked “2024 edition”: they may have changed.
              </p>
            ),
          },
        ]}
      />

      <div>
        <FoldAll className="mb-1" />
        <div className="space-y-3">
          {page.sections.map((s) => (
            <LifeGuideSectionView key={s.id} section={s} now={now} icon={ICONS[s.id]} />
          ))}
        </div>
      </div>

      <PageSources ids={page.sourceIds} />

      <NextStep to="/checklist?stage=arrival" label="Arrival checklist" description="Mark off the arrival steps as you complete them." />
    </div>
  )
}
