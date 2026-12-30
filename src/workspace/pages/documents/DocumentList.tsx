import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { cx } from '../../../components/cx'
import { plural } from '../../../components/foldCounts'
import { Icon } from '../../../components/Icon'
import { Button, SelectField } from '../../../components/ui'
import type { StoredDocument } from '../../data/documentRepository'
import { documentFields, type DocumentActions } from '../../data/useDocuments'
import { READY_MEANING } from '../../domain/documents'
import {
  documentCounts,
  documentFlags,
  filterDocuments,
  inGuideOrder,
  NO_DOCUMENT_FILTERS,
  STATUS_GROUP_LABELS,
  STATUS_GROUPS,
  type DocumentFilters,
  type DocumentSet,
  type StatusGroup,
} from '../../domain/documentSets'
import type { ProfileFields } from '../../domain/profile'
import { EmptyState, StatTile, WorkspaceCard } from '../../ui/parts'
import { dayLabel } from '../roadmap/format'
import { LIST_GROUP_ORDER, LIST_GROUP_TITLES, listGroup } from './format'
import { DocumentChips } from './parts'

/**
 * The tracked documents of My documents (PRD §10.2, §10.5): plain counts, the meaning of "Ready", filters (status,
 * Required only, needs attention) and a card per document grouped as the Document Guide groups them, each linking to
 * its page. Archived documents are folded away, each with Restore.
 */

type Planning = Pick<ProfileFields, 'intendedLevel' | 'track' | 'citizenshipCountry'>

/** The counts and what "Ready" means. Counts only: never a score or a percentage (PRD §20.3). */
export function DocumentsSummary({ documents, profile, today, set, notice }: { documents: readonly StoredDocument[]; profile: Planning; today: string; set: DocumentSet | undefined; notice: ReactNode }) {
  const c = documentCounts(documents, profile, today)
  const fromGuide = set && documents.some((d) => d.setId === set.id)
  return (
    <WorkspaceCard
      icon="doc"
      title="Your documents"
      subtitle={fromGuide ? `From the ${set.title}, checked ${dayLabel(set.version)}. Only you can see them.` : 'Only you can see them.'}
      headingProps={{ id: 'documents-heading', tabIndex: -1 }}
    >
      {notice}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatTile icon="doc" tone="brand" value={c.tracked} label="tracked" />
        <StatTile icon="checkCircle" tone="emerald" value={c.byGroup.ready} label="ready" />
        <StatTile icon="clock" tone="sky" value={c.byGroup['in-progress']} label="in progress" />
        <StatTile icon="minusCircle" tone="slate" value={c.byGroup['not-started']} label="not started" />
        {c.attention > 0 && <StatTile icon="alert" tone="amber" value={c.attention} label="need attention" className="col-span-2 sm:col-span-4" />}
      </div>
      <p className="flex gap-2 text-sm text-slate-700">
        <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
        <span>{READY_MEANING}</span>
      </p>
    </WorkspaceCard>
  )
}

