import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../../components/Icon'
import { Button } from '../../../components/ui'
import type { StoredDocument } from '../../data/documentRepository'
import type { DocumentActions } from '../../data/useDocuments'
import { DOCUMENT_LIMITS, DOCUMENT_STATUS_LABELS, DOCUMENT_STATUSES, type DocumentProblem } from '../../domain/documents'
import { entriesToAdd, type DocumentSet, type GuideEntryOffer } from '../../domain/documentSets'
import type { ProfileFields } from '../../domain/profile'
import { Chip, WorkspaceCard } from '../../ui/parts'
import { TextInput } from '../profile/fields'
import { PlainSelect } from '../roadmap/fields'
import { LINK_CLASS } from '../roadmap/format'
import { NoticeLine, type Notice } from '../roadmap/parts'
import { CHECK_ID, documentFormProblems, ownDocumentFields } from './documentForm'
import { DocumentRequirementChip } from './parts'

/** The two ways to add a document once the list exists: from the Document Guide (D43), or one of the person's own. */

/** A link to a document just added, so the person can fill in its details. */
function OpenLink({ added }: { added: { id: string; name: string } | null }) {
  if (!added) return null
  return (
    <Link to={`/workspace/documents/${added.id}`} className={`inline-flex min-h-11 items-center gap-1 text-sm ${LINK_CLASS}`}>
      Open “{added.name}”
    </Link>
  )
}

/**
 * "Add from the Document Guide": the guide's entries not in the list yet, folded. Entries the profile shows don't
 * apply are still offered (the person decides), marked with the reason.
 */
export function AddFromGuideCard({ set, documents, profile, actions }: { set: DocumentSet; documents: readonly StoredDocument[]; profile: ProfileFields; actions: DocumentActions }) {
  const offers = useMemo(() => entriesToAdd(set, documents, profile), [set, documents, profile])
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [added, setAdded] = useState<{ id: string; name: string } | null>(null)
  const running = useRef(false)

  const add = async (offer: GuideEntryOffer) => {
    if (running.current) return
    running.current = true
    setBusy(offer.id)
    setNotice(null)
    setAdded(null)
    const result = await actions.addDocuments([{ id: offer.id, fields: offer.fields }])
    running.current = false
    setBusy(null)
    if (result.ok) {
      setAdded({ id: offer.id, name: offer.fields.name })
      setNotice({ tone: 'info', text: `“${offer.fields.name}” added.` })
    } else setNotice({ tone: 'error', text: result.message })
  }

  return (
    <WorkspaceCard
      icon="book"
      title="Add from the Document Guide"
      subtitle={offers.length === 0 ? `Every document in the ${set.title} is in your list.` : `${offers.length === 1 ? '1 document' : `${offers.length} documents`} not in your list yet.`}
    >
      <NoticeLine notice={notice} busy={busy !== null} />
      <OpenLink added={added} />
      {offers.length > 0 && (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-2 font-medium text-brand-700">Show them</summary>
          <ul className="mt-1 divide-y divide-slate-100 rounded-xl border border-slate-200">
            {offers.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-medium leading-snug text-slate-900">{o.entry.name}</p>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <DocumentRequirementChip requirement={o.entry.requirement} />
                    {o.leftOut && (
                      <Chip tone="slate" icon="minusCircle">
                        {`Left out: ${o.leftOut.join(', ')}`}
                      </Chip>
                    )}
                    {o.fields.needsReview && (
                      <Chip tone="amber" icon="alert">
                        {`Needs review: ${o.reasons.join(', ')}`}
                      </Chip>
                    )}
                  </span>
                  {o.entry.condition && o.entry.requirement !== 'required' && <p className="text-xs leading-snug text-slate-600">{o.entry.condition}</p>}
                </div>
                <Button variant="secondary" onClick={() => void add(o)} disabled={busy !== null} label={`Add: “${o.entry.name}”`}>
                  <Icon name="plus" className="h-4 w-4" />
                  {busy === o.id ? 'Adding…' : 'Add'}
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </WorkspaceCard>
  )
}

type OwnValues = { name: string; customLabel: string; status: string }
const STATUS_OPTIONS = DOCUMENT_STATUSES.map((s) => ({ value: s, label: DOCUMENT_STATUS_LABELS[s] }))
const EMPTY: OwnValues = { name: '', customLabel: '', status: 'not-started' }

/**
 * "Add your own document" (PRD §10.2): a name, and if wanted a label and a status. Problems show at the field before
 * anything is sent; the document shows in the list once Firestore has confirmed it.
 */
export function AddOwnDocumentCard({ actions, onDirty }: { actions: DocumentActions; onDirty: (dirty: boolean) => void }) {
  const [values, setValues] = useState<OwnValues>(EMPTY)
  const [problems, setProblems] = useState<DocumentProblem[]>([])
  const [notice, setNotice] = useState<Notice | null>(null)
  const [added, setAdded] = useState<{ id: string; name: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  const dirty = values.name.trim() !== '' || values.customLabel.trim() !== '' || values.status !== EMPTY.status
  useEffect(() => {
    onDirty(dirty)
  }, [dirty, onDirty])

  const change = (field: keyof OwnValues) => (value: string) => {
    setValues((v) => ({ ...v, [field]: value }))
    setProblems((p) => p.filter((x) => x.field !== field))
    setNotice(null)
    setAdded(null)
  }
  const problem = (field: keyof OwnValues) => problems.find((p) => p.field === field)?.message

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (running.current) return
    const fields = ownDocumentFields(values)
    const found = documentFormProblems(CHECK_ID, fields)
    if (found.length > 0) {
      setProblems(found)
      setNotice({ tone: 'error', text: 'Some details need a change before the document can be added.' })
      const control = form.current?.elements.namedItem(found[0].field)
      if (control instanceof HTMLElement) control.focus()
      return
    }
    running.current = true
    setBusy(true)
    setNotice(null)
    const result = await actions.createOwnDocument(fields)
    running.current = false
    setBusy(false)
    if (result.ok) {
      setValues(EMPTY)
      setProblems([])
      setAdded({ id: result.value.id, name: result.value.name })
      setNotice({ tone: 'info', text: `“${result.value.name}” added.` })
    } else {
      setProblems(result.problems ?? [])
      setNotice({ tone: 'error', text: result.message })
    }
  }

  return (
    <WorkspaceCard icon="plus" title="Add your own document" subtitle="Any other paper you need, such as a bank statement. Only you can see it.">
      <form ref={form} noValidate onSubmit={(e) => void submit(e)} aria-label="Add your own document" aria-busy={busy || undefined} className="space-y-4">
        <TextInput id="new-document-name" name="name" label="Name" value={values.name} onChange={change('name')} maxLength={DOCUMENT_LIMITS.name} problem={problem('name')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput
            id="new-document-label"
            name="customLabel"
            label="Your label (optional)"
            value={values.customLabel}
            onChange={change('customLabel')}
            maxLength={DOCUMENT_LIMITS.customLabel}
            problem={problem('customLabel')}
          />
          <PlainSelect id="new-document-status" name="status" label="Status" value={values.status} onChange={change('status')} options={STATUS_OPTIONS} problem={problem('status')} />
        </div>
        <NoticeLine notice={notice} busy={busy} />
        <OpenLink added={added} />
        <Button type="submit" disabled={busy} className="w-full sm:w-auto">
          <Icon name="plus" className="h-4 w-4" />
          {busy ? 'Adding…' : 'Add document'}
        </Button>
      </form>
    </WorkspaceCard>
  )
}
