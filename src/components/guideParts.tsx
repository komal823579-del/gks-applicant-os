import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { titleFor } from '../app/nav'
import { NOT_VERIFIED_MESSAGE } from '../content/config'
import { TRACK_NAMES } from '../content/gksu-2027/tracks'
import type { AdvicePoint, NotPublished, OfficialPoint, PageLink } from '../content/guides/guide-types'
import { requirementsFor } from '../content/guides/refs'
import type { Requirement } from '../content/model'
import { cx } from './cx'
import { RequirementItem, Sources, TrustBadge, VerificationBadge, YearBadge } from './trust'
import { Badge, Callout } from './ui'

/**
 * Parts of the Application guide and Interview preparation pages (PRD §6.12,
 * §6.14). "Official requirement" and "Our advice" are separate boxes with
 * their own heading and badge, so the two can never be mistaken for each other.
 */

/** "Open <page title>" for a link in advice text. */
function linkLabel(to: string): string {
  const path = to.split('#')[0]
  const title = path ? titleFor(path) : undefined
  return title ? `Open ${title}` : 'Open'
}

function AppLink({ link, className }: { link: PageLink; className?: string }) {
  const to = link.to.startsWith('#') ? { hash: link.to } : link.to
  return (
    <Link to={to} className={cx('font-medium text-brand-700 underline underline-offset-2', className)}>
      {link.label}
    </Link>
  )
}

/** One official statement with its track, verification, note and sources. */
export function OfficialPointItem({ point }: { point: OfficialPoint }) {
  return (
    <div>
      <p className="text-sm leading-relaxed text-slate-800">{point.text}</p>
      {(point.track || (point.verification && point.verification !== 'confirmed')) && (
        <div className="mt-1 flex flex-wrap gap-1">
          {point.track && <Badge>{TRACK_NAMES[point.track]} only</Badge>}
          <VerificationBadge verification={point.verification} />
        </div>
      )}
      {point.verification === 'not-verified' && <p className="mt-1 text-xs text-amber-900">{NOT_VERIFIED_MESSAGE}</p>}
      {point.note && (
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          <span className="font-medium">Note:</span> {point.note}
        </p>
      )}
      <Sources ids={point.sourceIds} />
    </div>
  )
}

/** A verified requirement record as it is, with a badge when it holds for one track or for India only. */
function RecordItem({ requirement: r }: { requirement: Requirement }) {
  const track = Array.isArray(r.tracks) && r.tracks.length === 1 ? r.tracks[0] : null
  return (
    <div>
      {(track || r.country === 'IN') && (
        <div className="mb-1 flex flex-wrap gap-1">
          {track && <Badge>{TRACK_NAMES[track]} only</Badge>}
          {r.country === 'IN' && <Badge tone="warn">India only</Badge>}
        </div>
      )}
      <RequirementItem requirement={r} />
    </div>
  )
}

/** The official part of a step: verified requirement records and further official statements (records first unless `recordsAfter`). */
export function OfficialBlock({
  title = 'Official requirement',
  year,
  requirementIds,
  points,
  headingLevel = 3,
  recordsAfter = false,
  children,
}: {
  title?: string
  year: string
  requirementIds: string[]
  points: OfficialPoint[]
  headingLevel?: 2 | 3
  recordsAfter?: boolean
  children?: ReactNode
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const records = requirementsFor(requirementIds).map((r) => (
    <li key={r.id} className="border-l-2 border-brand-200 pl-3">
      <RecordItem requirement={r} />
    </li>
  ))
  const statements = points.map((p) => (
    <li key={p.text} className="border-l-2 border-brand-200 pl-3">
      <OfficialPointItem point={p} />
    </li>
  ))
  return (
    <div className="rounded-xl border border-brand-200 bg-white p-3" data-trust="official">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Heading className="font-semibold text-slate-900">{title}</Heading>
        <TrustBadge trust="official" />
        <YearBadge label={year} tone="neutral" />
      </div>
      <ul className="space-y-3">{recordsAfter ? [...statements, ...records] : [...records, ...statements]}</ul>
      {children}
    </div>
  )
}

/** Our advice, labelled Platform Guidance and kept apart from the official rules. */
export function AdviceBlock({ advice, title = 'Our advice', headingLevel = 3 }: { advice: AdvicePoint[]; title?: string; headingLevel?: 2 | 3 }) {
  if (!advice.length) return null
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3" data-trust="platform-guidance">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <Heading className="font-semibold text-slate-900">{title}</Heading>
        <TrustBadge trust="platform-guidance" />
      </div>
      <p className="mb-2 text-xs text-slate-600">Our suggestions, not official rules.</p>
      <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
        {advice.map((a) => (
          <li key={a.text}>
            {a.text}
            {a.to && (
              <>
                {' '}
                <AppLink link={{ label: linkLabel(a.to), to: a.to }} />
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Something no official source publishes, with who to ask (PRD §11.3). */
export function NotPublishedNotice({ item, title = 'Not verified' }: { item: NotPublished; title?: string }) {
  return (
    <Callout tone="warn" icon="alert" title={title}>
      <p>{item.text}</p>
      <p className="mt-1">{NOT_VERIFIED_MESSAGE}</p>
      <p className="mt-1">
        Ask:{' '}
        {item.ask.map((l, i) => (
          <span key={l.to}>
            {i > 0 && ', '}
            <AppLink link={l} />
          </span>
        ))}
      </p>
    </Callout>
  )
}

/**
 * Links to related pages of the app. `label` names the navigation landmark for screen readers;
 * give it when a page shows more than one list, so each landmark has its own name.
 */
export function PageLinkList({ links, title = 'Related pages', label }: { links: PageLink[]; title?: string; label?: string }) {
  if (!links.length) return null
  return (
    <nav aria-label={label ?? title}>
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
        {links.map((l) => (
          <li key={l.to} className="flex min-h-10 items-center text-sm">
            <AppLink link={l} />
          </li>
        ))}
      </ul>
    </nav>
  )
}