function DocumentCard({ doc, profile, today }: { doc: StoredDocument; profile: Planning; today: string }) {
  const flags = documentFlags(doc, profile)
  const ready = doc.status === 'ready'
  return (
    <li className={cx('rounded-xl border bg-white p-3', ready ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200')}>
      <div className="min-w-0 space-y-1.5">
        <Link to={`/workspace/documents/${doc.id}`} className="block font-semibold leading-snug text-slate-900 underline-offset-2 hover:underline">
          {doc.name}
        </Link>
        {doc.customLabel && <p className="text-sm text-slate-600">{doc.customLabel}</p>}
        <DocumentChips doc={doc} flags={flags} today={today} />
      </div>
    </li>
  )
}

/** The documents that are not archived: filters, then cards by group. */
export function DocumentViews({ documents, profile, set, today }: { documents: readonly StoredDocument[]; profile: Planning; set: DocumentSet | undefined; today: string }) {
  const [filters, setFilters] = useState<DocumentFilters>(NO_DOCUMENT_FILTERS)
  const active = useMemo(() => inGuideOrder(documents.filter((d) => d.archivedAt === null), set), [documents, set])
  const counts = documentCounts(active, profile, today)
  const shown = filterDocuments(active, filters, profile, today)
  const filtered = filters.status !== 'all' || filters.requiredOnly || filters.attention
  const statusOptions = [
    { value: 'all', label: 'All statuses' },
    ...STATUS_GROUPS.map((g) => ({ value: g, label: `${STATUS_GROUP_LABELS[g]} (${counts.byGroup[g]})` })),
  ]
  const groups = LIST_GROUP_ORDER.map((g) => ({ id: g, docs: shown.filter((d) => listGroup(d) === g) })).filter((g) => g.docs.length > 0)

  return (
    <section aria-labelledby="documents-list" className="space-y-3">
      <h2 id="documents-list" className="text-lg font-semibold text-slate-900">
        Your list
      </h2>
      {active.length === 0 ? (
        <EmptyState icon="doc" title="No documents in your list">
          Add one from the Document Guide or your own below.
        </EmptyState>
      ) : (
        <>
          <div role="group" aria-label="Filters" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <SelectField id="filter-status" label="Filter by status" value={filters.status} options={statusOptions} onChange={(v) => setFilters((f) => ({ ...f, status: v as StatusGroup | 'all' }))} />
            <div className="flex flex-wrap gap-2">
              <Toggle pressed={filters.requiredOnly} onClick={() => setFilters((f) => ({ ...f, requiredOnly: !f.requiredOnly }))}>
                Required only
              </Toggle>
              <Toggle pressed={filters.attention} onClick={() => setFilters((f) => ({ ...f, attention: !f.attention }))}>
                {`Needs attention (${counts.attention})`}
              </Toggle>
              {filtered && (
                <Button variant="ghost" onClick={() => setFilters(NO_DOCUMENT_FILTERS)}>
                  <Icon name="x" className="h-4 w-4" />
                  Clear filters
                </Button>
              )}
            </div>
          </div>
          <p role="status" className="text-sm text-slate-600">
            {`Showing ${shown.length} of ${plural(active.length, 'document')}`}
          </p>
          {groups.length > 0 ? (
            groups.map((g) => (
              <section key={g.id} aria-labelledby={`group-${g.id}`} className="space-y-2">
                <h3 id={`group-${g.id}`} className="text-sm font-semibold text-slate-700">
                  {`${LIST_GROUP_TITLES[g.id]} · ${g.docs.length}`}
                </h3>
                <ul className="space-y-2.5">
                  {g.docs.map((d) => (
                    <DocumentCard key={d.id} doc={d} profile={profile} today={today} />
                  ))}
                </ul>
              </section>
            ))
          ) : (
            <EmptyState icon="filter" title="No documents match">
              Change or clear the filters.
            </EmptyState>
          )}
        </>
      )}
    </section>
  )
}

/** A filter that is on or off. */
function Toggle({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        'inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1 ring-inset transition',
        pressed ? 'bg-brand-700 text-white ring-brand-700 hover:bg-brand-800' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50',
      )}
    >
      <Icon name={pressed ? 'checkCircle' : 'filter'} className="h-4 w-4 shrink-0" />
      {children}
    </button>
  )
}

/** Archived documents, folded: each can be restored. */
export function ArchivedDocuments({ documents, actions }: { documents: readonly StoredDocument[]; actions: DocumentActions }) {
  const archived = documents.filter((d) => d.archivedAt !== null)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string } | null>(null)
  if (archived.length === 0 && !message) return null
  const restore = async (doc: StoredDocument) => {
    if (busy) return
    setBusy(doc.id)
    setMessage(null)
    const result = await actions.saveDocument(doc, documentFields(doc), 'restore')
    setBusy(null)
    setMessage(result.ok ? { tone: 'info', text: `“${doc.name}” restored.` } : { tone: 'error', text: result.message })
  }
  return (
    <details className="group/arch rounded-2xl border border-dashed border-slate-300 bg-white/60">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 py-3 font-semibold text-slate-800 [&::-webkit-details-marker]:hidden">
        <Icon name="archive" className="h-5 w-5 text-slate-500" />
        <span className="flex-1">Archived documents ({archived.length})</span>
        <Icon name="chevronDown" className="h-5 w-5 text-slate-400 transition group-open/arch:rotate-180" />
      </summary>
      <div className="space-y-2 border-t border-slate-200 px-4 pb-4 pt-3">
        {message?.tone === 'error' ? (
          <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
            {message.text}
          </p>
        ) : (
          <p role="status" className="text-sm text-emerald-800">
            {message?.text ?? ''}
          </p>
        )}
        <ul className="space-y-2">
          {archived.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
              <Link to={`/workspace/documents/${d.id}`} className="min-w-0 flex-1 font-medium text-slate-900 underline-offset-2 hover:underline">
                {d.name}
              </Link>
              <Button variant="secondary" onClick={() => void restore(d)} disabled={busy !== null} label={`Restore: “${d.name}”`}>
                <Icon name="undo" className="h-4 w-4" />
                Restore
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </details>
  )
}
