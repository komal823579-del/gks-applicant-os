import type { GuideBlock, GuideSection } from '../content/model'
import { Fold } from './fold'
import { emptyTally, tallyCounts, tallyGuideBlock } from './foldCounts'
import type { IconName } from './Icon'
import { BlockLabel, FactList, Sources, TrustBadge } from './trust'
import { Callout, ExternalLink } from './ui'

/** Renders the typed blocks of a guide page; each block shows its own classification (PRD §11.1). */
export function GuideBlockView({ block, year }: { block: GuideBlock; year?: string }) {
  switch (block.kind) {
    case 'text':
      return (
        <div>
          <BlockLabel trust={block.trust} />
          <p className="leading-relaxed text-slate-800">{block.text}</p>
          {block.sourceIds && <Sources ids={block.sourceIds} />}
        </div>
      )
    case 'facts': {
      const trusts = [...new Set(block.facts.map((f) => f.trust))]
      const years = [...new Set(block.facts.map((f) => f.year).filter(Boolean))] as string[]
      const sharedYear = years.length === 1 ? years[0] : year
      return (
        <div>
          {block.title && <h3 className="mb-2 font-semibold text-slate-900">{block.title}</h3>}
          {trusts.length === 1 && <BlockLabel trust={trusts[0]} year={sharedYear} />}
          <FactList facts={block.facts} showYear={years.length > 1} />
        </div>
      )
    }
    case 'steps':
      return (
        <div>
          {block.title && <h3 className="mb-2 font-semibold text-slate-900">{block.title}</h3>}
          <BlockLabel trust={block.trust} year={year} />
          <ol className="space-y-3">
            {block.steps.map((s, i) => (
              <li key={s.title} className="flex gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-semibold text-brand-800">{i + 1}</span>
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">{s.title}</p>
                  <p className="text-sm leading-relaxed text-slate-700">{s.text}</p>
                  {s.sourceIds && <Sources ids={s.sourceIds} />}
                </div>
              </li>
            ))}
          </ol>
        </div>
      )
    case 'callout':
      return (
        <Callout tone={block.tone === 'warning' ? 'warn' : 'brand'} icon={block.tone === 'warning' ? 'alert' : 'info'} title={block.title}>
          <p>{block.text}</p>
          <div className="mt-1.5">
            <TrustBadge trust={block.trust} />
          </div>
          {block.sourceIds && <Sources ids={block.sourceIds} />}
        </Callout>
      )
    case 'links':
      return (
        <div>
          {block.title && <h3 className="mb-2 font-semibold text-slate-900">{block.title}</h3>}
          <ul className="space-y-1.5">
            {block.links.map((l) => (
              <li key={l.href}>
                <ExternalLink href={l.href}>{l.label}</ExternalLink>
              </li>
            ))}
          </ul>
        </div>
      )
  }
}

export function GuideSectionView({ section, year, icon }: { section: GuideSection; year?: string; icon?: IconName }) {
  const tally = emptyTally()
  section.blocks.forEach((b) => tallyGuideBlock(b, tally))
  return (
    <Fold id={section.id} title={section.title} icon={icon} counts={tallyCounts(tally)}>
      {section.blocks.map((b, i) => (
        <GuideBlockView key={i} block={b} year={year} />
      ))}
    </Fold>
  )
}
