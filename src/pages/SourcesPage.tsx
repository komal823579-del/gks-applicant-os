import { TRUST_DESCRIPTIONS } from '../components/labels'
import { CheckedOn, TrustBadge } from '../components/trust'
import { Fold } from '../components/fold'
import { plural } from '../components/foldCounts'
import { Icon } from '../components/Icon'
import { Badge, Callout, ExternalLink, PageHeader } from '../components/ui'
import { LAST_VERIFIED, RESEARCH_URL } from '../content/config'
import type { SourceCategory, TrustClass } from '../content/model'
import { SOURCE_LIST, type RegistrySource } from '../content/sources'
import { formatDay } from '../domain/dates'

/** PRD §6.16 categories, in the order applicants usually need them. */
const CATEGORIES: { id: SourceCategory; title: string; empty?: string }[] = [
  { id: 'niied', title: 'NIIED' },
  { id: 'study-in-korea', title: 'Study in Korea' },
  { id: 'embassy', title: 'Embassy' },
  { id: 'education-centre', title: 'Korean Education Centre' },
  { id: 'universities', title: 'Universities' },
  { id: 'departments', title: 'Departments' },
  { id: 'india', title: 'India' },
  { id: 'immigration', title: 'Immigration and visa' },
  { id: 'pre-departure', title: 'Pre-departure and life in Korea' },
  { id: 'applicant-experiences', title: 'Applicant experiences' },
]

const inCategory = (s: RegistrySource, c: SourceCategory) => s.category === c || (s.alsoIn?.includes(c) ?? false)

/** `anchor` is set only where the source is listed under its main category, so each id appears once on the page. */
function SourceEntry({ s, anchor }: { s: RegistrySource; anchor: boolean }) {
  return (
    <li id={anchor ? s.id : undefined} className="scroll-mt-20 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <TrustBadge trust={s.trust} />
        <span className="text-xs text-slate-500">{s.id}</span>
        {s.reachable === 'no' && <Badge tone="warn">Could not be opened</Badge>}
      </div>
      <p className="mt-1 font-semibold text-slate-900">{s.title}</p>
      <p className="text-sm text-slate-600">{s.organization}</p>
      <details className="group/srcd mt-1 text-sm">
        <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1 font-medium text-slate-700 hover:text-slate-900 [&::-webkit-details-marker]:hidden">
          Year, dates and what it is used for
          <Icon name="chevronDown" className="h-4 w-4 transition group-open/srcd:rotate-180" />
        </summary>
        <dl className="mt-1 grid gap-x-4 gap-y-1 sm:grid-cols-[9rem_1fr]">
          {s.applicableYear && (
            <>
              <dt className="text-slate-500">Applies to</dt>
              <dd className="text-slate-800">{s.applicableYear}</dd>
            </>
          )}
          {s.publicationDate && (
            <>
              <dt className="text-slate-500">Published</dt>
              <dd className="text-slate-800">{formatDay(s.publicationDate, 'en-GB')}</dd>
            </>
          )}
          <dt className="text-slate-500">Last checked</dt>
          <dd className="text-slate-800">{formatDay(s.lastVerified, 'en-GB')}</dd>
          <dt className="text-slate-500">Used for</dt>
          <dd className="text-slate-800">{s.usedFor}</dd>
          {s.note && (
            <>
              <dt className="text-slate-500">Note</dt>
              <dd className="text-slate-800">{s.note}</dd>
            </>
          )}
        </dl>
      </details>
      {s.reachable === 'no' && (
        <p className="mt-2 text-sm text-amber-900">This source could not be opened when checked, so nothing from it is quoted in the app.</p>
      )}
      {(s.url || s.files?.length) && (
        <ul className="mt-2 flex flex-col gap-1.5 text-sm">
          {s.url && (
            <li>
              <ExternalLink href={s.url}>Open the official page</ExternalLink>
            </li>
          )}
          {s.files?.map((f) => (
            <li key={f.url}>
              <ExternalLink href={f.url}>{f.label}</ExternalLink>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

export function SourcesPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Source library"
        intro="Every source this app uses, with its classification, the year it applies to and the date it was last checked. Always rely on the newest official announcement."
        meta={<CheckedOn date={LAST_VERIFIED} />}
      />

      <Fold id="classification" icon="info" title="How sources are classified" hint="Official, applicant experience, our guidance, unverified.">
        <ul className="space-y-2 text-sm">
          {(['official', 'applicant-experience', 'platform-guidance', 'unverified'] as TrustClass[]).map((t) => (
            <li key={t} className="flex flex-wrap items-center gap-2">
              <TrustBadge trust={t} />
              <span className="text-slate-600">{TRUST_DESCRIPTIONS[t]}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3">
          <Callout icon="info">
            Where the English and Korean versions of a guideline differ, the Korean text is followed: the English is NIIED’s translation of it, and NIIED’s guidelines have said the Korean text prevails. Every conflict
            found during research is recorded in the{' '}
            <ExternalLink href={RESEARCH_URL}>research report</ExternalLink>.
          </Callout>
        </div>
      </Fold>

      <div className="space-y-3">
        {CATEGORIES.map((c) => {
          const sources = SOURCE_LIST.filter((s) => inCategory(s, c.id))
          if (!sources.length) return null
          return (
            <Fold key={c.id} id={`category-${c.id}`} title={c.title} counts={[{ label: plural(sources.length, 'source') }]}>
              {c.id === 'departments' && <p className="text-sm text-slate-600">Department lists are published inside each university’s University Information files.</p>}
              <ul className="divide-y divide-slate-100">
                {sources.map((s) => (
                  <SourceEntry key={`${c.id}-${s.id}`} s={s} anchor={s.category === c.id} />
                ))}
              </ul>
            </Fold>
          )
        })}
      </div>
    </div>
  )
}
