import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Icon } from '../../components/Icon'
import { Sources, TrustBadge, VerificationBadge } from '../../components/trust'
import { Button, ButtonLink, Callout, Card, PageHeader } from '../../components/ui'
import type { DocumentGuideEntry } from '../../content/model'
import { audienceLabels } from '../../domain/checklist'
import { useNow } from '../../pwa/usePwa'
import type { StoredDocument } from '../data/documentRepository'
import { documentFields, useDocuments, type DocumentActions, type DocumentWriteResult } from '../data/useDocuments'
import { profileFields, useProfileRecord } from '../data/useProfileRecord'
import { useRoadmapRecords } from '../data/useRoadmap'
import { PREVIEW_NOTICE } from '../domain/account'
import {
  DOCUMENT_LIMITS,
  DOCUMENT_REQUIREMENT_LABELS,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_STATUSES,
  READY_MEANING,
  STEP_STATUS_LABELS,
  STEP_STATUSES,
  type DocumentFields,
  type DocumentProblem,
} from '../domain/documents'
import { documentFlags, entryOf, getDocumentSet, taskForDocument } from '../domain/documentSets'
import type { ProfileFields } from '../domain/profile'
import { getTemplate, localToday } from '../domain/roadmapTemplate'
import { LeaveGuard } from '../ui/LeaveGuard'
import { Chip, TaskStatusChip, WorkspaceCard } from '../ui/parts'
import { LIST_GROUP_TITLES, listGroup, STEPS } from './documents/format'
import { DocumentChips } from './documents/parts'
import { documentFormChanged, documentFormProblems, fromDocumentForm, toDocumentForm, type DocumentFormField, type DocumentFormValues } from './documents/documentForm'
import { DateSelectInput, SelectInput, TextInput } from './profile/fields'
import { PlainSelect, TextArea } from './roadmap/fields'
import { dayLabel, detailValue, LINK_CLASS } from './roadmap/format'
import { FlagBox, NoticeLine, type Notice } from './roadmap/parts'
import { WorkspaceGate } from './WorkspaceGate'
import { WorkspaceNav } from './WorkspaceNav'

/**
 * A document (PRD §10.2–§10.5; docs/phase-2/stage-4-plan.md D48–D50, D60): what the Document Guide says about it, its
 * roadmap task, anything to look at (needs review, changed or removed in the guide, may not apply), and the person's
 * own details: status, dates, the three steps and a private note. Saved from the version shown: a change made
 * meanwhile on another device is never overwritten.
 */
export function DocumentPage() {
  const { documentId = '' } = useParams()
  return (
    <div className="space-y-5">
      <PageHeader title="Document" back={{ to: '/workspace/documents', label: 'My documents' }} />
      <WorkspaceNav />
      <Callout tone="warn" icon="alert">
        {PREVIEW_NOTICE}
      </Callout>
      <WorkspaceGate>{(user) => <DocumentBody key={documentId} uid={user.uid} documentId={documentId} />}</WorkspaceGate>
    </div>
  )
}

