import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { NOT_VERIFIED_MESSAGE } from '../content/config'
import type { CountryNote, Fact, ProgramId, Requirement, SourceId, TrustClass, Verification } from '../content/model'
import { getSource } from '../content/sources'
import { audienceLabels } from '../domain/checklist'
import { formatDay } from '../domain/dates'
import { cx } from './cx'
import { Icon } from './Icon'
import { LanguageFlag } from './LanguageFlag'
import { TRUST_DESCRIPTIONS, TRUST_LABELS, TRUST_TONES, VERIFICATION_HINTS, VERIFICATION_LABELS } from './labels'
import type { Tone } from './tones'
import { Badge, Callout, ExternalLink } from './ui'

export function TrustBadge({ trust }: { trust: TrustClass }) {
  return (
    <Badge tone={TRUST_TONES[trust]} title={TRUST_DESCRIPTIONS[trust]}>
      {TRUST_LABELS[trust]}
    </Badge>
  )
}

export function VerificationBadge({ verification }: { verification?: Verification }) {
  const label = verification ? VERIFICATION_LABELS[verification] : null
  if (!verification || !label) return null
  const tone: Tone = verification === 'not-verified' ? 'warn' : verification === 'varies' ? 'warn' : 'neutral'
  return (
    <Badge tone={tone} title={VERIFICATION_HINTS[verification]}>
      {label}
    </Badge>
  )
}

export function YearBadge({ label, tone = 'brand' }: { label: string; tone?: Tone }) {
  return (
    <Badge tone={tone}>
      <Icon name="calendar" className="h-3 w-3" />
      {label}
    </Badge>
  )
}

export function CheckedOn({ date }: { date: string }) {
  return <span>Checked {formatDay(date, 'en-GB')}</span>
}

/**
 * PRD §11.2 source display: name, official link, applicable year, the date
 * checked. Collapsed by default so lists stay readable on a phone.
 */
export function Sources({ ids, className, note, extra }: { ids: SourceId[]; className?: string; note?: ReactNode; extra?: ReactNode }) {
  const unique = [...new Set(ids)]
  if (!unique.length) return null
  const sources = unique.map(getSource)
  const first = sources[0]
  return (
    <details className={cx('group/src mt-1 text-xs text-slate-600', className)}>
      <summary className="inline-flex min-h-8 items-center gap-1 rounded-md py-1 text-slate-600 hover:text-slate-800">
        <Icon name="link" className="h-3.5 w-3.5" />
        <span>
          Source: {first.short}
          {sources.length > 1 && ` +${sources.length - 1}`}
          {note && ' · note'}
        </span>
        <Icon name="chevronDown" className="h-3.5 w-3.5 transition group-open/src:rotate-180" />
      </summary>
      {note && (
        <p className="mt-1 rounded-lg bg-slate-50 px-3 py-2 leading-relaxed text-slate-700">
          <span className="font-medium">Note:</span> {note}
        </p>
      )}
      {extra && <p className="mt-1 pl-3 text-slate-500">{extra}</p>}
      <ul className="mt-1 space-y-2 border-l-2 border-slate-200 pl-3">
        {sources.map((s) => (
          <li key={s.id}>
            <p className="font-medium text-slate-800">
              {s.title} <span className="font-normal text-slate-500">({s.id})</span>
            </p>
            <p>
              {s.organization}
              {s.applicableYear && ` · applies to ${s.applicableYear}`}
              {s.publicationDate && ` · published ${formatDay(s.publicationDate, 'en-GB')}`}
              {` · checked ${formatDay(s.lastVerified, 'en-GB')}`}
            </p>
            {s.reachable === 'no' && <p className="text-amber-800">Could not be opened when checked; nothing from it is quoted.</p>}
            {s.reachable === 'not-checked' && <p className="text-amber-800">Link not yet checked.</p>}
            <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1">
              {s.url && <ExternalLink href={s.url}>Open official page</ExternalLink>}
              {s.files?.map((f) => (
                <ExternalLink key={f.url} href={f.url}>
                  {f.label}
                </ExternalLink>
              ))}
              <Link to={`/sources#${s.id}`} className="font-medium text-slate-600 underline underline-offset-2">
                Source library
              </Link>
            </p>
          </li>
        ))}
      </ul>
    </details>
  )
}

