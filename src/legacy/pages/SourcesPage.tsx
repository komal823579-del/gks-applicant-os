import { useLocation } from 'react-router'
import { Badge, Callout, Card, ExternalLink, PageHeader } from '../components/ui'
import { cx } from '../components/cx'
import { LAST_VERIFIED } from '../content/meta'
import { SOURCES } from '../content/sources'
import type { Source } from '../content/types'
import { formatDay } from '../../domain/dates'

const KIND_LABELS: Record<Source['kind'], string> = {
  'official-site': 'Official website',
  guideline: 'Official guideline',
  notice: 'Embassy notice',
  regulation: 'Official regulation',
  university: 'University document',
  law: 'Law',
}

export function SourcesPage() {
  const { hash } = useLocation()
  const highlighted = decodeURIComponent(hash.slice(1))

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sources"
        intro={`Every fact in this app links to one of these documents. Last checked on ${formatDay(LAST_VERIFIED, 'en-GB')}.`}
      />
      <Callout title="How facts are checked">
        <p>
          Facts are taken from NIIED’s official guidelines and cross-checked against a second official copy (another edition, an embassy notice, or a
          host university’s copy). Facts marked <strong>Verify</strong> were found in only one source or the source wording was unclear — confirm them
          in the official guideline before relying on them.
        </p>
        <p className="mt-2">
          Where the official portal could not be reached directly, the link points to an unmodified copy re-published by a government body or GKS host
          university, as noted on each source.
        </p>
      </Callout>
      <ul className="space-y-3">
        {SOURCES.map((s) => (
          <li key={s.id} id={s.id} className="scroll-mt-20">
            <Card as="div" className={cx(highlighted === s.id && 'border-brand-400 ring-2 ring-brand-100')}>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={s.kind === 'guideline' || s.kind === 'official-site' ? 'brand' : 'neutral'}>{KIND_LABELS[s.kind]}</Badge>
              </div>
              <p className="mt-2 font-semibold text-slate-900">{s.title}</p>
              <p className="mt-0.5 text-sm text-slate-600">{s.publisher}</p>
              {s.note && <p className="mt-1 text-sm text-slate-500">{s.note}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <ExternalLink href={s.url}>Open source</ExternalLink>
                <span className="text-slate-400">Checked {formatDay(s.accessed, 'en-GB')}</span>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  )
}