function DocumentBody({ uid, documentId }: { uid: string; documentId: string }) {
  const { load, reload, actions } = useDocuments(uid)
  const profileRecord = useProfileRecord(uid)
  const navigate = useNavigate()
  // Set while this document is being deleted: once it is gone, the page leaves instead of saying it isn't there.
  const [deleting, setDeleting] = useState(false)
  const region = useRef<HTMLDivElement>(null)
  const retried = useRef(false)
  const loading = load.state === 'loading' || profileRecord.load.state === 'loading'
  useEffect(() => {
    if (!retried.current || loading) return
    retried.current = false
    region.current?.focus()
  }, [loading])
  // The profile only adds what depends on the planning details; the document shows without it.
  const profile = useMemo(() => (profileRecord.load.state === 'loaded' ? profileFields(profileRecord.load.profile) : null), [profileRecord.load])

  const doc = load.state === 'loaded' ? load.records.find((d) => d.id === documentId) : undefined
  return (
    <div ref={region} tabIndex={-1} className="space-y-5 outline-none">
      {loading && (
        <Card>
          <p role="status" className="flex items-center gap-2 text-slate-700">
            <Icon name="clock" className="h-5 w-5 shrink-0 text-brand-700" />
            Opening your document…
          </p>
        </Card>
      )}
      {!loading && load.state === 'error' && (
        <Card className="space-y-3">
          <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
            {load.message}
          </p>
          <Button
            onClick={() => {
              retried.current = true
              reload()
            }}
            className="w-full sm:w-auto"
          >
            Try again
          </Button>
        </Card>
      )}
      {!loading &&
        load.state === 'loaded' &&
        (doc ? (
          <DocumentView
            uid={uid}
            doc={doc}
            profile={profile}
            actions={actions}
            onDelete={async () => {
              setDeleting(true)
              const result = await actions.deleteOwnDocument(doc.id)
              if (result.ok) navigate('/workspace/documents', { state: { notice: `“${doc.name}” deleted.` } })
              else setDeleting(false)
              return result
            }}
          />
        ) : deleting ? (
          <Card>
            <p role="status" className="text-slate-700">
              Deleting…
            </p>
          </Card>
        ) : (
          <Card className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-900">Not in your documents</h2>
            <p className="text-sm text-slate-700">This document isn’t in your list. It may have been deleted.</p>
            <ButtonLink to="/workspace/documents" className="w-full sm:w-auto">
              Back to My documents
            </ButtonLink>
          </Card>
        ))}
    </div>
  )
}

function DocumentView({
  uid,
  doc,
  profile,
  actions,
  onDelete,
}: {
  uid: string
  doc: StoredDocument
  profile: ProfileFields | null
  actions: DocumentActions
  onDelete: () => Promise<DocumentWriteResult<void>>
}) {
  const now = useNow()
  const today = localToday(now)
  const flags = documentFlags(doc, profile)
  const entry = entryOf(doc)
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const running = useRef(false)
  const [dirty, setDirty] = useState(false)

  /** One action of the page at a time (flags, archive, restore), from the document as saved. */
  const run = async (key: string, write: () => Promise<DocumentWriteResult<StoredDocument>>, done: string) => {
    if (running.current) return
    running.current = true
    setBusy(key)
    setNotice(null)
    const result = await write()
    running.current = false
    setBusy(null)
    setNotice(result.ok ? { tone: 'info', text: done } : { tone: 'error', text: result.message })
  }
  const act = (key: string, next: DocumentFields, done: string, archive: 'archive' | 'restore' | null = null) => run(key, () => actions.saveDocument(doc, next, archive), done)
  const saved = documentFields(doc)
  const subtitle = doc.customLabel ?? (doc.origin === 'custom' ? 'Your own document' : LIST_GROUP_TITLES[listGroup(doc)])

  return (
    <>
      <WorkspaceCard icon={doc.origin === 'custom' ? 'pen' : 'doc'} title={doc.name} subtitle={subtitle}>
        <DocumentChips doc={doc} flags={flags} today={today} />
        {doc.issueDate && <p className="text-sm text-slate-700">{`Issued ${dayLabel(doc.issueDate)}`}</p>}
        <NoticeLine notice={notice} busy={busy !== null} />

        {doc.archivedAt !== null && (
          <FlagBox tone="slate" icon="archive" title="Archived">
            <p>It isn’t counted or listed with your documents.</p>
            <Button variant="secondary" onClick={() => void act('restore', saved, 'Document restored.', 'restore')} disabled={busy !== null}>
              <Icon name="undo" className="h-4 w-4" />
              Restore
            </Button>
          </FlagBox>
        )}
        {flags.removed && (
          <FlagBox tone="slate" icon="minusCircle" title="No longer in the Document Guide">
            <p>The Document Guide doesn’t have this document any more. Your status, dates and note are kept.</p>
            {doc.archivedAt === null && (
              <Button variant="secondary" onClick={() => void act('archive', saved, 'Document archived.', 'archive')} disabled={busy !== null}>
                <Icon name="archive" className="h-4 w-4" />
                Archive
              </Button>
            )}
          </FlagBox>
        )}
        {flags.changed && (
          <ChangedBox doc={doc} entry={flags.changed} busy={busy} onReviewed={(changed) => void run('reviewed', () => actions.acceptGuideChange(doc, changed), 'Marked as reviewed.')} />
        )}
        {doc.needsReview && (
          <FlagBox tone="amber" icon="alert" title="Needs review">
            <p>
              {flags.nowApplies
                ? 'It was added while a detail of yours was missing. Your profile now shows it applies to you.'
                : `It was added while a detail of yours was missing${flags.reviewReasons.length > 0 ? `: it’s for ${flags.reviewReasons.join(', ')}` : ''}. Check whether it applies to you.`}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => void act('keep', { ...saved, needsReview: false }, 'Kept in your documents.')} disabled={busy !== null}>
                Keep this document
              </Button>
              <Button
                variant="secondary"
                onClick={() => void act('na', { ...saved, status: 'not-applicable', needsReview: false }, 'Marked Not applicable.')}
                disabled={busy !== null}
              >
                Mark Not applicable
              </Button>
            </div>
          </FlagBox>
        )}
        {flags.noLongerApplies && doc.status !== 'not-applicable' && !doc.needsReview && profile && (
          <FlagBox tone="amber" icon="alert" title="May not apply to you">
            <p>{`${flags.noLongerApplies.join(', ')}. Your profile says: ${[
              detailValue('degreeLevel', profile.intendedLevel === 'associate' || profile.intendedLevel === 'bachelor' ? profile.intendedLevel : null),
              detailValue('track', profile.track),
              detailValue('countryCode', profile.citizenshipCountry),
            ].join(', ')}.`}</p>
            <Button variant="secondary" onClick={() => void act('na', { ...saved, status: 'not-applicable' }, 'Marked Not applicable.')} disabled={busy !== null}>
              Mark Not applicable
            </Button>
          </FlagBox>
        )}
      </WorkspaceCard>

      {doc.origin === 'guide' && <GuideSays doc={doc} entry={entry} />}
      <RoadmapTask uid={uid} guideId={doc.guideId} />

      <DocumentForm doc={doc} actions={actions} year={now.getFullYear()} onDirty={setDirty} />

      <Manage doc={doc} busy={busy} onArchive={() => void act('archive', saved, 'Document archived.', 'archive')} onDelete={onDelete} />

      <LeaveGuard active={dirty} />
    </>
  )
}

