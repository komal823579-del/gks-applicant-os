import { Fold, FoldAll } from '../components/fold'
import { plural } from '../components/foldCounts'
import { GuideSectionView } from '../components/GuideBlocks'
import type { IconName } from '../components/Icon'
import { GksuKeyNumbers } from '../components/keyNumbers'
import { NextStep } from '../components/NextStep'
import { CheckedOn, PageSources, Sources, YearBadge } from '../components/trust'
import { PageHeader } from '../components/ui'
import { GLOSSARY } from '../content/glossary'
import { GKS_101 } from '../content/guides/gks101'

const ICONS: Record<string, IconName> = {
  what: 'info',
  'who-runs-it': 'shield',
  levels: 'layers',
  benefits: 'gift',
  'not-covered': 'minusCircle',
  eligibility: 'checkCircle',
  tracks: 'route',
  selection: 'scale',
  language: 'book',
  universities: 'school',
}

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

      <GksuKeyNumbers />

      <div>
        <FoldAll className="mb-1" />
        <div className="space-y-3">
          {page.sections.map((s) => (
            <GuideSectionView key={s.id} section={s} icon={ICONS[s.id]} />
          ))}
          <Fold id="glossary" icon="helpCircle" title="Important terms" counts={[{ label: plural(GLOSSARY.length, 'term') }]}>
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
          </Fold>
        </div>
      </div>

      <PageSources ids={page.sourceIds} />

      <NextStep to="/eligibility" label="Check your eligibility" description="Compare your situation with the published rules." />
    </div>
  )
}
