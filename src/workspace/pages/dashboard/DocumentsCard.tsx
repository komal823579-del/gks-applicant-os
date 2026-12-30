import { Link } from 'react-router'
import { Icon } from '../../../components/Icon'
import type { DocumentsSummary, DocumentsSummaryLoad } from '../../data/useDocumentsSummary'
import { READY_MEANING } from '../../domain/documents'
import { Chip, CountGrid, EmptyState, WorkspaceCard } from '../../ui/parts'
import { LoadingLine, RetryPanel, TextLink } from './parts'
import { useRetry } from './useRetry'

const MY_DOCUMENTS_LINK = { label: 'Open my documents', to: '/workspace/documents' } as const

/**
 * "My documents" on the Overview (docs/phase-2/stage-4-plan.md §3): counts of what the person has marked (never a
 * score or a percentage of readiness, PRD §20.3), the expiry dates coming up or passed, and the way in. "Ready" is the
 * person's own check, and says so (D49).
 */
export function DocumentsCard({ load, reload }: { load: DocumentsSummaryLoad; reload: () => void }) {
  const { retry, headingProps } = useRetry(load.state, reload)
  const summary = load.state === 'loaded' ? load.summary : null
  return (
    <WorkspaceCard
      icon="doc"
      tone="emerald"
      title="My documents"
      subtitle={summary && summary.tracked > 0 ? `${summary.tracked} tracked` : undefined}
      headingProps={headingProps}
    >
      {load.state === 'loading' && <LoadingLine>Opening your documents…</LoadingLine>}
      {load.state === 'error' && <RetryPanel message={load.message} onRetry={retry} />}
      {summary && (summary.tracked === 0 ? <NothingTracked /> : <DocumentCounts summary={summary} />)}
    </WorkspaceCard>
  )
}

function NothingTracked() {
  return (
    <>
      <EmptyState icon="doc" title="No documents tracked yet">
        Keep each document’s status, dates, translation and authentication in one list.
      </EmptyState>
      <TextLink to={MY_DOCUMENTS_LINK.to}>Start your document list</TextLink>
    </>
  )
}

function DocumentCounts({ summary }: { summary: DocumentsSummary }) {
  return (
    <>
      <CountGrid
        items={[
          ...(summary.required > 0 ? [{ value: `${summary.requiredReady} of ${summary.required}`, label: 'required ready' }] : []),
          { value: String(summary.ready), label: 'ready' },
          { value: String(summary.inProgress), label: 'in progress' },
          { value: String(summary.notStarted), label: 'not started' },
          ...(summary.needsRenewal > 0 ? [{ value: String(summary.needsRenewal), label: 'need renewal' }] : []),
        ]}
      />
      <p className="text-xs text-slate-600">{READY_MEANING}</p>
      {summary.expiring.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Expiry dates</h3>
          <ul className="mt-1 divide-y divide-slate-100">
            {summary.expiring.map((d) => (
              <li key={d.id}>
                <Link to={`/workspace/documents/${d.id}`} className="-mx-2 flex min-h-11 items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-slate-50">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium break-words text-slate-900">{d.name}</span>
                    <span className="mt-1 flex">
                      <Chip tone={d.expired ? 'rose' : 'amber'} icon="calendar">
                        {d.text}
                      </Chip>
                    </span>
                  </span>
                  <Icon name="chevronRight" className="h-5 w-5 shrink-0 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <TextLink to={MY_DOCUMENTS_LINK.to}>{MY_DOCUMENTS_LINK.label}</TextLink>
    </>
  )
}
