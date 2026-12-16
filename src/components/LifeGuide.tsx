import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { isAvailable } from '../app/nav'
import {
  editionsOf,
  findDocument,
  findEvent,
  findRequirement,
  requirementYearLabel,
  type AppLink,
  type LifeGuideBlock,
  type LifeGuideSection,
  type Phrase,
} from '../content/guides/life-guide'
import { eventStatus } from '../domain/dates'
import { cx } from './cx'
import { EventStatusBadge, EventTime } from './EventTime'
import { Fold } from './fold'
import { emptyTally, tallyCounts, tallyGuideBlock, type Tally } from './foldCounts'
import { GuideBlockView } from './GuideBlocks'
import { Icon, type IconName } from './Icon'
import { REQUIREMENT_LABELS } from './labels'
import { BlockLabel, NotVerifiedNotice, RequirementItem, Sources, TrustBadge, VerificationBadge } from './trust'
import { Badge, Callout } from './ui'
import { LanguageFlag } from './LanguageFlag'

function BlockTitle({ children }: { children: string }) {
  return <h3 className="mb-2 font-semibold text-slate-900">{children}</h3>
}

function AppLinkList({ links }: { links: AppLink[] }) {
  const shown = links.filter((l) => isAvailable(l.to))
  if (!shown.length) return null
  return (
    <ul className="divide-y divide-slate-100">
      {shown.map((l) => (
        <li key={l.to}>
          <Link to={l.to} className="flex min-h-11 items-center justify-between gap-2 py-2 text-sm font-medium text-brand-700 hover:underline">
            {l.label}
            <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-slate-400" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Verified requirement records, with their year or edition. */
function RequirementsBlock({ title, ids }: { title?: string; ids: string[] }) {
  const records = ids.map(findRequirement).filter((r) => r !== undefined)
  return (
    <div>
      <BlockTitle>{title ?? 'Official rules'}</BlockTitle>
      <BlockLabel trust="official" />
      {editionsOf(records).map((e) => (
        <div key={e} className="mb-3">
          <Callout tone="warn" icon="alert" title={`${e}; rules may have changed`}>
            Rules marked “{e}” come from the GKS Orientation Book, the latest edition found. Newer rules may differ: follow what NIIED and your university tell you.
          </Callout>
        </div>
      ))}
      <ul className="divide-y divide-slate-100">
        {records.map((r) => (
          <li key={r.id} className="py-3 first:pt-0 last:pb-0">
            <RequirementItem requirement={r} yearLabel={requirementYearLabel(r)} />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Official dates from the timeline; past dates are shown as history. */
function EventsBlock({ title, ids, now }: { title?: string; ids: string[]; now: Date }) {
  const events = ids.map(findEvent).filter((e) => e !== undefined)
  return (
    <div>
      <BlockTitle>{title ?? 'Official dates'}</BlockTitle>
      <BlockLabel trust="official" year="2027 GKS-U" />
      <ul className="space-y-4">
        {events.map((e) => {
          const status = eventStatus(e.date, now)
          return (
            <li key={e.id} className={cx('border-l-2 pl-3', status === 'past' ? 'border-slate-200' : 'border-brand-300')}>
              <p className={cx('font-medium', status === 'past' ? 'text-slate-600' : 'text-slate-900')}>
                {e.title}
                {e.track !== 'all' && <span className="font-normal text-slate-500"> · {e.track === 'embassy' ? 'Embassy Track' : 'University Track'}</span>}
              </p>
              {e.who && <p className="text-xs text-slate-500">For: {e.who}</p>}
              <div className="mt-1 text-sm">
                <EventTime date={e.date} />
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                <EventStatusBadge status={status} date={e.date} now={now} />
                {e.tentative && <Badge tone="warn">Tentative</Badge>}
                <VerificationBadge verification={e.verification} />
              </div>
              {e.detail && <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{e.detail}</p>}
              {e.languageDifference && (
                <div className="mt-1">
                  <LanguageFlag id={e.languageDifference} />
                </div>
              )}
              {e.updatedByNotice && (
                <p className="mt-1.5 rounded-lg bg-amber-50 px-3 py-2 text-sm leading-relaxed text-amber-950">
                  <span className="font-semibold">Date changed:</span> {e.updatedByNotice}
                </p>
              )}
              <Sources ids={e.sourceIds} />
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-sm">
        <Link to="/timeline" className="font-medium text-brand-700 underline underline-offset-2">
          Full timeline
        </Link>
      </p>
    </div>
  )
}

function DocumentsBlock({ title, ids }: { title?: string; ids: string[] }) {
  const docs = ids.map(findDocument).filter((d) => d !== undefined)
  return (
    <div>
      <BlockTitle>{title ?? 'In the Document Guide'}</BlockTitle>
      <ul className="divide-y divide-slate-100">
        {docs.map((d) => (
          <li key={d.id}>
            <Link to={`/documents/${d.id}`} className="flex min-h-12 items-center justify-between gap-2 py-2 hover:bg-slate-50">
              <span className="min-w-0">
                <span className="block text-sm font-medium text-brand-700">{d.name}</span>
                <span className="block text-xs text-slate-500">
                  {REQUIREMENT_LABELS[d.requirement]}
                  {d.condition && ` · ${d.condition}`}
                </span>
              </span>
              <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-slate-400" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Our advice: always in its own tinted box with the Platform guidance label (PRD §11.1). */
function AdviceBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-emerald-50/60 p-3 ring-1 ring-inset ring-emerald-200">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h3 className="font-semibold text-slate-900">{title}</h3>
        <TrustBadge trust="platform-guidance" />
      </div>
      {children}
    </div>
  )
}

function PhraseList({ phrases }: { phrases: Phrase[] }) {
  return (
    <ul className="divide-y divide-emerald-100">
      {phrases.map((p) => (
        <li key={p.korean} className="py-2 first:pt-0 last:pb-0">
          <p className="text-lg font-medium text-slate-900" lang="ko">
            {p.korean}
          </p>
          <p className="text-sm italic text-slate-600">{p.romanisation}</p>
          <p className="text-sm text-slate-800">{p.english}</p>
        </li>
      ))}
    </ul>
  )
}

export function LifeGuideBlockView({ block, now }: { block: LifeGuideBlock; now: Date }) {
  switch (block.kind) {
    case 'requirements':
      return <RequirementsBlock title={block.title} ids={block.ids} />
    case 'events':
      return <EventsBlock title={block.title} ids={block.ids} now={now} />
    case 'documents':
      return <DocumentsBlock title={block.title} ids={block.ids} />
    case 'app-links':
      return (
        <div>
          {block.title && <BlockTitle>{block.title}</BlockTitle>}
          <AppLinkList links={block.links} />
        </div>
      )
    case 'not-verified':
      return (
        <NotVerifiedNotice title={block.title}>
          <p>{block.text}</p>
          <p className="mt-1">
            Who to ask:{' '}
            {block.ask.map((l, i) => (
              <span key={l.to}>
                {i > 0 && ', '}
                <Link to={l.to} className="font-medium underline underline-offset-2">
                  {l.label}
                </Link>
              </span>
            ))}
          </p>
        </NotVerifiedNotice>
      )
    case 'advice':
      return (
        <AdviceBox title={block.title ?? 'Our advice'}>
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
            {block.items.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </AdviceBox>
      )
    case 'phrases':
      return (
        <AdviceBox title={block.title ?? 'Phrases'}>
          <PhraseList phrases={block.phrases} />
        </AdviceBox>
      )
    default:
      return <GuideBlockView block={block} />
  }
}

function tallySection(section: LifeGuideSection): Tally {
  const t = emptyTally()
  for (const b of section.blocks) {
    switch (b.kind) {
      case 'requirements':
        t.official += b.ids.length
        break
      case 'events':
        t.dates += b.ids.length
        break
      case 'documents':
        t.documents += b.ids.length
        break
      case 'advice':
        t.tips += b.items.length
        break
      case 'phrases':
        t.phrases += b.phrases.length
        break
      case 'not-verified':
        t.notVerified = true
        break
      case 'app-links':
        break
      default:
        tallyGuideBlock(b, t)
    }
  }
  return t
}

export function LifeGuideSectionView({ section, now, icon }: { section: LifeGuideSection; now: Date; icon?: IconName }) {
  return (
    <Fold id={section.id} title={section.title} icon={icon} counts={tallyCounts(tallySection(section))}>
      {section.blocks.map((b, i) => (
        <LifeGuideBlockView key={i} block={b} now={now} />
      ))}
    </Fold>
  )
}