/** A changed Document Guide entry (D48): what changed, and "Mark as reviewed" to take its new name and label. */
function ChangedBox({ doc, entry, busy, onReviewed }: { doc: StoredDocument; entry: DocumentGuideEntry; busy: string | null; onReviewed: (entry: DocumentGuideEntry) => void }) {
  return (
    <FlagBox tone="violet" icon="refresh" title="Changed in the Document Guide">
      <p>The Document Guide’s entry changed since you added this document. “What the Document Guide says” below shows it as it is now.</p>
      <ul className="list-disc space-y-0.5 pl-5">
        {entry.name !== doc.name && <li>{`Name now: ${entry.name}`}</li>}
        {entry.requirement !== doc.requirement && <li>{`${DOCUMENT_REQUIREMENT_LABELS[doc.requirement]} → ${DOCUMENT_REQUIREMENT_LABELS[entry.requirement]}`}</li>}
      </ul>
      <p>Marking it as reviewed takes the new name and label. Your status, dates and note stay.</p>
      <Button variant="secondary" onClick={() => onReviewed(entry)} disabled={busy !== null}>
        Mark as reviewed
      </Button>
    </FlagBox>
  )
}

/** What the Document Guide says about the document now (D50): short lines, and the way to the full entry. */
function GuideSays({ doc, entry }: { doc: StoredDocument; entry: DocumentGuideEntry | undefined }) {
  if (!entry)
    return (
      <WorkspaceCard icon="book" title="What the Document Guide says">
        <p className="text-sm text-slate-700">This document is no longer in the Document Guide, so there is no current text to show.</p>
        <Link to="/documents" className={`inline-flex min-h-11 items-center text-sm ${LINK_CLASS}`}>
          Open the Document Guide
        </Link>
      </WorkspaceCard>
    )
  const set = getDocumentSet(doc.setId)
  const labels = audienceLabels(entry.appliesTo)
  const rows: [string, string][] = [
    ['Who issues it', entry.issuer],
    ['Original or copy', entry.originalOrCopy],
    ['Language', entry.language],
    ['Authentication', entry.authentication],
  ]
  return (
    <WorkspaceCard icon="book" title="What the Document Guide says" subtitle={set ? `${set.title}, as it is now.` : undefined}>
      <div className="flex flex-wrap items-center gap-1.5">
        <TrustBadge trust="official" />
        <VerificationBadge verification={entry.verification} />
        {labels.map((l) => (
          <Chip key={l} tone="sky">
            {l}
          </Chip>
        ))}
      </div>
      {entry.condition && entry.requirement !== 'required' && (
        <p className="text-sm leading-relaxed text-slate-700">
          <span className="font-medium text-slate-900">When: </span>
          {entry.condition}
        </p>
      )}
      <dl className="space-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="font-medium text-slate-900">{label}</dt>
            <dd className="leading-relaxed text-slate-700">{value}</dd>
          </div>
        ))}
      </dl>
      <Link to={`/documents/${entry.id}`} className={`inline-flex min-h-11 items-center gap-1 text-sm ${LINK_CLASS}`}>
        <Icon name="doc" className="h-4 w-4 shrink-0" />
        Open in the Document Guide
      </Link>
      <Sources ids={entry.sourceIds} />
    </WorkspaceCard>
  )
}