/** One statement with its classification, year, verification and sources. */
export function FactItem({ fact, showYear = false, showTrust = false }: { fact: Fact; showYear?: boolean; showTrust?: boolean }) {
  const badges: ReactNode[] = []
  if (showTrust || fact.trust !== 'official') badges.push(<TrustBadge key="t" trust={fact.trust} />)
  if (showYear && fact.year) badges.push(<YearBadge key="y" label={fact.year} tone="neutral" />)
  if (fact.verification && VERIFICATION_LABELS[fact.verification]) badges.push(<VerificationBadge key="v" verification={fact.verification} />)
  if (fact.languageDifference) badges.unshift(<LanguageFlag key="l" id={fact.languageDifference} />)
  return (
    <div>
      <p className="leading-relaxed text-slate-800">{fact.text}</p>
      {badges.length > 0 && <div className="mt-1 flex flex-wrap items-center gap-1">{badges}</div>}
      <Sources ids={fact.sourceIds} note={fact.note} />
    </div>
  )
}

export function FactList({ facts, showYear }: { facts: Fact[]; showYear?: boolean }) {
  return (
    <ul className="space-y-3">
      {facts.map((f) => (
        <li key={f.text} className="flex gap-2">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <FactItem fact={f} showYear={showYear} />
          </div>
        </li>
      ))}
    </ul>
  )
}

const SCOPE_LABELS: Record<Requirement['scope'], string | null> = {
  universal: null,
  conditional: 'Only if it applies to you',
  optional: 'Optional',
}

/** A row of the requirement matrix (docs/research/C), as shown to users. */
export function RequirementItem({ requirement: r, yearLabel }: { requirement: Requirement; yearLabel?: string }) {
  const scope = SCOPE_LABELS[r.scope]
  return (
    <div>
      <p className="font-medium text-slate-900">{r.title}</p>
      <p className="mt-0.5 text-sm leading-relaxed text-slate-700">{r.description}</p>
      <div className="mt-1 flex flex-wrap items-center gap-1">
        <LanguageFlag id={r.languageDifference} />
        {yearLabel && <YearBadge label={yearLabel} tone="neutral" />}
        {r.edition && <Badge>{r.edition}</Badge>}
        {scope && <Badge>{scope}</Badge>}
        <VerificationBadge verification={r.verification} />
      </div>
      {r.verification === 'not-verified' && <p className="mt-1 text-xs text-amber-900">{NOT_VERIFIED_MESSAGE}</p>}
      <Sources
        ids={r.sourceIds}
        note={r.note}
        extra={
          <>
            Set by {r.setBy}
            {r.reference && ` · ${r.reference}`} · ref. {r.id}
          </>
        }
      />
    </div>
  )
}

/** PRD §11.3 notice for a requirement or year that has not been verified. */
export function NotVerifiedNotice({ children, title = 'Not verified' }: { children?: ReactNode; title?: string }) {
  return (
    <Callout tone="warn" icon="alert" title={title}>
      <p>{NOT_VERIFIED_MESSAGE}</p>
      {children && <div className="mt-1">{children}</div>}
    </Callout>
  )
}

/** Label for a block of content: its classification and, optionally, its year. */
export function BlockLabel({ trust, year }: { trust: TrustClass; year?: string }) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-1">
      <TrustBadge trust={trust} />
      {year && <YearBadge label={year} tone="neutral" />}
    </div>
  )
}

/**
 * Notices for pages built on the 2027 GKS-U guideline: users who chose GKS-G,
 * and anyone preparing for 2028, whose guideline is not published yet.
 */
export function GksuBasisNotices({ program, subject }: { program: ProgramId | null; subject: string }) {
  return (
    <>
      {program === 'gks-g' && (
        <NotVerifiedNotice title={`This ${subject} follows GKS-U`}>
          You chose the graduate programme (GKS-G). Its documents and rules differ, and the 2027 GKS-G guideline is not published yet. This {subject} follows the 2027
          GKS-U guideline.
        </NotVerifiedNotice>
      )}
      <NotVerifiedNotice title="Applying for 2028?">
        This {subject} follows the 2027 GKS-U guideline, the latest published. The 2028 guideline is not published yet, and its documents, dates and rules may
        change: check again when it is posted.
      </NotVerifiedNotice>
    </>
  )
}

/** Information that holds for one country only, labelled as such (PRD §6.8). */
export function CountryNoteCard({ note }: { note: CountryNote }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
      <h3 className="font-semibold text-slate-900">{note.title}</h3>
      <div className="mt-1 flex flex-wrap gap-1">
        {audienceLabels({ countries: [note.country] }).map((l) => (
          <Badge key={l} tone="warn">
            {l}
          </Badge>
        ))}
        <TrustBadge trust={note.trust} />
        <YearBadge label={note.year} tone="neutral" />
        <VerificationBadge verification={note.verification} />
      </div>
      {note.verification === 'not-verified' && <p className="mt-2 text-sm font-medium text-amber-900">{NOT_VERIFIED_MESSAGE}</p>}
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-700">
        {note.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <Sources ids={note.sourceIds} />
    </div>
  )
}