/** The person's roadmap task for this document, if the roadmap has one (D50). Shown only once the roadmap is read. */
function RoadmapTask({ uid, guideId }: { uid: string; guideId: string | null }) {
  const { load } = useRoadmapRecords(uid)
  if (load.state !== 'loaded' || !load.roadmap) return null
  const task = taskForDocument(guideId, load.tasks, getTemplate(load.roadmap.templateId))
  if (!task) return null
  return (
    <WorkspaceCard icon="route" title="In your roadmap">
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <Link to={`/workspace/tasks/${task.id}`} className={`inline-flex min-h-11 items-center ${LINK_CLASS}`}>
          {task.title}
        </Link>
        <TaskStatusChip status={task.status} />
      </p>
    </WorkspaceCard>
  )
}

/** Archive for every document; delete only the person's own (guide documents are archived or marked Not applicable). */
function Manage({ doc, busy, onArchive, onDelete }: { doc: StoredDocument; busy: string | null; onArchive: () => void; onDelete: () => Promise<DocumentWriteResult<void>> }) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const question = useRef<HTMLParagraphElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  // The question gets focus when it opens; "Delete document" gets it back when it closes.
  const asked = useRef(false)
  useEffect(() => {
    if (confirming) question.current?.focus()
    else if (asked.current) opener.current?.focus()
    asked.current = confirming
  }, [confirming])

  const own = doc.origin === 'custom'
  if (!own && doc.archivedAt !== null) return null

  const remove = async () => {
    setDeleting(true)
    setError(null)
    const result = await onDelete()
    if (!result.ok) {
      setDeleting(false)
      setError(result.message)
    }
  }

  return (
    <WorkspaceCard icon="settings" tone="slate" title={own ? 'Archive or delete' : 'Archive'}>
      {!own && (
        <p className="text-sm text-slate-700">Documents from the Document Guide stay in your list. If one doesn’t apply to you, set its status to Not applicable, or archive it.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {doc.archivedAt === null && (
          <Button variant="secondary" onClick={onArchive} disabled={busy !== null}>
            <Icon name="archive" className="h-4 w-4" />
            Archive
          </Button>
        )}
        {own && !confirming && (
          <button
            ref={opener}
            type="button"
            onClick={() => setConfirming(true)}
            disabled={busy !== null}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-rose-700 ring-1 ring-inset ring-rose-300 transition hover:bg-rose-50 disabled:opacity-50"
          >
            <Icon name="trash" className="h-4 w-4" />
            Delete document
          </button>
        )}
      </div>
      {confirming && (
        <div className="space-y-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-900 ring-1 ring-inset ring-rose-200">
          <p ref={question} tabIndex={-1} className="font-semibold outline-none">
            {`Delete “${doc.name}”? This can’t be undone.`}
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={() => void remove()} disabled={deleting}>
              {deleting ? 'Deleting…' : 'Yes, delete'}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setConfirming(false)
                setError(null)
              }}
              disabled={deleting}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </WorkspaceCard>
  )
}

const STATUS_OPTIONS = DOCUMENT_STATUSES.map((s) => ({ value: s, label: DOCUMENT_STATUS_LABELS[s] }))
const STEP_OPTIONS = STEP_STATUSES.map((s) => ({ value: s, label: STEP_STATUS_LABELS[s] }))

/**
 * The person's details for the document. Only the controls changed here are held as edits, on top of the document as
 * saved; so when it changes on another device, the latest shows and what was typed stays, ready to be saved again
 * (D60). Dates far from today use Day / Month / Year lists (D41).
 */
function DocumentForm({ doc, actions, year, onDirty }: { doc: StoredDocument; actions: DocumentActions; year: number; onDirty: (dirty: boolean) => void }) {
  const base = useMemo(() => documentFields(doc), [doc])
  const saved = useMemo(() => toDocumentForm(base), [base])
  const [edits, setEdits] = useState<Partial<DocumentFormValues>>({})
  const [showAll, setShowAll] = useState(false)
  const [saveProblems, setSaveProblems] = useState<DocumentProblem[]>([])
  const [notice, setNotice] = useState<Notice | null>(null)
  const [conflict, setConflict] = useState<StoredDocument | null>(null)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const values: DocumentFormValues = { ...saved, ...edits }
  const fields = fromDocumentForm(base, values)
  const changed = documentFormChanged(base, values)
  const problems = documentFormProblems(doc.id, fields)
  useEffect(() => {
    onDirty(changed)
  }, [changed, onDirty])

  const problemFor = (field: DocumentFormField) => (showAll && problems.find((p) => p.field === field)?.message) || saveProblems.find((p) => p.field === field)?.message || undefined

  const change = (field: DocumentFormField) => (value: string) => {
    setEdits((current) => {
      const next = { ...current }
      if (value === saved[field]) delete next[field]
      else next[field] = value
      return next
    })
    setSaveProblems((current) => current.filter((p) => p.field !== field))
    setNotice(null)
  }

  const focusField = (field: string) => {
    const control = form.current?.elements.namedItem(field)
    if (control instanceof HTMLElement) control.focus()
  }

  const cancel = () => {
    setEdits({})
    setShowAll(false)
    setSaveProblems([])
    setConflict(null)
    setNotice({ tone: 'info', text: 'Changes undone.' })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (running.current) return
    if (problems.length > 0) {
      setShowAll(true)
      setNotice({ tone: 'error', text: 'Some details need a change before they can be saved.' })
      focusField(problems[0].field)
      return
    }
    if (!changed) {
      setNotice({ tone: 'info', text: 'No changes to save.' })
      return
    }
    running.current = true
    setBusy(true)
    setNotice(null)
    const sent = edits
    const result = await actions.saveDocument(doc, fields)
    running.current = false
    if (!mounted.current) return
    setBusy(false)
    if (result.ok) {
      // What was saved now shows as stored; anything changed while saving stays as typed.
      setEdits((current) => {
        const next = { ...current }
        for (const key of Object.keys(sent) as DocumentFormField[]) if (next[key] === sent[key]) delete next[key]
        return next
      })
      setShowAll(false)
      setSaveProblems([])
      setConflict(null)
      setNotice({ tone: 'info', text: 'Saved.' })
    } else {
      if (result.reason === 'conflict' && result.latest) setConflict(result.latest)
      const mine = result.problems ?? []
      setSaveProblems(mine)
      setNotice({ tone: 'error', text: result.reason === 'conflict' ? `${result.message} The latest is shown below; your changes are kept.` : result.message })
      if (mine.length > 0) focusField(mine[0].field)
    }
  }

  const own = doc.origin === 'custom'
  const field = <K extends DocumentFormField>(name: K) => ({
    id: `document-${name}`,
    name,
    value: values[name],
    onChange: change(name),
    problem: problemFor(name),
  })

  return (
    <WorkspaceCard icon="pen" title="Your details for this document" subtitle="Private: only you can see them.">
      <form ref={form} noValidate onSubmit={(e) => void submit(e)} aria-label="Your details for this document" aria-busy={busy || undefined} className="space-y-4">
        {own && <TextInput {...field('name')} label="Name" maxLength={DOCUMENT_LIMITS.name} />}
        <PlainSelect {...field('status')} label="Status" options={STATUS_OPTIONS} hint={READY_MEANING} />
        {values.status === 'not-applicable' && <TextInput {...field('notApplicableReason')} label="Why it doesn’t apply (optional)" maxLength={DOCUMENT_LIMITS.notApplicableReason} />}
        <TextInput {...field('customLabel')} label="Your label (optional)" hint="For example “Class 12, CBSE”." maxLength={DOCUMENT_LIMITS.customLabel} />
        <TextInput {...field('issuingAuthority')} label="Issuing authority (optional)" maxLength={DOCUMENT_LIMITS.issuingAuthority} />
        <div className="grid gap-4 sm:grid-cols-2">
          <DateSelectInput {...field('issueDate')} label="Issue date" years={{ from: year - 30, to: year }} yearOrder="newest-first" />
          <DateSelectInput {...field('expiryDate')} label="Expiry date" hint="Leave empty if it doesn’t expire." years={{ from: year - 5, to: year + 15 }} yearOrder="oldest-first" />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {STEPS.map(({ key, label }) => (
            <SelectInput key={key} {...field(key)} label={label} options={STEP_OPTIONS} />
          ))}
        </div>
        <TextArea {...field('privateNote')} label="Private note" hint="Don’t write passport, ID or document numbers here." maxLength={DOCUMENT_LIMITS.privateNote} />

        {conflict && <Latest doc={conflict} />}
        <NoticeLine notice={notice} busy={busy} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={busy} className="min-w-28">
            {busy ? 'Saving…' : 'Save'}
          </Button>
          {changed && !busy && (
            <>
              <Button variant="secondary" onClick={cancel}>
                Cancel
              </Button>
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-800">
                <Icon name="pen" className="h-4 w-4 shrink-0" />
                Not saved yet
              </span>
            </>
          )}
        </div>
      </form>
    </WorkspaceCard>
  )
}

/** The document as saved on the other device, so the person can compare it with what they typed. */
function Latest({ doc }: { doc: StoredDocument }) {
  const step = (value: DocumentFields['copyStatus']) => (value ? STEP_STATUS_LABELS[value] : 'Not chosen')
  const rows: [string, string][] = [
    ['Status', DOCUMENT_STATUS_LABELS[doc.status]],
    ['Your label', doc.customLabel ?? 'None'],
    ['Issuing authority', doc.issuingAuthority ?? 'None'],
    ['Issue date', doc.issueDate ? dayLabel(doc.issueDate) : 'None'],
    ['Expiry date', doc.expiryDate ? dayLabel(doc.expiryDate) : 'None'],
    ...STEPS.map(({ key, short }): [string, string] => [short, step(doc[key])]),
    ['Private note', doc.privateNote ?? 'None'],
  ]
  if (doc.status === 'not-applicable') rows.splice(1, 0, ['Why it doesn’t apply', doc.notApplicableReason ?? 'None'])
  if (doc.origin === 'custom') rows.unshift(['Name', doc.name])
  return (
    <div className="space-y-1 rounded-xl bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-inset ring-amber-200">
      <p className="font-semibold">Saved on your other device</p>
      <dl className="space-y-0.5">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-wrap gap-x-2">
            <dt className="text-amber-900">{label}:</dt>
            <dd className="min-w-0 whitespace-pre-line break-words font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <p>Your changes are still in the form: save again to keep them.</p>
    </div>
  )
}
